/**
 * 每個旅程獨立的「防抖（Debounce）＋ 單飛（Single-flight）」同步排程器。
 * 目的：
 * 1. 用戶 3 秒內連續打勾 10 件物品，只會合併成 1 次雲端寫入，大幅節省資料庫負載。
 * 2. 同一趟旅程同時只會有一支同步請求在飛，飛行期間的新變動會標記 dirty，
 *    等上一支拿到最新 updated_at 後才送出下一次，徹底消滅自我衝突洗白進度。
 */

export type SyncRunner = (journeyId: string) => Promise<void>;

type SlotState = {
  timer: ReturnType<typeof setTimeout> | null;
  inFlight: Promise<void> | null;
  dirty: boolean;
};

export class JourneySyncScheduler {
  private readonly slots = new Map<string, SlotState>();
  private readonly debounceMs: number;
  private readonly run: SyncRunner;

  constructor(run: SyncRunner, debounceMs = 650) {
    this.run = run;
    this.debounceMs = debounceMs;
  }

  private getSlot(journeyId: string): SlotState {
    let slot = this.slots.get(journeyId);
    if (!slot) {
      slot = { timer: null, inFlight: null, dirty: false };
      this.slots.set(journeyId, slot);
    }
    return slot;
  }

  /** 排程一次延遲合併同步。 */
  schedule(journeyId: string): void {
    const slot = this.getSlot(journeyId);
    slot.dirty = true;
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
    if (slot.inFlight) {
      // 目前已有請求在飛，等當前請求完成後會自動依 dirty 旗標接續執行
      return;
    }
    slot.timer = setTimeout(() => {
      slot.timer = null;
      void this.drain(journeyId);
    }, this.debounceMs);
  }

  /** 立即取消等待中的計時器並送出該旅程的待同步變更。 */
  flush(journeyId: string): Promise<void> {
    const slot = this.slots.get(journeyId);
    if (!slot) return Promise.resolve();
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
    if (!slot.dirty && !slot.inFlight) return Promise.resolve();
    return this.drain(journeyId);
  }

  /** 立即送出所有旅程的待同步變更（切背景、關分頁或登出前呼叫）。 */
  async flushAll(): Promise<void> {
    const ids = Array.from(this.slots.keys());
    await Promise.all(ids.map((id) => this.flush(id)));
  }

  /** 取消特定旅程的排程（例如刪除旅程或 ID 替換後）。 */
  cancel(journeyId: string): void {
    const slot = this.slots.get(journeyId);
    if (!slot) return;
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = null;
    }
    slot.dirty = false;
  }

  /** 取消所有尚未送出的同步排程（登出或憑證失效時呼叫）。 */
  cancelAll(): void {
    for (const id of Array.from(this.slots.keys())) {
      this.cancel(id);
    }
  }

  private drain(journeyId: string): Promise<void> {
    const slot = this.getSlot(journeyId);
    if (slot.inFlight) return slot.inFlight;
    if (!slot.dirty) return Promise.resolve();

    const loop = (async () => {
      while (slot.dirty) {
        slot.dirty = false;
        try {
          await this.run(journeyId);
        } catch {
          // 單次執行例外由 run 內部決定是否留存 outbox，排程器本身不崩潰
        }
      }
    })();

    slot.inFlight = loop.finally(() => {
      slot.inFlight = null;
      if (!slot.dirty && !slot.timer) {
        this.slots.delete(journeyId);
      }
    });
    return slot.inFlight;
  }
}

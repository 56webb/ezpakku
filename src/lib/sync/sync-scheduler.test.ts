import { afterEach, describe, expect, it, vi } from "vitest";
import { JourneySyncScheduler } from "./sync-scheduler";

describe("JourneySyncScheduler", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("連打勾 10 次時，於防抖窗口內合併為 1 次上傳", async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValue(undefined);
    const scheduler = new JourneySyncScheduler(run, 500);

    for (let i = 0; i < 10; i += 1) {
      scheduler.schedule("j-1");
      vi.advanceTimersByTime(100);
    }
    expect(run).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(500);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith("j-1");
  });

  it("同步請求飛行中有新變動時，等待上一支完成後緊接串行送出第 2 次（不併發互打）", async () => {
    vi.useFakeTimers();
    let resolveFirst!: () => void;
    let activeCalls = 0;
    let maxConcurrent = 0;

    const run = vi.fn().mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          activeCalls += 1;
          maxConcurrent = Math.max(maxConcurrent, activeCalls);
          if (run.mock.calls.length === 1) {
            resolveFirst = () => {
              activeCalls -= 1;
              resolve();
            };
          } else {
            activeCalls -= 1;
            resolve();
          }
        }),
    );

    const scheduler = new JourneySyncScheduler(run, 300);
    scheduler.schedule("j-1");
    await vi.advanceTimersByTimeAsync(300);
    expect(run).toHaveBeenCalledTimes(1);

    // 請求仍在飛行中時又連續點了 3 次
    scheduler.schedule("j-1");
    scheduler.schedule("j-1");
    scheduler.schedule("j-1");
    expect(run).toHaveBeenCalledTimes(1);

    // 第一支完成後，自動接續跑完最新狀態（總計 2 次且最大併發度為 1）
    resolveFirst();
    await scheduler.flush("j-1");
    expect(run).toHaveBeenCalledTimes(2);
    expect(maxConcurrent).toBe(1);
  });

  it("呼叫 flushAll 時不等防抖直接立即送出", async () => {
    vi.useFakeTimers();
    const run = vi.fn().mockResolvedValue(undefined);
    const scheduler = new JourneySyncScheduler(run, 1000);

    scheduler.schedule("j-a");
    scheduler.schedule("j-b");
    expect(run).not.toHaveBeenCalled();

    await scheduler.flushAll();
    expect(run).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenCalledWith("j-a");
    expect(run).toHaveBeenCalledWith("j-b");
  });
});

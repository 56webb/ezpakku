import { OUTBOX_KEY } from "@/lib/constants";

export type OutboxKind = "create" | "update";

export type OutboxEntry = {
  id: string;
  journeyId: string;
  kind: OutboxKind;
  enqueuedAt: string;
  tries: number;
};

function readOutbox(): OutboxEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Partial<OutboxEntry>>;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is Partial<OutboxEntry> & { journeyId: string } => typeof entry?.journeyId === "string")
      .map((entry) => ({
        id: typeof entry.id === "string" ? entry.id : crypto.randomUUID(),
        journeyId: entry.journeyId,
        kind: entry.kind === "create" ? "create" : "update",
        enqueuedAt: typeof entry.enqueuedAt === "string" ? entry.enqueuedAt : new Date().toISOString(),
        tries: typeof entry.tries === "number" ? entry.tries : 0,
      }));
  } catch {
    return [];
  }
}

function writeOutbox(entries: OutboxEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(entries));
  } catch {
    // 忽略無痕模式或儲存空間限制
  }
}

/** 登記新建尚未上雲的旅程，確保在成功寫入雲端前不被雲端拉取覆蓋刪除。 */
export function enqueueJourneyCreate(journeyId: string): void {
  const entries = readOutbox().filter((entry) => entry.journeyId !== journeyId);
  entries.push({
    id: crypto.randomUUID(),
    journeyId,
    kind: "create",
    enqueuedAt: new Date().toISOString(),
    tries: 0,
  });
  writeOutbox(entries);
}

/** 登記旅程變更同步；若該旅程尚未完成初次上雲（kind=create），維持 create 不降級。 */
export function enqueueJourneySync(journeyId: string): void {
  const current = readOutbox();
  const existing = current.find((entry) => entry.journeyId === journeyId);
  const kind: OutboxKind = existing?.kind === "create" ? "create" : "update";
  const entries = current.filter((entry) => entry.journeyId !== journeyId);
  entries.push({
    id: crypto.randomUUID(),
    journeyId,
    kind,
    enqueuedAt: new Date().toISOString(),
    tries: existing?.tries ?? 0,
  });
  writeOutbox(entries);
}

export function listOutbox(): OutboxEntry[] {
  return readOutbox();
}

export function listPendingCreateIds(): Set<string> {
  return new Set(
    readOutbox()
      .filter((entry) => entry.kind === "create")
      .map((entry) => entry.journeyId),
  );
}

export function isJourneyPendingCreate(journeyId: string): boolean {
  return readOutbox().some((entry) => entry.journeyId === journeyId && entry.kind === "create");
}

export function removeOutboxJourney(journeyId: string): void {
  writeOutbox(readOutbox().filter((entry) => entry.journeyId !== journeyId));
}

export function clearOutbox(): void {
  writeOutbox([]);
}

export function bumpOutboxTries(journeyId: string): void {
  writeOutbox(
    readOutbox().map((entry) =>
      entry.journeyId === journeyId ? { ...entry, tries: entry.tries + 1 } : entry,
    ),
  );
}

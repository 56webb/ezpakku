export type SyncBroadcastMessage =
  | { type: "sign_out" }
  | { type: "journey_deleted"; journeyId: string }
  | { type: "journey_updated"; journeyId: string };

const CHANNEL_NAME = "ezpakku-sync";

export function postSyncBroadcast(message: SyncBroadcastMessage): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage(message);
    channel.close();
  } catch {
    // 忽略不支援或受限環境
  }
}

export function subscribeSyncBroadcast(onMessage: (message: SyncBroadcastMessage) => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    const handler = (event: MessageEvent<SyncBroadcastMessage>) => {
      if (event.data && typeof event.data === "object" && "type" in event.data) {
        onMessage(event.data);
      }
    };
    channel.addEventListener("message", handler);
    return () => {
      channel.removeEventListener("message", handler);
      channel.close();
    };
  } catch {
    return () => {};
  }
}

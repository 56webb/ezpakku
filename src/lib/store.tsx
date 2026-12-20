"use client";

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { OAUTH_FLAG, POINTS_PER_SLOT } from "@/lib/constants";
import {
  addBag,
  updateBag,
  deleteBag,
  addJourneyItem,
  adoptUser,
  buySlot,
  commitJourney,
  copyJourney,
  createInitialState,
  deleteJourney,
  grantPoints,
  moveJourneyItem,
  openShare,
  ownedJourneyCount,
  quoteCreate,
  removeJourneyItem,
  restoreJourneyItem,
  setBagPackedIntoParent,
  setBagSealed,
  disableShare,
  rotateShareToken,
  setSharePermission,
  togglePacked,
  travelDays,
  updateItemNote,
  updateItemQuantity,
  updateJourneyMeta,
  visibleJourneys,
} from "@/lib/domain";
import {
  clearDraft,
  getAppServerSnapshot,
  getAppSnapshot,
  subscribeAppState,
  updateAppState,
} from "@/lib/browser-state";
import { systemCategories } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { postSyncBroadcast, subscribeSyncBroadcast } from "@/lib/sync/broadcast";
import { touchJourneyUpdatedAt } from "@/lib/sync/bundle";
import {
  createJourneyOnCloud,
  deleteJourneyOnCloud,
  disableShareOnCloud,
  flushOutbox,
  grantPointsOnCloud,
  openShareOnCloud,
  pullCloudIntoState,
  pushJourneyBundle,
  rotateShareTokenOnCloud,
  setJourneyItemCheckedOnCloud,
  setSharePermissionOnCloud,
} from "@/lib/sync/cloud";
import { getLockSnapshot } from "@/lib/sync/lock-store";
import {
  clearOutbox,
  enqueueJourneyCreate,
  enqueueJourneySync,
  isJourneyPendingCreate,
  listOutbox,
  removeOutboxJourney,
} from "@/lib/sync/outbox";
import { setSyncNotice } from "@/lib/sync/status";
import { JourneySyncScheduler } from "@/lib/sync/sync-scheduler";
import type { AppState, NewJourneyInput, Result, SharePermission, User } from "@/lib/types";

type StoreValue = {
  ready: boolean;
  state: AppState;
  user: User | null;
  travelDayCount: number;
  quote: ReturnType<typeof quoteCreate> | null;
  signInDemo: (userId: string) => void;
  signOut: (options?: { force?: boolean }) => Promise<{ ok: boolean; pendingCount: number }>;
  flushPendingSync: () => Promise<{ remaining: number }>;
  grantDemoPoints: () => void;
  buySlot: () => ReturnType<typeof buySlot>;
  resetDemo: () => void;
  commit: (input: NewJourneyInput) => ReturnType<typeof commitJourney>;
  copy: (journeyId: string, startDate: string, token?: string) => ReturnType<typeof copyJourney>;
  remove: (journeyId: string) => ReturnType<typeof deleteJourney>;
  updateMeta: (
    journeyId: string,
    patch: Parameters<typeof updateJourneyMeta>[3],
  ) => ReturnType<typeof updateJourneyMeta>;
  createBag: (journeyId: string, bag: Parameters<typeof addBag>[3]) => ReturnType<typeof addBag>;
  editBag: (bagId: string, patch: Parameters<typeof updateBag>[3]) => ReturnType<typeof updateBag>;
  removeBag: (bagId: string, transferToBagId?: string) => ReturnType<typeof deleteBag>;
  sealBag: (bagId: string, sealed: boolean) => ReturnType<typeof setBagSealed>;
  packChildBag: (bagId: string, packed: boolean) => ReturnType<typeof setBagPackedIntoParent>;
  addItem: (input: Parameters<typeof addJourneyItem>[2]) => ReturnType<typeof addJourneyItem>;
  moveItem: (journeyItemId: string, bagId: string) => ReturnType<typeof moveJourneyItem>;
  toggleItem: (journeyItemId: string) => ReturnType<typeof togglePacked>;
  updateItemNote: (journeyItemId: string, note: string) => ReturnType<typeof updateItemNote>;
  updateItemQuantity: (journeyItemId: string, quantity: number) => ReturnType<typeof updateItemQuantity>;
  removeItem: (journeyItemId: string) => ReturnType<typeof removeJourneyItem>;
  restoreItem: (item: Parameters<typeof restoreJourneyItem>[2]) => ReturnType<typeof restoreJourneyItem>;
  share: (journeyId: string, permission: SharePermission) => ReturnType<typeof setSharePermission>;
  shareCloud: (
    journeyId: string,
    permission: SharePermission,
  ) => Promise<{ ok: true; token: string } | { ok: false; reason: string }>;
  rotateShareCloud: (
    journeyId: string,
  ) => Promise<{ ok: true; token: string } | { ok: false; reason: string }>;
  disableShareCloud: (
    journeyId: string,
  ) => Promise<{ ok: true } | { ok: false; reason: string }>;
  acceptShare: (token: string) => ReturnType<typeof openShare>;
  acceptShareCloud: (
    token: string,
  ) => Promise<{ ok: true; journeyId: string; permission: SharePermission } | { ok: false; reason: string }>;
  journeys: ReturnType<typeof visibleJourneys>;
  resolveJourneyId: (id: string) => string;
  isJourneyUploading: (id: string) => boolean;
  cloudBootstrapping: boolean;
  syncNow: () => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

const replacedJourneyIds = new Map<string, string>();
const inFlightCreates = new Map<string, Promise<string>>();

function resolveCurrentJourneyId(id: string): string {
  return replacedJourneyIds.get(id) ?? id;
}

function removeJourneyFromLocalState(current: AppState, journeyId: string): AppState {
  if (!current.journeys.some((entry) => entry.id === journeyId)) return current;
  const removedShareIds = new Set(
    current.shares.filter((share) => share.journeyId === journeyId).map((share) => share.id),
  );
  return {
    ...current,
    journeys: current.journeys.filter((entry) => entry.id !== journeyId),
    bags: current.bags.filter((bag) => bag.journeyId !== journeyId),
    journeyItems: current.journeyItems.filter((item) => item.journeyId !== journeyId),
    journeyCategories: current.journeyCategories.filter((row) => row.journeyId !== journeyId),
    shares: current.shares.filter((share) => share.journeyId !== journeyId),
    shareMembers: current.shareMembers.filter((member) => !removedShareIds.has(member.shareId)),
  };
}

function handleCloudAuthExpired(message = "登入狀態已失效，請重新登入") {
  syncScheduler.cancelAll();
  clearDraft();
  clearOutbox();
  replacedJourneyIds.clear();
  updateAppState(stripCloudCacheOnSignOut);
  postSyncBroadcast({ type: "sign_out" });
  setSyncNotice({ kind: "error", message });
}

function handleRemoteJourneyDeleted(journeyId: string, broadcast = true) {
  syncScheduler.cancel(journeyId);
  removeOutboxJourney(journeyId);
  updateAppState((current) => removeJourneyFromLocalState(current, journeyId));
  if (broadcast) postSyncBroadcast({ type: "journey_deleted", journeyId });
  setSyncNotice({ kind: "error", message: "這份清單已在其他分頁刪除" });
}

function formatFriendlySyncError(raw?: string): string {
  if (!raw) return "稍後會自動重試同步";
  if (/permission denied|42501|42P17|infinite recursion|not authenticated|jwt/i.test(raw)) {
    return "雲端同步暫時受限，變更已先存於本機";
  }
  if (/network|fetch|offline/i.test(raw)) {
    return "網路不穩，變更已先存於本機";
  }
  return raw.length > 36 ? "雲端同步暫時異常，已先存於本機" : raw;
}

/** 實際將單一旅程推送到雲端的執行器（由防抖單飛排程器序列化呼叫，絕不併發互打）。 */
async function executeJourneyPush(rawJourneyId: string): Promise<void> {
  const journeyId = resolveCurrentJourneyId(rawJourneyId);
  if (!isSupabaseConfigured()) return;
  const current = getAppSnapshot();
  if (!current) return;
  const targetJourney = current.journeys.find((entry) => entry.id === journeyId);
  if (!targetJourney) {
    removeOutboxJourney(journeyId);
    return;
  }
  if (current.sessionUserId?.startsWith("demo-") || targetJourney.ownerId.startsWith("demo-")) {
    removeOutboxJourney(journeyId);
    return;
  }

  // 若這趟新旅程尚未完成初次建檔上雲，先補跑 create_journey
  if (isJourneyPendingCreate(journeyId)) {
    await uploadNewJourney(journeyId);
    return;
  }

  setSyncNotice({ kind: "syncing", message: "同步中…" });
  const result = await pushJourneyBundle(current, journeyId);
  if (result.ok) {
    if (result.updatedAt) {
      updateAppState((state) => touchJourneyUpdatedAt(state, journeyId, result.updatedAt));
    }
    removeOutboxJourney(journeyId);
    postSyncBroadcast({ type: "journey_updated", journeyId });
    const pending = listOutbox().length;
    setSyncNotice(
      pending
        ? { kind: "pending", message: `還有 ${pending} 筆待同步` }
        : { kind: "ok", message: "已同步到雲端" },
    );
    return;
  }
  if (result.notFound) {
    handleRemoteJourneyDeleted(journeyId, true);
    return;
  }
  if (result.authError) {
    handleCloudAuthExpired(result.reason);
    return;
  }
  if (result.conflict) {
    removeOutboxJourney(journeyId);
    setSyncNotice({ kind: "conflict", message: "這份清單已在其他分頁更新，已載入最新狀態" });
    const latest = getAppSnapshot();
    const userId = latest?.sessionUserId;
    if (latest && userId) {
      const merged = await pullCloudIntoState(latest, userId);
      updateAppState(() => merged);
    }
    return;
  }
  setSyncNotice({ kind: "pending", message: formatFriendlySyncError(result.reason) });
}

const syncScheduler = new JourneySyncScheduler(executeJourneyPush, 650);

async function bootstrapCloudUser(profile: { id: string; name: string; email: string }) {
  updateAppState((current) => adoptUser(current, profile));
  const afterAdopt = getAppSnapshot();
  if (!afterAdopt) return;
  try {
    const merged = await pullCloudIntoState(afterAdopt, profile.id);
    updateAppState(() => merged);
  } catch {
    // 本機快取仍可用
  }
  await flushOutbox(() => getAppSnapshot() ?? afterAdopt, uploadNewJourney);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const state = useSyncExternalStore(subscribeAppState, getAppSnapshot, getAppServerSnapshot);
  const [cloudBootstrapping, setCloudBootstrapping] = useState(() => isSupabaseConfigured());

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;

    void (async () => {
      try {
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        const fromOAuth = sessionStorage.getItem(OAUTH_FLAG) === "1";
        const { data } = await supabase.auth.getClaims();
        if (cancelled) return;
        const claims = data?.claims;
        const sub = typeof claims?.sub === "string" ? claims.sub : "";
        if (!sub) return;
        const email = typeof claims?.email === "string" ? claims.email : "";
        const metadata = claims?.user_metadata;
        const metadataName =
          metadata && typeof metadata === "object" && "full_name" in metadata
            ? String(metadata.full_name ?? "")
            : "";
        if (fromOAuth) sessionStorage.removeItem(OAUTH_FLAG);
        await bootstrapCloudUser({ id: sub, name: metadataName || email || "Google 使用者", email });
      } finally {
        if (!cancelled) setCloudBootstrapping(false);
      }
    })();

    const onOnline = () => {
      void syncScheduler.flushAll().then(() =>
        flushOutbox(() => getAppSnapshot() ?? createInitialState(), uploadNewJourney),
      );
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void syncScheduler.flushAll();
      }
    };
    const onPageHide = () => {
      void syncScheduler.flushAll();
    };

    const unsubscribeBroadcast = subscribeSyncBroadcast((msg) => {
      if (msg.type === "sign_out") {
        syncScheduler.cancelAll();
        clearDraft();
        clearOutbox();
        replacedJourneyIds.clear();
        updateAppState(stripCloudCacheOnSignOut);
        setSyncNotice({ kind: "error", message: "帳號已在其他分頁登出" });
        return;
      }
      if (msg.type === "journey_deleted") {
        handleRemoteJourneyDeleted(msg.journeyId, false);
        return;
      }
      if (msg.type === "journey_updated") {
        const latest = getAppSnapshot();
        const uid = latest?.sessionUserId;
        if (latest && uid && !uid.startsWith("demo-") && listOutbox().length === 0) {
          void pullCloudIntoState(latest, uid).then((merged) => {
            updateAppState(() => merged);
          });
        }
      }
    });

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      cancelled = true;
      unsubscribeBroadcast();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  const value = useMemo(
    () => (state ? createStoreValue(state, cloudBootstrapping) : null),
    [state, cloudBootstrapping],
  );

  if (!value) {
    return (
      <div className="phone-shell">
        <p className="p-4 text-sm font-semibold text-[var(--ink-soft)]">正在載入打包清單…</p>
      </div>
    );
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("Store 尚未就緒");
  return value;
}

function guardEditLock(state: AppState, userId: string | null, journeyId: string): string | null {
  const journey = state.journeys.find((entry) => entry.id === journeyId);
  const share = state.shares.find((entry) => entry.journeyId === journeyId);
  const isCollaborative = Boolean(
    share?.permission === "editable" || (journey && userId && journey.ownerId !== userId),
  );
  if (!isCollaborative) return null;
  const status = getLockSnapshot()[journeyId];
  if (status?.status === "blocked") return status.reason ?? "其他人正在編輯這份清單";
  if (status?.status === "acquiring") return "正在取得編輯權，請稍候";
  return null;
}

function scheduleJourneyPush(rawJourneyId: string) {
  const journeyId = resolveCurrentJourneyId(rawJourneyId);
  if (!isSupabaseConfigured()) return;
  const snapshot = getAppSnapshot();
  const targetJourney = snapshot?.journeys.find((entry) => entry.id === journeyId);
  if (snapshot?.sessionUserId?.startsWith("demo-") || targetJourney?.ownerId.startsWith("demo-")) {
    return;
  }
  enqueueJourneySync(journeyId);
  syncScheduler.schedule(journeyId);
}

/** 登出時清理非示範帳號的本機旅程快取，避免同裝置切換帳號殘留前人資料。 */
function stripCloudCacheOnSignOut(current: AppState): AppState {
  const demoJourneys = current.journeys.filter((journey) => journey.ownerId.startsWith("demo-"));
  const demoJourneyIds = new Set(demoJourneys.map((journey) => journey.id));
  const demoShares = current.shares.filter((share) => demoJourneyIds.has(share.journeyId));
  const demoShareIds = new Set(demoShares.map((share) => share.id));
  return {
    ...current,
    sessionUserId: null,
    categories: systemCategories,
    journeys: demoJourneys,
    bags: current.bags.filter((bag) => demoJourneyIds.has(bag.journeyId)),
    journeyItems: current.journeyItems.filter((item) => demoJourneyIds.has(item.journeyId)),
    journeyCategories: current.journeyCategories.filter((row) => demoJourneyIds.has(row.journeyId)),
    shares: demoShares,
    shareMembers: current.shareMembers.filter((member) => demoShareIds.has(member.shareId)),
  };
}

async function uploadNewJourney(localId: string): Promise<string> {
  const existingFlight = inFlightCreates.get(localId);
  if (existingFlight) return existingFlight;

  const task = (async () => {
    if (!isSupabaseConfigured()) return localId;
    const current = getAppSnapshot();
    if (!current) return localId;
    const localJourney = current.journeys.find((entry) => entry.id === localId);
    if (!localJourney) {
      removeOutboxJourney(localId);
      return localId;
    }
    if (current.sessionUserId?.startsWith("demo-") || localJourney.ownerId.startsWith("demo-")) {
      removeOutboxJourney(localId);
      return localId;
    }

    // 先進 Outbox 標記為待建立，確保斷網或重整時不會被 pullCloudIntoState 覆蓋洗掉
    enqueueJourneyCreate(localId);
    setSyncNotice({ kind: "syncing", message: "上傳新清單…" });

    const localBags = current.bags
      .filter((bag) => bag.journeyId === localId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const localBagIndexById = new Map(localBags.map((bag, idx) => [bag.id, idx]));
    const localParentIndexByIdx = localBags.map((bag) =>
      bag.parentBagId ? (localBagIndexById.get(bag.parentBagId) ?? null) : null,
    );

    const created = await createJourneyOnCloud(current, localId);
    if (!created.ok) {
      setSyncNotice({ kind: "pending", message: formatFriendlySyncError(created.reason) });
      return localId;
    }
    if (created.cloudId === localId) {
      removeOutboxJourney(localId);
      return localId;
    }

    removeOutboxJourney(localId);
    replacedJourneyIds.set(localId, created.cloudId);
    syncScheduler.cancel(localId);

    const userId = current.sessionUserId;
    if (userId) {
      // 拉雲端剛建立的正式資料，再一次性替換假 ID
      const after = getAppSnapshot() ?? current;
      const pulled = await pullCloudIntoState(after, userId);

      const cloudBags = pulled.bags
        .filter((bag) => bag.journeyId === created.cloudId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const parentPatchByCloudBagId = new Map<string, string>();
      cloudBags.forEach((cloudBag, idx) => {
        if (cloudBag.parentBagId) return;
        const parentIdx = localParentIndexByIdx[idx];
        if (parentIdx != null && cloudBags[parentIdx] && cloudBags[parentIdx].id !== cloudBag.id) {
          parentPatchByCloudBagId.set(cloudBag.id, cloudBags[parentIdx].id);
        }
      });

      updateAppState(() => ({
        ...pulled,
        journeys: pulled.journeys.filter((journey) => journey.id !== localId),
        bags: pulled.bags
          .filter((bag) => bag.journeyId !== localId)
          .map((bag) =>
            parentPatchByCloudBagId.has(bag.id)
              ? { ...bag, parentBagId: parentPatchByCloudBagId.get(bag.id) ?? null }
              : bag,
          ),
        journeyItems: pulled.journeyItems.filter((item) => item.journeyId !== localId),
        journeyCategories: pulled.journeyCategories.filter((row) => row.journeyId !== localId),
      }));
    }
    setSyncNotice({ kind: "ok", message: "新清單已上雲" });
    return created.cloudId;
  })();

  inFlightCreates.set(localId, task);
  try {
    return await task;
  } finally {
    inFlightCreates.delete(localId);
  }
}

function createStoreValue(state: AppState, cloudBootstrapping: boolean): StoreValue {
  const user = state.users.find((entry) => entry.id === state.sessionUserId) ?? null;

  function apply<T extends Result<{ state: AppState }>>(
    userId: string | null,
    run: (current: AppState, userId: string) => T,
  ): T {
    let result = { ok: false, reason: "請先登入" } as T;
    if (!userId) return result;
    updateAppState((current) => {
      result = run(current, userId);
      return result.ok ? result.state : current;
    });
    return result;
  }

  function applyJourneyMutation<T extends Result<{ state: AppState }>>(
    userId: string | null,
    rawJourneyId: string,
    run: (current: AppState, userId: string) => T,
    options?: { skipBundlePush?: boolean },
  ): T {
    const journeyId = resolveCurrentJourneyId(rawJourneyId);
    const blocked = guardEditLock(state, userId, journeyId);
    if (blocked) return { ok: false, reason: blocked } as T;
    const result = apply(userId, (current, id) => run(current, id));
    if (result.ok && !options?.skipBundlePush) scheduleJourneyPush(journeyId);
    return result;
  }

  return {
    ready: true,
    state,
    user,
    travelDayCount: user ? travelDays(state, user.id) : 0,
    quote: user ? quoteCreate(user, ownedJourneyCount(state, user.id)) : null,
    journeys: user ? visibleJourneys(state, user.id) : [],
    resolveJourneyId: resolveCurrentJourneyId,
    isJourneyUploading: (id) => inFlightCreates.has(id) || isJourneyPendingCreate(id),
    cloudBootstrapping,
    flushPendingSync: async () => {
      await syncScheduler.flushAll();
      return flushOutbox(() => getAppSnapshot() ?? state, uploadNewJourney);
    },
    syncNow: async () => {
      if (!user || !isSupabaseConfigured()) return;
      await syncScheduler.flushAll();
      await flushOutbox(() => getAppSnapshot() ?? state, uploadNewJourney);
      const current = getAppSnapshot();
      if (!current) return;
      const merged = await pullCloudIntoState(current, user.id);
      updateAppState(() => merged);
    },
    signInDemo: (userId) => {
      updateAppState((current) => ({ ...current, sessionUserId: userId }));
    },
    signOut: async (options) => {
      await syncScheduler.flushAll();
      await flushOutbox(() => getAppSnapshot() ?? state, uploadNewJourney);
      const pendingCount = listOutbox().length;
      if (pendingCount > 0 && !options?.force) {
        return { ok: false, pendingCount };
      }
      clearDraft();
      clearOutbox();
      replacedJourneyIds.clear();
      syncScheduler.cancelAll();
      updateAppState(stripCloudCacheOnSignOut);
      postSyncBroadcast({ type: "sign_out" });
      if (isSupabaseConfigured()) {
        const { createClient } = await import("@/lib/supabase/client");
        await createClient().auth.signOut();
      }
      return { ok: true, pendingCount: 0 };
    },
    grantDemoPoints: () => {
      if (!user) return;
      if (isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        void grantPointsOnCloud(POINTS_PER_SLOT).then(async (result) => {
          if (!result.ok) {
            const message =
              result.reason?.includes("already claimed") || result.reason?.includes("demo points")
                ? "示範點已領過，每位帳號限一次"
                : (result.reason ?? "加點失敗");
            setSyncNotice({ kind: "error", message });
            return;
          }
          const current = getAppSnapshot();
          if (!current) return;
          const merged = await pullCloudIntoState(current, user.id);
          updateAppState(() => merged);
          setSyncNotice({ kind: "ok", message: `已加 ${POINTS_PER_SLOT} 點（示範限領一次）` });
        });
        return;
      }
      const result = grantPoints(getAppSnapshot() ?? createInitialState(), user.id, POINTS_PER_SLOT);
      if (!result.ok) {
        setSyncNotice({ kind: "error", message: result.reason });
        return;
      }
      updateAppState(() => result.state);
    },
    buySlot: () => {
      const result = apply(user?.id ?? null, (current, userId) => buySlot(current, userId));
      if (result.ok && user && isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        void (async () => {
          const { createClient } = await import("@/lib/supabase/client");
          const supabase = createClient();
          const { error } = await supabase.rpc("buy_slot");
          if (error) {
            setSyncNotice({ kind: "error", message: error.message });
            return;
          }
          const current = getAppSnapshot();
          if (!current) return;
          const merged = await pullCloudIntoState(current, user.id);
          updateAppState(() => merged);
        })();
      }
      return result;
    },
    resetDemo: () => {
      clearDraft();
      clearOutbox();
      updateAppState(() => createInitialState());
    },
    commit: (input) => {
      const result = apply(user?.id ?? null, (current, userId) => commitJourney(current, userId, input));
      if (result.ok) {
        if (isSupabaseConfigured() && !user?.id?.startsWith("demo-")) {
          enqueueJourneyCreate(result.id);
          void uploadNewJourney(result.id);
        }
      }
      return result;
    },
    copy: (journeyId, startDate, token) => {
      const result = apply(user?.id ?? null, (current, userId) =>
        copyJourney(current, userId, journeyId, startDate, token),
      );
      if (result.ok && isSupabaseConfigured() && !user?.id?.startsWith("demo-")) {
        enqueueJourneyCreate(result.id);
        void uploadNewJourney(result.id);
      }
      return result;
    },
    remove: (rawJourneyId) => {
      const journeyId = resolveCurrentJourneyId(rawJourneyId);
      syncScheduler.cancel(journeyId);
      const wasPendingCreate = isJourneyPendingCreate(journeyId);
      removeOutboxJourney(journeyId);
      const result = apply(user?.id ?? null, (current, userId) => deleteJourney(current, userId, journeyId));
      if (result.ok) {
        postSyncBroadcast({ type: "journey_deleted", journeyId });
      }
      if (
        result.ok &&
        !wasPendingCreate &&
        isSupabaseConfigured() &&
        !journeyId.startsWith("demo-") &&
        !user?.id?.startsWith("demo-")
      ) {
        void deleteJourneyOnCloud(journeyId, user?.id).then((deleted) => {
          if (!deleted.ok) {
            if (deleted.authError) {
              handleCloudAuthExpired(deleted.reason);
              return;
            }
            setSyncNotice({ kind: "error", message: deleted.reason ?? "雲端刪除失敗" });
          }
        });
      }
      return result;
    },
    updateMeta: (journeyId, patch) => {
      const result = applyJourneyMutation(user?.id ?? null, journeyId, (current, userId) =>
        updateJourneyMeta(current, userId, resolveCurrentJourneyId(journeyId), patch),
      );
      if (
        result.ok &&
        (patch.name !== undefined ||
          patch.location !== undefined ||
          patch.startDate !== undefined ||
          patch.days !== undefined)
      ) {
        void syncScheduler.flush(resolveCurrentJourneyId(journeyId));
      }
      return result;
    },
    createBag: (journeyId, bag) =>
      applyJourneyMutation(user?.id ?? null, journeyId, (current, userId) =>
        addBag(current, userId, resolveCurrentJourneyId(journeyId), bag),
      ),
    editBag: (bagId, patch) => {
      const bag = state.bags.find((entry) => entry.id === bagId);
      if (!bag) return { ok: false, reason: "找不到包包" };
      return applyJourneyMutation(user?.id ?? null, bag.journeyId, (current, userId) =>
        updateBag(current, userId, bagId, patch),
      );
    },
    removeBag: (bagId, transferToBagId) => {
      const bag = state.bags.find((entry) => entry.id === bagId);
      if (!bag) return { ok: false, reason: "找不到包包" };
      return applyJourneyMutation(user?.id ?? null, bag.journeyId, (current, userId) =>
        deleteBag(current, userId, bagId, transferToBagId),
      );
    },
    sealBag: (bagId, sealed) => {
      const bag = state.bags.find((entry) => entry.id === bagId);
      if (!bag) return { ok: false, reason: "找不到包包" };
      return applyJourneyMutation(user?.id ?? null, bag.journeyId, (current, userId) =>
        setBagSealed(current, userId, bagId, sealed),
      );
    },
    packChildBag: (bagId, packed) => {
      const bag = state.bags.find((entry) => entry.id === bagId);
      if (!bag) return { ok: false, reason: "找不到包包" };
      return applyJourneyMutation(user?.id ?? null, bag.journeyId, (current, userId) =>
        setBagPackedIntoParent(current, userId, bagId, packed),
      );
    },
    addItem: (input) =>
      applyJourneyMutation(user?.id ?? null, input.journeyId, (current, userId) =>
        addJourneyItem(current, userId, { ...input, journeyId: resolveCurrentJourneyId(input.journeyId) }),
      ),
    moveItem: (journeyItemId, bagId) => {
      const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
      if (!item) return { ok: false, reason: "找不到物品" };
      return applyJourneyMutation(user?.id ?? null, item.journeyId, (current, userId) =>
        moveJourneyItem(current, userId, journeyItemId, bagId),
      );
    },
    toggleItem: (journeyItemId) => {
      const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
      if (!item) return { ok: false, reason: "找不到物品" };
      const resolvedJourneyId = resolveCurrentJourneyId(item.journeyId);
      const useSingleItemRpc =
        isSupabaseConfigured() &&
        Boolean(user?.id) &&
        !user?.id?.startsWith("demo-") &&
        !resolvedJourneyId.startsWith("demo-") &&
        !isJourneyPendingCreate(resolvedJourneyId) &&
        !inFlightCreates.has(resolvedJourneyId);

      const result = applyJourneyMutation(
        user?.id ?? null,
        item.journeyId,
        (current, userId) => togglePacked(current, userId, journeyItemId),
        { skipBundlePush: useSingleItemRpc },
      );

      if (result.ok && useSingleItemRpc) {
        const nextChecked = !item.isChecked;
        void setJourneyItemCheckedOnCloud(journeyItemId, nextChecked).then((res) => {
          if (res.ok) {
            if (res.updatedAt) {
              updateAppState((current) => touchJourneyUpdatedAt(current, resolvedJourneyId, res.updatedAt));
            }
            postSyncBroadcast({ type: "journey_updated", journeyId: resolvedJourneyId });
            return;
          }
          if (res.notFound) {
            handleRemoteJourneyDeleted(resolvedJourneyId, true);
            return;
          }
          if (res.authError) {
            handleCloudAuthExpired(res.reason);
            return;
          }
          // 若單項寫入因暫時網路問題失敗，退回 bundle 排程確保最終一致性
          scheduleJourneyPush(resolvedJourneyId);
        });
      }
      return result;
    },
    updateItemNote: (journeyItemId, note) => {
      const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
      if (!item) return { ok: false, reason: "找不到物品" };
      return applyJourneyMutation(user?.id ?? null, item.journeyId, (current, userId) =>
        updateItemNote(current, userId, journeyItemId, note),
      );
    },
    updateItemQuantity: (journeyItemId, quantity) => {
      const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
      if (!item) return { ok: false, reason: "找不到物品" };
      return applyJourneyMutation(user?.id ?? null, item.journeyId, (current, userId) =>
        updateItemQuantity(current, userId, journeyItemId, quantity),
      );
    },
    removeItem: (journeyItemId) => {
      const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
      if (!item) return { ok: false, reason: "找不到物品" };
      return applyJourneyMutation(user?.id ?? null, item.journeyId, (current, userId) =>
        removeJourneyItem(current, userId, journeyItemId),
      );
    },
    restoreItem: (item) =>
      applyJourneyMutation(user?.id ?? null, item.journeyId, (current, userId) =>
        restoreJourneyItem(current, userId, item),
      ),
    share: (journeyId, permission) =>
      apply(user?.id ?? null, (current, userId) =>
        setSharePermission(current, userId, resolveCurrentJourneyId(journeyId), permission),
      ),
    shareCloud: async (rawJourneyId, permission) => {
      if (!user) return { ok: false, reason: "請先登入" };
      let journeyId = resolveCurrentJourneyId(rawJourneyId);
      // 若這趟新旅程剛建立還在排隊上雲，先等上雲拿到正式 UUID 再開分享
      if (isJourneyPendingCreate(journeyId)) {
        journeyId = await uploadNewJourney(journeyId);
        if (isJourneyPendingCreate(journeyId)) {
          return {
            ok: false,
            reason: "這趟新旅程尚未成功同步到雲端，請確認登入狀態與網路後再試",
          };
        }
      } else {
        await syncScheduler.flush(journeyId);
      }

      if (isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        const remote = await setSharePermissionOnCloud(journeyId, permission, user.id);
        if (!remote.ok) {
          return {
            ok: false,
            reason:
              remote.reason.includes("登入憑證") || remote.reason.includes("尚未同步")
                ? remote.reason
                : formatFriendlySyncError(remote.reason),
          };
        }
        // 直接把雲端回傳的真實 token 與權限更新進本地 state，不需重拉整包資料，秒出連結
        updateAppState((current) => {
          const existing = current.shares.find((s) => s.journeyId === journeyId);
          if (existing) {
            return {
              ...current,
              shares: current.shares.map((s) =>
                s.id === existing.id ? { ...s, token: remote.token, permission } : s,
              ),
              shareMembers:
                permission === "read_only"
                  ? current.shareMembers.filter((m) => m.shareId !== existing.id)
                  : current.shareMembers,
            };
          }
          return {
            ...current,
            shares: [
              ...current.shares,
              {
                id: crypto.randomUUID(),
                journeyId,
                token: remote.token,
                permission,
                createdBy: user.id,
              },
            ],
          };
        });
        return { ok: true, token: remote.token };
      }

      const local = apply(user.id, (current, userId) => setSharePermission(current, userId, journeyId, permission));
      if (!local.ok) return { ok: false, reason: local.reason };
      return { ok: true, token: local.token };
    },
    rotateShareCloud: async (rawJourneyId) => {
      if (!user) return { ok: false, reason: "請先登入" };
      const journeyId = resolveCurrentJourneyId(rawJourneyId);
      if (isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        const remote = await rotateShareTokenOnCloud(journeyId, user.id);
        if (!remote.ok) {
          return {
            ok: false,
            reason: remote.reason.includes("登入憑證")
              ? remote.reason
              : formatFriendlySyncError(remote.reason),
          };
        }
        updateAppState((current) => {
          const existing = current.shares.find((s) => s.journeyId === journeyId);
          return existing
            ? {
                ...current,
                shares: current.shares.map((s) =>
                  s.id === existing.id ? { ...s, token: remote.token } : s,
                ),
              }
            : {
                ...current,
                shares: [
                  ...current.shares,
                  {
                    id: crypto.randomUUID(),
                    journeyId,
                    token: remote.token,
                    permission: "read_only",
                    createdBy: user.id,
                  },
                ],
              };
        });
        return { ok: true, token: remote.token };
      }
      const local = apply(user.id, (current, userId) =>
        rotateShareToken(current, userId, journeyId),
      );
      if (!local.ok) return { ok: false, reason: local.reason };
      return { ok: true, token: local.token };
    },
    disableShareCloud: async (rawJourneyId) => {
      if (!user) return { ok: false, reason: "請先登入" };
      const journeyId = resolveCurrentJourneyId(rawJourneyId);
      if (isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        const remote = await disableShareOnCloud(journeyId, user.id);
        if (!remote.ok) {
          return {
            ok: false,
            reason: remote.reason.includes("登入憑證")
              ? remote.reason
              : formatFriendlySyncError(remote.reason),
          };
        }
        updateAppState((current) => {
          const existing = current.shares.find((s) => s.journeyId === journeyId);
          if (!existing) return current;
          return {
            ...current,
            shares: current.shares.filter((s) => s.id !== existing.id),
            shareMembers: current.shareMembers.filter((m) => m.shareId !== existing.id),
          };
        });
        return { ok: true };
      }
      const local = apply(user.id, (current, userId) => disableShare(current, userId, journeyId));
      if (!local.ok) return { ok: false, reason: local.reason };
      return { ok: true };
    },
    acceptShare: (token) => apply(user?.id ?? null, (current, userId) => openShare(current, userId, token)),
    acceptShareCloud: async (token) => {
      if (!user) return { ok: false, reason: "請先登入" };
      if (isSupabaseConfigured() && !user.id.startsWith("demo-")) {
        const remote = await openShareOnCloud(token, user.id);
        if (!remote.ok) return { ok: false, reason: remote.reason };
        const current = getAppSnapshot();
        if (current) {
          const merged = await pullCloudIntoState(current, user.id);
          updateAppState(() => merged);
        }
        return remote;
      }
      const local = apply(user.id, (current, userId) => openShare(current, userId, token));
      if (!local.ok) return { ok: false, reason: local.reason };
      return { ok: true, journeyId: local.journeyId, permission: local.permission };
    },
  };
}

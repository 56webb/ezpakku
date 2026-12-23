import { decodeNoteWithQuantity, encodeNoteWithQuantity } from "@/lib/quantity";
import { FREE_JOURNEY_LIMIT } from "@/lib/constants";
import { systemCategories, systemItems } from "@/lib/seed";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { journeyBundlePayload } from "@/lib/sync/bundle";
import { acquireEditLock } from "@/lib/sync/lock";
import {
  bumpOutboxTries,
  listOutbox,
  listPendingCreateIds,
  removeOutboxJourney,
} from "@/lib/sync/outbox";
import { getSyncSessionId } from "@/lib/sync/session";
import type {
  AppState,
  Bag,
  BagType,
  Category,
  Journey,
  JourneyCategory,
  JourneyItem,
  JourneyItinerary,
  ListMode,
  SharePermission,
  User,
} from "@/lib/types";

type DbJourney = {
  id: string;
  user_id: string;
  name: string;
  location: string;
  days: number;
  purpose: string | null;
  start_date: string;
  end_date: string;
  mode: ListMode;
  created_at: string;
  updated_at: string;
  itinerary?: JourneyItinerary | null;
};

type DbBag = {
  id: string;
  journey_id: string;
  name: string;
  type: BagType;
  color: string;
  sort_order: number;
  sealed: boolean;
  parent_bag_id?: string | null;
  packed_into_parent?: boolean | null;
};

type DbJourneyItem = {
  id: string;
  journey_id: string;
  item_id: string | null;
  custom_name: string | null;
  category_id: string | null;
  bag_id: string | null;
  is_checked: boolean;
  sort_order: number;
  tags: string[] | null;
  note: string | null;
};

type DbJourneyCategory = {
  journey_id: string;
  category_id: string;
  sort_order: number;
  collapse_checked: boolean;
};

type DbCategory = {
  id: string;
  name: string;
  is_system: boolean;
  user_id: string | null;
  sort_order: number;
};

type DbShare = {
  id: string;
  journey_id: string;
  share_token: string;
  permission: "read_only" | "editable";
  created_by: string;
};

type DbShareMember = {
  share_id: string;
  user_id: string;
};

function isDemoUserId(id: string): boolean {
  return id.startsWith("demo-");
}

/**
 * 合併系統分類、雲端用戶自訂分類，以及待上傳旅程的本機自訂分類（去重）。
 */
export function mergeCategories(
  existing: Category[],
  cloudCustom: Category[],
  pendingCategoryIds: Set<string>,
): Category[] {
  const byId = new Map<string, Category>();
  for (const cat of systemCategories) {
    byId.set(cat.id, cat);
  }
  for (const cat of cloudCustom) {
    if (!cat.isSystem) byId.set(cat.id, cat);
  }
  for (const cat of existing) {
    if (!cat.isSystem && pendingCategoryIds.has(cat.id) && !byId.has(cat.id)) {
      byId.set(cat.id, cat);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.sortOrder - b.sortOrder);
}

/** 登入後以雲端旅程覆蓋正式帳資料；若任一查詢失敗則原樣保留本機 state，絕不誤當成空清單洗白。 */
export async function pullCloudIntoState(state: AppState, userId: string): Promise<AppState> {
  if (!isSupabaseConfigured() || isDemoUserId(userId)) return state;
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();

    const [
      { data: profile, error: profileErr },
      { data: journeysData, error: journeysErr },
      { data: customCatsData, error: customCatsErr },
    ] = await Promise.all([
      supabase
        .from("users")
        .select("id, name, email, points, slot_capacity, demo_points_claimed")
        .eq("id", userId)
        .maybeSingle(),
      supabase.from("journeys").select("*"),
      supabase
        .from("categories")
        .select("id, name, is_system, user_id, sort_order")
        .eq("is_system", false)
        .eq("user_id", userId),
    ]);

    if (profileErr || journeysErr || customCatsErr) {
      return state;
    }

    const journeys = (journeysData as DbJourney[] | null) ?? [];
    const journeyIds = journeys.map((journey) => journey.id);
    const cloudJourneyIdSet = new Set(journeyIds);

    const emptyBags: DbBag[] = [];
    const emptyItems: DbJourneyItem[] = [];
    const emptyCats: DbJourneyCategory[] = [];
    const emptyShares: DbShare[] = [];

    const [
      { data: bagsData, error: bagsErr },
      { data: itemsData, error: itemsErr },
      { data: catsData, error: catsErr },
      { data: sharesData, error: sharesErr },
    ] = await Promise.all([
      journeyIds.length
        ? supabase.from("bags").select("*").in("journey_id", journeyIds)
        : Promise.resolve({ data: emptyBags, error: null }),
      journeyIds.length
        ? supabase.from("journey_items").select("*").in("journey_id", journeyIds)
        : Promise.resolve({ data: emptyItems, error: null }),
      journeyIds.length
        ? supabase.from("journey_categories").select("*").in("journey_id", journeyIds)
        : Promise.resolve({ data: emptyCats, error: null }),
      journeyIds.length
        ? supabase.from("shares").select("*").in("journey_id", journeyIds)
        : Promise.resolve({ data: emptyShares, error: null }),
    ]);

    if (bagsErr || itemsErr || catsErr || sharesErr) {
      return state;
    }

  const shares = (sharesData as DbShare[] | null) ?? [];
  const shareIds = shares.map((share) => share.id);
  const { data: membersData, error: membersErr } = shareIds.length
    ? await supabase.from("share_members").select("*").in("share_id", shareIds)
    : { data: [] as DbShareMember[], error: null };
  if (membersErr) {
    return state;
  }

  const cloudJourneys: Journey[] = journeys.map((journey) => ({
    id: journey.id,
    ownerId: journey.user_id,
    name: journey.name,
    location: journey.location,
    days: journey.days,
    purpose: journey.purpose ?? "",
    startDate: journey.start_date,
    endDate: journey.end_date,
    mode: journey.mode,
    createdAt: journey.created_at,
    updatedAt: journey.updated_at,
    ...(journey.itinerary?.days?.length ? { itinerary: journey.itinerary } : {}),
  }));

  // 保留示範帳旅程與尚未成功上雲的本機新旅程（kind="create"），防止網路中斷時被洗白
  const pendingCreateIds = listPendingCreateIds();
  const preservedJourneys = state.journeys.filter(
    (journey) =>
      isDemoUserId(journey.ownerId) ||
      (journey.ownerId === userId && pendingCreateIds.has(journey.id) && !cloudJourneyIdSet.has(journey.id)),
  );
  const preservedJourneyIds = new Set(preservedJourneys.map((journey) => journey.id));

  const pendingCatIds = new Set(
    state.journeyCategories
      .filter((row) => preservedJourneyIds.has(row.journeyId))
      .map((row) => row.categoryId),
  );
  const cloudCustomCategories: Category[] = ((customCatsData as DbCategory[] | null) ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    isSystem: false,
    userId: row.user_id,
    sortOrder: row.sort_order,
  }));
  const mergedCategories = mergeCategories(state.categories, cloudCustomCategories, pendingCatIds);

  const cloudUser: User = profile
    ? {
        id: profile.id as string,
        name: (profile.name as string) || "旅人",
        email: (profile.email as string) || "",
        points: Number(profile.points ?? 0),
        slotCapacity: Number(profile.slot_capacity ?? FREE_JOURNEY_LIMIT),
        demoPointsClaimed: Boolean(profile.demo_points_claimed),
      }
    : state.users.find((user) => user.id === userId) ?? {
        id: userId,
        name: "旅人",
        email: "",
        points: 0,
        slotCapacity: FREE_JOURNEY_LIMIT,
        demoPointsClaimed: false,
      };

  const users = state.users.some((user) => user.id === userId)
    ? state.users.map((user) => (user.id === userId ? cloudUser : user))
    : [...state.users, cloudUser];

  const fallbackCategory = mergedCategories[0]?.id ?? "";

  return {
    ...state,
    users,
    categories: mergedCategories,
    sessionUserId: userId,
    journeys: [...preservedJourneys, ...cloudJourneys],
    bags: [
      ...state.bags.filter((bag) => preservedJourneyIds.has(bag.journeyId)),
      ...((bagsData as DbBag[] | null) ?? []).map(
        (bag): Bag => {
          const prevLocal = state.bags.find((entry) => entry.id === bag.id);
          return {
            id: bag.id,
            journeyId: bag.journey_id,
            name: bag.name,
            type: bag.type,
            color: bag.color,
            sortOrder: bag.sort_order,
            sealed: bag.sealed,
            parentBagId: bag.parent_bag_id ?? prevLocal?.parentBagId ?? null,
            packedIntoParent:
              typeof bag.packed_into_parent === "boolean"
                ? bag.packed_into_parent
                : (prevLocal?.packedIntoParent ?? false),
          };
        },
      ),
    ],
    journeyItems: [
      ...state.journeyItems.filter((item) => preservedJourneyIds.has(item.journeyId)),
      ...((itemsData as DbJourneyItem[] | null) ?? []).map(
        (item): JourneyItem => {
          const decoded = decodeNoteWithQuantity(item.note);
          return {
            id: item.id,
            journeyId: item.journey_id,
            itemId: item.item_id,
            customName: item.custom_name,
            categoryId: item.category_id ?? fallbackCategory,
            bagId: item.bag_id ?? "",
            isChecked: item.is_checked,
            sortOrder: item.sort_order,
            tags: item.tags ?? [],
            note: decoded.note,
            quantity: decoded.quantity,
          };
        },
      ),
    ],
    journeyCategories: [
      ...state.journeyCategories.filter((row) => preservedJourneyIds.has(row.journeyId)),
      ...((catsData as DbJourneyCategory[] | null) ?? []).map(
        (row): JourneyCategory => ({
          journeyId: row.journey_id,
          categoryId: row.category_id,
          sortOrder: row.sort_order,
          collapseChecked: row.collapse_checked,
        }),
      ),
    ],
    shares: [
      ...state.shares.filter((share) => preservedJourneyIds.has(share.journeyId)),
      ...shares.map((share) => ({
        id: share.id,
        journeyId: share.journey_id,
        token: share.share_token,
        permission: share.permission,
        createdBy: share.created_by,
      })),
    ],
      shareMembers: ((membersData as DbShareMember[] | null) ?? []).map((member) => ({
        shareId: member.share_id,
        userId: member.user_id,
      })),
    };
  } catch {
    return state;
  }
}

/** 把本機新建的旅程送到雲端（create_journey RPC），回傳雲端 journey id。 */
export async function createJourneyOnCloud(
  state: AppState,
  journeyId: string,
): Promise<{ ok: true; cloudId: string } | { ok: false; reason: string }> {
  if (!isSupabaseConfigured() || (state.sessionUserId && isDemoUserId(state.sessionUserId))) {
    return { ok: true, cloudId: journeyId };
  }
  const journey = state.journeys.find((entry) => entry.id === journeyId);
  if (!journey) return { ok: false, reason: "找不到清單" };
  if (isDemoUserId(journey.ownerId)) return { ok: true, cloudId: journeyId };
  const bags = state.bags
    .filter((bag) => bag.journeyId === journeyId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const categories = state.journeyCategories
    .filter((row) => row.journeyId === journeyId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const items = state.journeyItems
    .filter((item) => item.journeyId === journeyId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const bagKeyById = new Map(bags.map((bag, index) => [bag.id, `bag-${index}`]));
  const catalogItems = state.items.length ? state.items : systemItems;

  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const buildArgs = () => ({
    p_name: journey.name,
    p_location: journey.location,
    p_days: journey.days,
    p_purpose: journey.purpose,
    p_start: journey.startDate,
    p_mode: journey.mode,
    p_bags: bags.map((bag, index) => ({
      key: `bag-${index}`,
      name: bag.name,
      type: bag.type,
      color: bag.color,
      sort_order: bag.sortOrder,
      parent_bag_key: bag.parentBagId ? (bagKeyById.get(bag.parentBagId) ?? null) : null,
    })),
    p_categories: categories.map((row) => {
      const category = state.categories.find((entry) => entry.id === row.categoryId);
      return {
        id: row.categoryId,
        name: category?.name ?? "分類",
        is_system: category?.isSystem ?? true,
        sort_order: row.sortOrder,
        collapse_checked: row.collapseChecked,
      };
    }),
    p_items: items.map((item, index) => {
      const catalogItem = item.itemId ? catalogItems.find((entry) => entry.id === item.itemId) : undefined;
      return {
        item_id: item.itemId,
        item_name: catalogItem?.name ?? item.customName ?? null,
        custom_name: item.customName,
        category_id: item.categoryId,
        bag_key: bagKeyById.get(item.bagId) ?? "bag-0",
        is_checked: Boolean(item.isChecked),
        sort_order: index,
        tags: item.tags,
        note: encodeNoteWithQuantity(item.note, item.quantity),
      };
    }),
    p_itinerary: journey.itinerary ?? null,
  });

  const { data, error } = await supabase.rpc("create_journey", buildArgs());
  if (error) {
    if (error.message.includes("invalid input value for enum bag_type")) {
      return { ok: false, reason: "雲端尚未支援此包款，請重新整理後再試" };
    }
    return { ok: false, reason: error.message };
  }
  if (typeof data !== "string" || !data) return { ok: false, reason: "雲端沒有回傳旅程 id" };
  return { ok: true, cloudId: data };
}

export async function deleteJourneyOnCloud(
  journeyId: string,
  sessionUserId?: string | null,
): Promise<{ ok: boolean; authError?: boolean; reason?: string }> {
  if (!isSupabaseConfigured() || journeyId.startsWith("demo-") || (sessionUserId && isDemoUserId(sessionUserId))) {
    return { ok: true };
  }
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { error } = await supabase.from("journeys").delete().eq("id", journeyId);
  if (error) {
    if (/permission denied|42501|not authenticated|jwt/i.test(error.message)) {
      return { ok: false, authError: true, reason: "登入狀態已失效，請重新登入後再試" };
    }
    return { ok: false, reason: "雲端刪除暫時失敗，請稍後再試" };
  }
  return { ok: true };
}

export async function pushJourneyBundle(
  state: AppState,
  journeyId: string,
): Promise<{
  ok: boolean;
  reason?: string;
  conflict?: boolean;
  notFound?: boolean;
  authError?: boolean;
  updatedAt?: string;
}> {
  if (!isSupabaseConfigured() || (state.sessionUserId && isDemoUserId(state.sessionUserId))) {
    return { ok: true };
  }
  const targetJourney = state.journeys.find((entry) => entry.id === journeyId);
  if (targetJourney && isDemoUserId(targetJourney.ownerId)) return { ok: true };
  const payload = journeyBundlePayload(state, journeyId);
  if (!payload) return { ok: false, notFound: true, reason: "這份清單已在其他分頁刪除" };

  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const args = {
    p_journey_id: journeyId,
    p_session_id: getSyncSessionId(),
    p_base_updated_at: payload.baseUpdatedAt,
    p_meta: payload.meta,
    p_bags: payload.bags,
    p_categories: payload.categories,
    p_items: payload.items,
  };

  let { data, error } = await supabase.rpc("upsert_journey_bundle", args);

  // 向下相容：私人清單不再長駐 Realtime 鎖，若線上尚未套用免鎖 SQL 導致回 edit lock required，自動按需補鎖一次再重送
  if (error && /edit lock required/i.test(error.message) && state.sessionUserId) {
    const share = state.shares.find((entry) => entry.journeyId === journeyId);
    const isPrivateOwn =
      targetJourney?.ownerId === state.sessionUserId && share?.permission !== "editable";
    if (isPrivateOwn) {
      const lock = await acquireEditLock(journeyId, state.sessionUserId);
      if (lock.ok) {
        ({ data, error } = await supabase.rpc("upsert_journey_bundle", args));
      }
    }
  }

  if (error) {
    if (/journey not found/i.test(error.message)) {
      return { ok: false, notFound: true, reason: "這份清單已在其他分頁刪除" };
    }
    if (/not authenticated|jwt|permission denied|42501|cannot edit/i.test(error.message)) {
      return { ok: false, authError: true, reason: "登入狀態已失效，請重新登入" };
    }
    if (error.message.includes("invalid input value for enum bag_type")) {
      return { ok: false, reason: "雲端尚未支援此包款，請重新整理後再試" };
    }
    return { ok: false, reason: error.message };
  }
  const result = data as { ok?: boolean; conflict?: boolean; updated_at?: string };
  if (result?.conflict) {
    return { ok: false, conflict: true, reason: "這份清單已在其他分頁更新，已載入最新狀態" };
  }
  if (!result?.ok) return { ok: false, reason: "上傳失敗" };
  return { ok: true, updatedAt: result.updated_at };
}

/** 逐項寫入單一物品的打勾狀態，避免整包覆寫造成跨分頁 lost-update。 */
export async function setJourneyItemCheckedOnCloud(
  itemId: string,
  isChecked: boolean,
): Promise<{
  ok: boolean;
  updatedAt?: string;
  notFound?: boolean;
  authError?: boolean;
  reason?: string;
}> {
  if (!isSupabaseConfigured()) return { ok: true };
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data, error } = await supabase.rpc("set_journey_item_checked", {
    p_item_id: itemId,
    p_is_checked: isChecked,
  });
  if (error) {
    if (/not authenticated|jwt/i.test(error.message)) {
      return { ok: false, authError: true, reason: "登入狀態已失效，請重新登入" };
    }
    return { ok: false, reason: error.message };
  }
  const result = data as { ok?: boolean; not_found?: boolean; updated_at?: string } | null;
  if (result?.not_found) {
    return { ok: false, notFound: true, reason: "這份清單已在其他分頁刪除" };
  }
  if (!result?.ok) {
    return { ok: false, reason: "同步打勾狀態失敗" };
  }
  return { ok: true, updatedAt: result.updated_at };
}

/** 確認瀏覽器確實持有有效的 Supabase 登入憑證，若過期先嘗試 refreshSession 自動續期。 */
async function ensureCloudSession(): Promise<
  { ok: true; supabase: Awaited<ReturnType<typeof import("@/lib/supabase/client")["createClient"]>> }
  | { ok: false; reason: string }
> {
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data: userRes } = await supabase.auth.getUser();
  if (userRes?.user) {
    return { ok: true, supabase };
  }
  const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
  if (!refreshErr && refreshed?.user) {
    return { ok: true, supabase };
  }
  return { ok: false, reason: "SESSION_EXPIRED" };
}

/** 透過雲端 RPC 建立或切換分享權限，回傳雲端真實 share_token。 */
export async function setSharePermissionOnCloud(
  journeyId: string,
  permission: SharePermission,
  sessionUserId?: string | null,
): Promise<{ ok: true; token: string } | { ok: false; reason: string }> {
  if (!isSupabaseConfigured() || !sessionUserId || isDemoUserId(sessionUserId)) {
    return { ok: false, reason: "local_only" };
  }
  const session = await ensureCloudSession();
  if (!session.ok) {
    return { ok: false, reason: "登入憑證已過期，請重新登入後再產生分享連結" };
  }
  const { data, error } = await session.supabase.rpc("set_share_permission", {
    p_journey_id: journeyId,
    p_permission: permission,
  });
  if (error) {
    if (/permission denied|42501|not authenticated|jwt/i.test(error.message)) {
      return { ok: false, reason: "登入憑證已過期，請重新登入後再產生分享連結" };
    }
    if (/only the owner can share/i.test(error.message)) {
      return { ok: false, reason: "這趟旅程尚未同步到雲端（或非建立者），請確認網路後再試" };
    }
    return { ok: false, reason: error.message };
  }
  if (typeof data !== "string" || !data) return { ok: false, reason: "雲端未回傳分享代碼" };
  return { ok: true, token: data };
}

/** 重設分享 token，舊連結立即失效。 */
export async function rotateShareTokenOnCloud(
  journeyId: string,
  sessionUserId?: string | null,
): Promise<{ ok: true; token: string } | { ok: false; reason: string }> {
  if (!isSupabaseConfigured() || !sessionUserId || isDemoUserId(sessionUserId)) {
    return { ok: false, reason: "local_only" };
  }
  const session = await ensureCloudSession();
  if (!session.ok) {
    return { ok: false, reason: "登入憑證已過期，請重新登入後再重設連結" };
  }
  const { data, error } = await session.supabase.rpc("rotate_share_token", {
    p_journey_id: journeyId,
  });
  if (error) {
    if (/permission denied|42501|not authenticated|jwt/i.test(error.message)) {
      return { ok: false, reason: "登入憑證已過期，請重新登入後再重設連結" };
    }
    return { ok: false, reason: error.message };
  }
  if (typeof data !== "string" || !data) return { ok: false, reason: "雲端未回傳新的分享代碼" };
  return { ok: true, token: data };
}

/** 停用分享連結，不影響團員已儲存的副本。 */
export async function disableShareOnCloud(
  journeyId: string,
  sessionUserId?: string | null,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isSupabaseConfigured() || !sessionUserId || isDemoUserId(sessionUserId)) {
    return { ok: false, reason: "local_only" };
  }
  const session = await ensureCloudSession();
  if (!session.ok) {
    return { ok: false, reason: "登入憑證已過期，請重新登入後再停用連結" };
  }
  const { error } = await session.supabase.rpc("disable_share", {
    p_journey_id: journeyId,
  });
  if (error) {
    if (/permission denied|42501|not authenticated|jwt/i.test(error.message)) {
      return { ok: false, reason: "登入憑證已過期，請重新登入後再停用連結" };
    }
    return { ok: false, reason: error.message };
  }
  return { ok: true };
}

/** 透過雲端 RPC 加入共編或檢視分享清單。 */
export async function openShareOnCloud(
  token: string,
  sessionUserId?: string | null,
): Promise<{ ok: true; journeyId: string; permission: SharePermission } | { ok: false; reason: string }> {
  if (!isSupabaseConfigured() || !sessionUserId || isDemoUserId(sessionUserId)) {
    return { ok: false, reason: "local_only" };
  }
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data, error } = await supabase.rpc("open_share", { p_token: token });
  if (error) return { ok: false, reason: error.message };
  const payload = data as { journey_id?: string; permission?: SharePermission } | null;
  if (!payload?.journey_id) return { ok: false, reason: "找不到分享清單" };
  return {
    ok: true,
    journeyId: payload.journey_id,
    permission: payload.permission === "editable" ? "editable" : "read_only",
  };
}

export async function flushOutbox(
  getState: () => AppState,
  onUploadCreate?: (localId: string) => Promise<string>,
): Promise<{ remaining: number }> {
  if (!isSupabaseConfigured() || typeof navigator === "undefined" || !navigator.onLine) {
    return { remaining: listOutbox().length };
  }
  for (const entry of listOutbox()) {
    if (entry.kind === "create") {
      if (onUploadCreate) {
        const resultId = await onUploadCreate(entry.journeyId);
        if (resultId !== entry.journeyId) {
          removeOutboxJourney(entry.journeyId);
        } else {
          bumpOutboxTries(entry.journeyId);
        }
      }
      continue;
    }
    const result = await pushJourneyBundle(getState(), entry.journeyId);
    if (result.ok || result.conflict) removeOutboxJourney(entry.journeyId);
    else bumpOutboxTries(entry.journeyId);
  }
  return { remaining: listOutbox().length };
}

export async function grantPointsOnCloud(amount: number): Promise<{ ok: boolean; points?: number; reason?: string }> {
  if (!isSupabaseConfigured()) return { ok: false, reason: "尚未設定雲端" };
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data, error } = await supabase.rpc("grant_points", { p_amount: amount });
  if (error) return { ok: false, reason: error.message };
  return { ok: true, points: Number(data) };
}

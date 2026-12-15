import { EDIT_LOCKS_KEY } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import {
  acquireLockInMap,
  holdsLock,
  releaseLockInMap,
  renewLockInMap,
  type AcquireLockResult,
  type EditLockRecord,
} from "@/lib/sync/lock-logic";
import { getSyncSessionId } from "@/lib/sync/session";
import { setSyncNotice } from "@/lib/sync/status";

function readLocalLocks(): Record<string, EditLockRecord> {
  try {
    const raw = localStorage.getItem(EDIT_LOCKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, EditLockRecord>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalLocks(locks: Record<string, EditLockRecord>): void {
  localStorage.setItem(EDIT_LOCKS_KEY, JSON.stringify(locks));
}

function isAuthPermissionError(message: string | undefined): boolean {
  if (!message) return false;
  return /permission denied|jwt|not authenticated|unauthorized|invalid claim/i.test(message);
}

/** 剛新建尚未上雲的臨時旅程 ID，雲端會回 cannot edit / journey not found，應降級本機鎖而非誤鎖唯讀 */
function isLocalOnlyJourneyError(message: string | undefined): boolean {
  if (!message) return false;
  return /cannot edit|journey not found/i.test(message);
}

/** 確認目前瀏覽器真的有有效的 Supabase authenticated session，避免以 anon 呼叫鎖函式而誤鎖唯讀。 */
async function getAuthenticatedSupabase(userId: string) {
  if (!isSupabaseConfigured() || !userId || userId.startsWith("demo-")) return null;
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) return null;
  return supabase;
}

function fallbackLocalAcquire(journeyId: string, userId: string, sessionId: string, warnExpired: boolean): AcquireLockResult {
  if (warnExpired && isSupabaseConfigured() && !userId.startsWith("demo-")) {
    setSyncNotice({ kind: "error", message: "雲端登入已過期，目前改為本機編輯（重新登入即可同步）" });
  }
  const { locks, result } = acquireLockInMap(readLocalLocks(), { journeyId, userId, sessionId });
  writeLocalLocks(locks);
  return result;
}

export async function acquireEditLock(journeyId: string, userId: string): Promise<AcquireLockResult> {
  const sessionId = getSyncSessionId();

  try {
    const supabase = await getAuthenticatedSupabase(userId);
    if (supabase) {
      const { data, error } = await supabase.rpc("acquire_edit_lock", {
        p_journey_id: journeyId,
        p_session_id: sessionId,
      });
      if (error) {
        if (isAuthPermissionError(error.message)) {
          return fallbackLocalAcquire(journeyId, userId, sessionId, true);
        }
        if (isLocalOnlyJourneyError(error.message)) {
          return fallbackLocalAcquire(journeyId, userId, sessionId, false);
        }
        return { ok: false, held: false, reason: error.message };
      }
      const payload = data as AcquireLockResult & { holder_user_id?: string };
      if (payload.ok) {
        return { ok: true, held: true, tookOver: Boolean((payload as { took_over?: boolean }).took_over) };
      }
      return {
        ok: false,
        held: false,
        holderUserId: payload.holder_user_id,
        reason: (payload as { reason?: string }).reason ?? "其他人正在編輯這份清單",
      };
    }
  } catch {
    return fallbackLocalAcquire(journeyId, userId, sessionId, true);
  }

  return fallbackLocalAcquire(journeyId, userId, sessionId, true);
}

export async function renewEditLock(journeyId: string, userId: string): Promise<AcquireLockResult> {
  const sessionId = getSyncSessionId();

  try {
    const supabase = await getAuthenticatedSupabase(userId);
    if (supabase) {
      const { data, error } = await supabase.rpc("renew_edit_lock", {
        p_journey_id: journeyId,
        p_session_id: sessionId,
      });
      if (error) {
        if (isAuthPermissionError(error.message) || isLocalOnlyJourneyError(error.message)) {
          const { locks, result } = renewLockInMap(readLocalLocks(), { journeyId, userId, sessionId });
          writeLocalLocks(locks);
          return result;
        }
        return { ok: false, held: false, reason: error.message };
      }
      const payload = data as AcquireLockResult;
      if (payload.ok) return { ok: true, held: true };
      return { ok: false, held: false, reason: (payload as { reason?: string }).reason ?? "沒有編輯鎖" };
    }
  } catch {
    const { locks, result } = renewLockInMap(readLocalLocks(), { journeyId, userId, sessionId });
    writeLocalLocks(locks);
    return result;
  }

  const { locks, result } = renewLockInMap(readLocalLocks(), { journeyId, userId, sessionId });
  writeLocalLocks(locks);
  return result;
}

export async function releaseEditLock(journeyId: string, userId: string): Promise<void> {
  const sessionId = getSyncSessionId();

  try {
    const supabase = await getAuthenticatedSupabase(userId);
    if (supabase) {
      await supabase.rpc("release_edit_lock", {
        p_journey_id: journeyId,
        p_session_id: sessionId,
      });
      return;
    }
  } catch {
    // ignore
  }

  writeLocalLocks(releaseLockInMap(readLocalLocks(), { journeyId, userId, sessionId }));
}

export function locallyHoldsEditLock(journeyId: string, userId: string): boolean {
  return holdsLock(readLocalLocks(), { journeyId, userId, sessionId: getSyncSessionId() });
}

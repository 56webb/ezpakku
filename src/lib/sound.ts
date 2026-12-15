/**
 * 打包打勾音效設定與播放模組（CC0 1.0 Kenney Interface Sounds）。
 * 設定存在本機 localStorage，並透過 useSyncExternalStore 讓首頁與清單頁即時同步。
 */

export type CheckSoundId = "chime" | "glass" | "tick";

export type CheckSoundPref = {
  enabled: boolean;
  soundId: CheckSoundId;
};

export type CheckSoundOption = {
  id: CheckSoundId;
  label: string;
  desc: string;
  src: string;
};

export const CHECK_SOUND_OPTIONS: readonly CheckSoundOption[] = [
  {
    id: "chime",
    label: "清脆叮咚",
    desc: "明亮雙音確認",
    src: "/sounds/chime.wav",
  },
  {
    id: "glass",
    label: "透亮玻璃",
    desc: "細緻清透輕敲",
    src: "/sounds/glass.wav",
  },
  {
    id: "tick",
    label: "俐落輕點",
    desc: "極短低調嗒聲",
    src: "/sounds/tick.wav",
  },
] as const;

const STORAGE_KEY = "ezpakku_check_sound_v1";
const DEFAULT_PREF: CheckSoundPref = { enabled: true, soundId: "chime" };

const listeners = new Set<() => void>();
let cachedPref: CheckSoundPref = DEFAULT_PREF;
let initialized = false;
const audioPool = new Map<CheckSoundId, HTMLAudioElement>();

function isValidSoundId(value: unknown): value is CheckSoundId {
  return value === "chime" || value === "glass" || value === "tick";
}

function readFromStorage(): CheckSoundPref {
  if (typeof window === "undefined") return DEFAULT_PREF;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREF;
    const parsed = JSON.parse(raw) as Partial<CheckSoundPref>;
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : true,
      soundId: isValidSoundId(parsed.soundId) ? parsed.soundId : "chime",
    };
  } catch {
    return DEFAULT_PREF;
  }
}

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  cachedPref = readFromStorage();
}

export function getCheckSoundPref(): CheckSoundPref {
  ensureInit();
  return cachedPref;
}

export function getServerCheckSoundPref(): CheckSoundPref {
  return DEFAULT_PREF;
}

export function subscribeCheckSoundPref(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      cachedPref = readFromStorage();
      listeners.forEach((fn) => fn());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => {
    listeners.delete(listener);
  };
}

export function updateCheckSoundPref(partial: Partial<CheckSoundPref>): CheckSoundPref {
  ensureInit();
  const next: CheckSoundPref = {
    enabled: partial.enabled ?? cachedPref.enabled,
    soundId: partial.soundId ?? cachedPref.soundId,
  };
  cachedPref = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 忽略無痕模式或儲存空間限制
    }
  }
  listeners.forEach((fn) => fn());
  return next;
}

function getAudioElement(soundId: CheckSoundId): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  let audio = audioPool.get(soundId);
  if (!audio) {
    const opt = CHECK_SOUND_OPTIONS.find((entry) => entry.id === soundId) ?? CHECK_SOUND_OPTIONS[0];
    audio = new Audio(opt.src);
    audio.preload = "auto";
    audioPool.set(soundId, audio);
  }
  return audio;
}

/**
 * 播放打勾音效。
 * - 若未指定 overrideId，會依目前設定決定是否播放；
 * - 若指定 overrideId（例如設定頁點選試聽），無論是否靜音都會播放該音效方便試聽。
 */
export function playCheckSound(overrideId?: CheckSoundId) {
  const pref = getCheckSoundPref();
  if (!overrideId && !pref.enabled) return;
  const targetId = overrideId ?? pref.soundId;
  const audio = getAudioElement(targetId);
  if (!audio) return;
  try {
    audio.currentTime = 0;
    audio.volume = 0.72;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // 瀏覽器自動播放限制或裝置靜音時靜默略過
      });
    }
  } catch {
    // 忽略測試環境（jsdom）無媒體實作的錯誤
  }
}

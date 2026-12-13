export type AppIconOption = {
  id: string;
  name: string;
  tagline: string;
  bg: string;
  cutout: string;
  icon180: string;
  icon512: string;
};

export const DEFAULT_APP_ICON_ID = "classic";

export const APP_ICONS: AppIconOption[] = [
  {
    id: "classic",
    name: "經典西裝",
    tagline: "品牌預設 · 商務日常",
    bg: "#E6F2EC",
    cutout: "/app-icons/classic-cutout.png",
    icon180: "/app-icons/classic-180.png",
    icon512: "/app-icons/classic-512.png",
  },
  {
    id: "aloha",
    name: "海島花襯衫",
    tagline: "熱帶度假 · 陽光沙灘",
    bg: "#E2F2F8",
    cutout: "/app-icons/aloha-cutout.png",
    icon180: "/app-icons/aloha-180.png",
    icon512: "/app-icons/aloha-512.png",
  },
  {
    id: "kimono",
    name: "櫻花和服",
    tagline: "日本旅遊 · 京都賞櫻",
    bg: "#F8EBF1",
    cutout: "/app-icons/kimono-cutout.png",
    icon180: "/app-icons/kimono-180.png",
    icon512: "/app-icons/kimono-512.png",
  },
  {
    id: "hanbok",
    name: "清雅韓服",
    tagline: "韓國自由行 · 首爾釜山",
    bg: "#FAEEE6",
    cutout: "/app-icons/hanbok-cutout.png",
    icon180: "/app-icons/hanbok-180.png",
    icon512: "/app-icons/hanbok-512.png",
  },
  {
    id: "captain",
    name: "機長制服",
    tagline: "起飛儀式感 · 環遊世界",
    bg: "#E6EEF7",
    cutout: "/app-icons/captain-cutout.png",
    icon180: "/app-icons/captain-180.png",
    icon512: "/app-icons/captain-512.png",
  },
  {
    id: "winter",
    name: "雪地羽絨",
    tagline: "冬季滑雪 · 北海道賞雪",
    bg: "#E2EFFA",
    cutout: "/app-icons/winter-cutout.png",
    icon180: "/app-icons/winter-180.png",
    icon512: "/app-icons/winter-512.png",
  },
  {
    id: "trench",
    name: "英倫風衣",
    tagline: "秋冬城市 · 歐洲賞楓",
    bg: "#F2EBE0",
    cutout: "/app-icons/trench-cutout.png",
    icon180: "/app-icons/trench-180.png",
    icon512: "/app-icons/trench-512.png",
  },
  {
    id: "outdoor",
    name: "山系工裝",
    tagline: "露營登山 · 戶外探險",
    bg: "#E9EFE5",
    cutout: "/app-icons/outdoor-cutout.png",
    icon180: "/app-icons/outdoor-180.png",
    icon512: "/app-icons/outdoor-512.png",
  },
  {
    id: "denim",
    name: "丹寧外套",
    tagline: "輕旅行 · 週末說走就走",
    bg: "#E8EFF8",
    cutout: "/app-icons/denim-cutout.png",
    icon180: "/app-icons/denim-180.png",
    icon512: "/app-icons/denim-512.png",
  },
];

export function getAppIcon(id: string | null | undefined): AppIconOption {
  return APP_ICONS.find((entry) => entry.id === id) ?? APP_ICONS[0];
}

const STORAGE_KEY = "ezpakku:app-icon";
const listeners = new Set<() => void>();

export function getStoredAppIconId(): string {
  if (typeof window === "undefined") return DEFAULT_APP_ICON_ID;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return getAppIcon(saved).id;
}

export function getServerAppIconId(): string {
  return DEFAULT_APP_ICON_ID;
}

export function setStoredAppIconId(id: string): void {
  if (typeof window === "undefined") return;
  const validId = getAppIcon(id).id;
  window.localStorage.setItem(STORAGE_KEY, validId);
  applyDocumentFavicon(validId);
  listeners.forEach((listener) => listener());
}

export function subscribeAppIcon(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") return () => listeners.delete(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** 同步更新目前分頁的 favicon，讓切換後立即有感。 */
export function applyDocumentFavicon(id: string): void {
  if (typeof document === "undefined") return;
  const icon = getAppIcon(id);
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][data-ezpakku-dynamic="1"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/png";
    link.dataset.ezpakkuDynamic = "1";
    document.head.appendChild(link);
  }
  link.href = icon.cutout;
}

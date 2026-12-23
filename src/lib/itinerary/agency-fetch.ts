import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type TravelAgencyEntry = {
  domain: string;
  name: string;
};

/** 台灣常見旅行社官網白名單（主網域與其子網域皆允許 https 讀取）。 */
export const TRAVEL_AGENCY_WHITELIST: readonly TravelAgencyEntry[] = [
  { domain: "liontravel.com", name: "雄獅旅遊" },
  { domain: "colatour.com.tw", name: "可樂旅遊" },
  { domain: "settour.com.tw", name: "東南旅遊" },
  { domain: "lifetour.com.tw", name: "五福旅遊" },
  { domain: "startravel.com.tw", name: "燦星旅遊" },
  { domain: "besttour.com.tw", name: "喜鴻假期" },
  { domain: "travel4u.com.tw", name: "山富旅遊" },
  { domain: "travel.com.tw", name: "鳳凰旅遊" },
  { domain: "eztravel.com.tw", name: "易遊網" },
  { domain: "ezfly.com", name: "易飛網" },
  { domain: "everfuntravel.com", name: "長汎假期" },
  { domain: "ftstour.com.tw", name: "良友旅行社" },
  { domain: "tahsintour.com.tw", name: "大興旅行社" },
  { domain: "bwt.com.tw", name: "百威旅遊" },
  { domain: "artisan.com.tw", name: "巨匠旅遊" },
  { domain: "sundaytour.com.tw", name: "晴天旅遊" },
  { domain: "galilee.com.tw", name: "加利利旅遊" },
  { domain: "makoto.com.tw", name: "誠翔運通" },
  { domain: "t1tour.com.tw", name: "太一國際" },
  { domain: "mitravel.com.tw", name: "華友旅行" },
  { domain: "4p.com.tw", name: "世邦旅遊" },
  { domain: "uplantravel.com", name: "旅天下" },
];

const MAX_BYTES = 1_048_576; // 1 MB
const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

export type AgencyUrlCheck =
  | { ok: true; url: URL; agency: TravelAgencyEntry }
  | { ok: false; reason: string };

/** 檢查網址是否為合法 https:// 且位於台灣旅行社白名單內。 */
export function validateAgencyUrl(rawUrl: string): AgencyUrlCheck {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: "請貼上旅行社行程網址" };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "網址格式不正確，請確認是否為完整的 https:// 網址" };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "僅允許 https:// 安全網址，請改貼文字或確認網址開頭" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "不支援含帳號密碼的網址" };
  }
  if (parsed.port && parsed.port !== "443") {
    return { ok: false, reason: "不支援非標準連接埠的網址" };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || isIP(host) !== 0) {
    return { ok: false, reason: "不支援本機或 IP 位址" };
  }

  const matched = TRAVEL_AGENCY_WHITELIST.find(
    (entry) => host === entry.domain || host.endsWith(`.${entry.domain}`),
  );
  if (!matched) {
    return {
      ok: false,
      reason: "目前網址功能僅開放台灣常見旅行社官網；其他來源請切換為「貼上行程文字」。",
    };
  }
  return { ok: true, url: parsed, agency: matched };
}

/** 判斷 IPv4 / IPv6 位址是否屬於私有、本機、保留或雲端 metadata 網段（SSRF 防護）。 */
export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  // IPv4-mapped IPv6（如 ::ffff:127.0.0.1）
  if (ip.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(ip.slice(7));
  }
  const version = isIP(ip);
  if (version === 4) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast & reserved
    return false;
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(ip)) return true; // link-local fe80::/10
    if (ip.startsWith("ff")) return true; // multicast
    return false;
  }
  return true;
}

async function assertPublicDns(hostname: string): Promise<boolean> {
  try {
    const records = await lookup(hostname, { all: true });
    if (!records || records.length === 0) return false;
    return records.every((rec) => !isPrivateOrReservedIp(rec.address));
  } catch {
    return false;
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    });
}

/** 去除腳本、樣式與導覽雜訊，抽出純文字正文（不保留 HTML）。 */
export function extractTextFromAgencyHtml(html: string): string {
  const withoutNoise = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|iframe|template|head)[^>]*>[\s\S]*?<\/\1>/gi, "\n")
    .replace(/<(nav|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, "\n");

  const withBreaks = withoutNoise
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|dt|dd)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeHtmlEntities(withBreaks);
  return decoded
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter((line) => line.length > 0)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type AgencyFetchResult =
  | {
      ok: true;
      text: string;
      finalUrl: string;
      agency: TravelAgencyEntry;
    }
  | {
      ok: false;
      reason: string;
      fallbackToText: boolean;
    };

/** 安全抓取白名單旅行社行程網頁並抽取純文字（防 SSRF、限重導向/逾時/大小）。 */
export async function fetchAgencyItineraryText(rawUrl: string): Promise<AgencyFetchResult> {
  const initialCheck = validateAgencyUrl(rawUrl);
  if (!initialCheck.ok) {
    return { ok: false, reason: initialCheck.reason, fallbackToText: true };
  }

  let currentUrl = initialCheck.url;
  let currentAgency = initialCheck.agency;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const dnsOk = await assertPublicDns(currentUrl.hostname);
    if (!dnsOk) {
      return {
        ok: false,
        reason: "目標網站解析異常或不在安全公開網段，請改複製行程文字貼上。",
        fallbackToText: true,
      };
    }

    let res: Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; EZpakkuBot/1.0; +https://ezpakku.vercel.app)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.5",
        },
      });
    } catch {
      return {
        ok: false,
        reason: "讀取旅行社網頁逾時或連線被拒，請直接複製頁面上的行程文字貼上。",
        fallbackToText: true,
      };
    }

    // 手動追蹤重新導向，並於每一跳重新驗證白名單與 SSRF
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        return {
          ok: false,
          reason: "旅行社網頁跳轉次數過多，請直接複製頁面上的行程文字貼上。",
          fallbackToText: true,
        };
      }
      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        return {
          ok: false,
          reason: "無法追蹤跳轉網址，請直接複製行程文字貼上。",
          fallbackToText: true,
        };
      }
      const nextCheck = validateAgencyUrl(nextUrl.toString());
      if (!nextCheck.ok) {
        return {
          ok: false,
          reason: "網址跳轉至非旅行社白名單網域，請直接複製行程文字貼上。",
          fallbackToText: true,
        };
      }
      currentUrl = nextCheck.url;
      currentAgency = nextCheck.agency;
      continue;
    }

    if (!res.ok) {
      return {
        ok: false,
        reason: `${currentAgency.name}網站目前阻擋自動讀取（HTTP ${res.status}），請直接複製頁面上的行程文字貼上。`,
        fallbackToText: true,
      };
    }

    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
      return {
        ok: false,
        reason: "此網址不是標準網頁內容，請直接複製行程文字貼上。",
        fallbackToText: true,
      };
    }

    // 限制回應體積 <= 1 MB
    const reader = res.body?.getReader();
    let html = "";
    if (reader) {
      const chunks: Uint8Array[] = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        received += value.byteLength;
        if (received > MAX_BYTES) {
          chunks.push(value.subarray(0, value.byteLength - (received - MAX_BYTES)));
          await reader.cancel().catch(() => undefined);
          break;
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(Math.min(received, MAX_BYTES));
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      html = new TextDecoder("utf-8", { fatal: false }).decode(merged);
    } else {
      html = (await res.text()).slice(0, MAX_BYTES);
    }

    const extracted = extractTextFromAgencyHtml(html);
    const looksLikeChallenge =
      /just a moment|cloudflare|enable javascript|captcha|驗證您是人類/i.test(extracted) &&
      extracted.length < 1500;
    const hasItinerarySignal = /(DAY\s*\d|第\s*\d+\s*天|早餐|住宿|飯店|行程)/i.test(extracted);

    if (extracted.length < 120 || looksLikeChallenge || !hasItinerarySignal) {
      return {
        ok: false,
        reason: `${currentAgency.name}此頁面採用動態載入或防讀取保護，無法直接抓到每日行程，請全選複製行程文字貼上。`,
        fallbackToText: true,
      };
    }

    return {
      ok: true,
      text: extracted.slice(0, 20_000),
      finalUrl: currentUrl.toString(),
      agency: currentAgency,
    };
  }

  return {
    ok: false,
    reason: "無法讀取該網頁，請直接複製行程文字貼上。",
    fallbackToText: true,
  };
}

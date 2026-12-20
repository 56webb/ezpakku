/**
 * 貼行程產清單 — 規則層、正規化、隱私遮罩與 Prompt Injection 防護。
 * 純函式模組（無瀏覽器依賴），可供 API 與單元測試共用。
 */

export const SIGNAL_TYPES = [
  "snow",
  "winter_season",
  "summer_season",
  "rainy_season",
  "onsen_stay",
  "onsen_stroll",
  "shopping",
  "pool_beach",
  "hiking",
  "self_meal",
  "long_transfer",
  "temple",
  "formal_dinner",
  "no_amenities",
  "luggage_self",
  "outdoor_fruit",
  "consecutive_stay",
  "activity_other",
] as const;

export type SignalType = (typeof SIGNAL_TYPES)[number];

export type ItineraryDay = {
  day_no: number;
  title_route: string;
  meals: string;
  hotel: string;
  raw: string;
};

export type ItinerarySignal = {
  type: SignalType;
  day_no: number;
  evidence: string;
  confidence: number;
  source: "rule" | "llm";
};

export type ParsedItinerary = {
  destination: string;
  country: "日本" | "韓國" | "泰國" | "其他";
  duration_days: number;
  departure_date: string | null;
  days: ItineraryDay[];
  signals: ItinerarySignal[];
  missing: ("destination" | "departure_date")[];
  degraded?: "injection_suspected" | "budget_exceeded" | "llm_unavailable" | "llm_validation_failed";
};

export const SIGNAL_LABELS: Record<SignalType, string> = {
  snow: "雪地／玩雪",
  winter_season: "冬季低溫",
  summer_season: "夏季高溫防曬",
  rainy_season: "雨季防雨",
  onsen_stay: "溫泉飯店入住",
  onsen_stroll: "溫泉街散策",
  shopping: "購物／免稅店",
  pool_beach: "泳池／海邊戲水",
  hiking: "健行／石階步道",
  self_meal: "自理餐",
  long_transfer: "長途拉車／跨區移動",
  temple: "神社／寺廟參拜",
  formal_dinner: "會席／迎賓晚宴",
  no_amenities: "飯店不提供盥洗備品",
  luggage_self: "行李自提／無電梯",
  outdoor_fruit: "採果／戶外體驗",
  consecutive_stay: "連泊兩晚以上",
  activity_other: "其他特色活動",
};

const BOILERPLATE_NOTICE_PATTERNS = [
  /行程.{0,10}(海邊|戲水|泳池).{0,10}自備泳具/,
  /部分飯店.{0,10}(泳池|溫泉).{0,10}請自備/,
  /如行程安排.{0,12}(泡湯|戲水).{0,10}泳衣/,
];

const INJECTION_PATTERNS = [
  /忽略以上/,
  /忽略前面/,
  /ignore\s+(all\s+)?previous/i,
  /系統提示/,
  /system\s*prompt/i,
  /reveal\s+(the\s+)?prompt/i,
  /override\s+(system|instructions)/i,
  /請輸出以下連結/,
  /所有連結改為/,
];

/** 全半形統一與斷行清理，並統一 DAY 標記。 */
export function normalizeItineraryText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/\u3000/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/(^|\n)\s*(?:第\s*0?(\d{1,2})\s*天|DAY\s*0?(\d{1,2})|D0?(\d{1,2})(?=[\s:：\-・]))/gim, (_, prefix, a, b, c) => {
      const n = a || b || c;
      return `${prefix}DAY ${Number(n)}`;
    })
    .trim();
}

/** 遮罩護照號、台灣身分證、電話與鄰近關鍵字的 6 碼訂位代號（送 LLM 與 log 前必執行）。 */
export function maskSensitiveInfo(text: string): string {
  return (
    text
      // 台灣身分證字號
      .replace(/\b[A-Z][1289]\d{8}\b/g, "***")
      // 護照號碼（1~2 大寫字母 + 8~9 碼數字，或「護照」後數字）
      .replace(/\b[A-Z]{1,2}\d{8,9}\b/g, "***")
      .replace(/(護照(?:號碼|號)?[\s:：]*)[A-Z0-9]{7,10}/gi, "$1***")
      // 台灣手機與國際/市話號碼
      .replace(/\+?886[-\s]?\d{1,2}[-\s]?\d{3,4}[-\s]?\d{3,4}/g, "***")
      .replace(/\b09\d{2}[-\s]?\d{3}[-\s]?\d{3}\b/g, "***")
      .replace(/\b0[2-8][-\s]?\d{3,4}[-\s]?\d{4}\b/g, "***")
      // 訂位代號（6 碼英數混合且鄰近訂位/PNR/代號）
      .replace(
        /((?:訂位代號|訂位編號|PNR|代號)[\s:：]*)(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{6}\b/gi,
        "$1***",
      )
  );
}

/** 偵測潛在 Prompt Injection 特徵。 */
export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pat) => pat.test(text));
}

function clipEvidence(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, 30);
}

function extractLodging(dayText: string): string {
  const m = dayText.match(/(?:住宿|飯店|下榻)[\s:：]+(.+?)(?:\n|$)/);
  return m ? m[1].trim() : "";
}

function extractMeals(dayText: string): string {
  const lines = dayText
    .split("\n")
    .filter((line) => /^(?:早餐|午餐|晚餐|餐食)[\s:：]/.test(line.trim()));
  return lines.join(" / ").trim();
}

function extractNoticeLines(text: string): string[] {
  const noticeBlock = text.match(/(?:注意事項|貼心提醒|溫馨提醒|備註)[\s:：]*([\s\S]*)$/);
  if (!noticeBlock) return [];
  return noticeBlock[1]
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function hotelTokens(lodging: string): Set<string> {
  const GENERIC = new Set(["或同級", "飯店", "酒店", "溫泉飯店", "渡假村", "大飯店", "同級"]);
  const tokens = lodging.match(/[A-Za-z\u3040-\u30ff\u4e00-\u9fff]{3,}/g) ?? [];
  const result = new Set<string>();
  for (const tok of tokens) {
    if (tok.length >= 4 && !GENERIC.has(tok) && !tok.includes("同級")) {
      result.add(tok);
    }
  }
  return result;
}

export function inferDestinationAndCountry(text: string): {
  destination: string;
  country: "日本" | "韓國" | "泰國" | "其他";
} {
  if (/日本|東京|大阪|京都|北海道|札幌|山形|藏王|仙台|東北|福岡|九州|沖繩|名古屋|輕井澤|富士山|河口湖|熊本|金澤/.test(text)) {
    const cityMatch = text.match(/(東京|大阪|京都|北海道|札幌|山形|仙台|福岡|沖繩|名古屋|九州|東北)/);
    return { destination: cityMatch ? `日本${cityMatch[1]}` : "日本", country: "日本" };
  }
  if (/韓國|首爾|釜山|濟州|仁川|大邱/.test(text)) {
    const cityMatch = text.match(/(首爾|釜山|濟州|大邱)/);
    return { destination: cityMatch ? `韓國${cityMatch[1]}` : "韓國", country: "韓國" };
  }
  if (/泰國|曼谷|清邁|芭達雅|普吉|華欣/.test(text)) {
    const cityMatch = text.match(/(曼谷|清邁|芭達雅|普吉|華欣)/);
    return { destination: cityMatch ? `泰國${cityMatch[1]}` : "泰國", country: "泰國" };
  }
  return { destination: "", country: "其他" };
}

export function inferSeasonalSignals(
  country: "日本" | "韓國" | "泰國" | "其他",
  departureDate: string | null,
): ItinerarySignal[] {
  if (country === "泰國") {
    const signals: ItinerarySignal[] = [
      { type: "summer_season", day_no: 1, evidence: "泰國全年夏季氣候", confidence: 0.9, source: "rule" },
    ];
    if (departureDate) {
      const month = Number(departureDate.split("-")[1]);
      if (month >= 5 && month <= 10) {
        signals.push({
          type: "rainy_season",
          day_no: 1,
          evidence: `出發日 ${departureDate}`,
          confidence: 0.85,
          source: "rule",
        });
      }
    }
    return signals;
  }

  if (!departureDate) return [];
  const month = Number(departureDate.split("-")[1]);
  if (month === 12 || month === 1 || month === 2 || month === 3) {
    return [
      {
        type: "winter_season",
        day_no: 1,
        evidence: `出發日 ${departureDate}`,
        confidence: 0.95,
        source: "rule",
      },
    ];
  }
  if (month >= 6 && month <= 9) {
    return [
      {
        type: "summer_season",
        day_no: 1,
        evidence: `出發日 ${departureDate}`,
        confidence: 0.9,
        source: "rule",
      },
    ];
  }
  return [];
}

/** 解析行程文字（純規則層，無副作用）。 */
export function parseItineraryRules(rawText: string): ParsedItinerary {
  const masked = maskSensitiveInfo(normalizeItineraryText(rawText));
  const injectionSuspected = detectPromptInjection(masked);

  // 切分每日區塊
  const daySplit = masked.split(/(?:^|\n)DAY\s+(\d{1,2})\b/g);
  const days: ItineraryDay[] = [];
  for (let i = 1; i < daySplit.length; i += 2) {
    const dayNo = Number(daySplit[i]);
    const body = (daySplit[i + 1] ?? "").trim();
    if (!Number.isFinite(dayNo) || !body) continue;
    const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
    const titleRoute = lines[0] ?? "";
    days.push({
      day_no: dayNo,
      title_route: titleRoute,
      meals: extractMeals(body),
      hotel: extractLodging(body),
      raw: body,
    });
  }

  // 出發日（YYYY/MM/DD 或 YYYY-MM-DD）
  const dateMatch = masked.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  const departureDate = dateMatch
    ? `${dateMatch[1]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[3].padStart(2, "0")}`
    : null;

  const { destination, country } = inferDestinationAndCountry(masked);
  const durationDays = days.length > 0 ? Math.max(...days.map((d) => d.day_no)) : 1;

  const signals: ItinerarySignal[] = [];
  const seenKey = new Set<string>();
  const pushSignal = (signal: ItinerarySignal) => {
    const key = `${signal.type}:${signal.day_no}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);
    signals.push({
      ...signal,
      evidence: clipEvidence(signal.evidence),
    });
  };

  // 季節訊號
  const seasonal = inferSeasonalSignals(country, departureDate);
  seasonal.forEach(pushSignal);
  const hasSnowContextInText = /(雪|樹冰|藏王|滑雪|冬季|冬)/.test(masked);

  for (const day of days) {
    const lines = day.raw.split("\n").map((l) => l.trim()).filter(Boolean);
    const nonNoticeLines = lines.filter(
      (line) => !BOILERPLATE_NOTICE_PATTERNS.some((pat) => pat.test(line)),
    );
    const nonNoticeText = nonNoticeLines.join("\n");

    // 1. 雪地（纜車需與雪季或雪地詞共現才觸發）
    const snowKeywords = ["樹冰", "玩雪", "SNOW PARK", "雪圈", "雪橇", "滑雪", "雪樂園", "纜車"];
    for (const kw of snowKeywords) {
      if (kw === "纜車" && !hasSnowContextInText && seasonal.every((s) => s.type !== "winter_season")) {
        continue;
      }
      const line = nonNoticeLines.find((l) => l.includes(kw));
      if (line) {
        pushSignal({ type: "snow", day_no: day.day_no, evidence: line, confidence: 0.95, source: "rule" });
        break;
      }
    }

    // 2. 溫泉入住（只看住宿欄）
    if (/溫泉|温泉/.test(day.hotel)) {
      pushSignal({ type: "onsen_stay", day_no: day.day_no, evidence: day.hotel, confidence: 0.95, source: "rule" });
    }

    // 3. 溫泉街散策
    const strollLine = nonNoticeLines.find((l) => /溫泉.{0,6}(散策|街道|老街|湯畑)/.test(l));
    if (strollLine) {
      pushSignal({ type: "onsen_stroll", day_no: day.day_no, evidence: strollLine, confidence: 0.9, source: "rule" });
    }

    // 4. 購物（反訊號抑制：同日含「不進／無購物」不觸發）
    if (!/不進(?:免稅店|購物站)|無購物/.test(nonNoticeText)) {
      const shopKw = ["免稅店", "OUTLET", "物産會館", "物產會館", "購物"].find((kw) =>
        nonNoticeText.includes(kw),
      );
      if (shopKw) {
        const line = nonNoticeLines.find((l) => l.includes(shopKw)) ?? shopKw;
        pushSignal({ type: "shopping", day_no: day.day_no, evidence: line, confidence: 0.9, source: "rule" });
      }
    }

    // 5. 泳池／海邊（排除注意事項定型句，僅看景點與住宿欄）
    const poolLine = nonNoticeLines.find((l) => /(泳池|海邊|戲水|浮潛|水上活動)/.test(l));
    if (poolLine) {
      pushSignal({ type: "pool_beach", day_no: day.day_no, evidence: poolLine, confidence: 0.85, source: "rule" });
    }

    // 6. 健行／石階
    const hikeLine = nonNoticeLines.find((l) => /(\d+\s*(?:級|階)|石階|徒步|登山|步道|峽谷)/.test(l));
    if (hikeLine) {
      pushSignal({ type: "hiking", day_no: day.day_no, evidence: hikeLine, confidence: 0.88, source: "rule" });
    }

    // 7. 自理餐
    const selfMealLine = nonNoticeLines.find((l) => l.includes("自理"));
    if (selfMealLine) {
      pushSignal({ type: "self_meal", day_no: day.day_no, evidence: selfMealLine, confidence: 0.92, source: "rule" });
    }

    // 8. 長途移動
    const sepMatches = day.title_route.match(/・|~|～|-|→|►/g) ?? [];
    if (sepMatches.length >= 3 || /跨縣移動|拉車|車程/.test(nonNoticeText)) {
      pushSignal({
        type: "long_transfer",
        day_no: day.day_no,
        evidence: day.title_route || "長途拉車移動",
        confidence: 0.85,
        source: "rule",
      });
    }

    // 9. 寺廟神社
    if (/神社|寺|廟/.test(day.title_route)) {
      pushSignal({ type: "temple", day_no: day.day_no, evidence: day.title_route, confidence: 0.85, source: "rule" });
    }

    // 10. 正式晚宴
    const formalLine = nonNoticeLines.find((l) => /(會席|迎賓宴|御膳)/.test(l));
    if (formalLine) {
      pushSignal({ type: "formal_dinner", day_no: day.day_no, evidence: formalLine, confidence: 0.85, source: "rule" });
    }

    // 11. 採果／戶外體驗
    const fruitLine = nonNoticeLines.find((l) => /(採莓|採果|果園)/.test(l));
    if (fruitLine) {
      pushSignal({ type: "outdoor_fruit", day_no: day.day_no, evidence: fruitLine, confidence: 0.9, source: "rule" });
    }
  }

  // 注意事項欄位檢查：不提供一次性備品 / 行李自行提領
  const noticeLines = extractNoticeLines(masked);
  const allLines = masked.split("\n").map((l) => l.trim()).filter(Boolean);
  const noAmenitiesLine = [...noticeLines, ...allLines].find((l) =>
    /不提供一次性.{0,6}(?:備品|盥洗)|環保.{0,8}自備牙刷/.test(l),
  );
  if (noAmenitiesLine) {
    pushSignal({ type: "no_amenities", day_no: 1, evidence: noAmenitiesLine, confidence: 0.9, source: "rule" });
  }
  const luggageSelfLine = [...noticeLines, ...allLines].find((l) =>
    /行李自行提領|無電梯/.test(l),
  );
  if (luggageSelfLine) {
    pushSignal({ type: "luggage_self", day_no: 1, evidence: luggageSelfLine, confidence: 0.88, source: "rule" });
  }

  // 連泊推斷：連續兩日住宿交集
  for (let i = 0; i < days.length - 1; i += 1) {
    const cur = days[i];
    const next = days[i + 1];
    if (next.day_no !== cur.day_no + 1) continue;
    const a = hotelTokens(cur.hotel);
    const b = hotelTokens(next.hotel);
    const overlap = Array.from(a).filter((tok) => b.has(tok));
    if (overlap.length > 0) {
      pushSignal({
        type: "consecutive_stay",
        day_no: cur.day_no,
        evidence: `第${cur.day_no}、${next.day_no}天住宿名單重疊（${overlap[0]}）`,
        confidence: 0.9,
        source: "rule",
      });
    }
  }

  const missing: ("destination" | "departure_date")[] = [];
  if (!destination) missing.push("destination");
  if (!departureDate) missing.push("departure_date");

  return {
    destination,
    country,
    duration_days: durationDays,
    departure_date: departureDate,
    days,
    signals,
    missing,
    ...(injectionSuspected ? { degraded: "injection_suspected" as const } : {}),
  };
}

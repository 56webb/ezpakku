import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { fetchAgencyItineraryText } from "@/lib/itinerary/agency-fetch";
import {
  maskSensitiveInfo,
  normalizeItineraryText,
  parseItineraryRules,
  type ParsedItinerary,
} from "@/lib/itinerary/itinerary-rules";
import { enrichItineraryWithLlm } from "@/lib/itinerary/llm-enrich";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const MAX_TEXT_LENGTH = 20_000;
const GUEST_HOURLY_LIMIT = 3;
const USER_DAILY_LIMIT = 20;
const DAILY_BUDGET_USD = 2.0;

// Supabase 無法連線時的記憶體備援限額
const memoryBuckets = new Map<string, { windowStartMs: number; count: number }>();

function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function stripRawDays(parsed: ParsedItinerary): ParsedItinerary {
  return {
    ...parsed,
    days: parsed.days.map((d) => ({
      day_no: d.day_no,
      title_route: d.title_route.slice(0, 140),
      meals: d.meals.slice(0, 140),
      hotel: d.hotel.slice(0, 100),
      raw: "",
    })),
  };
}

async function checkAndIncrementRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const now = Date.now();
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("itinerary_rate_limits")
      .select("window_start, request_count")
      .eq("bucket_key", bucketKey)
      .maybeSingle();

    const windowStartMs = data?.window_start ? new Date(data.window_start).getTime() : 0;
    const expired = !data || now - windowStartMs >= windowMs;
    const nextCount = expired ? 1 : Number(data.request_count ?? 0) + 1;

    if (!expired && nextCount > limit) {
      return { allowed: false, remaining: 0 };
    }

    await admin.from("itinerary_rate_limits").upsert(
      {
        bucket_key: bucketKey,
        window_start: expired ? new Date(now).toISOString() : data.window_start,
        request_count: nextCount,
      },
      { onConflict: "bucket_key" },
    );
    return { allowed: true, remaining: Math.max(0, limit - nextCount) };
  } catch {
    const existing = memoryBuckets.get(bucketKey);
    const expired = !existing || now - existing.windowStartMs >= windowMs;
    const nextCount = expired ? 1 : existing.count + 1;
    if (!expired && nextCount > limit) {
      return { allowed: false, remaining: 0 };
    }
    memoryBuckets.set(bucketKey, {
      windowStartMs: expired ? now : existing.windowStartMs,
      count: nextCount,
    });
    return { allowed: true, remaining: Math.max(0, limit - nextCount) };
  }
}

export async function POST(request: Request) {
  let body: { text?: unknown; url?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; url?: unknown };
  } catch {
    return NextResponse.json({ ok: false, reason: "請傳入正確的 JSON 格式" }, { status: 400 });
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  const rawTextInput = typeof body.text === "string" ? body.text.trim() : "";

  if (!rawUrl && !rawTextInput) {
    return NextResponse.json(
      { ok: false, reason: "請貼上旅行社行程網址或行程文字" },
      { status: 400 },
    );
  }
  if (!rawUrl && rawTextInput.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        reason: `行程文字超過 ${MAX_TEXT_LENGTH.toLocaleString()} 字元上限（目前 ${rawTextInput.length.toLocaleString()} 字），請分段貼上或刪除重複注意事項。`,
      },
      { status: 400 },
    );
  }

  // 取得登入使用者（若有）
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  } catch {
    userId = null;
  }

  const ip = getClientIp(request);
  const today = new Date().toISOString().slice(0, 10);
  const rateCheck = userId
    ? await checkAndIncrementRateLimit(`user:${userId}:${today}`, USER_DAILY_LIMIT, 24 * 60 * 60 * 1000)
    : await checkAndIncrementRateLimit(`ip:${ip}`, GUEST_HOURLY_LIMIT, 60 * 60 * 1000);

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        ok: false,
        reason: userId
          ? `今日解析次數已達上限（每日 ${USER_DAILY_LIMIT} 次），請明天再試。`
          : `未登入訪客每小時最多解析 ${GUEST_HOURLY_LIMIT} 次，登入後每日可使用 ${USER_DAILY_LIMIT} 次。`,
      },
      { status: 429 },
    );
  }

  // 若來源為網址：僅限台灣旅行社白名單安全抓取；失敗時回傳 fallbackToText 讓前端退回貼文字
  let trimmed = rawTextInput;
  let sourceUrl: string | null = null;
  let sourceAgency: string | null = null;

  if (rawUrl) {
    const fetched = await fetchAgencyItineraryText(rawUrl);
    if (!fetched.ok) {
      return NextResponse.json(
        {
          ok: false,
          reason: fetched.reason,
          fallbackToText: fetched.fallbackToText,
          remaining: rateCheck.remaining,
        },
        { status: 422 },
      );
    }
    trimmed = fetched.text;
    sourceUrl = fetched.finalUrl;
    sourceAgency = fetched.agency.name;
  }

  // 正規化＋隱私遮罩，並以 SHA-256 hash 去重（快取與 log 絕不存原文）
  const maskedNormalized = maskSensitiveInfo(normalizeItineraryText(trimmed));
  const textHash = createHash("sha256").update(maskedNormalized).digest("hex");

  try {
    const admin = createAdminClient();
    const { data: cached } = await admin
      .from("itinerary_parse_cache")
      .select("result")
      .eq("text_hash", textHash)
      .maybeSingle();

    if (cached?.result) {
      const { data: stat } = await admin
        .from("itinerary_daily_stats")
        .select("parse_count, cache_hit_count")
        .eq("stat_date", today)
        .maybeSingle();
      await admin.from("itinerary_daily_stats").upsert(
        {
          stat_date: today,
          parse_count: Number(stat?.parse_count ?? 0) + 1,
          cache_hit_count: Number(stat?.cache_hit_count ?? 0) + 1,
        },
        { onConflict: "stat_date" },
      );
      return NextResponse.json({
        ok: true,
        cached: true,
        remaining: rateCheck.remaining,
        sourceUrl,
        sourceAgency,
        parsed: stripRawDays(cached.result as ParsedItinerary),
      });
    }
  } catch {
    // 快取讀取失敗不阻斷解析
  }

  // 規則層解析
  const parsed = parseItineraryRules(trimmed);
  let costUsd = 0;

  if (parsed.degraded === "injection_suspected") {
    // 偵測到疑似 Prompt Injection：跳過 LLM，純規則安全回傳
  } else {
    // 檢查全站 LLM 日預算（US$2.00）
    let budgetExceeded = false;
    try {
      const admin = createAdminClient();
      const { data: stat } = await admin
        .from("itinerary_daily_stats")
        .select("estimated_cost_usd")
        .eq("stat_date", today)
        .maybeSingle();
      if (Number(stat?.estimated_cost_usd ?? 0) >= DAILY_BUDGET_USD) {
        budgetExceeded = true;
        parsed.degraded = "budget_exceeded";
      }
    } catch {
      // 略過統計失敗
    }

    if (!budgetExceeded) {
      const llmRes = await enrichItineraryWithLlm(parsed.days, maskedNormalized);
      costUsd = llmRes.costUsd;
      if (llmRes.failedValidation) {
        parsed.degraded = "llm_validation_failed";
      } else if (llmRes.signals.length > 0) {
        const seen = new Set(parsed.signals.map((s) => `${s.type}:${s.day_no}`));
        for (const sig of llmRes.signals) {
          const key = `${sig.type}:${sig.day_no}`;
          if (!seen.has(key)) {
            seen.add(key);
            parsed.signals.push(sig);
          }
        }
      }
    }
  }

  const sanitizedParsed = stripRawDays(parsed);

  // 寫入 hash 快取與監控統計（僅存 hash 與結構化結果，絕不存原文）
  try {
    const admin = createAdminClient();
    await admin.from("itinerary_parse_cache").upsert(
      {
        text_hash: textHash,
        result: sanitizedParsed,
        source: sanitizedParsed.degraded ? "rule" : "hybrid",
      },
      { onConflict: "text_hash" },
    );
    const { data: stat } = await admin
      .from("itinerary_daily_stats")
      .select("parse_count, degraded_count, injection_count, estimated_cost_usd")
      .eq("stat_date", today)
      .maybeSingle();
    await admin.from("itinerary_daily_stats").upsert(
      {
        stat_date: today,
        parse_count: Number(stat?.parse_count ?? 0) + 1,
        degraded_count: Number(stat?.degraded_count ?? 0) + (sanitizedParsed.degraded ? 1 : 0),
        injection_count:
          Number(stat?.injection_count ?? 0) +
          (sanitizedParsed.degraded === "injection_suspected" ? 1 : 0),
        estimated_cost_usd: Number(stat?.estimated_cost_usd ?? 0) + costUsd,
      },
      { onConflict: "stat_date" },
    );
  } catch {
    // 快取/統計寫入失敗不影響回應
  }

  console.info(
    `[itinerary-parse] mode=${rawUrl ? "url" : "text"} agency=${sourceAgency ?? "none"} hash=${textHash.slice(0, 12)} days=${sanitizedParsed.duration_days} signals=${sanitizedParsed.signals.length} degraded=${sanitizedParsed.degraded ?? "none"} cost=${costUsd.toFixed(6)}`,
  );

  return NextResponse.json({
    ok: true,
    cached: false,
    remaining: rateCheck.remaining,
    sourceUrl,
    sourceAgency,
    parsed: sanitizedParsed,
  });
}

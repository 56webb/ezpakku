"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  matchContextualGuides,
  matchDigitalCardGuide,
  matchEntryGuides,
  normalizeEsimUrl,
  type EsimRecommendation,
  type GuideMatchContext,
} from "@/lib/esim-recommendations";
import { trackGuideClick, type ClickSlot } from "@/lib/track-click";

let cachedRecommendations: EsimRecommendation[] | null = null;
let inflightPromise: Promise<EsimRecommendation[]> | null = null;

async function fetchPublicRecommendations(): Promise<EsimRecommendation[]> {
  if (cachedRecommendations !== null) return cachedRecommendations;
  if (!inflightPromise) {
    inflightPromise = fetch("/api/esim", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { recommendations: [] }))
      .then((data: { recommendations?: EsimRecommendation[] }) => {
        const list = Array.isArray(data.recommendations) ? data.recommendations : [];
        cachedRecommendations = list;
        return list;
      })
      .catch(() => [])
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}

/** 取得符合指定目的地、電壓、長途、季節與親子情境的全主題部落格攻略 */
export function useTravelGuides(ctx: GuideMatchContext, entryMax = 3) {
  const [all, setAll] = useState<EsimRecommendation[]>(() => cachedRecommendations ?? []);

  useEffect(() => {
    let active = true;
    fetchPublicRecommendations().then((list) => {
      if (active) setAll(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const travelTypesKey = (ctx.travelTypes ?? []).join(",");

  const guides = useMemo(
    () =>
      matchContextualGuides(
        {
          location: ctx.location,
          purpose: ctx.purpose,
          travelTypes: travelTypesKey ? travelTypesKey.split(",") : undefined,
          children: ctx.children,
        },
        all,
      ),
    [all, ctx.location, ctx.purpose, travelTypesKey, ctx.children],
  );

  const digitalGuide = useMemo(() => matchDigitalCardGuide(guides), [guides]);
  const entryGuides = useMemo(() => matchEntryGuides(guides, entryMax), [guides, entryMax]);

  return {
    guides,
    digitalGuide,
    entryGuides,
  };
}

function EsimActionLink({
  url,
  label,
  className,
  track,
}: {
  url: string;
  label: string;
  className: string;
  track?: { slot: ClickSlot; title: string; country?: string; topic?: string };
}) {
  const safeUrl = normalizeEsimUrl(url);
  if (!safeUrl) return null;
  const handleClick = () => {
    if (!track) return;
    trackGuideClick({
      slot: track.slot,
      targetUrl: safeUrl,
      label: track.title,
      country: track.country,
      topic: track.topic,
    });
  };
  if (safeUrl.startsWith("/")) {
    return (
      <Link href={safeUrl} onClick={handleClick} className={className}>
        {label}
      </Link>
    );
  }
  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      className={className}
    >
      {label}
    </a>
  );
}

function PromoCopyChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const trimmed = code.trim();
  if (!trimmed) return null;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (typeof navigator !== "undefined" && navigator.clipboard) {
          navigator.clipboard.writeText(trimmed).catch(() => undefined);
        }
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--accent)]/50 bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft)]/50"
      title="點一下複製折扣碼"
    >
      <span>碼：{trimmed}</span>
      <span className="text-[10px] font-bold opacity-80">{copied ? "已複製" : "複製"}</span>
    </button>
  );
}

/**
 * B 區｜放在清單頁「電子檔」卡片內的精簡單張行前攻略小卡（優先 eSIM／旅平險／交通卡）
 */
export function EsimSlimCard({
  recommendation,
  countryLabel,
}: {
  recommendation: EsimRecommendation | null;
  countryLabel?: string;
}) {
  if (!recommendation) return null;
  const safeUrl = normalizeEsimUrl(recommendation.blogUrl);
  if (!safeUrl) return null;

  return (
    <div
      data-testid="esim-slim-card"
      className="mt-3 rounded-xl border border-[#cfe3d9] bg-[var(--accent-soft)]/35 p-3"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {recommendation.badge ? (
              <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-extrabold text-white">
                {recommendation.badge}
              </span>
            ) : null}
            <p className="text-xs font-black text-[var(--ink)]">{recommendation.title}</p>
          </div>
          {recommendation.shortPitch || recommendation.detailPitch ? (
            <p className="mt-1 text-[11.5px] leading-4 text-[var(--ink-soft)]">
              {recommendation.shortPitch || recommendation.detailPitch}
            </p>
          ) : null}
          {recommendation.promoCode ? (
            <div className="mt-1.5">
              <PromoCopyChip code={recommendation.promoCode} />
            </div>
          ) : null}
        </div>
        <EsimActionLink
          url={safeUrl}
          label={recommendation.ctaLabel || "看實測攻略"}
          track={{
            slot: "area_b",
            title: recommendation.title,
            country: countryLabel || recommendation.scopeValue,
            topic: recommendation.topic,
          }}
          className="shrink-0 rounded-full bg-[var(--ink)] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:opacity-90"
        />
      </div>
    </div>
  );
}

/**
 * C 區｜放在「入境須知」抽屜內的完整攻略推薦區塊（最多 3 張不同主題）
 */
export function EsimDetailSection({
  recommendations,
  countryLabel,
}: {
  recommendations: EsimRecommendation[];
  countryLabel?: string;
}) {
  if (recommendations.length === 0) return null;

  return (
    <div
      data-testid="esim-detail-section"
      className="rounded-xl border border-[#cfe3d9] bg-[var(--accent-soft)]/30 p-3"
    >
      <p className="text-[11px] font-extrabold text-[var(--accent-strong)]">
        {countryLabel ? `${countryLabel} 出國裝備與行前攻略` : "出國裝備與行前攻略"}
      </p>
      <div className="mt-2 flex flex-col gap-2">
        {recommendations.map((rec) => {
          const safeUrl = normalizeEsimUrl(rec.blogUrl);
          if (!safeUrl) return null;
          return (
            <div
              key={rec.id}
              className="rounded-xl border border-[var(--line-soft)] bg-white p-3"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {rec.badge ? (
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                    {rec.badge}
                  </span>
                ) : null}
                <p className="text-xs font-black text-[var(--ink)]">{rec.title}</p>
              </div>
              {rec.detailPitch || rec.shortPitch ? (
                <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
                  {rec.detailPitch || rec.shortPitch}
                </p>
              ) : null}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>{rec.promoCode ? <PromoCopyChip code={rec.promoCode} /> : null}</div>
                <EsimActionLink
                  url={safeUrl}
                  label={`${rec.ctaLabel || "看實測攻略"} →`}
                  track={{
                    slot: "area_c",
                    title: rec.title,
                    country: countryLabel || rec.scopeValue,
                    topic: rec.topic,
                  }}
                  className="inline-flex items-center rounded-full bg-[var(--accent)] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:brightness-105"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

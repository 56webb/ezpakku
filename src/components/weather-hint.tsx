"use client";

import { useEffect, useRef, useState } from "react";
import type { ClimateChoice } from "@/lib/rules/generator";
import type { WeatherDay, WeatherResult } from "@/lib/weather";
import { IconChevronDown, WeatherIcon, type WeatherVisualKind } from "@/components/icons";

/** 預設先列這麼多天；超過可展開看完整列表。 */
export const WEATHER_PREVIEW_DAYS = 15;

type Props = {
  country?: string;
  city?: string;
  location?: string;
  startDate: string;
  days: string | number;
  compact?: boolean;
  onClimate?: (climate: ClimateChoice) => void;
};

function formatPrecipDetail(day: Pick<WeatherDay, "precip" | "precipChance">): string {
  const hasChance = day.precipChance != null && day.precipChance >= 40;
  if (day.precip === "snow") return hasChance ? `降雪 ${day.precipChance}%` : "下雪";
  if (day.precip === "mix") return hasChance ? `雨雪 ${day.precipChance}%` : "雨雪";
  if (day.precip === "rain") return hasChance ? `降雨 ${day.precipChance}%` : "下雨";
  if (hasChance) return `降雨 ${day.precipChance}%`;
  return "";
}

function dayVisualKind(day: Pick<WeatherDay, "tMax" | "tMin" | "precip" | "precipChance">): WeatherVisualKind {
  if (day.precip === "snow" || day.precip === "mix") return "snow";
  if (day.precip === "rain" || (day.precipChance != null && day.precipChance >= 55)) return "rain";
  const avg = (day.tMax + day.tMin) / 2;
  if (avg >= 22) return "sun";
  return "partly-cloudy";
}

function summaryVisualKind(weather: WeatherResult): WeatherVisualKind {
  if (weather.snowDays > 0) return "snow";
  if (weather.rainDays > 0) return "rain";
  if (weather.climate === "hot" || weather.climate === "warm") return "sun";
  return "partly-cloudy";
}

export function WeatherHint({
  country = "",
  city = "",
  location = "",
  startDate,
  days,
  compact = false,
  onClimate,
}: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [weather, setWeather] = useState<WeatherResult | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);
  const [shotHint, setShotHint] = useState("");
  const onClimateRef = useRef(onClimate);

  useEffect(() => {
    onClimateRef.current = onClimate;
  }, [onClimate]);

  useEffect(() => {
    const dayCount = Number(days);
    const hasPlace = Boolean(country.trim() || city.trim() || location.trim());
    const valid = hasPlace && /^\d{4}-\d{2}-\d{2}$/.test(startDate) && Number.isInteger(dayCount) && dayCount >= 1;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (!valid) {
        setStatus("idle");
        setWeather(null);
        setError("");
        setExpanded(false);
        setShotHint("");
        onClimateRef.current?.("auto");
        return;
      }
      setStatus("loading");
      setError("");
      setExpanded(false);
      setShotHint("");
      const params = new URLSearchParams({
        country: country.trim(),
        city: city.trim(),
        location: location.trim(),
        startDate,
        days: String(dayCount),
      });
      void fetch(`/api/weather?${params}`, { signal: controller.signal })
        .then(async (response) => {
          const data = (await response.json()) as { ok: boolean; weather?: WeatherResult; reason?: string };
          if (!data.ok || !data.weather) throw new Error(data.reason ?? "天氣查詢失敗");
          setWeather(data.weather);
          setStatus("ready");
          onClimateRef.current?.(data.weather.climate);
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted) return;
          setWeather(null);
          setStatus("error");
          setError(caught instanceof Error ? caught.message : "天氣查詢失敗");
          onClimateRef.current?.("auto");
        });
    }, valid ? 400 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [country, city, location, startDate, days]);

  if (status === "idle") return null;

  const totalDays = weather?.days.length ?? 0;
  const canCollapse = totalDays > WEATHER_PREVIEW_DAYS;
  const visibleDays = weather
    ? expanded || !canCollapse
      ? weather.days
      : weather.days.slice(0, WEATHER_PREVIEW_DAYS)
    : [];

  const tempRange = weather
    ? `${Math.round(Math.min(...weather.days.map((d) => d.tMin)))}–${Math.round(
        Math.max(...weather.days.map((d) => d.tMax)),
      )}°C`
    : "";

  const precipBrief = weather
    ? weather.snowDays > 0
      ? `${weather.snowDays} 天有雪`
      : weather.rainDays > 0
        ? `${weather.rainDays} 天有雨`
        : "偏乾晴朗"
    : "";

  const isHistorical = weather?.source === "historical";
  const historicalYear = isHistorical ? weather.days[0]?.date.slice(0, 4) ?? "" : "";
  const forecastAheadDays = weather?.forecastAvailableDaysBefore ?? 16;

  function renderDateLabel(isoDate: string) {
    if (!isHistorical) {
      return <span className="tabular font-semibold text-[var(--ink)]">{isoDate}</span>;
    }
    const year = isoDate.slice(0, 4);
    const rest = isoDate.slice(4);
    return (
      <span className="tabular font-semibold text-[var(--ink)]">
        <span className="font-extrabold text-[#c0392b]">{year}</span>
        {rest}
      </span>
    );
  }

  if (compact) {
    return (
      <div className="border-t border-[var(--line-soft)] pt-2.5" data-testid="weather-hint">
        {status === "loading" ? (
          <p className="text-xs font-medium text-[var(--ink-muted)]">正在載入當地天氣預報…</p>
        ) : null}
        {status === "error" ? (
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {error.includes("近 14 天") ? `此日期尚無天氣資料（${error}）` : `暫時無法載入天氣（${error}）`}
          </p>
        ) : null}
        {status === "ready" && weather ? (
          <div>
            <button
              type="button"
              onClick={() => setCompactOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-2 rounded-xl bg-[var(--paper)] px-2.5 py-2 text-left text-xs transition hover:bg-[var(--paper-subtle)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <WeatherIcon kind={summaryVisualKind(weather)} size={18} className="shrink-0" />
                <span className="truncate font-bold text-[var(--ink)]">
                  {weather.source === "forecast" ? (
                    "預報"
                  ) : (
                    <>
                      <span className="font-extrabold text-[#c0392b]">
                        {historicalYear ? `${historicalYear}年` : "去年"}
                      </span>
                      同期參考
                    </>
                  )}{" "}
                  · {tempRange} · {precipBrief}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[var(--accent)]">
                <span>{compactOpen ? "收合" : "明細"}</span>
                <IconChevronDown size={14} className={`transition ${compactOpen ? "rotate-180" : ""}`} />
              </span>
            </button>
            {compactOpen ? (
              <div className="mt-2 space-y-2 rounded-xl border border-[var(--line-soft)] bg-white p-2.5">
                {isHistorical ? (
                  <p className="rounded-lg border border-[#f3c6c0] bg-[#fef2f1] px-2.5 py-1.5 text-[11px] font-bold leading-4 text-[#c0392b]">
                    目前顯示的是 {historicalYear ? `${historicalYear} 年` : "去年"}同期歷史天氣，出發前{" "}
                    {forecastAheadDays} 天內才會變成氣象預報。
                  </p>
                ) : null}
                <p className="text-xs leading-5 text-[var(--ink-soft)]">{weather.summary}</p>
                <ul className="max-h-48 divide-y divide-[var(--line-soft)] overflow-y-auto text-xs">
                  {visibleDays.map((day) => {
                    const detail = formatPrecipDetail(day);
                    return (
                      <li
                        key={day.date}
                        className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.25fr)] items-center gap-2 py-1.5"
                      >
                        {renderDateLabel(day.date)}
                        <span className="flex justify-center">
                          <WeatherIcon kind={dayVisualKind(day)} size={22} />
                        </span>
                        <span className="tabular text-right font-bold text-[var(--ink-soft)]">
                          {Math.round(day.tMin)}–{Math.round(day.tMax)}°C
                          {detail ? <span className="ml-1.5 text-[var(--accent)]">{detail}</span> : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="wire-card flex flex-col gap-2.5" aria-live="polite" data-testid="weather-hint">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {status === "ready" && weather ? (
            <WeatherIcon kind={summaryVisualKind(weather)} size={22} />
          ) : null}
          <div>
            <p className="text-sm font-extrabold text-[var(--ink)]">
              當地天氣參考
              {status === "ready" && isHistorical && historicalYear ? (
                <span className="ml-1.5 text-xs font-extrabold text-[#c0392b]">
                  （{historicalYear}年同期）
                </span>
              ) : null}
            </p>
            {status === "ready" && weather ? (
              <p
                className={`text-[11px] font-semibold ${
                  isHistorical ? "text-[#c0392b]" : "text-[var(--ink-soft)]"
                }`}
              >
                {weather.source === "forecast"
                  ? "已依旅遊期間預報估算打包氣候"
                  : `出發前 ${forecastAheadDays} 天內才會變成當地氣象預報`}
              </p>
            ) : null}
          </div>
        </div>
        {status === "ready" && weather ? (
          <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--accent-strong)]">
            {tempRange}
          </span>
        ) : null}
      </div>

      {status === "loading" ? <p className="text-xs font-medium text-[var(--ink-soft)]">查詢當地天氣中…</p> : null}
      {status === "error" ? <p className="text-xs font-bold text-[var(--warn)]">{error}</p> : null}
      {status === "ready" && weather ? (
        <>
          {isHistorical ? (
            <div className="rounded-xl border border-[#f3c6c0] bg-[#fef2f1] px-3 py-2 text-xs font-bold leading-5 text-[#c0392b]">
              目前顯示的是 <span className="underline">{historicalYear ? `${historicalYear} 年` : "去年"}</span>
              同期歷史天氣，出發前 <strong>{forecastAheadDays} 天內</strong>才會變成即時氣象預報。
            </div>
          ) : null}
          <p className="text-xs leading-5 text-[var(--ink-soft)]">{weather.summary}</p>
          <p className="text-[11px] font-semibold text-[var(--ink-muted)]" data-testid="weather-day-limit">
            {canCollapse
              ? `共 ${totalDays} 天；畫面先列 ${WEATHER_PREVIEW_DAYS} 天，可展開看完整列表。`
              : `共 ${totalDays} 天每日溫度與降雨參考`}
          </p>
          <ul className="max-h-56 divide-y divide-[var(--line-soft)] overflow-y-auto rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-1 text-xs">
            {visibleDays.map((day) => {
              const detail = formatPrecipDetail(day);
              return (
                <li
                  key={day.date}
                  className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)] items-center gap-2 py-2"
                >
                  {renderDateLabel(day.date)}
                  <span className="flex justify-center">
                    <WeatherIcon kind={dayVisualKind(day)} size={24} />
                  </span>
                  <span className="tabular text-right font-bold text-[var(--ink-soft)]">
                    {Math.round(day.tMin)}～{Math.round(day.tMax)}°C
                    {detail ? <span className="ml-1.5 font-semibold text-[#3b82b8]">{detail}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>

          {canCollapse && !expanded ? (
            <button
              type="button"
              className="wire-btn !min-h-[38px] !text-xs"
              data-testid="weather-expand"
              onClick={() => setExpanded(true)}
            >
              展開看完整 {totalDays} 天
            </button>
          ) : null}
          {expanded ? (
            <div className="flex gap-2">
              <button
                type="button"
                className="wire-btn flex-1 !min-h-[38px] !text-xs"
                data-testid="weather-collapse"
                onClick={() => {
                  setExpanded(false);
                  setShotHint("");
                }}
              >
                收合為前 {WEATHER_PREVIEW_DAYS} 天
              </button>
              <button
                type="button"
                className="wire-btn wire-btn-soft flex-1 !min-h-[38px] !text-xs"
                data-testid="weather-screenshot-hint"
                onClick={() =>
                  setShotHint("展開後內容較長，建議截圖儲存，之後打包可以對照每日天氣。")
                }
              >
                提醒截圖
              </button>
            </div>
          ) : null}
          {shotHint ? (
            <p className="text-xs font-semibold leading-5 text-[var(--accent-strong)]" role="status">
              {shotHint}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

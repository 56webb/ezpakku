"use client";

import { useState } from "react";
import { EsimDetailSection, useTravelGuides } from "@/components/esim-recommend-cards";
import { IconAlert, IconCheck, IconChevronDown, IconChevronRight, IconPin } from "@/components/icons";
import { PowerPlugBadge } from "@/components/plug-badge";
import { BottomSheet } from "@/components/ui";
import { WeatherHint } from "@/components/weather-hint";
import { resolveCountryRequirement } from "@/lib/country-requirements";
import { addDays, isIsoDate, todayISO } from "@/lib/dates";
import {
  destinations,
  getDestinationById,
  inferCountryFromText,
  type DestinationCountry,
} from "@/lib/destinations";
import { RULE_COUNTRIES, TRAVEL_TYPES } from "@/lib/rules/generator";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  saveBasics: () => void;
  goBack?: () => void;
};

/** 熱門 11 都市直接呈現，其餘透過「其他國家」彈出式選單挑選 */
const FEATURED_CITIES: { country: string; city: string }[] = [
  { country: "日本", city: "東京" },
  { country: "日本", city: "大阪" },
  { country: "日本", city: "沖繩" },
  { country: "日本", city: "福岡" },
  { country: "日本", city: "北海道" },
  { country: "日本", city: "京都" },
  { country: "韓國", city: "首爾" },
  { country: "韓國", city: "釜山" },
  { country: "泰國", city: "曼谷" },
  { country: "香港", city: "香港" },
  { country: "新加坡", city: "新加坡" },
];

const COUNTRY_REGIONS: { label: string; ids: string[] }[] = [
  { label: "台灣國內", ids: ["tw"] },
  { label: "東南亞", ids: ["th", "vn", "sg", "my", "ph", "id"] },
  { label: "港澳與中國", ids: ["hk", "mo", "cn"] },
  { label: "歐洲", ids: ["fr", "gb", "it", "ch", "de", "es", "at", "cz", "nl", "be", "is"] },
  { label: "美加與紐澳", ids: ["us", "ca", "au", "nz", "gu"] },
  { label: "中東與其他", ids: ["ae", "tr", "eg"] },
];

export function StepBasics({ draft, patch, saveBasics }: Props) {
  const [countrySheetOpen, setCountrySheetOpen] = useState(false);
  const [pickedCountryId, setPickedCountryId] = useState<string | null>(null);
  const [entryNoticeOpen, setEntryNoticeOpen] = useState(false);

  const inferredCountry = inferCountryFromText(draft.city)?.name ?? draft.country.trim();
  const countryInfo = inferredCountry
    ? RULE_COUNTRIES.find(
        (entry) => entry.name === inferredCountry || entry.name.startsWith(inferredCountry),
      )
    : undefined;
  const countryReq = resolveCountryRequirement({
    country: inferredCountry,
    city: draft.city,
    location: draft.location,
  });
  const { entryGuides } = useTravelGuides(
    {
      location: countryReq?.country || inferredCountry || draft.city || draft.location,
      travelTypes: draft.travelTypes,
      children: Math.max(0, draft.children ?? 0),
    },
    3,
  );
  const adults = Math.max(1, draft.adults ?? 1);
  const children = Math.max(0, draft.children ?? 0);
  const isDriving = draft.travelTypes.includes("roadtrip");

  const pickedCountry: DestinationCountry | undefined = pickedCountryId
    ? getDestinationById(pickedCountryId) ?? destinations.find((c) => c.id === pickedCountryId)
    : undefined;

  const parsedDays = Number(draft.days);
  const validDays = Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 365;
  const formatWithWeekday = (iso: string) => {
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    const date = new Date(`${iso}T00:00:00`);
    const wd = Number.isNaN(date.getTime()) ? "" : `（${weekdays[date.getDay()]}）`;
    return `${iso.replaceAll("-", "/")}${wd}`;
  };
  const dateRangeSummary =
    isIsoDate(draft.startDate) && validDays
      ? `${formatWithWeekday(draft.startDate)} ～ ${formatWithWeekday(addDays(draft.startDate, parsedDays - 1))}，共 ${parsedDays} 天${parsedDays > 1 ? ` ${parsedDays - 1} 夜` : ""}`
      : "";

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        saveBasics();
      }}
    >
      {/* 目的地城市（日韓 6 城快捷 + 其他國家彈出式選單） */}
      <div className="wire-card flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <IconPin size={16} />
            </span>
            <p className="truncate text-sm font-black text-[var(--ink)]">
              {draft.city || "想去哪個城市？"}
            </p>
          </div>
          {countryInfo ? <PowerPlugBadge country={countryInfo} compact /> : null}
        </div>

        <label className="wire-field">
          目的地城市
          <input
            data-testid="field-city"
            placeholder="例：東京、大阪、首爾、曼谷、巴黎"
            value={draft.city}
            onChange={(event) => {
              const nextCity = event.target.value;
              const matched = inferCountryFromText(nextCity);
              patch({
                city: nextCity,
                country: matched ? matched.name : "",
                error: "",
              });
            }}
            required
          />
        </label>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="熱門城市快速選取">
          {FEATURED_CITIES.map((item) => {
            const active = draft.city.trim() === item.city;
            return (
              <button
                key={`${item.country}-${item.city}`}
                type="button"
                aria-pressed={active}
                className="destination-pick"
                onClick={() =>
                  patch({
                    country: item.country,
                    city: item.city,
                    location: item.city,
                    error: "",
                  })
                }
              >
                {item.city}
              </button>
            );
          })}
          <button
            type="button"
            data-testid="other-countries-btn"
            onClick={() => {
              setPickedCountryId(null);
              setCountrySheetOpen(true);
            }}
            className="destination-pick inline-flex items-center gap-1 !border-dashed !border-[var(--accent)]/60 !bg-[var(--accent-soft)]/50 !text-[var(--accent-strong)]"
          >
            <span>其他國家</span>
            <IconChevronDown size={13} />
          </button>
        </div>

        {countryReq ? (
          <button
            type="button"
            data-testid="entry-notice-btn"
            onClick={() => setEntryNoticeOpen(true)}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/55 px-3 py-2 text-left transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[var(--accent-strong)]">
                {countryReq.country} 入境須知
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--ink-soft)]">
                {countryReq.entrySummary}
              </p>
            </div>
            <IconChevronRight size={15} className="shrink-0 text-[var(--accent-strong)]" />
          </button>
        ) : null}
      </div>

      {/* 日期、天數與 10 種旅行情境（可複選） */}
      <div className="wire-card flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="wire-field">
            出發日
            <span className="relative block">
              <input
                data-testid="field-start"
                type="date"
                value={draft.startDate}
                onFocus={() => {
                  if (!draft.startDate) {
                    patch({ startDate: todayISO(), error: "" });
                  }
                }}
                onClick={() => {
                  if (!draft.startDate) {
                    patch({ startDate: todayISO(), error: "" });
                  }
                }}
                onChange={(event) => patch({ startDate: event.target.value, error: "" })}
                className={draft.startDate ? "" : "text-transparent"}
                required
              />
              {!draft.startDate ? (
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-[var(--ink-muted)]">
                  請選擇出發日
                </span>
              ) : null}
            </span>
          </label>
          <label className="wire-field">
            天數
            <input
              data-testid="field-days"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="7"
              value={draft.days}
              onChange={(event) => {
                const digitsOnly = event.target.value.replace(/\D/g, "").slice(0, 3);
                patch({ days: digitsOnly, error: "" });
              }}
              required
            />
          </label>
        </div>

        {dateRangeSummary ? (
          <p
            data-testid="date-range-summary"
            className="tabular rounded-xl bg-[var(--accent-soft)]/60 px-3 py-1.5 text-xs font-bold text-[var(--accent-strong)]"
          >
            {dateRangeSummary}
          </p>
        ) : null}

        {/* 同行人數（成人 / 小孩；決定護照與簽證等必帶份數及親子建議） */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-extrabold tracking-wide text-[var(--ink)]">
            同行人數（自動計算護照、機票與簽證份數）
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <span className="text-xs font-bold text-[var(--ink)]">成人</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="減少成人人數"
                  data-testid="adults-minus"
                  disabled={adults <= 1}
                  onClick={() => patch({ adults: Math.max(1, adults - 1) })}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] disabled:opacity-40"
                >
                  −
                </button>
                <span data-testid="adults-count" className="tabular min-w-[18px] text-center text-sm font-black text-[var(--ink)]">
                  {adults}
                </span>
                <button
                  type="button"
                  aria-label="增加成人人數"
                  data-testid="adults-plus"
                  disabled={adults >= 20}
                  onClick={() => patch({ adults: Math.min(20, adults + 1) })}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] disabled:opacity-40"
                >
                  ＋
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
              <span className="text-xs font-bold text-[var(--ink)]">小孩</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="減少小孩人數"
                  data-testid="children-minus"
                  disabled={children <= 0}
                  onClick={() => {
                    const nextChildren = Math.max(0, children - 1);
                    patch({
                      children: nextChildren,
                      hasInfant: nextChildren === 0 ? false : draft.hasInfant,
                    });
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] disabled:opacity-40"
                >
                  −
                </button>
                <span data-testid="children-count" className="tabular min-w-[18px] text-center text-sm font-black text-[var(--ink)]">
                  {children}
                </span>
                <button
                  type="button"
                  aria-label="增加小孩人數"
                  data-testid="children-plus"
                  disabled={children >= 20}
                  onClick={() => {
                    const nextChildren = Math.min(20, children + 1);
                    const nextTypes = draft.travelTypes.includes("kids")
                      ? draft.travelTypes
                      : [...draft.travelTypes, "kids" as const];
                    patch({ children: nextChildren, travelTypes: nextTypes });
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] disabled:opacity-40"
                >
                  ＋
                </button>
              </div>
            </div>
          </div>

          {children > 0 ? (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-xs">
              <span className="font-bold text-[var(--ink)]">含 3 歲以下嬰幼兒（推薦尿布、奶瓶等備品）</span>
              <input
                type="checkbox"
                data-testid="has-infant-toggle"
                checked={Boolean(draft.hasInfant)}
                onChange={(event) => patch({ hasInfant: event.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          ) : null}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-xs font-extrabold tracking-wide text-[var(--ink)]">
            旅行情境（可複選，系統會依此提醒必帶物品）
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {TRAVEL_TYPES.map((type) => {
              const pressed = draft.travelTypes.includes(type.id);
              return (
                <button
                  key={type.id}
                  type="button"
                  data-testid={`travel-type-${type.id}`}
                  aria-pressed={pressed}
                  onClick={() => {
                    const travelTypes = pressed
                      ? draft.travelTypes.filter((entry) => entry !== type.id)
                      : [...draft.travelTypes, type.id];
                    patch({ travelTypes, error: "" });
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    pressed
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#c2cdd3]"
                  }`}
                >
                  {pressed ? <IconCheck size={12} /> : null}
                  <span>{type.label}</span>
                </button>
              );
            })}
          </div>
          {isDriving && countryReq?.drivingRule === "not_recognized" ? (
            <p
              role="status"
              data-testid="driving-not-recognized-warn"
              className="mt-1 flex items-start gap-1.5 rounded-xl border border-[#f5c2b8] bg-[#fff5f2] px-3 py-2 text-xs font-bold leading-5 text-[#a63420]"
            >
              <IconAlert size={15} className="mt-0.5 shrink-0" />
              <span>{countryReq.drivingNote}</span>
            </p>
          ) : null}
        </fieldset>
      </div>

      <WeatherHint
        country={inferredCountry}
        city={draft.city}
        startDate={draft.startDate}
        days={draft.days}
        onClimate={(climate) => patch({ weatherClimate: climate })}
      />

      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          data-testid={draft.mode === "template" ? "generate-template" : undefined}
          className="wire-btn wire-btn-primary w-full"
        >
          {draft.mode === "template" ? "產生打包清單" : "下一步：配置包包"}
        </button>
      </div>

      {/* 其他國家彈出式選單 */}
      <BottomSheet
        open={countrySheetOpen}
        title={pickedCountry ? `選擇「${pickedCountry.name}」的城市` : "選擇其他國家"}
        onClose={() => {
          setCountrySheetOpen(false);
          setPickedCountryId(null);
        }}
      >
        {pickedCountry ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              className="self-start text-xs font-extrabold text-[var(--accent)] hover:underline"
              onClick={() => setPickedCountryId(null)}
            >
              ← 返回國家列表
            </button>
            <div className="flex flex-wrap gap-2">
              {pickedCountry.places.map((place) => {
                const shortCity = place.name.replace(/（.*）/, "");
                return (
                  <button
                    key={place.id}
                    type="button"
                    className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    onClick={() => {
                      patch({
                        country: pickedCountry.name,
                        city: shortCity,
                        location: shortCity,
                        error: "",
                      });
                      setCountrySheetOpen(false);
                      setPickedCountryId(null);
                    }}
                  >
                    {shortCity}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex max-h-[60vh] flex-col gap-3.5 overflow-y-auto pr-1">
            {COUNTRY_REGIONS.map((region) => {
              const items = region.ids
                .map((id) => getDestinationById(id))
                .filter((entry): entry is DestinationCountry => Boolean(entry));
              if (items.length === 0) return null;
              return (
                <div key={region.label} className="space-y-1.5">
                  <p className="text-[11px] font-extrabold tracking-wide text-[var(--ink-soft)]">
                    {region.label}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
                        onClick={() => setPickedCountryId(entry.id)}
                      >
                        {entry.id === "gu" ? "關島" : entry.name}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </BottomSheet>

      {/* 入境須知彈出式抽屜 */}
      <BottomSheet
        open={entryNoticeOpen && Boolean(countryReq)}
        title={countryReq ? `${countryReq.country} 入境須知` : "入境須知"}
        onClose={() => setEntryNoticeOpen(false)}
      >
        {countryReq ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] p-3">
              <p className="text-[11px] font-extrabold text-[var(--ink-soft)]">簽證與入境摘要</p>
              <p className="mt-1 text-xs font-semibold leading-5 text-[var(--ink)]">{countryReq.entrySummary}</p>
            </div>

            {countryReq.requiredDocs.length > 0 ? (
              <div className="rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/45 p-3">
                <p className="text-[11px] font-extrabold text-[var(--accent-strong)]">
                  系統將於步驟 4 自動帶入的必備文件
                </p>
                <ul className="mt-1.5 flex flex-col gap-1.5 text-xs">
                  {countryReq.requiredDocs.map((doc) => (
                    <li key={doc.name} className="leading-5 text-[var(--ink)]">
                      <span className="font-extrabold">{doc.name}</span>
                      <span className="ml-1.5 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                        {doc.target === "digital" ? "電子檔" : "隨身攜帶"}
                      </span>
                      <p className="text-[11px] text-[var(--ink-soft)]">{doc.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {countryReq.redLines.length > 0 ? (
              <div className="rounded-xl border border-[#f5c2b8] bg-[#fff5f2] p-3">
                <p className="text-[11px] font-extrabold text-[#a63420]">必看注意事項與紅線</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-5 text-[var(--ink)]">
                  {countryReq.redLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {countryReq.drivingNote ? (
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] p-3">
                <p className="text-[11px] font-extrabold text-[var(--ink-soft)]">當地自駕駕照規定</p>
                <p className="mt-1 text-xs leading-5 text-[var(--ink)]">{countryReq.drivingNote}</p>
              </div>
            ) : null}

            {/* C 區：入境須知抽屜內的各國裝備與行前實測攻略（最多 3 則不同主題） */}
            <EsimDetailSection recommendations={entryGuides} countryLabel={countryReq.country} />

            <p className="text-[11px] leading-5 text-[var(--ink-muted)]">
              ※ 以上以台灣護照短期觀光為基準整理，各國法規可能調整，出發前請以該國官方最新公告為準。
            </p>
          </div>
        ) : null}
      </BottomSheet>
    </form>
  );
}

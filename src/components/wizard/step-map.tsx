"use client";

import { useState } from "react";
import { DestinationMap } from "@/components/destination-map";
import { IconChevronDown, IconPin } from "@/components/icons";
import { ErrorText } from "@/components/ui";
import {
  getPopularCityShortcuts,
  getPopularCountries,
  matchDestinationCountry,
} from "@/lib/destinations";
import { RULE_COUNTRIES } from "@/lib/rules/generator";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  saveMap: () => void;
  goBack: () => void;
};

function powerSpecFor(countryName: string): string | null {
  const trimmed = countryName.trim();
  if (!trimmed) return null;
  const hit = RULE_COUNTRIES.find(
    (entry) => entry.name === trimmed || entry.name.startsWith(trimmed) || trimmed.includes(entry.name),
  );
  if (!hit) return null;
  return `${hit.voltage} · ${hit.plugs.join("/")} 插頭`;
}

export function StepMap({ draft, patch, saveMap, goBack }: Props) {
  const [manualOpen, setManualOpen] = useState(false);
  const powerSpec = powerSpecFor(draft.country);
  const cityOptions =
    matchDestinationCountry(draft.country)?.places.map((place) => ({
      country: draft.country.trim(),
      city: place.name,
      key: place.id,
    })) ??
    getPopularCityShortcuts().map((item) => ({
      country: item.country,
      city: item.city,
      key: `${item.country}-${item.city}`,
    }));

  return (
    <>
      <DestinationMap
        onPick={(country, city) => patch({ country, city, location: `${country} ${city}`, error: "" })}
      />

      {/* 精簡圓角白底抽屜（移除粗黑 inline 框，把超過 60% 視野還給地圖） */}
      <form
        className="map-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          saveMap();
        }}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--line)]" aria-hidden="true" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-[var(--accent)]">
              <IconPin size={17} />
            </span>
            <p className="truncate text-sm font-black text-[var(--ink)]">
              {draft.country && draft.city
                ? `${draft.country} · ${draft.city}`
                : draft.country
                  ? `${draft.country}（請選城市）`
                  : "點地圖圓點或下方快速選取"}
            </p>
          </div>
          {powerSpec ? (
            <span className="shrink-0 rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
              {powerSpec}
            </span>
          ) : null}
        </div>

        <ErrorText>{draft.error}</ErrorText>

        {/* 單行快速國家膠囊 */}
        <div className="destination-picks" role="group" aria-label="常去國家">
          {getPopularCountries().map((country) => (
            <button
              key={country.id}
              type="button"
              className="destination-pick"
              aria-pressed={draft.country === country.name}
              data-testid={`pick-country-${country.id}`}
              onClick={() =>
                patch({
                  country: country.name,
                  city: draft.country === country.name ? draft.city : "",
                  location:
                    draft.country === country.name && draft.city
                      ? `${country.name} ${draft.city}`
                      : country.name,
                  error: "",
                })
              }
            >
              {country.id === "gu" ? "關島" : country.name}
            </button>
          ))}
        </div>

        {/* 單行快速城市膠囊 */}
        <div className="destination-picks" role="group" aria-label="常去城市">
          {cityOptions.map((item) => (
            <button
              key={item.key}
              type="button"
              className="destination-pick"
              aria-pressed={draft.country === item.country && draft.city === item.city}
              data-testid={`pick-city-${item.key}`}
              onClick={() =>
                patch({
                  country: item.country,
                  city: item.city,
                  location: `${item.country} ${item.city}`,
                  error: "",
                })
              }
            >
              {item.city}
            </button>
          ))}
        </div>

        {/* 可展開的手動輸入列（預設收合不遮地圖） */}
        <button
          type="button"
          onClick={() => setManualOpen((open) => !open)}
          className="flex items-center justify-between text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)]"
        >
          <span>手動輸入其他國家或城市</span>
          <IconChevronDown size={15} className={`transition ${manualOpen ? "rotate-180" : ""}`} />
        </button>

        {manualOpen ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="wire-field">
              國家
              <input
                id="map-country"
                data-testid="field-country"
                value={draft.country}
                placeholder="例：日本"
                onChange={(event) => patch({ country: event.target.value })}
              />
            </label>
            <label className="wire-field">
              城市
              <input
                id="map-city"
                data-testid="field-city"
                value={draft.city}
                placeholder="例：東京"
                onChange={(event) => patch({ city: event.target.value })}
              />
            </label>
          </div>
        ) : null}

        <div className="flex gap-2 pt-0.5">
          <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
            上一步
          </button>
          <button type="submit" className="wire-btn wire-btn-primary flex-1">
            下一步：日期與天氣
          </button>
        </div>
      </form>
    </>
  );
}

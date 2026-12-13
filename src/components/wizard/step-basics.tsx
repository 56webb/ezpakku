"use client";

import { IconCheck, IconPin } from "@/components/icons";
import { PowerPlugBadge } from "@/components/plug-badge";
import { WeatherHint } from "@/components/weather-hint";
import { getPopularCityShortcuts, inferCountryFromText } from "@/lib/destinations";
import { RULE_COUNTRIES, TRAVEL_TYPES } from "@/lib/rules/generator";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  saveBasics: () => void;
  goBack: () => void;
};

export function StepBasics({ draft, patch, saveBasics, goBack }: Props) {
  const inferredCountry = inferCountryFromText(draft.city)?.name ?? draft.country.trim();
  const countryInfo = inferredCountry
    ? RULE_COUNTRIES.find(
        (entry) => entry.name === inferredCountry || entry.name.startsWith(inferredCountry),
      )
    : undefined;
  const shortcuts = getPopularCityShortcuts();

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        saveBasics();
      }}
    >
      {/* 目的地城市（直接輸入或點熱門城市膠囊，不再需要額外地圖頁） */}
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
            placeholder="例：東京、北海道、首爾、曼谷、台北"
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

        <div className="destination-picks" role="group" aria-label="熱門城市快速選取">
          {shortcuts.map((item) => {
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
        </div>
      </div>

      {/* 日期、天數與類型／目的 */}
      <div className="wire-card flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="wire-field">
            出發日
            <input
              data-testid="field-start"
              type="date"
              value={draft.startDate}
              onChange={(event) => patch({ startDate: event.target.value })}
              required
            />
          </label>
          <label className="wire-field">
            天數
            <input
              data-testid="field-days"
              inputMode="numeric"
              value={draft.days}
              onChange={(event) => patch({ days: event.target.value })}
              required
            />
          </label>
        </div>

        {draft.mode === "template" ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-extrabold tracking-wide text-[var(--ink)]">
              旅行類型（可複選）
            </legend>
            <div className="flex flex-wrap gap-2">
              {TRAVEL_TYPES.map((type) => {
                const pressed = draft.travelTypes.includes(type.id);
                return (
                  <button
                    key={type.id}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => {
                      const travelTypes = pressed
                        ? draft.travelTypes.filter((entry) => entry !== type.id)
                        : [...draft.travelTypes, type.id];
                      patch({ travelTypes, error: "" });
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                      pressed
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#c2cdd3]"
                    }`}
                  >
                    {pressed ? <IconCheck size={13} /> : null}
                    <span>{type.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <label className="wire-field">
            旅程目的（選填）
            <input
              data-testid="field-purpose"
              placeholder="例：賞楓、出差、親子自由行"
              value={draft.purpose}
              onChange={(event) => patch({ purpose: event.target.value })}
            />
          </label>
        )}
      </div>

      <WeatherHint
        country={inferredCountry}
        city={draft.city}
        startDate={draft.startDate}
        days={draft.days}
        onClimate={(climate) => patch({ weatherClimate: climate })}
      />

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button
          type="submit"
          data-testid={draft.mode === "template" ? "generate-template" : undefined}
          className="wire-btn wire-btn-primary flex-1"
        >
          {draft.mode === "template" ? "產生打包清單" : "下一步：配置包包"}
        </button>
      </div>
    </form>
  );
}

"use client";

import { IconCheck } from "@/components/icons";
import { LUGGAGE_PLANS, TRAVEL_TYPES } from "@/lib/rules/generator";
import { tripPresets, type TripPreset } from "@/lib/trip-presets";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  applyGenerated: () => void;
  applyPreset: (preset: TripPreset) => void;
  goBack: () => void;
};

export function StepPreset({ draft, patch, applyGenerated, applyPreset, goBack }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs leading-5 text-[var(--ink-soft)]">
        依目的地氣候、天數與旅行類型自動配置包包與物品，產生後仍可隨時微調。
      </p>

      <fieldset className="wire-card flex flex-col gap-2.5">
        <legend className="text-xs font-extrabold tracking-wide text-[var(--ink)]">旅行類型（可複選）</legend>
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

      <fieldset className="wire-card flex flex-col gap-2">
        <legend className="text-xs font-extrabold tracking-wide text-[var(--ink)]">行李方案</legend>
        {LUGGAGE_PLANS.map((plan) => {
          const active = draft.luggage === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              aria-pressed={active}
              onClick={() => patch({ luggage: plan.id, error: "" })}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left text-sm font-bold transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-white"
              }`}
            >
              <span>{plan.label}</span>
              {active ? <IconCheck size={16} /> : null}
            </button>
          );
        })}
      </fieldset>

      {tripPresets.length > 0 ? (
        <div className="wire-card flex flex-col gap-2">
          <p className="text-xs font-extrabold text-[var(--ink-soft)]">或選用既有預設行程</p>
          {tripPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="wire-btn !justify-between !text-left"
              onClick={() => applyPreset(preset)}
            >
              <span>
                <span className="block text-sm font-bold">{preset.name}</span>
                <span className="mt-0.5 block text-xs font-normal text-[var(--ink-soft)]">{preset.summary}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button
          type="button"
          data-testid="generate-template"
          className="wire-btn wire-btn-primary flex-1"
          onClick={applyGenerated}
        >
          自動產生行李配置
        </button>
      </div>
    </div>
  );
}

"use client";

import { IconBolt, IconCheck, IconSliders } from "@/components/icons";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  openSlotsAfter: number;
  lockMode: () => void;
};

export function StepMode({ draft, patch, openSlotsAfter, lockMode }: Props) {
  if (draft.modeLocked) {
    return (
      <div className="wire-card flex flex-col gap-3">
        <p className="text-sm font-bold text-[var(--ink)]">
          已選定「{draft.mode === "detail" ? "細節控" : "通用範本"}」模式
        </p>
        <p className="text-xs leading-5 text-[var(--ink-soft)]">已為這趟旅程套用這個模式，請繼續填寫後續資料。</p>
        <button
          type="button"
          className="wire-btn wire-btn-primary w-full"
          onClick={() => patch({ step: "basics", error: "" })}
        >
          繼續填寫旅程資料
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-1">
        <h2 className="text-base font-black text-[var(--ink)]">選擇你的打包節奏</h2>
        <p className="text-xs leading-5 text-[var(--ink-soft)]">
          挑一種最適合這次出發的方式，建立完成後還剩 {openSlotsAfter} 個空旅程欄位。
        </p>
      </div>

      {/* 通用範本 */}
      <button
        type="button"
        data-testid="mode-template"
        aria-pressed={draft.mode === "template"}
        onClick={() => patch({ mode: "template", error: "" })}
        className={`wire-card flex items-start gap-3 text-left transition ${
          draft.mode === "template"
            ? "!border-[var(--accent)] !bg-[var(--accent-soft)]/60"
            : "hover:border-[#c3cfd5]"
        }`}
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            draft.mode === "template"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--accent-soft)] text-[var(--accent)]"
          }`}
        >
          <IconBolt size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-[var(--ink)]">通用範本</span>
            <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-strong)]">
              約 1 分鐘 · 推薦
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
            依目的地氣候、天數與旅行類型自動生成包包與物品分袋，之後仍可自由增減。
          </p>
        </div>
        {draft.mode === "template" ? (
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white">
            <IconCheck size={12} />
          </span>
        ) : null}
      </button>

      {/* 細節控 */}
      <button
        type="button"
        data-testid="mode-detail"
        aria-pressed={draft.mode === "detail"}
        onClick={() => patch({ mode: "detail", error: "" })}
        className={`wire-card flex items-start gap-3 text-left transition ${
          draft.mode === "detail"
            ? "!border-[var(--accent)] !bg-[var(--accent-soft)]/60"
            : "hover:border-[#c3cfd5]"
        }`}
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            draft.mode === "detail"
              ? "bg-[var(--accent)] text-white"
              : "bg-[var(--paper-subtle)] text-[var(--ink)]"
          }`}
        >
          <IconSliders size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-black text-[var(--ink)]">細節控</span>
            <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
              約 10 分鐘
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">
            從零開始自由挑選 16 款包包與每一項裝備，精準掌控每個袋子的收納清單。
          </p>
        </div>
        {draft.mode === "detail" ? (
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white">
            <IconCheck size={12} />
          </span>
        ) : null}
      </button>

      <div className="pt-2">
        <button
          type="button"
          data-testid="mode-lock"
          disabled={!draft.mode}
          className="wire-btn wire-btn-primary w-full"
          onClick={lockMode}
        >
          確定使用這個模式
        </button>
        <p className="mt-2 text-center text-[11px] font-medium text-[var(--ink-muted)]">
          不確定怎麼選？多數旅人會從「通用範本」開始，產生後都能自由微調。
        </p>
      </div>
    </div>
  );
}

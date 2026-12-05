"use client";

import { IllustrationPackedDone } from "@/components/icons";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  finish: () => void;
  goBack: () => void;
};

export function StepName({ draft, patch, finish, goBack }: Props) {
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        finish();
      }}
    >
      <div className="wire-card flex flex-col items-center gap-2 py-5 text-center">
        <IllustrationPackedDone size={48} />
        <h2 className="text-base font-black text-[var(--ink)]">最後一步，為這趟旅程命名</h2>
        <p className="tabular text-xs font-semibold text-[var(--ink-soft)]">
          {draft.location || `${draft.country} ${draft.city}`} · {draft.days} 天 · {draft.bags.length} 個包包 ·{" "}
          {draft.selections.length} 件物品
        </p>
      </div>

      <div className="wire-card">
        <label className="wire-field">
          清單名稱
          <input
            data-testid="field-list-name"
            placeholder="例：東京賞楓 5 日遊"
            value={draft.name}
            onChange={(event) => patch({ name: event.target.value })}
            required
          />
        </label>
      </div>

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button type="submit" data-testid="finish-list" className="wire-btn wire-btn-primary flex-1">
          完成並開始打包
        </button>
      </div>
    </form>
  );
}

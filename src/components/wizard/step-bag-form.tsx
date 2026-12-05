"use client";

import { BagColorPicker, BagGlyph, bagLabel } from "@/components/ui";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";
import { BAG_TYPES } from "@/lib/constants";
import type { BagType } from "@/lib/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  saveBag: () => void;
};

export function StepBagForm({ draft, patch, saveBag }: Props) {
  return (
    <form
      className="wire-card flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        saveBag();
      }}
    >
      <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-soft)] px-4 py-3">
        <BagGlyph type={draft.bagType} color={draft.bagColor} size={46} />
        <div>
          <p className="text-sm font-bold text-[var(--ink)]">{draft.bagName || bagLabel(draft.bagType)}</p>
          <p className="text-xs text-[var(--ink-soft)]">{bagLabel(draft.bagType)}</p>
        </div>
      </div>

      <label className="wire-field">
        包包類型
        <select
          value={draft.bagType}
          onChange={(event) => {
            const bagType = event.target.value as BagType;
            patch({
              bagType,
              bagName: draft.editingBagId ? draft.bagName : bagLabel(bagType),
            });
          }}
        >
          {BAG_TYPES.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </select>
      </label>

      <label className="wire-field">
        名稱
        <input
          data-testid="field-bag-name"
          value={draft.bagName}
          onChange={(event) => patch({ bagName: event.target.value })}
          required
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-bold text-[var(--ink-soft)]">配色</span>
        <BagColorPicker value={draft.bagColor} onChange={(bagColor) => patch({ bagColor })} />
      </div>

      <div className="flex flex-col gap-2 pt-1">
        <button type="submit" data-testid="save-bag" className="wire-btn wire-btn-primary">
          儲存包包
        </button>
        <button type="button" className="wire-btn" onClick={() => patch({ step: "bags", error: "" })}>
          返回包包列表
        </button>
      </div>
    </form>
  );
}

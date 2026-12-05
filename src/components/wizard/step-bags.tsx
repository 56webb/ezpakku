"use client";

import { BagStudio } from "@/components/bag-studio";
import { IconTrash } from "@/components/icons";
import { BagColorPicker, bagLabel } from "@/components/ui";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  addWornBag: () => void;
  saveBag: () => void;
  requestRemoveBag: (localId: string) => void;
  goItems: () => void;
  goBack: () => void;
};

export function StepBags({
  draft,
  patch,
  addWornBag,
  saveBag,
  requestRemoveBag,
  goItems,
  goBack,
}: Props) {
  const locationSummary = [draft.location || `${draft.country} ${draft.city}`.trim(), draft.days ? `${draft.days} 天` : ""]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-3">
      <BagStudio
        bags={draft.bags}
        bagType={draft.bagType}
        bagColor={draft.bagColor}
        editingBagId={draft.editingBagId}
        locationSummary={locationSummary}
        onSelectType={(bagType) => patch({ bagType, bagName: bagLabel(bagType), error: "" })}
        onSelectColor={(bagColor) => patch({ bagColor, error: "" })}
        onAdd={addWornBag}
        onWear={(localId) => {
          const bag = draft.bags.find((entry) => entry.localId === localId);
          if (!bag) return;
          patch({
            editingBagId: draft.editingBagId === localId ? null : localId,
            bagName: bag.name,
            bagType: bag.type,
            bagColor: bag.color,
            error: "",
          });
        }}
      />

      {draft.editingBagId ? (
        <form
          className="wire-card flex flex-col gap-3 !border-[var(--accent)]"
          onSubmit={(event) => {
            event.preventDefault();
            saveBag();
          }}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold text-[var(--accent-strong)]">編輯選取的包包</p>
            <button
              type="button"
              className="text-xs font-bold text-[var(--ink-soft)]"
              onClick={() => patch({ editingBagId: null })}
            >
              收合
            </button>
          </div>
          <label className="wire-field">
            包包名稱
            <input
              data-testid="field-bag-name"
              value={draft.bagName}
              onChange={(event) => patch({ bagName: event.target.value })}
              required
            />
          </label>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[var(--ink-soft)]">更改配色</p>
            <BagColorPicker value={draft.bagColor} onChange={(bagColor) => patch({ bagColor })} />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="wire-btn wire-btn-danger"
              onClick={() => requestRemoveBag(draft.editingBagId!)}
            >
              <IconTrash size={15} />
              <span>移除</span>
            </button>
            <button type="submit" className="wire-btn wire-btn-primary flex-1">
              儲存變更
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button type="button" data-testid="to-items" className="wire-btn wire-btn-primary flex-1" onClick={goItems}>
          下一步：物品與分袋（{draft.bags.length} 包）
        </button>
      </div>
    </div>
  );
}

"use client";

import { BagStudio } from "@/components/bag-studio";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  requestRemoveBag: (localId: string) => void;
  goItems: () => void;
  goBack: () => void;
};

export function StepBags({
  draft,
  patch,
  requestRemoveBag,
  goItems,
  goBack,
}: Props) {
  const locationSummary = [
    draft.city || draft.location || draft.country,
    draft.days ? `${draft.days} 天` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-3">
      <BagStudio
        bags={draft.bags}
        editingBagId={draft.editingBagId}
        locationSummary={locationSummary}
        onAddBag={(bag) =>
          patch({
            bags: [
              ...draft.bags,
              {
                localId: crypto.randomUUID(),
                name: bag.name,
                type: bag.type,
                color: bag.color,
                parentBagLocalId: bag.parentBagLocalId,
              },
            ],
            digitalBagDismissed: bag.type === "digital_docs" ? false : draft.digitalBagDismissed,
            editingBagId: null,
            error: "",
          })
        }
        onSelectEdit={(localId) => patch({ editingBagId: localId, error: "" })}
        onUpdateBag={(localId, updated) =>
          patch({
            bags: draft.bags.map((entry) =>
              entry.localId === localId
                ? {
                    ...entry,
                    name: updated.name,
                    color: updated.color,
                    parentBagLocalId: updated.parentBagLocalId,
                  }
                : entry,
            ),
            editingBagId: null,
            error: "",
          })
        }
        onRequestRemoveBag={requestRemoveBag}
      />

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button
          type="button"
          data-testid="to-items"
          disabled={draft.bags.length === 0}
          className="wire-btn wire-btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-45"
          onClick={goItems}
        >
          下一步：物品與分袋（{draft.bags.length} 包）
        </button>
      </div>
    </div>
  );
}

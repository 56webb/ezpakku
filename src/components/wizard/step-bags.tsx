"use client";

import { useEffect, useState } from "react";
import { BagStudio, zoneOfBagType } from "@/components/bag-studio";
import { BottomSheet } from "@/components/ui";
import { BAG_COLORS } from "@/lib/constants";
import { isDomesticTaiwan } from "@/lib/country-requirements";
import { categoryIds, itemIds } from "@/lib/seed";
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
  const [carryonPromptOpen, setCarryonPromptOpen] = useState(false);
  const [pendingGoItems, setPendingGoItems] = useState(false);

  const physicalBags = draft.bags.filter((b) => b.type !== "digital_docs");
  const carryonBags = physicalBags.filter((b) => zoneOfBagType(b.type) !== "checked");
  const isInternational = !isDomesticTaiwan({
    country: draft.country,
    city: draft.city,
    location: draft.location,
  });

  useEffect(() => {
    if (!pendingGoItems) return;
    if (carryonBags.length > 0) {
      const timer = window.setTimeout(() => {
        setPendingGoItems(false);
        goItems();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [pendingGoItems, carryonBags.length, goItems]);

  const locationSummary = [
    draft.city || draft.location || draft.country,
    draft.days ? `${draft.days} 天` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  function handleNextClick() {
    if (physicalBags.length === 0) {
      patch({ error: "請至少加入 1 個實體包包（行李箱或隨身包）" });
      return;
    }
    if (isInternational && carryonBags.length === 0) {
      setCarryonPromptOpen(true);
      return;
    }
    goItems();
  }

  return (
    <div className="flex flex-col gap-3">
      <BagStudio
        bags={draft.bags}
        editingBagId={draft.editingBagId}
        locationSummary={locationSummary}
        onAddBag={(bag) => {
          const newBagLocalId = crypto.randomUUID();
          const nextSelections = bag.includeAirtag
            ? [
                ...draft.selections,
                {
                  localId: crypto.randomUUID(),
                  itemId: itemIds.airtag,
                  customName: null,
                  categoryId: categoryIds.electronics,
                  bagLocalId: newBagLocalId,
                  note: "CR2032 鈕扣電池可託運可隨身，出發前先確認電量",
                  tags: [],
                  quantity: 1,
                },
              ]
            : draft.selections;
          patch({
            bags: [
              ...draft.bags,
              {
                localId: newBagLocalId,
                name: bag.name,
                type: bag.type,
                color: bag.color,
                parentBagLocalId: bag.parentBagLocalId,
              },
            ],
            selections: nextSelections,
            digitalBagDismissed: bag.type === "digital_docs" ? false : draft.digitalBagDismissed,
            editingBagId: null,
            error: "",
          });
        }}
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
          disabled={physicalBags.length === 0}
          className="wire-btn wire-btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-45"
          onClick={handleNextClick}
        >
          {physicalBags.length === 0
            ? "請先加入至少 1 個實體包包"
            : `下一步：物品與分配（${draft.bags.length} 包）`}
        </button>
      </div>

      {/* 出國未選隨身小包提醒：避免護照與紙本簽證被放進託運行李箱 */}
      <BottomSheet
        open={carryonPromptOpen}
        title="還沒加入隨身小包喔"
        onClose={() => setCarryonPromptOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-6 text-[var(--ink-soft)]">
            出國必帶的<strong className="text-[var(--ink)]">護照正本、紙本簽證與行動電源</strong>都不能放入託運行李箱。要先幫你加一個「斜背包」專門放隨身證件嗎？
          </p>
          <div className="mt-1 flex flex-col gap-2">
            <button
              type="button"
              className="wire-btn wire-btn-primary w-full"
              onClick={() => {
                setCarryonPromptOpen(false);
                patch({
                  bags: [
                    ...draft.bags,
                    {
                      localId: crypto.randomUUID(),
                      name: "斜背包",
                      type: "sling",
                      color: BAG_COLORS[1],
                      parentBagLocalId: null,
                    },
                  ],
                  editingBagId: null,
                  error: "",
                });
                setPendingGoItems(true);
              }}
            >
              加入「斜背包」並繼續
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                className="wire-btn flex-1"
                onClick={() => setCarryonPromptOpen(false)}
              >
                返回自己選
              </button>
              <button
                type="button"
                className="wire-btn flex-1 text-[var(--ink-soft)]"
                onClick={() => {
                  setCarryonPromptOpen(false);
                  goItems();
                }}
              >
                先不用，直接繼續
              </button>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  clearDraft,
  getDraftServerSnapshot,
  getDraftSnapshot,
  subscribeDraft,
  writeDraft,
} from "@/lib/browser-state";
import { POINTS_PER_SLOT } from "@/lib/constants";
import { systemCategories } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { Category } from "@/lib/types";
import { IconChevronLeft, IconLock } from "@/components/icons";
import { PackingLoadingOverlay } from "@/components/packing-loading-overlay";
import { BottomNav, BottomSheet, ErrorText, Phone } from "@/components/ui";
import { saveBag } from "@/components/wizard/bag-actions";
import { emptyDraft, previousStep, stepTitle, type Draft, type Step } from "@/components/wizard/draft";
import {
  finish,
  goBack,
  lockMode,
  saveBasics,
} from "@/components/wizard/flow-actions";
import { addCategory } from "@/components/wizard/category-actions";
import { addCustom, goItems, toggleItem } from "@/components/wizard/item-actions";
import { StepBagForm } from "@/components/wizard/step-bag-form";
import { StepBags } from "@/components/wizard/step-bags";
import { StepBasics } from "@/components/wizard/step-basics";
import { StepItems } from "@/components/wizard/step-items";
import { StepMode } from "@/components/wizard/step-mode";
import { StepName } from "@/components/wizard/step-name";

function stepProgress(step: Step, mode: Draft["mode"]): { current: number; total: number } {
  const sequence: Step[] =
    mode === "template"
      ? ["basics"]
      : ["basics", "bags", "items", "name"];
  const normalized = step === "bag-form" ? "bags" : step;
  const idx = sequence.indexOf(normalized);
  return { current: idx >= 0 ? idx + 1 : 1, total: sequence.length };
}

const TEMPLATE_PRESETS: Record<string, { city: string; country: string; purpose?: string }> = {
  japan: { city: "東京", country: "日本" },
  tokyo: { city: "東京", country: "日本" },
  osaka: { city: "大阪", country: "日本" },
  korea: { city: "首爾", country: "韓國" },
  seoul: { city: "首爾", country: "韓國" },
  taiwan: { city: "台北", country: "台灣" },
  thailand: { city: "曼谷", country: "泰國" },
  bangkok: { city: "曼谷", country: "泰國" },
  europe: { city: "巴黎", country: "法國" },
  usa: { city: "紐約", country: "美國" },
};

export function WizardScreen() {
  const store = useStore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [blockError, setBlockError] = useState("");
  const [queryNotice, setQueryNotice] = useState("");
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [removingBagId, setRemovingBagId] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const appliedQueryKeyRef = useRef("");
  const storedDraft = useSyncExternalStore(subscribeDraft, getDraftSnapshot, getDraftServerSnapshot);
  const draft = useMemo(() => {
    const merged = { ...emptyDraft(), ...(storedDraft ?? {}) } as Draft;
    // 相容舊版暫存草稿：若停在已隱藏的 mode 或舊版 map／preset 步驟，自動導至 basics。
    const rawStep = merged.step as string;
    const step: Step =
      rawStep === "mode" || rawStep === "preset" || rawStep === "map" ? "basics" : merged.step;
    return { ...merged, step, mode: merged.mode ?? "detail", modeLocked: true };
  }, [storedDraft]);

  // 讀取 /new?template=...&days=... 深連結參數並套用至草稿
  useEffect(() => {
    const rawTpl = searchParams.get("template");
    const rawDays = searchParams.get("days");
    if (!rawTpl && !rawDays) return;
    const key = `${rawTpl ?? ""}|${rawDays ?? ""}`;
    if (appliedQueryKeyRef.current === key) return;
    appliedQueryKeyRef.current = key;

    const latest = { ...emptyDraft(), ...(getDraftSnapshot() ?? {}) } as Draft;
    const nextPatch: Partial<Draft> = {};
    const notices: string[] = [];

    if (rawTpl) {
      const preset = TEMPLATE_PRESETS[rawTpl.trim().toLowerCase()];
      if (preset) {
        nextPatch.city = preset.city;
        nextPatch.country = preset.country;
        nextPatch.location = preset.city;
      } else {
        notices.push(`找不到範本「${rawTpl}」，請直接輸入目的地`);
      }
    }

    if (rawDays !== null) {
      const parsed = Number(rawDays);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 365) {
        nextPatch.days = String(parsed);
      } else {
        const clamped = Number.isFinite(parsed)
          ? Math.max(1, Math.min(365, Math.round(parsed) || 7))
          : 7;
        nextPatch.days = String(clamped);
        notices.push(`天數須介於 1–365 天，已調整為 ${clamped} 天`);
      }
    }

    if (Object.keys(nextPatch).length > 0) {
      writeDraft({ ...latest, ...nextPatch });
    }
    if (notices.length > 0) {
      queueMicrotask(() => setQueryNotice(notices.join("；")));
    }
  }, [searchParams]);

  // 將精靈步驟寫入 browser history，按瀏覽器上一頁時退回上一步而非直接離開 /new
  const lastHistoryStepRef = useRef<Step | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (lastHistoryStepRef.current === null) {
      lastHistoryStepRef.current = draft.step;
      window.history.replaceState({ ...(window.history.state ?? {}), ezStep: draft.step }, "");
      return;
    }
    if (lastHistoryStepRef.current !== draft.step) {
      lastHistoryStepRef.current = draft.step;
      window.history.pushState({ ...(window.history.state ?? {}), ezStep: draft.step }, "");
    }
  }, [draft.step]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = (event: PopStateEvent) => {
      const targetStep = (event.state as { ezStep?: Step } | null)?.ezStep;
      if (!targetStep) return;
      lastHistoryStepRef.current = targetStep;
      const latest = { ...emptyDraft(), ...(getDraftSnapshot() ?? {}) } as Draft;
      if (latest.step !== targetStep) {
        writeDraft({ ...latest, step: targetStep, error: "" });
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const categories = useMemo(
    () =>
      draft.categoryOrder
        .map((id) => [...systemCategories, ...draft.customCategories].find((category) => category.id === id))
        .filter((category): category is Category => Boolean(category))
        .filter((category) => !draft.hiddenCategoryIds.includes(category.id)),
    [draft.categoryOrder, draft.customCategories, draft.hiddenCategoryIds],
  );

  if (!store.user || !store.quote) return null;
  if (!finishing && !store.quote.allowed) {
    return (
      <Phone
        header={
          <header className="pack-header">
            <h1 className="text-base font-black text-[var(--ink)]">旅程欄位已滿</h1>
          </header>
        }
        footer={<BottomNav />}
      >
        <main className="flex flex-col gap-3 p-5">
          <div className="wire-card flex flex-col items-center gap-3 py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <IconLock size={22} />
            </span>
            <h2 className="text-lg font-black text-[var(--ink)]">目前已達旅程欄位上限</h2>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              使用 {POINTS_PER_SLOT} 點可永久增加 1 個旅程欄位，之後刪掉清單也不會把欄位收回。
            </p>
            <button
              type="button"
              className="wire-btn wire-btn-primary w-full"
              onClick={() => {
                const result = store.buySlot();
                setBlockError(result.ok ? "" : result.reason);
              }}
            >
              用 {POINTS_PER_SLOT} 點永久加一格（目前 {store.user.points} 點）
            </button>
            {!store.user.demoPointsClaimed ? (
              <button
                type="button"
                data-testid="grant-points"
                className="wire-btn wire-btn-soft w-full !text-xs"
                onClick={store.grantDemoPoints}
              >
                領取體驗點數 +{POINTS_PER_SLOT} 點（限一次）
              </button>
            ) : null}
          </div>
          <ErrorText>{blockError}</ErrorText>
        </main>
      </Phone>
    );
  }

  function patch(partial: Partial<Draft>) {
    const latest = { ...emptyDraft(), ...(getDraftSnapshot() ?? {}) } as Draft;
    writeDraft({ ...latest, ...partial });
  }

  const flow = {
    draft,
    patch,
    categories,
    userId: store.user?.id,
    commit: store.commit,
    routerPush: (href: string) => router.push(href),
  };
  const bags = { draft, patch };
  const items = { draft, patch, categories, userId: store.user?.id };
  const prog = stepProgress(draft.step, draft.mode);
  const pct = Math.round((prog.current / prog.total) * 100);
  const canStepBack = Boolean(previousStep(draft));

  return (
    <Phone
      header={
        <header className="border-b border-[var(--line)] bg-white/95 px-4 pb-3 pt-2.5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            {canStepBack ? (
              <button
                type="button"
                className="icon-btn !h-8 !w-8 !rounded-full"
                aria-label="上一步"
                onClick={() => goBack(flow)}
              >
                <IconChevronLeft size={18} />
              </button>
            ) : (
              <Link
                href="/"
                className="icon-btn !h-8 !w-8 !rounded-full"
                aria-label="返回我的清單"
              >
                <IconChevronLeft size={18} />
              </Link>
            )}
            <div className="text-center">
              <h1 className="text-[15px] font-black text-[var(--ink)]">{stepTitle(draft.step)}</h1>
              {draft.modeLocked && draft.mode ? (
                <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  {draft.mode === "detail" ? "細節控模式" : "通用範本模式"}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              className="inline-flex min-h-[38px] items-center rounded-lg px-3 text-xs font-bold text-[var(--ink-soft)] hover:bg-[var(--paper-subtle)] hover:text-[var(--ink)]"
              onClick={() => setAbandonOpen(true)}
            >
              放棄
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2.5">
            <div className="progress-track flex-1" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <span className="tabular text-[11px] font-bold text-[var(--ink-soft)]">
              步驟 {prog.current} / {prog.total}
            </span>
          </div>
        </header>
      }
    >
      <main className="flex flex-col gap-3 p-4">
        <ErrorText>{draft.error}</ErrorText>
        {queryNotice ? (
          <p className="rounded-xl border border-[#e7d49e] bg-[#fffaf0] px-3 py-2 text-xs font-semibold text-[#8a5b00]">
            {queryNotice}
          </p>
        ) : null}
        {draft.step === "mode" && (
          <StepMode
            draft={draft}
            patch={patch}
            openSlotsAfter={Math.max(0, store.quote.openSlots - 1)}
            lockMode={() => lockMode(flow)}
          />
        )}
        {draft.step === "basics" && (
          <StepBasics
            draft={draft}
            patch={patch}
            saveBasics={() => saveBasics(flow)}
            goBack={() => goBack(flow)}
          />
        )}
        {draft.step === "bags" && (
          <StepBags
            draft={draft}
            patch={patch}
            requestRemoveBag={(localId) => {
              const targetBag = draft.bags.find((bag) => bag.localId === localId);
              const hasItems = draft.selections.some((selection) => selection.bagLocalId === localId);
              if (!hasItems) {
                patch({
                  bags: draft.bags
                    .filter((bag) => bag.localId !== localId)
                    .map((bag) =>
                      bag.parentBagLocalId === localId ? { ...bag, parentBagLocalId: null } : bag,
                    ),
                  digitalBagDismissed:
                    targetBag?.type === "digital_docs" ? true : draft.digitalBagDismissed,
                  editingBagId: draft.editingBagId === localId ? null : draft.editingBagId,
                  error: "",
                });
                return;
              }
              setRemovingBagId(localId);
            }}
            goItems={() => goItems(items)}
            goBack={() => goBack(flow)}
          />
        )}
        {draft.step === "bag-form" && (
          <StepBagForm draft={draft} patch={patch} saveBag={() => saveBag(bags)} />
        )}
        {draft.step === "items" && (
          <StepItems
            draft={draft}
            patch={patch}
            categories={categories}
            toggleItem={(itemId, targetBagLocalId) => toggleItem(items, itemId, targetBagLocalId)}
            addCategory={() => addCategory(items)}
            addCustom={(targetBagLocalId) => addCustom(items, targetBagLocalId)}
            goBack={() => goBack(flow)}
          />
        )}
        {draft.step === "name" && (
          <StepName
            draft={draft}
            patch={patch}
            submitting={finishing}
            finish={() => {
              if (finishing) return;
              setFinishing(true);
              // 先讓毛玻璃讀取動畫穩定畫出，再執行建檔與跳轉，消除畫面卡頓感。
              window.setTimeout(() => {
                const ok = finish(flow);
                if (!ok) setFinishing(false);
              }, 380);
            }}
            goBack={() => goBack(flow)}
          />
        )}
      </main>

      {/* 放棄確認抽屜（取代 window.confirm） */}
      <BottomSheet open={abandonOpen} title="放棄這份草稿？" onClose={() => setAbandonOpen(false)}>
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          尚未完成建立的旅程草稿將會清除，不會佔用旅程欄位。
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="wire-btn flex-1" onClick={() => setAbandonOpen(false)}>
            繼續編輯
          </button>
          <button
            type="button"
            className="wire-btn wire-btn-danger flex-1"
            onClick={() => {
              clearDraft();
              setAbandonOpen(false);
              router.push("/");
            }}
          >
            確定放棄
          </button>
        </div>
      </BottomSheet>

      {/* 移除包包確認抽屜（取代 window.confirm） */}
      <BottomSheet
        open={Boolean(removingBagId)}
        title="移除這個包包？"
        onClose={() => setRemovingBagId(null)}
      >
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          移除後，原本分配進這個包包的已選物品會一併取消勾選。
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="wire-btn flex-1" onClick={() => setRemovingBagId(null)}>
            取消
          </button>
          <button
            type="button"
            className="wire-btn wire-btn-danger flex-1"
            onClick={() => {
              if (!removingBagId) return;
              const targetBag = draft.bags.find((bag) => bag.localId === removingBagId);
              patch({
                bags: draft.bags
                  .filter((bag) => bag.localId !== removingBagId)
                  .map((bag) =>
                    bag.parentBagLocalId === removingBagId ? { ...bag, parentBagLocalId: null } : bag,
                  ),
                selections: draft.selections.filter((selection) => selection.bagLocalId !== removingBagId),
                digitalBagDismissed:
                  targetBag?.type === "digital_docs" ? true : draft.digitalBagDismissed,
                editingBagId: draft.editingBagId === removingBagId ? null : draft.editingBagId,
              });
              setRemovingBagId(null);
            }}
          >
            確定移除
          </button>
        </div>
      </BottomSheet>
      <PackingLoadingOverlay
        open={finishing}
        title="正在整理你的打包清單"
        subtitle={
          draft.name.trim()
            ? `正在準備「${draft.name.trim()}」，馬上開始打包…`
            : "把包包與物品排整齊，馬上就好…"
        }
      />
    </Phone>
  );
}

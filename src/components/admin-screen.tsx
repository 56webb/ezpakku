"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AffiliatesPanel } from "@/components/admin/affiliates-panel";
import { BagTypesPanel } from "@/components/admin/bag-types-panel";
import { BlogPanel } from "@/components/admin/blog-panel";
import { EsimPanel } from "@/components/admin/esim-panel";
import { ItemsPanel } from "@/components/admin/items-panel";
import { OverviewPanel } from "@/components/admin/overview-panel";
import { PresetsPanel } from "@/components/admin/presets-panel";
import { PreviewPanel } from "@/components/admin/preview-panel";
import { RulesPanel } from "@/components/admin/rules-panel";
import { BrandLockup } from "@/components/brand-logo";
import { IconCheck, IconChevronLeft, IconShare } from "@/components/icons";
import { BottomSheet, Phone } from "@/components/ui";
import { useCatalog, useCatalogActions } from "@/hooks/use-catalog";
import { useStore } from "@/lib/store";
import {
  fetchAdminCloudCatalog,
  publishCloudCatalog,
  type CloudCatalogMeta,
} from "@/lib/catalog/cloud";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Tab = "overview" | "items" | "affiliates" | "esim" | "blog" | "bagTypes" | "presets" | "rules" | "preview";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "營運總覽" },
  { id: "items", label: "物品庫" },
  { id: "affiliates", label: "導購連結" },
  { id: "esim", label: "各國攻略推薦" },
  { id: "blog", label: "部落格文章" },
  { id: "bagTypes", label: "箱包款式" },
  { id: "rules", label: "出現規則" },
  { id: "presets", label: "箱子組合" },
  { id: "preview", label: "清單預覽" },
];

function formatTimestamp(iso: string | null): string {
  if (!iso) return "尚未發布";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("zh-TW", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function AdminScreen() {
  const store = useStore();
  const catalog = useCatalog();
  const actions = useCatalogActions();
  const [tab, setTab] = useState<Tab>("overview");
  const [quickAddName, setQuickAddName] = useState<string>("");
  const [quickAddGuideCountry, setQuickAddGuideCountry] = useState<string>("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const cloudReady = isSupabaseConfigured();
  const [cloudMeta, setCloudMeta] = useState<CloudCatalogMeta | null>(null);
  const [cloudChecked, setCloudChecked] = useState(!cloudReady);
  const [pulling, setPulling] = useState(false);
  const [pullOpen, setPullOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [releaseNotes, setReleaseNotes] = useState("");
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    if (!cloudReady) return;
    let active = true;
    fetchAdminCloudCatalog().then((res) => {
      if (!active) return;
      if (res) {
        setCloudMeta(res.meta);
        // 若雲端已有最新版且高於本機草稿版本，自動同步以避免舊版 UUID 與雲端撞鍵
        if (res.hasCloudItems && catalog && res.meta.version > catalog.version) {
          actions.replace(res.catalog);
        }
      }
      setCloudChecked(true);
    });
    return () => {
      active = false;
    };
    // 僅於進入 /rymin 時檢查一次雲端版本
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloudReady]);

  async function handlePullFromCloud() {
    setError("");
    setMessage("");
    setPulling(true);
    const res = await fetchAdminCloudCatalog();
    setPulling(false);
    if (!res) {
      setError("無法從 Supabase 讀取雲端 Catalog，請確認管理者登入狀態。");
      return;
    }
    setCloudMeta(res.meta);
    actions.replace(res.catalog);
    setMessage(
      res.hasCloudItems
        ? `已從雲端同步 v${res.meta.version}（${res.catalog.items.length} 項物品、${res.catalog.presets.length} 組箱子）`
        : "雲端目前尚未有物品資料，已保留預設範本供發布。",
    );
  }

  async function handlePublish() {
    if (!catalog) return;
    setError("");
    setMessage("");
    setPublishing(true);
    const result = await publishCloudCatalog(catalog, releaseNotes);
    setPublishing(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setCloudMeta(result.meta);
    actions.replace(result.catalog);
    setPublishOpen(false);
    setReleaseNotes("");
    setMessage(
      result.usedLegacyBagFallback
        ? `已發布至雲端 v${result.meta.version}！（部分新包型已安全降級存檔，待資料庫套用 bag_type migration 後即原生生效）`
        : `已發布至雲端 v${result.meta.version}！所有旅人開啟清單時將自動套用最新版。`,
    );
  }

  if (!catalog) {
    return (
      <Phone
        wide
        header={
          <header className="border-b border-[var(--line)] bg-[var(--surface)] px-5 py-3.5">
            <BrandLockup subtitle="RYMIN" />
          </header>
        }
      >
        <main className="p-6 text-sm text-[var(--ink-soft)]">載入 Catalog 後台…</main>
      </Phone>
    );
  }

  const hasDraftAhead = cloudMeta != null && catalog.version > cloudMeta.version;

  return (
    <Phone
      wide
      header={
        <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 px-5 py-3.5 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-white text-[var(--ink)] transition hover:border-[var(--accent)]"
                aria-label="返回 App"
              >
                <IconChevronLeft size={18} />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-extrabold tracking-tight text-[var(--ink)]">Catalog 營運後台</h1>
                  <span className="rounded-full bg-[var(--surface-tint)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent-strong)]">
                    RYMIN
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--ink-soft)] tabular-nums">
                  本機草稿 v{catalog.version}
                  {cloudReady ? (
                    cloudMeta ? (
                      <>
                        {" "}
                        · 雲端 v{cloudMeta.version}（{formatTimestamp(cloudMeta.publishedAt)}）
                      </>
                    ) : cloudChecked ? (
                      " · 雲端尚未初始化"
                    ) : (
                      " · 檢查雲端版本中…"
                    )
                  ) : (
                    " · 本機離線模式"
                  )}
                  {store.user ? ` · 登入：${store.user.email || store.user.name}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {cloudReady ? (
                <>
                  <button
                    type="button"
                    disabled={pulling || publishing}
                    className="wire-btn min-h-9 px-3 py-1.5 text-xs"
                    onClick={() => setPullOpen(true)}
                  >
                    {pulling ? "同步中…" : "從雲端載入"}
                  </button>
                  <button
                    type="button"
                    data-testid="admin-publish-btn"
                    disabled={publishing || pulling}
                    className="wire-btn wire-btn-primary min-h-9 gap-1.5 px-3.5 py-1.5 text-xs"
                    onClick={() => {
                      setError("");
                      setPublishOpen(true);
                    }}
                  >
                    <IconShare size={14} />
                    {hasDraftAhead ? `發布變更 (v${catalog.version})` : "發布至雲端"}
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="wire-btn min-h-9 px-3 py-1.5 text-xs text-[var(--ink-soft)]"
                onClick={() => setResetOpen(true)}
              >
                還原預設
              </button>
            </div>
          </div>

          <nav className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5" aria-label="後台分頁">
            {TABS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                data-testid={`admin-tab-${entry.id}`}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  tab === entry.id
                    ? "bg-[var(--ink)] text-white"
                    : "border border-[var(--line)] bg-white text-[var(--ink-soft)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
                }`}
                onClick={() => {
                  setTab(entry.id);
                  setMessage("");
                  setError("");
                }}
              >
                {entry.label}
              </button>
            ))}
          </nav>
        </header>
      }
    >
      <main className="flex flex-col gap-4 p-5">
        {message ? (
          <div className="flex items-start gap-2 rounded-2xl border border-[var(--accent)]/30 bg-[var(--surface-tint)] px-4 py-3 text-sm font-semibold text-[var(--accent-strong)]">
            <IconCheck size={16} className="mt-0.5 shrink-0" />
            <span>{message}</span>
          </div>
        ) : null}
        {error ? (
          <div className="rounded-2xl border border-[var(--warn)]/40 bg-[var(--warn-soft)] px-4 py-3 text-sm font-semibold text-[var(--warn)]">
            {error}
          </div>
        ) : null}

        {tab === "overview" ? (
          <OverviewPanel
            onQuickAddItem={(name) => {
              setQuickAddName(name);
              setTab("items");
            }}
            onQuickAddGuide={(country) => {
              setQuickAddGuideCountry(country);
              setTab("esim");
            }}
          />
        ) : null}
        {tab === "items" ? (
          <ItemsPanel
            key={quickAddName ? `qa-${quickAddName}` : "items-panel"}
            quickAddName={quickAddName}
            onConsumeQuickAdd={() => setQuickAddName("")}
            onNotice={setMessage}
          />
        ) : null}
        {tab === "affiliates" ? <AffiliatesPanel onNotice={setMessage} /> : null}
        {tab === "esim" ? (
          <EsimPanel
            key={quickAddGuideCountry ? `qag-${quickAddGuideCountry}` : "esim-panel"}
            quickAddCountry={quickAddGuideCountry}
            onConsumeQuickAdd={() => setQuickAddGuideCountry("")}
            onNotice={setMessage}
          />
        ) : null}
        {tab === "blog" ? <BlogPanel onNotice={setMessage} /> : null}
        {tab === "bagTypes" ? <BagTypesPanel onNotice={setMessage} /> : null}
        {tab === "presets" ? <PresetsPanel onNotice={setMessage} /> : null}
        {tab === "rules" ? <RulesPanel onNotice={setMessage} /> : null}
        {tab === "preview" ? <PreviewPanel /> : null}

        {/* 若本機草稿有未發布變更，底部浮出醒目提醒列避免改完忘記發布 */}
        {cloudReady && hasDraftAhead ? (
          <div className="sticky bottom-3 z-20 mt-2 flex items-center justify-between gap-3 rounded-2xl border border-[var(--accent)] bg-[var(--ink)] px-4 py-3 text-white shadow-lg">
            <div className="min-w-0">
              <p className="text-xs font-extrabold">有未發布的草稿變更（本機 v{catalog.version}）</p>
              <p className="text-[11px] text-white/75">發布後全站旅人重整即刻套用最新版</p>
            </div>
            <button
              type="button"
              disabled={publishing}
              onClick={() => {
                setError("");
                setPublishOpen(true);
              }}
              className="shrink-0 rounded-full bg-[var(--accent)] px-3.5 py-2 text-xs font-extrabold text-white transition hover:brightness-110"
            >
              立即發布
            </button>
          </div>
        ) : null}
      </main>

      <BottomSheet
        open={publishOpen}
        title="發布 Catalog 至雲端"
        onClose={() => !publishing && setPublishOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--ink-soft)]">
            將把目前的 <strong className="text-[var(--ink)]">{catalog.items.length} 項物品</strong>、
            <strong className="text-[var(--ink)]">{catalog.affiliates.length} 筆導購</strong>、
            <strong className="text-[var(--ink)]">{catalog.presets.length} 組預設箱子</strong>與{" "}
            <strong className="text-[var(--ink)]">{catalog.rules.length} 條規則</strong>{" "}
            寫入 Supabase 正式資料庫，並更新雲端版本號。
          </p>
          <label className="wire-field">
            本次發布備註（選填）
            <input
              value={releaseNotes}
              onChange={(event) => setReleaseNotes(event.target.value)}
              placeholder="例如：更新冬季日本穿搭與導購連結"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={publishing}
              className="wire-btn flex-1"
              onClick={() => setPublishOpen(false)}
            >
              取消
            </button>
            <button
              type="button"
              data-testid="confirm-publish-btn"
              disabled={publishing}
              className="wire-btn wire-btn-primary flex-1"
              onClick={handlePublish}
            >
              {publishing ? "發布寫入中…" : "確認發布"}
            </button>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={pullOpen} title="從雲端重新載入 Catalog？" onClose={() => setPullOpen(false)}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--ink-soft)]">
            目前的本機草稿為 <strong className="text-[var(--ink)]">v{catalog.version}</strong>
            {hasDraftAhead
              ? "（含有尚未發布至雲端的變更）"
              : ""}
            。從雲端載入將會覆蓋並捨棄本機草稿，確定要繼續嗎？
          </p>
          <div className="flex gap-2">
            <button type="button" className="wire-btn flex-1" onClick={() => setPullOpen(false)}>
              取消
            </button>
            <button
              type="button"
              data-testid="confirm-pull-btn"
              className="wire-btn wire-btn-primary flex-1"
              onClick={() => {
                setPullOpen(false);
                void handlePullFromCloud();
              }}
            >
              確認載入雲端版本
            </button>
          </div>
        </div>
      </BottomSheet>

      <BottomSheet open={resetOpen} title="還原預設本機草稿" onClose={() => setResetOpen(false)}>
        <div className="flex flex-col gap-4">
          <p className="text-sm text-[var(--ink-soft)]">
            這只會重設你目前瀏覽器的本機草稿為系統內建預設值，不會直接改動 Supabase 雲端資料，除非你再次按下「發布至雲端」。
          </p>
          <div className="flex gap-2">
            <button type="button" className="wire-btn flex-1" onClick={() => setResetOpen(false)}>
              取消
            </button>
            <button
              type="button"
              className="wire-btn wire-btn-primary flex-1"
              onClick={() => {
                actions.reset();
                setResetOpen(false);
                setMessage("已還原預設本機草稿");
              }}
            >
              確認還原
            </button>
          </div>
        </div>
      </BottomSheet>
    </Phone>
  );
}

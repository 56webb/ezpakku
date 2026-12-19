"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BAG_COLOR_PALETTE, BAG_TYPES, LEGACY_BAG_LABELS } from "@/lib/constants";
import { useStore } from "@/lib/store";
import type { BagType } from "@/lib/types";
import { BagSvg } from "@/components/bag-icons";
import { BrandLogo } from "@/components/brand-logo";
import { IconBrand, IconCatalog, IconClose, IconList, IconPlus } from "@/components/icons";

export function Phone({
  header,
  footer,
  fill = false,
  wide = false,
  children,
}: {
  header?: React.ReactNode;
  footer?: React.ReactNode;
  fill?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`phone-shell ${wide ? "shell-wide" : ""}`}>
      {header ? (
        <div className="shrink-0 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          {header}
        </div>
      ) : null}
      <div
        className={`${fill ? "min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-y-auto"} ${
          header ? "" : "pt-[env(safe-area-inset-top)]"
        }`}
      >
        {children}
      </div>
      {footer}
    </div>
  );
}

/** 4 格完整底部導覽（補上「清單 /」，全線性 SVG 圖示） */
export function BottomNav() {
  const pathname = usePathname();
  const items = [
    { href: "/", label: "清單", testId: "nav-home", icon: IconList },
    { href: "/new", label: "新建", testId: "nav-new", icon: IconPlus },
    { href: "/items", label: "物品庫", testId: "nav-items", icon: IconCatalog },
    { href: "/site", label: "品牌", testId: "nav-site", icon: IconBrand },
  ];
  return (
    <nav
      className="pointer-events-none px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2"
      aria-label="主要"
    >
      <div className="pointer-events-auto mx-auto grid max-w-[460px] grid-cols-4 rounded-[28px] border border-[var(--line)] bg-white/95 px-1.5 py-1 shadow-[0_8px_28px_rgba(22,43,61,0.12)] backdrop-blur-md">
        {items.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-testid={item.testId}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px] transition ${
                active
                  ? "font-extrabold text-[var(--accent)]"
                  : "font-semibold text-[var(--ink-soft)] hover:text-[var(--ink)]"
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                  active ? "bg-[var(--accent-soft)]" : "bg-transparent"
                }`}
              >
                <Icon size={19} />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function BagGlyph({
  type,
  color,
  size = 34,
}: {
  type: BagType;
  color?: string | null;
  size?: number;
}) {
  return <BagSvg type={type} color={color} size={size} className="shrink-0" />;
}

export function bagLabel(type: BagType): string {
  return BAG_TYPES.find((entry) => entry.id === type)?.label ?? LEGACY_BAG_LABELS[type] ?? "包包";
}

export function BagColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <div className="grid grid-cols-5 justify-items-center gap-3 py-1" role="radiogroup" aria-label="包包配色">
      {BAG_COLOR_PALETTE.map((swatch) => {
        const active = value.toLowerCase() === swatch.hex.toLowerCase();
        const isLight = swatch.id === "white" || swatch.id === "yellow";
        return (
          <button
            key={swatch.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={swatch.name}
            title={swatch.name}
            onClick={() => onChange(swatch.hex)}
            className={`relative flex h-8 w-8 items-center justify-center rounded-full border transition ${
              active
                ? "scale-105 border-[var(--ink)] ring-2 ring-[var(--ink)]/25"
                : swatch.id === "white"
                  ? "border-[#cbd5e1] hover:scale-105"
                  : "border-black/15 hover:scale-105"
            }`}
            style={{ background: swatch.hex }}
          >
            {active ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M20 6 9 17l-5-5"
                  stroke={isLight ? "#162B3D" : "#FFFFFF"}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export function BagPicker({
  bags,
  onPick,
}: {
  bags: { id: string; name: string; type: BagType; color: string }[];
  onPick: (bagId: string) => void;
}) {
  return (
    <div role="dialog" aria-label="選擇包包" className="wire-pop">
      <p className="text-xs font-bold text-[var(--ink-soft)]">放進哪個包包？（必選一個）</p>
      <div className="bag-scroller">
        {bags.map((bag) => (
          <button
            key={bag.id}
            type="button"
            data-testid={`bag-pick-${bag.id}`}
            className="flex w-[74px] shrink-0 flex-col items-center gap-1 rounded-xl border border-[var(--line)] bg-white p-2 transition hover:border-[var(--accent)]"
            onClick={() => onPick(bag.id)}
          >
            <BagGlyph type={bag.type} color={bag.color} size={30} />
            <span className="w-full truncate text-center text-[11px] font-bold text-[var(--ink)]">
              {bag.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** 優雅 Bottom Sheet（取代原生 confirm / 凌亂 inline 區塊） */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--line-soft)] pb-2.5">
          <h2 className="text-base font-extrabold text-[var(--ink)]">{title}</h2>
          <button
            type="button"
            className="icon-btn !h-8 !w-8 !rounded-lg"
            aria-label="關閉"
            onClick={onClose}
          >
            <IconClose size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** 底部浮動提示條（支援 5 秒 Undo 復原） */
export function ToastBar({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  if (!message) return null;
  return (
    <div role="status" className="undo-toast">
      <span className="truncate">{message}</span>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="shrink-0 rounded-lg bg-white/15 px-3 py-1 text-xs font-extrabold text-[#6ee7b7] transition hover:bg-white/25"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorText({ children }: { children: string }) {
  if (!children) return null;
  return (
    <p
      data-testid="error"
      role="alert"
      className="rounded-xl border border-[rgba(201,59,43,0.3)] bg-[var(--warn-soft)] px-3.5 py-2.5 text-sm font-bold text-[var(--warn)]"
    >
      {children}
    </p>
  );
}

export function RequireUser({ children }: { children: React.ReactNode }) {
  const { ready, user } = useStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || user) return;
    const search = typeof window !== "undefined" ? window.location.search : "";
    router.replace(`/login?next=${encodeURIComponent(`${pathname}${search}`)}`);
  }, [ready, user, pathname, router]);

  if (!ready || !user) {
    return (
      <Phone>
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <BrandLogo size={48} />
          <p className="text-sm font-semibold text-[var(--ink-soft)]">正在載入打包清單…</p>
        </div>
      </Phone>
    );
  }
  return children;
}

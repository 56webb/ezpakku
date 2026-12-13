"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  applyDocumentFavicon,
  getAppIcon,
  getServerAppIconId,
  getStoredAppIconId,
  subscribeAppIcon,
} from "@/lib/app-icons";

/**
 * EZpakku 品牌標誌：依使用者在「主畫面圖示衣櫃」選擇的造型即時呈現。
 */
export function BrandLogo({
  size = 36,
  className = "",
}: {
  size?: number;
  variant?: "light" | "dark";
  className?: string;
}) {
  const iconId = useSyncExternalStore(subscribeAppIcon, getStoredAppIconId, getServerAppIconId);
  const icon = getAppIcon(iconId);

  useEffect(() => {
    applyDocumentFavicon(icon.id);
  }, [icon.id]);

  const radius = Math.max(8, Math.round(size * 0.24));

  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden border border-black/5 shadow-xs ${className}`}
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: icon.bg }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={icon.icon180}
        alt=""
        width={size}
        height={size}
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function BrandLockup({
  size = 34,
  subtitle,
  variant = "light",
}: {
  size?: number;
  subtitle?: string;
  variant?: "light" | "dark";
}) {
  const titleColor = variant === "dark" ? "text-white" : "text-[var(--ink)]";
  const subColor = variant === "dark" ? "text-white/70" : "text-[var(--ink-soft)]";
  return (
    <div className="inline-flex items-center gap-2.5">
      <BrandLogo size={size} variant={variant} className="shrink-0" />
      <div className="min-w-0">
        <div className={`text-[15px] font-black tracking-tight leading-none ${titleColor}`}>
          EZpakku
        </div>
        {subtitle ? (
          <div className={`mt-0.5 text-[11px] font-semibold leading-tight truncate ${subColor}`}>
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
}

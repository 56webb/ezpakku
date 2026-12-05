/**
 * EZpakku 品牌標誌（Logo N：英倫松綠西裝箱）
 * 融合「行李箱 × 西裝襯衫 × 蝴蝶結」三大幾何元素
 */
export function BrandLogo({
  size = 36,
  variant = "light",
  className = "",
}: {
  size?: number;
  variant?: "light" | "dark";
  className?: string;
}) {
  const suit = variant === "dark" ? "#5AD1A0" : "#1F7A54";
  const dark = variant === "dark" ? "#FFFFFF" : "#162B3D";
  const shirt = variant === "dark" ? "#162B3D" : "#FFFFFF";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* 行李箱頂部提把 */}
      <path
        d="M23 18 V12.5 C23 10.6 24.6 9 26.5 9 H37.5 C39.4 9 41 10.6 41 12.5 V18"
        stroke={dark}
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      {/* 松針深綠西裝箱主體 */}
      <rect x="10" y="18" width="44" height="36" rx="9" fill={suit} />
      {/* 純白襯衫 V 領 */}
      <polygon points="21,18 43,18 32,43" fill={shirt} />
      {/* 襯衫微折領陰影 */}
      <polygon points="21,18 32,25 25.5,27.5" fill={dark} opacity="0.16" />
      <polygon points="43,18 32,25 38.5,27.5" fill={dark} opacity="0.16" />
      {/* 深海青墨幾何蝴蝶結（領結） */}
      <polygon points="23.5,22 31,26 23.5,30" fill={dark} />
      <polygon points="40.5,22 33,26 40.5,30" fill={dark} />
      <rect x="29.8" y="23.8" width="4.4" height="4.4" rx="1.2" fill={dark} />
      {/* 兩側極簡行李壓紋 */}
      <line
        x1="16"
        y1="27"
        x2="16"
        y2="45"
        stroke={shirt}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.35"
      />
      <line
        x1="48"
        y1="27"
        x2="48"
        y2="45"
        stroke={shirt}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.35"
      />
      {/* 行李箱底腳 */}
      <rect x="16" y="54" width="5" height="3.2" rx="1.5" fill={dark} />
      <rect x="43" y="54" width="5" height="3.2" rx="1.5" fill={dark} />
    </svg>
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

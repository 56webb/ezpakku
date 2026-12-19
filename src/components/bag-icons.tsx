import { getBagColorTheme } from "@/lib/constants";
import type { BagType } from "@/lib/types";

/**
 * 全套 16 款現代旅行包包純向量 SVG（1D 極致幾何工具風）
 * 統一 1.8px 圓角線寬、深海青墨描邊 #162B3D，支援 6 色質感換色
 */
export function BagSvg({
  type,
  color,
  size = 32,
  className = "",
}: {
  type: BagType;
  color?: string | null;
  size?: number;
  className?: string;
}) {
  const theme = getBagColorTheme(color);
  const stroke = "#162B3D";

  const common = {
    width: size,
    height: size,
    viewBox: "0 0 48 48",
    fill: "none",
    stroke,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className,
  };

  switch (type) {
    case "digital_docs":
      return (
        <svg {...common}>
          <rect x="13" y="6" width="22" height="36" rx="4.5" fill={theme.tint} />
          <rect x="16.5" y="11" width="15" height="23" rx="2" fill="#FFFFFF" stroke={theme.accent} strokeWidth="1.5" />
          <line x1="20" y1="17" x2="28" y2="17" stroke={theme.accent} strokeWidth="1.8" />
          <line x1="20" y1="22" x2="28" y2="22" stroke={theme.accent} strokeWidth="1.8" />
          <line x1="20" y1="27" x2="25" y2="27" stroke={theme.accent} strokeWidth="1.8" />
          <circle cx="24" cy="38" r="1.4" fill={stroke} stroke="none" />
        </svg>
      );

    case "suitcase":
      return (
        <svg {...common}>
          <path d="M18 13V8.5A2.5 2.5 0 0 1 20.5 6h7A2.5 2.5 0 0 1 30 8.5V13" />
          <line x1="16" y1="6" x2="32" y2="6" strokeWidth="2.2" />
          <rect x="11" y="13" width="26" height="27" rx="5" fill={theme.tint} />
          <path d="M18 18v17M24 18v17M30 18v17" stroke={theme.accent} strokeWidth="1.7" />
          <circle cx="16" cy="42" r="2" fill={stroke} stroke="none" />
          <circle cx="32" cy="42" r="2" fill={stroke} stroke="none" />
        </svg>
      );

    case "carryon_case":
      return (
        <svg {...common}>
          <path d="M19 16V9.5A2 2 0 0 1 21 7.5h6a2 2 0 0 1 2 2V16" />
          <rect x="13" y="16" width="22" height="24" rx="4.5" fill={theme.tint} />
          <rect x="17" y="21" width="14" height="9" rx="2" fill="#FFFFFF" stroke={theme.accent} strokeWidth="1.6" />
          <circle cx="17.5" cy="42" r="1.8" fill={stroke} stroke="none" />
          <circle cx="30.5" cy="42" r="1.8" fill={stroke} stroke="none" />
        </svg>
      );

    case "duffel":
      return (
        <svg {...common}>
          <path d="M17 19V14a7 7 0 0 1 14 0v5" />
          <rect x="6" y="19" width="36" height="19" rx="6" fill={theme.tint} />
          <path d="M15 19v19M33 19v19" stroke={theme.accent} strokeWidth="1.7" />
          <line x1="20" y1="27" x2="28" y2="27" stroke={theme.accent} strokeWidth="2" />
        </svg>
      );

    case "large_backpack":
      return (
        <svg {...common}>
          <path d="M17 11V8.5A2.5 2.5 0 0 1 19.5 6h9A2.5 2.5 0 0 1 31 8.5V11" />
          <rect x="11" y="11" width="26" height="30" rx="6" fill={theme.tint} />
          <path d="M11 19h26" />
          <path d="M18 19v16M30 19v16" stroke={theme.accent} strokeWidth="1.8" />
          <rect x="17" y="25" width="14" height="9" rx="2" fill="#FFFFFF" />
        </svg>
      );

    case "custom_large":
      return (
        <svg {...common}>
          <path d="M18 13V8.5A2.5 2.5 0 0 1 20.5 6h7A2.5 2.5 0 0 1 30 8.5V13" />
          <rect x="10" y="13" width="28" height="27" rx="5.5" fill={theme.tint} strokeDasharray="4 3" />
          <path d="M24 20.5v12M18 26.5h12" stroke={theme.accent} strokeWidth="2.2" />
          <circle cx="16" cy="42" r="2" fill={stroke} stroke="none" />
          <circle cx="32" cy="42" r="2" fill={stroke} stroke="none" />
        </svg>
      );

    case "gear_bag":
      return (
        <svg {...common}>
          <rect x="6" y="16" width="36" height="18" rx="9" fill={theme.tint} />
          <path d="M15 16v18M24 16v18M33 16v18" stroke={theme.accent} strokeWidth="1.6" />
          <path d="M14 16c0-4 20-4 20 0" />
          <path d="M12 34l-2 4M36 34l2 4" />
        </svg>
      );

    case "backpack":
      return (
        <svg {...common}>
          <path d="M19 13V10a5 5 0 0 1 10 0v3" />
          <path d="M12 22a12 12 0 0 1 24 0v14a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V22Z" fill={theme.tint} />
          <rect x="17" y="26" width="14" height="9" rx="2.5" fill="#FFFFFF" />
          <line x1="20" y1="30" x2="28" y2="30" stroke={theme.accent} strokeWidth="1.8" />
        </svg>
      );

    case "sling":
      return (
        <svg {...common}>
          <path d="M14 21V16a10 10 0 0 1 20 0v5" />
          <rect x="9" y="21" width="30" height="18" rx="5" fill={theme.tint} />
          <path d="M9 26c5 4 25 4 30 0" fill="#FFFFFF" />
          <rect x="21.5" y="27" width="5" height="6" rx="1.5" fill={theme.accent} stroke={stroke} strokeWidth="1.5" />
        </svg>
      );

    case "anti_theft":
      return (
        <svg {...common}>
          <path d="M5 23h6M37 23h6" strokeWidth="2.2" />
          <path d="M11 19h26l-2.5 13a4 4 0 0 1-3.9 3.2H17.4a4 4 0 0 1-3.9-3.2L11 19Z" fill={theme.tint} />
          <path d="M15 24h18" stroke={theme.accent} strokeWidth="1.7" />
          <circle cx="24" cy="29.5" r="2.2" fill="#FFFFFF" stroke={theme.accent} strokeWidth="1.6" />
        </svg>
      );

    case "tote":
      return (
        <svg {...common}>
          <path d="M17 17v-3a7 7 0 0 1 14 0v3" />
          <path d="M10 17h28l-2 21a4 4 0 0 1-4 3.6H16a4 4 0 0 1-4-3.6L10 17Z" fill={theme.tint} />
          <path d="M18 24h12" stroke={theme.accent} strokeWidth="1.8" />
        </svg>
      );

    case "briefcase":
      return (
        <svg {...common}>
          <path d="M18 16v-3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3" />
          <rect x="8" y="16" width="32" height="22" rx="4" fill={theme.tint} />
          <path d="M8 25h32" />
          <rect x="21" y="23" width="6" height="4" rx="1" fill={theme.accent} stroke={stroke} strokeWidth="1.4" />
        </svg>
      );

    case "camera_bag":
      return (
        <svg {...common}>
          <path d="M15 17v-2a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2" />
          <rect x="9" y="17" width="30" height="21" rx="4.5" fill={theme.tint} />
          <circle cx="24" cy="27.5" r="5.5" fill="#FFFFFF" stroke={theme.accent} strokeWidth="1.8" />
          <circle cx="24" cy="27.5" r="2" fill={theme.accent} stroke="none" />
        </svg>
      );

    case "makeup_bag":
      return (
        <svg {...common}>
          <path d="M18 16v-2.5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3V16" />
          <rect x="8" y="16" width="32" height="22" rx="5.5" fill={theme.tint} />
          <path d="M8 23h32" />
          <path d="M24 26.5l1.6 3.2 3.2 1.6-3.2 1.6-1.6 3.2-1.6-3.2-3.2-1.6 3.2-1.6 1.6-3.2Z" fill="#FFFFFF" stroke={theme.accent} strokeWidth="1.4" />
        </svg>
      );

    case "pouch":
      return (
        <svg {...common}>
          <rect x="8" y="16" width="32" height="21" rx="6" fill={theme.tint} />
          <path d="M8 22h32" />
          <rect x="30" y="22" width="4.5" height="6" rx="1.5" fill={theme.accent} stroke={stroke} strokeWidth="1.4" />
          <path d="M15 30h9" stroke={theme.accent} strokeWidth="1.7" />
        </svg>
      );

    case "wallet":
      return (
        <svg {...common}>
          <rect x="8" y="14" width="30" height="22" rx="4.5" fill={theme.tint} />
          <path d="M29 21h11v8H29a4 4 0 0 1 0-8Z" fill="#FFFFFF" />
          <circle cx="30" cy="25" r="1.5" fill={theme.accent} stroke="none" />
        </svg>
      );

    case "tech_pouch":
      return (
        <svg {...common}>
          <rect x="9" y="13" width="30" height="22" rx="5" fill={theme.tint} />
          <path d="M25 18.5 20.5 25H26l-3 5.5" stroke={theme.accent} strokeWidth="2" />
        </svg>
      );

    case "packing_cube":
      return (
        <svg {...common}>
          <rect x="9" y="14" width="30" height="22" rx="4" fill={theme.tint} />
          <rect
            x="14"
            y="19"
            width="20"
            height="12"
            rx="2"
            fill="#FFFFFF"
            stroke={theme.accent}
            strokeWidth="1.5"
            strokeDasharray="3 2.5"
          />
        </svg>
      );

    case "diaper_bag":
      return (
        <svg {...common}>
          <path d="M16 17v-3a8 8 0 0 1 16 0v3" />
          <rect x="9" y="17" width="30" height="22" rx="5" fill={theme.tint} />
          <path d="M18 28h12M24 22v12" stroke={theme.accent} strokeWidth="2" />
        </svg>
      );

    case "stroller":
      return (
        <svg {...common}>
          <path d="M9.5 16H14l3 10" />
          <rect x="16" y="24" width="21" height="10" rx="5" fill={theme.tint} />
          <path
            d="M24 24V14.5C30 14.5 35.5 18.5 36.5 24"
            fill={theme.accent}
            fillOpacity="0.32"
          />
          <circle cx="20.5" cy="39.5" r="2.8" fill={stroke} stroke="none" />
          <circle cx="32.5" cy="39.5" r="2.8" fill={stroke} stroke="none" />
        </svg>
      );

    case "custom":
    default:
      return (
        <svg {...common}>
          <rect x="10" y="12" width="28" height="26" rx="6" fill={theme.tint} strokeDasharray="4 3" />
          <path d="M24 19v12M18 25h12" stroke={theme.accent} strokeWidth="2.1" />
        </svg>
      );
  }
}

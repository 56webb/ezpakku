"use client";

import type { RuleCountry } from "@/lib/rules/generator";
import { needsAdapter } from "@/lib/rules/generator";

type PlugShape = "flat2" | "flat3" | "round2" | "uk3" | "au3" | "tri3" | "inline3";

const PLUG_TO_SHAPE: Record<string, PlugShape> = {
  A: "flat2",
  B: "flat3",
  C: "round2",
  E: "round2",
  F: "round2",
  G: "uk3",
  I: "au3",
  D: "tri3",
  M: "tri3",
  J: "inline3",
  K: "inline3",
  L: "inline3",
  O: "inline3",
};

const SHAPE_LABEL: Record<PlugShape, string> = {
  flat2: "兩扁孔",
  flat3: "三孔扁頭",
  round2: "雙圓孔",
  uk3: "英式三方孔",
  au3: "八字扁孔",
  tri3: "三角圓孔",
  inline3: "三圓孔",
};

/** 依國家插頭清單歸納不重複的插座外型（最多顯示 2 個代表圖示，畫面清爽）。 */
export function uniquePlugShapes(plugs: string[]): PlugShape[] {
  const seen = new Set<PlugShape>();
  const result: PlugShape[] = [];
  for (const code of plugs) {
    const shape = PLUG_TO_SHAPE[code.toUpperCase()];
    if (shape && !seen.has(shape)) {
      seen.add(shape);
      result.push(shape);
    }
  }
  return result.slice(0, 2);
}

export function describePlugsPlain(plugs: string[]): string {
  const shapes = uniquePlugShapes(plugs);
  if (shapes.length === 0) return "當地插座";
  return shapes.map((shape) => SHAPE_LABEL[shape]).join("／");
}

function PlugGlyph({ shape, size = 18 }: { shape: PlugShape; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-label={SHAPE_LABEL[shape]}
      className="shrink-0"
    >
      <title>{SHAPE_LABEL[shape]}</title>
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5.5"
        fill="#FFFFFF"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeOpacity="0.35"
      />
      {shape === "flat2" && (
        <>
          <rect x="7.5" y="7.2" width="2.4" height="9.6" rx="1" fill="currentColor" />
          <rect x="14.1" y="7.2" width="2.4" height="9.6" rx="1" fill="currentColor" />
        </>
      )}
      {shape === "flat3" && (
        <>
          <rect x="7.3" y="6.2" width="2.3" height="6.8" rx="0.9" fill="currentColor" />
          <rect x="14.4" y="6.2" width="2.3" height="6.8" rx="0.9" fill="currentColor" />
          <circle cx="12" cy="16.4" r="1.9" fill="currentColor" />
        </>
      )}
      {shape === "round2" && (
        <>
          <circle cx="8.3" cy="12" r="2.2" fill="currentColor" />
          <circle cx="15.7" cy="12" r="2.2" fill="currentColor" />
        </>
      )}
      {shape === "uk3" && (
        <>
          <rect x="10.8" y="5.6" width="2.4" height="5.2" rx="0.8" fill="currentColor" />
          <rect x="5.8" y="13.8" width="5" height="2.4" rx="0.8" fill="currentColor" />
          <rect x="13.2" y="13.8" width="5" height="2.4" rx="0.8" fill="currentColor" />
        </>
      )}
      {shape === "au3" && (
        <>
          <rect
            x="7.4"
            y="6.4"
            width="2.2"
            height="6.4"
            rx="0.9"
            transform="rotate(26 8.5 9.6)"
            fill="currentColor"
          />
          <rect
            x="14.4"
            y="6.4"
            width="2.2"
            height="6.4"
            rx="0.9"
            transform="rotate(-26 15.5 9.6)"
            fill="currentColor"
          />
          <rect x="10.9" y="13.8" width="2.2" height="4.8" rx="0.9" fill="currentColor" />
        </>
      )}
      {shape === "tri3" && (
        <>
          <circle cx="12" cy="7.6" r="2.1" fill="currentColor" />
          <circle cx="8" cy="15.2" r="1.9" fill="currentColor" />
          <circle cx="16" cy="15.2" r="1.9" fill="currentColor" />
        </>
      )}
      {shape === "inline3" && (
        <>
          <circle cx="7" cy="12" r="1.8" fill="currentColor" />
          <circle cx="12" cy="12" r="1.8" fill="currentColor" />
          <circle cx="17" cy="12" r="1.8" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** 以插座幾何圖示＋電壓取代「A/B」字母，一般旅人一眼就懂。 */
export function PowerPlugBadge({
  country,
  compact = false,
}: {
  country: RuleCountry;
  compact?: boolean;
}) {
  const shapes = uniquePlugShapes(country.plugs);
  const adapterNeeded = needsAdapter(country);
  const glyphSize = compact ? 17 : 19;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border text-[11px] font-bold ${
        compact ? "px-2 py-0.5" : "px-2.5 py-1"
      } ${
        adapterNeeded
          ? "border-[#edd9b2] bg-[var(--gold-soft)] text-[var(--accent-gold)]"
          : "border-[var(--line)] bg-[var(--paper-subtle)] text-[var(--ink)]"
      }`}
      title={`${describePlugsPlain(country.plugs)} · 電壓 ${country.voltage}（${
        adapterNeeded ? "需帶轉接頭" : "台灣插頭可直插"
      }）`}
    >
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {shapes.map((shape) => (
          <PlugGlyph key={shape} shape={shape} size={glyphSize} />
        ))}
      </span>
      <span className="tabular font-extrabold">{country.voltage}</span>
      {!compact ? (
        <span className="text-[10.5px] font-semibold opacity-80">
          {adapterNeeded ? "需轉接" : "可直插"}
        </span>
      ) : null}
    </span>
  );
}

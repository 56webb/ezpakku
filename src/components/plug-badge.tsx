"use client";

import { useState } from "react";
import { IconChevronRight } from "@/components/icons";
import { BottomSheet } from "@/components/ui";
import { isHighVoltage, needsAdapter, type RuleCountry } from "@/lib/rules/generator";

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

const SHAPE_INFO: Record<PlugShape, { label: string; hint: string; image: string }> = {
  flat2: {
    label: "兩扁腳",
    hint: "台灣／日本／美加常見兩片平行扁腳",
    image: "/plugs/flat2.webp",
  },
  flat3: {
    label: "三腳扁頭",
    hint: "兩扁腳＋下方圓接地腳（台灣三孔同規）",
    image: "/plugs/flat3.webp",
  },
  round2: {
    label: "歐規雙圓腳",
    hint: "兩根細圓柱插腳（歐洲／韓國／東南亞常見）",
    image: "/plugs/round2.webp",
  },
  uk3: {
    label: "英式三方腳",
    hint: "三根粗方扁腳呈三角形（英／港／星／馬）",
    image: "/plugs/uk3.webp",
  },
  au3: {
    label: "八字斜扁腳",
    hint: "上方八字斜扁腳＋下方直接地腳（澳／紐／中）",
    image: "/plugs/au3.webp",
  },
  tri3: {
    label: "三角三圓腳",
    hint: "三根粗圓腳呈三角形（印度／南非）",
    image: "/plugs/tri3.webp",
  },
  inline3: {
    label: "三圓腳",
    hint: "三根細圓柱插腳（瑞士／義大利／丹麥）",
    image: "/plugs/inline3.webp",
  },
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
  return shapes.map((shape) => SHAPE_INFO[shape].label).join("／");
}

function PlugGlyph({ shape, size = 18 }: { shape: PlugShape; size?: number }) {
  const label = SHAPE_INFO[shape].label;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-label={label}
      className="shrink-0"
    >
      <title>{label}</title>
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

/** 以插座幾何圖示＋電壓取代「A/B」字母，點擊可看斜 45 度手機充電頭實物示意圖。 */
export function PowerPlugBadge({
  country,
  compact = false,
}: {
  country: RuleCountry;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const shapes = uniquePlugShapes(country.plugs);
  const adapterNeeded = needsAdapter(country);
  const highVolt = isHighVoltage(country);
  const glyphSize = compact ? 22 : 24;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-2 rounded-full border text-sm font-bold shadow-xs transition hover:brightness-95 active:scale-[0.98] ${
          compact ? "px-3.5 py-2" : "px-4 py-2"
        } ${
          adapterNeeded
            ? "border-[#e6c98e] bg-[var(--gold-soft)] text-[var(--accent-gold)]"
            : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--accent)]"
        }`}
        title="點擊查看斜 45 度插頭示意圖與電壓說明"
      >
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          {shapes.map((shape) => (
            <PlugGlyph key={shape} shape={shape} size={glyphSize} />
          ))}
        </span>
        <span className="tabular text-[15px] font-extrabold">{country.voltage}</span>
        {!compact ? (
          <span className="text-xs font-semibold opacity-80">
            {adapterNeeded ? "需轉接" : "可直插"}
          </span>
        ) : null}
        <IconChevronRight size={16} className="opacity-75" />
      </button>

      <BottomSheet
        open={open}
        title={`當地插頭與電壓（${country.voltage}）`}
        onClose={() => setOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                adapterNeeded
                  ? "bg-[var(--gold-soft)] text-[var(--accent-gold)]"
                  : "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
              }`}
            >
              {adapterNeeded ? "需攜帶轉接頭" : "台灣插頭可直接插"}
            </span>
            <span className="tabular rounded-full bg-[var(--paper-subtle)] px-2.5 py-1 text-xs font-extrabold text-[var(--ink)]">
              電壓 {country.voltage}
            </span>
          </div>

          <div className={`grid gap-2.5 ${shapes.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {shapes.map((shape) => {
              const info = SHAPE_INFO[shape];
              return (
                <div
                  key={shape}
                  className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--line)] bg-white p-3 text-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={info.image}
                    alt={`${info.label}手機充電頭示意圖`}
                    width={160}
                    height={160}
                    className="h-32 w-32 object-contain"
                  />
                  <div>
                    <p className="text-sm font-black text-[var(--ink)]">{info.label}</p>
                    <p className="mt-0.5 text-[11px] leading-4 text-[var(--ink-soft)]">{info.hint}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="rounded-xl bg-[var(--paper)] px-3 py-2.5 text-xs leading-5 text-[var(--ink-soft)]">
            {highVolt
              ? `當地電壓為 ${country.voltage}（台灣為 110V）。手機與筆電充電器多數支援 100–240V 免變壓器；吹風機、離子夾等高功率電器請先確認機身標示。`
              : `當地電壓為 ${country.voltage}，與台灣（110V）接近，一般手機充電器與電器可正常使用。`}
          </p>
        </div>
      </BottomSheet>
    </>
  );
}

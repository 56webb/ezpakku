import { ImageResponse } from "next/og";

export const alt = "EZpakku — 出發前，把每件行李放進對的包包";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "#F7F8F6",
          color: "#162B3D",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", maxWidth: "680px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: "24px",
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: "#1F7A54",
              marginBottom: "22px",
            }}
          >
            EZPAKKU · TRAVEL PACKING SYSTEM
          </div>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
              marginBottom: "24px",
            }}
          >
            出發前，把每件行李放進對的包包
          </div>
          <div
            style={{
              fontSize: "28px",
              color: "#5D6E7E",
              lineHeight: 1.5,
            }}
          >
            托運與隨身智慧分流 · 當地天氣預報 · 民航安檢提醒 · 旅伴即時共編
          </div>
        </div>

        {/* Logo N：英倫松綠西裝箱 */}
        <div
          style={{
            width: "300px",
            height: "300px",
            borderRadius: "64px",
            background: "#FFFFFF",
            border: "2px solid #DFE5E8",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 24px 60px -16px rgba(22, 43, 61, 0.14)",
          }}
        >
          <svg width="210" height="210" viewBox="0 0 64 64" fill="none">
            <path
              d="M23 18 V12.5 C23 10.6 24.6 9 26.5 9 H37.5 C39.4 9 41 10.6 41 12.5 V18"
              stroke="#162B3D"
              strokeWidth="3.6"
              strokeLinecap="round"
            />
            <rect x="10" y="18" width="44" height="36" rx="9" fill="#1F7A54" />
            <polygon points="21,18 43,18 32,43" fill="#FFFFFF" />
            <polygon points="23.5,22 31,26 23.5,30" fill="#162B3D" />
            <polygon points="40.5,22 33,26 40.5,30" fill="#162B3D" />
            <rect x="29.8" y="23.8" width="4.4" height="4.4" rx="1.2" fill="#162B3D" />
            <rect x="16" y="54" width="5" height="3.2" rx="1.5" fill="#162B3D" />
            <rect x="43" y="54" width="5" height="3.2" rx="1.5" fill="#162B3D" />
          </svg>
        </div>
      </div>
    ),
    { ...size },
  );
}

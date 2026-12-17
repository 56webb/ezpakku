import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Manrope, Noto_Sans_TC } from "next/font/google";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

export const instant = false;

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const noto = Noto_Sans_TC({
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
  variable: "--font-noto",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://ezpakku.vercel.app"),
  title: {
    default: "EZpakku — 旅行打包清單系統",
    template: "%s · EZpakku",
  },
  description: "出發前，把每件行李放進對的包包。支援託運與隨身智慧分流、當地天氣預報、民航安檢提醒與旅伴雲端共編。",
  manifest: "/api/manifest?icon=classic",
  appleWebApp: {
    capable: true,
    title: "EZpakku",
    statusBarStyle: "default",
  },
  openGraph: {
    title: "EZpakku — 旅行打包清單系統",
    description: "託運與隨身智慧分流 · 當地天氣預報 · 民航安檢提醒 · 旅伴即時共編",
    siteName: "EZpakku",
    locale: "zh_TW",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-TW" className={`${manrope.variable} ${noto.variable}`}>
      <body style={{ fontFamily: "var(--font-manrope), var(--font-noto), sans-serif" }}>
        <StoreProvider>{children}</StoreProvider>
        <Analytics />
      </body>
    </html>
  );
}

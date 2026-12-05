import type { Metadata } from "next";
import { SiteScreen } from "@/components/site-screen";

export const metadata: Metadata = {
  title: "關於 EZpakku — 旅行打包清單系統",
  description:
    "出發前，把每件行李放進對的包包。支援托運與隨身智慧分流、16 款現代旅行包配置、當地天氣預報、2026 民航安檢防呆與旅伴即時共編。",
};

export default function Page() {
  return <SiteScreen />;
}

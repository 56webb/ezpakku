import { NextResponse } from "next/server";
import { getAppIcon } from "@/lib/app-icons";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const icon = getAppIcon(url.searchParams.get("icon"));

  const manifest = {
    name: "EZpakku",
    short_name: "EZpakku",
    description: "手機優先的旅行打包清單，行李箱分袋收納與旅伴即時同步。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f6",
    theme_color: icon.bg,
    icons: [
      {
        src: icon.icon180,
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
      {
        src: icon.icon512,
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

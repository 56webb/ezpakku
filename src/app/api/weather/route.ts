import { NextResponse } from "next/server";
import { lookupWeather } from "@/lib/weather";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const country = searchParams.get("country")?.trim().slice(0, 64) ?? "";
  const city = searchParams.get("city")?.trim().slice(0, 64) ?? "";
  const location = searchParams.get("location")?.trim().slice(0, 80) ?? "";
  const startDate = searchParams.get("startDate")?.trim() ?? "";
  const days = Number(searchParams.get("days"));

  if (
    (!country && !city && !location) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 365
  ) {
    return NextResponse.json({ ok: false, reason: "請提供地點、出發日與天數" }, { status: 400 });
  }

  try {
    const weather = await lookupWeather({ country, city, location, startDate, days });
    const cacheHeader =
      weather.source === "historical"
        ? "public, s-maxage=86400, stale-while-revalidate=86400"
        : "public, s-maxage=3600, stale-while-revalidate=21600";
    return NextResponse.json(
      { ok: true, weather },
      {
        headers: {
          "Cache-Control": cacheHeader,
        },
      },
    );
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : "天氣查詢失敗";
    return NextResponse.json({ ok: false, reason }, { status: 502 });
  }
}

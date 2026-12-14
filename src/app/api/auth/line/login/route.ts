import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { isLineLoginConfigured } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const LINE_OAUTH_COOKIE = "ezpakku_line_oauth";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  const isSwitch = url.searchParams.get("switch") === "1";

  if (!isSupabaseConfigured() || !isLineLoginConfigured()) {
    const loginUrl = new URL("/login", url.origin);
    loginUrl.searchParams.set("error", "line_not_configured");
    if (next !== "/") loginUrl.searchParams.set("next", next);
    return NextResponse.redirect(loginUrl);
  }

  const state = crypto.randomBytes(24).toString("hex");
  const callbackUrl = `${url.origin}/api/auth/line/callback`;
  const authorizeUrl = new URL("https://access.line.me/oauth2/v2.1/authorize");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", process.env.LINE_CHANNEL_ID!);
  authorizeUrl.searchParams.set("redirect_uri", callbackUrl);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("scope", "profile openid");
  // 切換帳號時強制要求重新同意並縮短登入快取，避免沿用舊帳號
  if (isSwitch) {
    authorizeUrl.searchParams.set("prompt", "consent");
    authorizeUrl.searchParams.set("max_age", "0");
  }

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(
    LINE_OAUTH_COOKIE,
    JSON.stringify({ state, next }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
      path: "/",
      maxAge: 600,
    },
  );
  return response;
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminClient, isLineLoginConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const LINE_OAUTH_COOKIE = "ezpakku_line_oauth";

type LineTokenResponse = {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

type LineProfileResponse = {
  userId?: string;
  displayName?: string;
  pictureUrl?: string;
};

function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}

function redirectLoginError(origin: string, code: string, next = "/") {
  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("error", code);
  const safe = safeNext(next);
  if (safe !== "/") loginUrl.searchParams.set("next", safe);
  const res = NextResponse.redirect(loginUrl);
  res.cookies.delete(LINE_OAUTH_COOKIE);
  return res;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(LINE_OAUTH_COOKIE)?.value;
  let savedState = "";
  let next = "/";
  try {
    const parsed = rawCookie ? (JSON.parse(rawCookie) as { state?: string; next?: string }) : null;
    savedState = parsed?.state ?? "";
    next = safeNext(parsed?.next);
  } catch {
    next = "/";
  }

  if (oauthError) {
    return redirectLoginError(url.origin, "line_cancelled", next);
  }
  if (!code || !state || !isLineLoginConfigured()) {
    return redirectLoginError(url.origin, "line_auth_failed", next);
  }

  if (!savedState || savedState !== state) {
    return redirectLoginError(url.origin, "line_state_mismatch", next);
  }

  try {
    // 1. 以 authorization code 向 LINE 換取 access_token
    const tokenRes = await fetch("https://api.line.me/oauth2/v2.1/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: `${url.origin}/api/auth/line/callback`,
        client_id: process.env.LINE_CHANNEL_ID!,
        client_secret: process.env.LINE_CHANNEL_SECRET!,
      }),
      cache: "no-store",
    });
    const tokenData = (await tokenRes.json()) as LineTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      return redirectLoginError(url.origin, "line_token_failed");
    }

    // 2. 取得 LINE 使用者基本資料
    const profileRes = await fetch("https://api.line.me/v2/profile", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    const profile = (await profileRes.json()) as LineProfileResponse;
    if (!profileRes.ok || !profile.userId) {
      return redirectLoginError(url.origin, "line_profile_failed");
    }

    const lineUserId = profile.userId.trim();
    const displayName = (profile.displayName || "LINE 旅人").trim();
    // 以 LINE userId 組成穩定且不與 Google 衝突的內部識別信箱
    const syntheticEmail = `line_${lineUserId.toLowerCase()}@line.ezpakku.local`;

    // 3. 在 Supabase Auth 建立或對應帳號，並以 magiclink token_hash 建立正式 Session Cookie
    const admin = createAdminClient();
    const { error: createError } = await admin.auth.admin.createUser({
      email: syntheticEmail,
      email_confirm: true,
      user_metadata: {
        full_name: displayName,
        name: displayName,
        provider: "line",
        line_user_id: lineUserId,
        avatar_url: profile.pictureUrl ?? null,
      },
    });
    // 若使用者已存在則忽略重複錯誤，直接產生登入連結
    if (createError && !/already|exists|registered/i.test(createError.message)) {
      return redirectLoginError(url.origin, "line_account_failed");
    }

    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: syntheticEmail,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
      return redirectLoginError(url.origin, "line_session_failed");
    }

    const supabase = await createClient();
    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: "magiclink",
    });
    if (verifyError || !verified.user) {
      return redirectLoginError(url.origin, "line_session_failed");
    }

    // 僅在顯示名稱或大頭貼有變動時才更新 Auth metadata，減輕高併發登入壓力
    const currentMeta = verified.user.user_metadata ?? {};
    const nextAvatar = profile.pictureUrl ?? null;
    if (
      currentMeta.full_name !== displayName ||
      currentMeta.name !== displayName ||
      currentMeta.avatar_url !== nextAvatar ||
      currentMeta.line_user_id !== lineUserId
    ) {
      await admin.auth.admin.updateUserById(verified.user.id, {
        user_metadata: {
          ...currentMeta,
          full_name: displayName,
          name: displayName,
          provider: "line",
          line_user_id: lineUserId,
          avatar_url: nextAvatar,
        },
      });
    }
    await admin.from("users").upsert(
      {
        id: verified.user.id,
        name: displayName,
        email: syntheticEmail,
      },
      { onConflict: "id" },
    );

    const response = NextResponse.redirect(new URL(next, url.origin));
    response.cookies.delete(LINE_OAUTH_COOKIE);
    return response;
  } catch {
    return redirectLoginError(url.origin, "line_auth_failed");
  }
}

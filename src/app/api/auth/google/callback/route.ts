import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminClient, isGoogleOAuthConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const GOOGLE_OAUTH_COOKIE = "ezpakku_google_oauth";

type GoogleTokenResponse = {
  access_token?: string;
  id_token?: string;
  error?: string;
};

type GoogleUserInfo = {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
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
  res.cookies.delete(GOOGLE_OAUTH_COOKIE);
  return res;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(GOOGLE_OAUTH_COOKIE)?.value;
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
    return redirectLoginError(url.origin, "google_cancelled", next);
  }
  if (!code || !state || !isGoogleOAuthConfigured()) {
    return redirectLoginError(url.origin, "google_auth_failed", next);
  }

  if (!savedState || savedState !== state) {
    return redirectLoginError(url.origin, "google_state_mismatch", next);
  }

  try {
    // 1. 向 Google 換取 access_token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      }),
      cache: "no-store",
    });
    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenData.access_token) {
      return redirectLoginError(url.origin, "google_token_failed");
    }

    // 2. 取得 Google 使用者資料
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    const profile = (await infoRes.json()) as GoogleUserInfo;
    if (!infoRes.ok || !profile.email || profile.email_verified !== true) {
      return redirectLoginError(url.origin, "google_profile_failed");
    }

    const email = profile.email.trim().toLowerCase();
    const displayName = (profile.name || email.split("@")[0] || "旅人").trim();

    // 3. 對應或建立同一個 email 的 Supabase Auth 帳號（保留既有旅程清單與管理員權限）
    const admin = createAdminClient();
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        full_name: displayName,
        name: displayName,
        avatar_url: profile.picture ?? null,
        provider: "google",
        google_sub: profile.sub ?? null,
      },
    });
    if (createError && !/already|exists|registered/i.test(createError.message)) {
      return redirectLoginError(url.origin, "google_account_failed");
    }

    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    const hashedToken = linkData?.properties?.hashed_token;
    if (linkError || !hashedToken) {
      return redirectLoginError(url.origin, "google_session_failed");
    }

    const supabase = await createClient();
    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({
      token_hash: hashedToken,
      type: "magiclink",
    });
    if (verifyError || !verified.user) {
      return redirectLoginError(url.origin, "google_session_failed");
    }

    // 僅在顯示名稱或大頭貼有變動時才呼叫 Admin API 更新 metadata，減輕高併發登入壓力
    const currentMeta = verified.user.user_metadata ?? {};
    const nextAvatar = profile.picture ?? currentMeta.avatar_url ?? null;
    if (
      currentMeta.full_name !== displayName ||
      currentMeta.name !== displayName ||
      currentMeta.avatar_url !== nextAvatar
    ) {
      await admin.auth.admin.updateUserById(verified.user.id, {
        user_metadata: {
          ...currentMeta,
          full_name: displayName,
          name: displayName,
          avatar_url: nextAvatar,
        },
      });
    }
    await admin.from("users").upsert(
      {
        id: verified.user.id,
        name: displayName,
        email,
      },
      { onConflict: "id" },
    );

    const response = NextResponse.redirect(new URL(next, url.origin));
    response.cookies.delete(GOOGLE_OAUTH_COOKIE);
    return response;
  } catch {
    return redirectLoginError(url.origin, "google_auth_failed");
  }
}

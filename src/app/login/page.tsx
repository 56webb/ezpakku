import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/login-screen";
import { Phone } from "@/components/ui";

export const instant = false;

export const metadata: Metadata = {
  title: "登入",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <Phone>
          <p className="p-4 text-sm font-semibold text-[var(--ink-soft)]">正在載入打包清單…</p>
        </Phone>
      }
    >
      <LoginScreen />
    </Suspense>
  );
}

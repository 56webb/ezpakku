import type { Metadata } from "next";
import { Suspense } from "react";
import { WizardScreen } from "@/components/wizard-screen";
import { RequireUser } from "@/components/ui";

export const instant = false;

export const metadata: Metadata = {
  title: "新建清單",
  description: "建立旅行打包清單",
};

export default function Page() {
  return (
    <RequireUser>
      <Suspense fallback={null}>
        <WizardScreen />
      </Suspense>
    </RequireUser>
  );
}

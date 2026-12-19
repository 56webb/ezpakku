import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { APP_ICONS, getAppIcon } from "@/lib/app-icons";
import { IconWardrobeScreen } from "@/components/icon-wardrobe-screen";

export const instant = false;

export const metadata: Metadata = {
  title: { absolute: "EZpakku" },
  description: "EZpakku 主畫面圖示衣櫃，自由挑選你喜歡的行李箱造型加到手機主畫面。",
  appleWebApp: {
    capable: true,
    title: "EZpakku",
    statusBarStyle: "default",
  },
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function IconInstallPage({ params }: PageProps) {
  const { id } = await params;
  if (!APP_ICONS.some((entry) => entry.id === id)) {
    notFound();
  }
  const icon = getAppIcon(id);
  return (
    <>
      <link rel="apple-touch-icon" sizes="180x180" href={icon.icon180} />
      <link rel="icon" type="image/png" sizes="180x180" href={icon.icon180} />
      <link rel="manifest" href={`/api/manifest?icon=${icon.id}`} />
      <IconWardrobeScreen activeId={icon.id} />
    </>
  );
}

import { IconWardrobeScreen } from "@/components/icon-wardrobe-screen";
import { DEFAULT_APP_ICON_ID } from "@/lib/app-icons";

export const instant = false;

export default function IconsIndexPage() {
  return <IconWardrobeScreen activeId={DEFAULT_APP_ICON_ID} />;
}

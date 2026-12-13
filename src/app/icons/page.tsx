import { redirect } from "next/navigation";
import { DEFAULT_APP_ICON_ID } from "@/lib/app-icons";

export default function IconsIndexPage() {
  redirect(`/icons/${DEFAULT_APP_ICON_ID}`);
}

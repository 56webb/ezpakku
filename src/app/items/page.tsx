import type { Metadata } from "next";
import { CatalogScreen } from "@/components/catalog-screen";
import { RequireUser } from "@/components/ui";

export const instant = false;

export const metadata: Metadata = {
  title: "所有物品庫",
  description: "瀏覽旅行必備物品與航空安檢規定",
};

export default function Page() {
  return (
    <RequireUser>
      <CatalogScreen />
    </RequireUser>
  );
}

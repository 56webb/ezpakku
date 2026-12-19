import { zoneOfBagType } from "@/components/bag-studio";
import { SAFETY_TAGS } from "@/lib/rules/generator";
import type { BagType } from "@/lib/types";

const LIQUID_KEYWORDS = [
  "洗髮",
  "沐浴",
  "洗面",
  "乳液",
  "化妝水",
  "精華",
  "防曬",
  "香水",
  "噴霧",
  "隱形眼鏡藥水",
  "卸妝",
  "護髮",
  "牙膏",
  "精華液",
  "凍膜",
];

const FORBID_CHECKED_KEYWORDS = ["行動電源", "鋰電池", "行充", "充電寶", "打火機"];
const FORBID_CARRYON_KEYWORDS = ["剪刀", "美工刀", "瑞士刀", "摺疊刀", "水果刀", "菜刀", "防狼噴霧"];

export type InlineSafetyHint = {
  id: string;
  tone: "warn" | "info";
  message: string;
};

/** 根據包包分區與清單物品名稱/標籤，產生非阻擋式的即時安檢提醒（供步驟 3 與明細頁顯示）。 */
export function computeBagSafetyHints(
  bagType: BagType,
  items: { name: string; tags?: string[] }[],
  bagKind?: string,
): InlineSafetyHint[] {
  if (bagType === "digital_docs") return [];
  const zone = zoneOfBagType(bagType);
  const isChecked = bagKind ? bagKind === "checked" : zone === "checked";
  const hints: InlineSafetyHint[] = [];

  const hasLiquidInCarryon =
    !isChecked &&
    items.some(
      (item) =>
        item.tags?.includes("liquids") ||
        item.tags?.includes("liquid") ||
        LIQUID_KEYWORDS.some((kw) => item.name.includes(kw)),
    );

  if (hasLiquidInCarryon) {
    hints.push({
      id: "liquid-100ml",
      tone: "info",
      message: "隨身／登機液體規範：單瓶容量不可超過 100ml（100g），需裝入 1 公升透明夾鏈袋；大瓶請改放託運行李箱。",
    });
  }

  if (isChecked) {
    const forbiddenItems = items
      .filter(
        (item) =>
          item.tags?.some((tag) => SAFETY_TAGS[tag]?.forbidChecked) ||
          item.tags?.includes("no_checked") ||
          item.tags?.includes("battery") ||
          FORBID_CHECKED_KEYWORDS.some((kw) => item.name.includes(kw)),
      )
      .map((item) => item.name);
    if (forbiddenItems.length > 0) {
      hints.push({
        id: "no-checked-battery",
        tone: "warn",
        message: `不可放入託運箱：${Array.from(new Set(forbiddenItems)).slice(0, 3).join("、")}（依航空規定須隨身攜帶或不可託運）。`,
      });
    }
  } else {
    const sharpItems = items
      .filter(
        (item) =>
          item.tags?.includes("no_carryon") ||
          FORBID_CARRYON_KEYWORDS.some((kw) => item.name.includes(kw)),
      )
      .map((item) => item.name);
    if (sharpItems.length > 0) {
      hints.push({
        id: "no-carryon-sharp",
        tone: "warn",
        message: `不可隨身登機：${Array.from(new Set(sharpItems)).slice(0, 3).join("、")} 請改放大型託運行李箱。`,
      });
    }
  }

  const lighterItem = items.find(
    (item) => item.tags?.includes("lighter") || item.name.includes("打火機"),
  );
  if (lighterItem) {
    hints.push({
      id: "lighter-rule",
      tone: "warn",
      message: "打火機安檢提醒：禁止託運；多數機場僅限隨身攜帶 1 個普通打火機，防風／藍焰打火機全面禁止攜帶登機。",
    });
  }

  return hints;
}

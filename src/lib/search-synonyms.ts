/** 物品搜尋同義詞表：讓「電池」可搜到「行動電源」、支援常見口語關鍵字。 */
const SYNONYM_GROUPS: string[][] = [
  ["電池", "行動電源", "行充", "充電寶", "鋰電池", "乾電池", "備用電池"],
  ["充電器", "充電頭", "豆腐頭", "轉接頭", "萬國轉接頭", "快充"],
  ["充電線", "傳輸線", "type-c", "lightning", "手機線"],
  ["外套", "羽絨衣", "防風外套", "大衣", "薄外套", "夾克"],
  ["上衣", "t恤", "t 恤", "短袖", "長袖", "襯衫"],
  ["藥", "常備藥", "止痛藥", "腸胃藥", "感冒藥", "ok繃", "暈車藥"],
  ["水", "水壺", "保溫瓶", "環保杯"],
  ["雨", "雨傘", "折疊傘", "雨衣"],
  ["鞋", "球鞋", "運動鞋", "拖鞋", "涼鞋"],
  ["電腦", "筆電", "筆記型電腦", "macbook", "ipad", "平板"],
  ["洗髮", "洗髮精", "沐浴乳", "洗面乳", "乳液", "化妝水", "防曬"],
];

export function matchesItemQuery(
  rawQuery: string,
  name: string,
  description = "",
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  const hay = `${name} ${description}`.toLowerCase();
  if (hay.includes(q)) return true;
  for (const group of SYNONYM_GROUPS) {
    if (group.some((term) => term.includes(q) || q.includes(term))) {
      if (group.some((term) => hay.includes(term))) return true;
    }
  }
  return false;
}

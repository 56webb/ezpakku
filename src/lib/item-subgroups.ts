/**
 * 全站 10 大分類的「子分組小標」與「由上而下、由外而裡」標準排序規則。
 * 供新建步驟 4（step-items）、物品庫（/items）與營運後台（/rymin）共同使用。
 */

import { categoryIds } from "@/lib/seed";

export type SubgroupDef = {
  label: string;
  items: readonly string[];
};

export const CATEGORY_SUBGROUPS: Record<string, readonly SubgroupDef[]> = {
  // 衣物：由上而下（頭頸配件 → 飾品穿戴 → 上身衣物 → 全身與場合 → 下身與貼身 → 鞋襪），每區由外而裡
  [categoryIds.clothes]: [
    {
      label: "頭頸配件",
      items: ["遮陽帽", "棒球帽", "毛帽", "太陽眼鏡", "耳罩", "圍巾", "脖圍", "絲巾", "披肩", "手套"],
    },
    { label: "飾品穿戴", items: ["手錶", "飾品"] },
    {
      label: "上身衣物",
      items: [
        "厚外套",
        "防風外套",
        "刷毛外套",
        "薄外套",
        "上衣",
        "發熱衣",
        "Bra top",
        "內衣",
        "隱形胸罩",
        "胸貼",
        "領帶",
        "防曬袖套",
      ],
    },
    { label: "全身與場合", items: ["洋裝", "正式服裝", "睡衣", "泳衣"] },
    {
      label: "下身與貼身",
      items: ["皮帶", "長褲", "短褲", "裙子", "安全褲", "內搭褲", "褲襪", "發熱褲", "內褲", "免洗內褲"],
    },
    { label: "鞋襪", items: ["運動鞋", "靴子", "正式皮鞋", "高跟鞋", "涼鞋", "拖鞋", "襪子", "鞋袋"] },
  ],

  // 盥洗：口腔 → 洗沐毛巾 → 生理期 → 刮除理容 → 隨身清潔
  [categoryIds.toiletry]: [
    { label: "口腔清潔", items: ["牙刷", "牙膏", "牙線棒", "維持器"] },
    {
      label: "洗沐與毛巾",
      items: ["洗髮精", "護髮乳", "沐浴乳", "洗面乳", "毛巾", "快乾浴巾", "速乾擦頭巾", "沐浴巾"],
    },
    { label: "生理用品", items: ["衛生棉", "衛生棉條", "生理褲", "安睡褲"] },
    { label: "刮除與理容", items: ["刮鬍刀", "除毛刀", "髮夾", "髮圈", "隨身鏡子", "粉刺棒"] },
    { label: "隨身清潔與工具", items: ["純水濕紙巾", "抽取式衛生紙", "棉花棒", "化妝棉", "洗臉海綿"] },
  ],

  // 保養：卸妝 → 臉部步驟 → 局部修護 → 髮品
  [categoryIds.skincare]: [
    { label: "卸妝清潔", items: ["卸妝液", "卸妝棉"] },
    { label: "臉部保養", items: ["化妝水", "精華液", "保濕面膜", "保濕乳液", "面霜", "美容儀"] },
    { label: "局部修護", items: ["護唇膏", "護手霜"] },
    { label: "頭髮護理", items: ["梳子", "護髮油"] },
  ],

  // 彩妝：防曬打底 → 底妝定妝 → 眉眼 → 修容唇頰 → 工具
  [categoryIds.makeup]: [
    { label: "防曬與打底", items: ["臉部防曬", "身體防曬乳", "妝前乳"] },
    { label: "底妝與定妝", items: ["粉底液", "粉餅", "定妝蜜粉"] },
    { label: "眉眼妝容", items: ["眉筆", "眼影盤", "眼線筆", "睫毛膏"] },
    { label: "修容與唇頰", items: ["修容餅", "腮紅", "唇膏"] },
    { label: "上妝工具", items: ["化妝刷具組", "化妝海綿"] },
  ],

  // 電子：充電電力 → 網路通訊 → 隨身防丟 → 工作攝影 → 大型電器
  [categoryIds.electronics]: [
    {
      label: "充電與電力",
      items: ["行動電源", "手機充電器", "備用充電線", "手錶充電線", "各國轉接頭", "延長線", "車用充電器"],
    },
    { label: "網路通訊", items: ["eSIM", "實體 SIM 卡", "退卡針", "Wi-Fi 分享器"] },
    { label: "隨身與防丟", items: ["耳機", "手機掛繩", "磁吸手機支架", "AirTag"] },
    { label: "工作與攝影", items: ["筆電", "簡報筆", "HDMI 轉接線", "相機組", "頭燈", "望遠鏡"] },
    { label: "大型電器（建議託運）", items: ["吹風機", "輕便電熱毯"] },
  ],

  // 證件：出入境 → 行程憑證 → 錢財交通 → 自駕與商務
  [categoryIds.docs]: [
    { label: "出入境證件", items: ["護照正本", "護照影本", "簽證", "證件大頭照"] },
    { label: "行程憑證", items: ["機票", "住宿確認單", "旅平險保單電子檔"] },
    { label: "錢財與交通", items: ["錢包", "海外高回饋信用卡", "外幣現金", "交通卡"] },
    { label: "自駕與商務", items: ["駕照正本", "國際駕照", "名片"] },
  ],

  // 藥品：處方 → 感冒止痛 → 腸胃 → 過敏暈車 → 外用保健
  [categoryIds.medicine]: [
    { label: "個人處方", items: ["個人處方藥"] },
    { label: "感冒與止痛", items: ["感冒藥", "退燒藥", "止痛藥"] },
    { label: "腸胃常備", items: ["胃藥", "止瀉藥", "便秘藥"] },
    { label: "過敏與交通", items: ["過敏藥", "暈車藥"] },
    { label: "外用與保健", items: ["眼藥水", "外傷藥膏", "嘴破藥膏", "酸痛貼布", "綜合維他命"] },
  ],

  // 健康：防護消毒 → 眼鏡隱眼 → 防蚊舒緩
  [categoryIds.health]: [
    { label: "防護與量測", items: ["立體透氣口罩", "酒精濕紙巾", "體溫計", "OK 繃"] },
    { label: "眼鏡與隱眼", items: ["眼鏡", "隱形眼鏡", "隱眼水盒", "隱眼保養藥水", "隱眼小夾子"] },
    { label: "防蚊舒緩", items: ["防蚊液", "止癢膏"] },
  ],

  // 戶外零食：飲水餐具 → 零食飲品 → 保冷
  [categoryIds.outdoor]: [
    { label: "飲水與餐具", items: ["保溫杯", "環保餐具組"] },
    { label: "零食與飲品", items: ["綜合堅果", "乾糧餅乾", "泡麵", "濾掛式咖啡包"] },
    { label: "生鮮保冷", items: ["折疊保冷袋", "保冰劑"] },
  ],

  // 其他：機艙助眠 → 收納住宿 → 行李採買 → 天氣戶外 → 修容尖銳物 → 戲水滑雪親子
  [categoryIds.misc]: [
    { label: "機艙與助眠", items: ["頸枕", "眼罩", "耳塞", "原子筆"] },
    { label: "衣物收納與住宿", items: ["衣物壓縮袋", "髒衣收納袋", "洗衣袋", "拋棄式枕套", "防水室內拖鞋"] },
    { label: "行李箱與採買", items: ["行李電子秤", "行李束帶", "TSA 海關鎖", "折疊旅行袋", "環保購物袋", "退稅單防水夾鏈袋"] },
    { label: "天氣與戶外", items: ["雨傘", "輕便雨衣", "暖暖包"] },
    { label: "個人修容（尖銳物託運）", items: ["指甲剪", "小剪刀"] },
    { label: "戲水・滑雪・親子", items: ["手機防水袋", "泳鏡", "雪鏡", "兒童水壺", "尿布", "嬰兒濕紙巾", "奶粉", "奶瓶", "安撫玩具"] },
  ],
};

/** 取得某分類下物品的標準排序權重（未列於對照表者排在最後面）。 */
export function canonicalItemRank(categoryId: string, name: string): number {
  const defs = CATEGORY_SUBGROUPS[categoryId];
  if (!defs) return 9999;
  const trimmed = name.trim();
  let idx = 0;
  for (const def of defs) {
    for (const itemName of def.items) {
      if (itemName === trimmed) return idx;
      idx += 1;
    }
  }
  return 9999;
}

/** 取得某分類下所有預設子分組名稱（供 /rymin 後台下拉選單使用）。 */
export function getSubgroupOptions(categoryId: string): string[] {
  return (CATEGORY_SUBGROUPS[categoryId] ?? []).map((def) => def.label);
}

/** 依預設名稱對照表推斷物品應屬的子分組（未對照到時回傳 null）。 */
export function resolveDefaultSubgroup(categoryId: string, name: string): string | null {
  const defs = CATEGORY_SUBGROUPS[categoryId];
  if (!defs) return null;
  const trimmed = name.trim();
  for (const def of defs) {
    if (def.items.includes(trimmed)) return def.label;
  }
  return null;
}

/**
 * 將單一分類的物品列依子分組整理並排序：
 * 1. 若物品本身有在 /rymin 指定 subgroup，優先歸入該子分組（支援現有子分組與自訂子分組）。
 * 2. 否則依預設名稱對照表歸組並照標準順序排列。
 * 3. 其餘未知／用戶自訂物品自動歸入最後「其他／自訂」區，絕不遺漏。
 */
export function groupBySubgroup<T>(
  categoryId: string,
  rows: readonly T[],
  getName: (row: T) => string,
  getSubgroup?: (row: T) => string | null | undefined,
): { label: string; rows: T[] }[] {
  const defs = CATEGORY_SUBGROUPS[categoryId];
  if (!defs || defs.length === 0) {
    return rows.length > 0 ? [{ label: "", rows: [...rows] }] : [];
  }

  const buckets = defs.map((def) => ({
    label: def.label,
    order: new Map(def.items.map((name, i) => [name, i])),
    rows: [] as T[],
  }));
  const bucketByLabel = new Map(buckets.map((b) => [b.label, b]));
  const customBuckets = new Map<string, T[]>();
  const overflow: T[] = [];

  for (const row of rows) {
    const explicit = getSubgroup?.(row)?.trim() || "";
    if (explicit) {
      const preset = bucketByLabel.get(explicit);
      if (preset) {
        preset.rows.push(row);
      } else {
        const list = customBuckets.get(explicit) ?? [];
        list.push(row);
        customBuckets.set(explicit, list);
      }
      continue;
    }

    const name = getName(row).trim();
    const bucket = buckets.find((b) => b.order.has(name));
    if (bucket) {
      bucket.rows.push(row);
    } else {
      overflow.push(row);
    }
  }

  const result: { label: string; rows: T[] }[] = [];
  for (const b of buckets) {
    if (b.rows.length === 0) continue;
    b.rows.sort((a, z) => (b.order.get(getName(a).trim()) ?? 999) - (b.order.get(getName(z).trim()) ?? 999));
    result.push({ label: b.label, rows: b.rows });
  }
  for (const [label, list] of customBuckets) {
    if (list.length > 0) result.push({ label, rows: list });
  }
  if (overflow.length > 0) {
    result.push({ label: "其他／自訂", rows: overflow });
  }
  return result;
}

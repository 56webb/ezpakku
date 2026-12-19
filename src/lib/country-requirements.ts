/**
 * 台灣護照旅客最常去 30 國（2026 年版）入境須知、現場買不到必帶清單與海外自駕駕照規定。
 * 供步驟 2「入境須知」、步驟 4「必帶軟鎖定」與清單頁把關共用。
 */

import { inferCountryFromText } from "@/lib/destinations";
import { categoryIds, itemIds } from "@/lib/seed";

/** 存在 JourneyItem.tags 內的軟鎖定標記（跨裝置同步，防誤刪但允許例外移除） */
export const ESSENTIAL_LOCK_TAG = "essential_lock";

export type DrivingRuleType = "jp_translation" | "idp" | "not_recognized";

export type RequiredDocItem = {
  /** 若對應系統內建物品則填 itemId，否則為 null 並以 name 作為 customName */
  itemId: string | null;
  name: string;
  /** 歸屬目標：digital = 電子檔虛擬包，carryon = 實體隨身包 */
  target: "digital" | "carryon";
  /** 是否依同行總人數（成人＋小孩）計算份數 */
  perPerson: boolean;
  note: string;
};

export type CountryRequirement = {
  /** 對應 destinations.ts 的標準國家名稱 */
  country: string;
  /** 別名匹配（例如 峇里島、阿聯、中國 等） */
  aliases?: string[];
  /** 一句話簽證與入境摘要 */
  entrySummary: string;
  /** 該國專屬「現場買不到」的簽證／數位入境卡／紙本文件 */
  requiredDocs: RequiredDocItem[];
  /** 該國必看紅線（精簡 2～3 條，不含多餘表情符號） */
  redLines: string[];
  /** 台灣駕照在該國的自駕規定 */
  drivingRule: DrivingRuleType;
  /** 自駕補充提醒（例如日本譯本、中越不可直接自駕、歐洲機車限制） */
  drivingNote?: string;
};

export const COUNTRY_REQUIREMENTS: readonly CountryRequirement[] = [
  // ============ 東北亞 ============
  {
    country: "日本",
    entrySummary: "台灣護照免簽 90 天；建議行前免費填寫 Visit Japan Web 並截圖 QR Code。",
    requiredDocs: [
      {
        itemId: itemIds.vjwQr,
        name: "Visit Japan Web QR Code 截圖",
        target: "digital",
        perPerson: true,
        note: "行前免費填寫入境與海關申報，落地免排紙本",
      },
    ],
    redLines: [
      "嚴禁攜帶任何肉類製品（含肉鬆、肉乾、溫泉蛋、含肉泡麵）。",
      "購買日本感冒藥／止痛藥前請留意是否含台灣管制成分，避免返台觸法。",
    ],
    drivingRule: "jp_translation",
    drivingNote: "日本不承認台灣國際駕照，必須同時攜帶「台灣駕照正本」與「監理所核發之日文譯本」。",
  },
  {
    country: "韓國",
    entrySummary: "台灣護照免簽 90 天（K-ETA 暫免至 2027 年底）；留意電子入境卡或紙本申報。",
    requiredDocs: [
      {
        itemId: null,
        name: "韓國入境卡（電子或紙本確認）",
        target: "digital",
        perPerson: true,
        note: "出發前確認電子入境卡系統是否開放，否則於機上填寫紙本",
      },
    ],
    redLines: [
      "韓國航空新制極嚴：行動電源須個別裝入透明夾鏈袋並於充電孔貼絕緣膠帶，嚴禁放入頭頂置物櫃且機上禁用。",
      "當地電壓 220V（Type C/F 圓孔），吹風機或電棒未支援雙電壓會直接燒毀。",
    ],
    drivingRule: "idp",
    drivingNote: "韓國承認台灣國際駕照，取車須同時出示「台灣駕照正本」與「國際駕照」。",
  },

  // ============ 港澳與中國大陸 ============
  {
    country: "香港",
    entrySummary: "需免費申請「台灣居民預辦入境登記（電子港簽）」並以 A4 白紙印出簽名，或持有效台胞證。",
    requiredDocs: [
      {
        itemId: null,
        name: "紙本電子港簽（或台胞證）",
        target: "carryon",
        perPerson: true,
        note: "電子港簽必須以 A4 白紙印出並簽名，未印出會直接被拒登機",
      },
    ],
    redLines: [
      "手機出示電子港簽無效，務必印出紙本或攜帶有效台胞證。",
      "全面嚴禁攜帶電子菸、加熱菸及相關菸彈入境。",
    ],
    drivingRule: "idp",
  },
  {
    country: "澳門",
    entrySummary: "持有效台灣護照免簽停留 30 天。",
    requiredDocs: [],
    redLines: [
      "全面嚴禁攜帶電子菸與加熱菸入境。",
      "攜帶現金超過 12 萬澳門幣須主動向海關申報。",
    ],
    drivingRule: "idp",
  },
  {
    country: "中國",
    aliases: ["中國大陸", "大陸"],
    entrySummary: "須持有效「台胞證」入境（未辦者僅限指定口岸現場申辦一次性台胞證）。",
    requiredDocs: [
      {
        itemId: null,
        name: "台胞證正本",
        target: "carryon",
        perPerson: true,
        note: "搭機與入住飯店必查，請確認效期有效",
      },
    ],
    redLines: [
      "境內航班安檢嚴格，無 3C 認證標示或容量字跡模糊之行動電源極易被沒收。",
      "當地多數店家以行動支付為主，建議出發前先完成支付寶／微信綁卡與實名認證。",
    ],
    drivingRule: "not_recognized",
    drivingNote: "中國大陸不承認台灣國際駕照，短期觀光無法直接自駕，須於當地考取中國駕照。",
  },

  // ============ 東南亞 ============
  {
    country: "泰國",
    entrySummary: "台灣護照免簽 30 天；須於抵達前 72 小時內免費填寫 TDAC 數位入境卡。",
    requiredDocs: [
      {
        itemId: null,
        name: "泰國 TDAC 數位入境卡 QR Code",
        target: "digital",
        perPerson: true,
        note: "出發前 72 小時內至官方網站免費填寫並截圖（慎防收費假網站）",
      },
    ],
    redLines: [
      "泰國全面嚴禁電子菸與加熱菸，攜帶即屬違法重罰甚至面臨拘留。",
      "入境海關有現金抽查規定，建議隨身備妥等值 1–2 萬泰銖現金。",
    ],
    drivingRule: "idp",
  },
  {
    country: "新加坡",
    entrySummary: "台灣護照免簽 30 天；須於抵達前 72 小時內免費填寫 SGAC 電子入境卡。",
    requiredDocs: [
      {
        itemId: null,
        name: "新加坡 SGAC 電子入境卡憑證",
        target: "digital",
        perPerson: true,
        note: "出發前 72 小時內於官方 ICA 網站或 MyICA App 免費填報，未填恐遭拒登機",
      },
    ],
    redLines: [
      "全面嚴禁攜帶口香糖、電子菸與加熱菸入境。",
      "香菸無免稅額度，即使只帶 1 根也須申報繳稅。",
    ],
    drivingRule: "idp",
  },
  {
    country: "越南",
    entrySummary: "越南本土須提前 2 週申辦 e-Visa（25 美元）並印出紙本；富國島直飛免簽 30 天。",
    requiredDocs: [
      {
        itemId: null,
        name: "越南紙本 e-Visa 電子簽證",
        target: "carryon",
        perPerson: true,
        note: "出發前務必核對姓名拼音與護照號碼並印出紙本（直飛富國島可略過）",
      },
    ],
    redLines: [
      "紙本 e-Visa 姓名或護照號碼錯 1 碼即會被拒登機。",
      "富國島免簽僅限直飛且全程不離開富國島，經河內／胡志明轉機不適用。",
    ],
    drivingRule: "not_recognized",
    drivingNote: "越南不承認台灣標準國際駕照，短期觀光客無法直接租車自駕，建議改用包車或叫車。",
  },
  {
    country: "馬來西亞",
    entrySummary: "台灣護照免簽 30 天；須於抵達前 3 天內免費填寫 MDAC 數位入境卡。",
    requiredDocs: [
      {
        itemId: null,
        name: "馬來西亞 MDAC 數位入境卡憑證",
        target: "digital",
        perPerson: true,
        note: "抵達前 3 天內於官方網站免費填寫（吉隆坡機場可使用自動通關）",
      },
    ],
    redLines: [
      "MDAC 官方填寫完全免費，切勿誤點付費代辦網站。",
      "電壓為 240V（Type G 英式三孔），請備妥對應轉接頭。",
    ],
    drivingRule: "idp",
  },
  {
    country: "印尼",
    aliases: ["峇里島", "巴里島"],
    entrySummary: "建議行前申請 e-VOA 電子落地簽，抵達前 3 天內填寫 All Indonesia 並預繳峇里島觀光稅。",
    requiredDocs: [
      {
        itemId: null,
        name: "印尼 e-VOA 電子落地簽憑證",
        target: "digital",
        perPerson: true,
        note: "行前線上申辦（500,000 印尼盾），亦可現場排落地簽",
      },
      {
        itemId: null,
        name: "All Indonesia 入境申報 QR Code",
        target: "digital",
        perPerson: true,
        note: "抵達前 3 天內線上完成入境與海關整合申報",
      },
      {
        itemId: null,
        name: "峇里島觀光稅繳費憑證",
        target: "digital",
        perPerson: true,
        note: "入境峇里島須繳 150,000 印尼盾，建議透過官方 Love Bali 預繳",
      },
    ],
    redLines: [
      "請勿生飲當地自來水，避免腸胃不適。",
      "藥品嚴禁攜帶含可待因或強效鎮靜成分，處方藥請附英文證明。",
    ],
    drivingRule: "idp",
  },
  {
    country: "菲律賓",
    entrySummary: "台灣護照享 14 天免簽（超過須辦簽證）；出發前 72 小時內須免費填寫 eTravel。",
    requiredDocs: [
      {
        itemId: null,
        name: "菲律賓 eTravel QR Code 截圖",
        target: "digital",
        perPerson: true,
        note: "出發前 72 小時內免費線上填寫，登機與入境皆會查驗",
      },
    ],
    redLines: [
      "14 天免簽不可延期，行程超過 14 天務必事先辦妥簽證。",
      "登機報到時會檢查回程機票憑證與 eTravel QR Code。",
    ],
    drivingRule: "idp",
  },
  {
    country: "柬埔寨",
    entrySummary: "須辦理 e-Visa 電子簽證（建議印出紙本）或落地簽，並於抵達前 7 天內填寫 e-Arrival。",
    requiredDocs: [
      {
        itemId: null,
        name: "柬埔寨紙本 e-Visa",
        target: "carryon",
        perPerson: true,
        note: "核准後務必印出紙本隨身攜帶備查",
      },
      {
        itemId: null,
        name: "柬埔寨 e-Arrival QR Code",
        target: "digital",
        perPerson: true,
        note: "抵達前 7 天內線上完成申報並截圖保存",
      },
    ],
    redLines: [
      "當地通用美金，但有破損、塗鴉或過舊的美金鈔票幾乎拒收，務必準備乾淨新鈔。",
    ],
    drivingRule: "idp",
  },
  {
    country: "寮國",
    entrySummary: "須事先申請 e-Visa 電子簽證，或準備大頭照與美金現金辦理落地簽。",
    requiredDocs: [
      {
        itemId: null,
        name: "寮國 e-Visa 紙本（或落地簽備件）",
        target: "carryon",
        perPerson: true,
        note: "若辦落地簽請額外備妥 2 張大頭照與乾淨無破損美金現金",
      },
    ],
    redLines: [
      "落地簽櫃檯只收乾淨無破損的美金新鈔。",
    ],
    drivingRule: "idp",
  },

  // ============ 歐洲 ============
  {
    country: "英國",
    entrySummary: "自 2025 年起強制行前申請英國 ETA（約 20 英鎊，效期 2 年），無核准無法登機。",
    requiredDocs: [
      {
        itemId: null,
        name: "英國 ETA 電子旅行憑證核准紀錄",
        target: "digital",
        perPerson: true,
        note: "出發前務必透過英國官方 UKVI App 或官網完成核准",
      },
    ],
    redLines: [
      "未取得英國 ETA 核准將直接無法辦理登機手續。",
      "當地為 230V 英式三孔 Type G 插座，須準備對應轉接頭。",
    ],
    drivingRule: "idp",
  },
  {
    country: "法國",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 數位拍照與按指紋。",
    requiredDocs: [],
    redLines: [
      "巴黎與熱門景點扒手極多，護照正本與大額現金請放防盜貼身包。",
      "海關偶會抽查回程機票、住宿確認單與英文旅平險保單。",
    ],
    drivingRule: "idp",
    drivingNote: "法國承認台灣國際駕照（須搭配台灣駕照正本）；租機車前請先確認車行規定。",
  },
  {
    country: "義大利",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "熱門火車站與觀光區扒手多，建議使用防盜貼身包與手機掛繩。",
      "進入教堂不可穿著無袖上衣及短於膝蓋之短褲或短裙。",
    ],
    drivingRule: "idp",
    drivingNote: "義大利承認台灣國際駕照（須搭配台灣駕照正本）；開車請留意古城區 ZTL 限行區域。",
  },
  {
    country: "德國",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "週日多數商店與超市公休，建議提前備妥日用品。",
      "入境海關偶會抽查英文住宿證明、財力證明與申根旅平險保單。",
    ],
    drivingRule: "idp",
    drivingNote: "短期入境 6 個月內可持台灣駕照正本與國際駕照自駕。",
  },
  {
    country: "瑞士",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "瑞士為專用細腳凹槽插座（Type J），一般歐規粗腳轉接頭插不進去，請務必帶細腳 Type C 或專用 Type J。",
    ],
    drivingRule: "idp",
    drivingNote: "入境 1 年內可持台灣駕照正本與國際駕照自駕；上高速公路須購買高速公路通行貼紙。",
  },
  {
    country: "西班牙",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "巴塞隆納與馬德里地鐵扒手極多，用餐時手機切勿平放桌邊。",
    ],
    drivingRule: "idp",
  },
  {
    country: "荷蘭",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "當地高度無現金化，許多店家拒收現金，請務必攜帶支援感應刷卡的海外信用卡。",
    ],
    drivingRule: "idp",
  },
  {
    country: "奧地利",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "大眾運輸採榮譽制，買票後務必打票，未打票被查獲視同逃票重罰。",
    ],
    drivingRule: "idp",
  },
  {
    country: "捷克",
    entrySummary: "申根免簽 90 天（ETIAS 延至 2027）；入境須配合 EES 建檔。",
    requiredDocs: [],
    redLines: [
      "布拉格路邊換匯店常有高額手續費陷阱，建議刷卡或於正規銀行換匯。",
    ],
    drivingRule: "idp",
  },

  // ============ 北美 ============
  {
    country: "美國",
    entrySummary: "赴美觀光、商務或機場轉機皆強制行前申請 ESTA（官方 40.62 美元，效期 2 年）。",
    requiredDocs: [
      {
        itemId: null,
        name: "美國 ESTA 電子旅遊許可核准信",
        target: "digital",
        perPerson: true,
        note: "連轉機都必須提前申請；若更換新護照，舊 ESTA 會失效須重辦",
      },
    ],
    redLines: [
      "託運行李建議使用 TSA 海關鎖，一般鎖頭若遇抽檢恐被海關直接剪開。",
      "嚴禁攜帶任何肉類製品、生鮮蔬果與種子入境。",
    ],
    drivingRule: "idp",
    drivingNote: "多數州承認台灣國際駕照（須搭配台灣駕照正本），建議出發前確認該州租車規定。",
  },
  {
    country: "加拿大",
    entrySummary: "搭機入境或轉機強制行前申請加拿大 eTA（官方 7 加元，最長 5 年）。",
    requiredDocs: [
      {
        itemId: null,
        name: "加拿大 eTA 電子旅行證核准信",
        target: "digital",
        perPerson: true,
        note: "搭機入境或轉機皆須提前於官方 canada.ca/eta 申請，換新護照須重辦",
      },
    ],
    redLines: [
      "大麻產品雖在當地合法，但絕對禁止攜帶任何含大麻成分商品返台。",
    ],
    drivingRule: "idp",
  },

  // ============ 大洋洲 ============
  {
    country: "澳洲",
    entrySummary: "須強制透過官方手機 App《Australian ETA》行前申請電子授權（20 澳幣）。",
    requiredDocs: [
      {
        itemId: null,
        name: "澳洲 ETA 電子旅遊授權核准信",
        target: "digital",
        perPerson: true,
        note: "須使用官方 Australian ETA App 掃描護照晶片申請",
      },
    ],
    redLines: [
      "全球最嚴格生物檢疫：任何食物、泡麵、中藥材、種子、沾泥土鞋底都必須主動申報，未申報重罰上千澳幣。",
    ],
    drivingRule: "idp",
    drivingNote: "澳洲採各州規定，短期觀光須同時攜帶台灣駕照正本與國際駕照。",
  },
  {
    country: "紐西蘭",
    entrySummary: "須行前申請 NZeTA（含 IVL 觀光稅 100 紐元）並填寫紐西蘭旅客聲明（NZTD）。",
    requiredDocs: [
      {
        itemId: null,
        name: "紐西蘭 NZeTA 核准紀錄",
        target: "digital",
        perPerson: true,
        note: "透過官方 App 申請 17 紐元＋IVL 觀光稅 100 紐元",
      },
      {
        itemId: null,
        name: "紐西蘭 NZTD 旅客聲明憑證",
        target: "digital",
        perPerson: true,
        note: "入境前線上填寫完成，通關時系統核對",
      },
    ],
    redLines: [
      "生物檢疫極為嚴格，登山鞋與戶外露營裝備務必徹底刷乾淨零泥土並誠實申報。",
    ],
    drivingRule: "idp",
  },

  // ============ 中東、南亞與北非 ============
  {
    country: "土耳其",
    entrySummary: "行前申請土耳其 e-Visa 電子簽證（系統保險與手續費約 12.55 美元，建議印紙本）。",
    requiredDocs: [
      {
        itemId: null,
        name: "土耳其紙本 e-Visa",
        target: "carryon",
        perPerson: true,
        note: "護照效期自預計離境日起須有 60 天以上，建議印出紙本隨身備查",
      },
      {
        itemId: null,
        name: "土耳其 e-Visa 電子檔",
        target: "digital",
        perPerson: true,
        note: "手機備份 PDF 或截圖以防紙本遺失",
      },
    ],
    redLines: [
      "進入清真寺女性須以頭巾包頭，男女皆不可露肩與膝蓋。",
    ],
    drivingRule: "idp",
  },
  {
    country: "杜拜",
    aliases: ["阿聯", "阿拉伯聯合大公國", "阿布達比"],
    entrySummary: "台灣護照不免簽，須透過航空公司（如阿聯酋）或旅行社事先辦妥阿聯觀光簽證。",
    requiredDocs: [
      {
        itemId: null,
        name: "阿聯觀光簽證紙本",
        target: "carryon",
        perPerson: true,
        note: "須於出發前透過航空公司或旅行社提前申辦核准並印出紙本",
      },
      {
        itemId: null,
        name: "阿聯觀光簽證電子檔",
        target: "digital",
        perPerson: true,
        note: "手機存一份電子檔方便報到與備查",
      },
    ],
    redLines: [
      "嚴格禁帶含罌粟籽或管制止痛成分藥物，處方藥務必隨身附英文診斷證明。",
      "公共場合請遵守當地風俗，禁止過度親密行為與於非許可場所飲酒。",
    ],
    drivingRule: "idp",
  },
  {
    country: "印度",
    entrySummary: "須行前申請印度 e-Visa 電子簽證並印出紙本攜帶。",
    requiredDocs: [
      {
        itemId: null,
        name: "印度 e-Visa 紙本電子簽證",
        target: "carryon",
        perPerson: true,
        note: "核准後請務必印出紙本於登機與入境時出示",
      },
    ],
    redLines: [
      "切勿飲用非密封瓶裝水或生食冰塊，建議隨身備妥腸胃藥與止瀉藥。",
    ],
    drivingRule: "idp",
  },
  {
    country: "埃及",
    entrySummary: "可行前申請 e-Visa 電子簽證，或準備 25 美元現金辦理現場落地簽。",
    requiredDocs: [
      {
        itemId: null,
        name: "埃及 e-Visa（或落地簽 25 美元現金）",
        target: "carryon",
        perPerson: true,
        note: "若辦落地簽請準備乾淨無破損的 25 美元現金",
      },
    ],
    redLines: [
      "全面嚴禁攜帶空拍機（無人機）入境，違者將被沒收並面臨法律責任。",
    ],
    drivingRule: "idp",
  },
];

/** 依國家或城市文字解析對應的 30 國入境把關規則（台灣國內旅遊回傳 null）。 */
export function resolveCountryRequirement(input: {
  country?: string;
  city?: string;
  location?: string;
}): CountryRequirement | null {
  const candidates = [
    input.country?.trim() ?? "",
    input.city?.trim() ?? "",
    input.location?.trim() ?? "",
  ].filter(Boolean);

  // 先透過內建城市／國家目錄推斷標準國名
  for (const text of candidates) {
    const inferred = inferCountryFromText(text);
    if (inferred) {
      if (inferred.name === "台灣") return null;
      const hit = COUNTRY_REQUIREMENTS.find((entry) => entry.country === inferred.name);
      if (hit) return hit;
    }
  }

  // 直接比對國名與別名
  const joined = candidates.join(" ");
  if (/台灣|臺灣|台北|台中|台南|高雄|花蓮|台東|墾丁|澎湖|金門|馬祖/.test(joined) && !/日本|韓國|美國|泰國/.test(joined)) {
    return null;
  }
  for (const entry of COUNTRY_REQUIREMENTS) {
    if (joined.includes(entry.country)) return entry;
    if (entry.aliases?.some((alias) => joined.includes(alias))) return entry;
  }
  return null;
}

export function isDomesticTaiwan(input: { country?: string; city?: string; location?: string }): boolean {
  const candidates = [input.country?.trim() ?? "", input.city?.trim() ?? "", input.location?.trim() ?? ""].filter(
    Boolean,
  );
  if (candidates.length === 0) return false;
  for (const text of candidates) {
    const inferred = inferCountryFromText(text);
    if (inferred) return inferred.name === "台灣";
  }
  return /台灣|臺灣|台北|新北|桃園|台中|台南|高雄|宜蘭|花蓮|台東|屏東|墾丁|澎湖|金門|馬祖|綠島|蘭嶼/.test(
    candidates.join(" "),
  );
}

export type EssentialLockedItem = {
  itemId: string | null;
  customName: string | null;
  name: string;
  categoryId: string;
  target: "digital" | "carryon";
  quantity: number;
  note: string;
  tags: string[];
};

/**
 * 依據目的地國家、同行人數（成人＋小孩）與是否自駕，
 * 僅產出「當地買不到」的救命品項（皆掛上 ESSENTIAL_LOCK_TAG 軟鎖定）。
 * 駕照組合一律拆成獨立品項分別打勾。
 */
export function buildEssentialLockedItems(input: {
  country?: string;
  city?: string;
  location?: string;
  adults: number;
  children: number;
  isDriving: boolean;
}): {
  countryReq: CountryRequirement | null;
  isInternational: boolean;
  items: EssentialLockedItem[];
  drivingWarning: string | null;
} {
  const domestic = isDomesticTaiwan(input);
  const countryReq = domestic ? null : resolveCountryRequirement(input);
  const totalPeople = Math.max(1, Math.floor(input.adults || 1) + Math.max(0, Math.floor(input.children || 0)));

  if (domestic) {
    const items: EssentialLockedItem[] = [];
    if (input.isDriving) {
      items.push({
        itemId: itemIds.driverLicense,
        customName: null,
        name: "駕照正本",
        categoryId: categoryIds.docs,
        target: "carryon",
        quantity: 1,
        note: "國內租車取車必備",
        tags: [ESSENTIAL_LOCK_TAG],
      });
    }
    return { countryReq: null, isInternational: false, items, drivingWarning: null };
  }

  const items: EssentialLockedItem[] = [
    // 出國通用「買不到」實體必帶（隨身不可託運）
    {
      itemId: itemIds.passport,
      customName: null,
      name: "護照正本",
      categoryId: categoryIds.docs,
      target: "carryon",
      quantity: totalPeople,
      note: "確認效期超過 6 個月（當地買不到，請務必隨身攜帶）",
      tags: [ESSENTIAL_LOCK_TAG, "essential_docs"],
    },
    // 出國通用「電子檔」必備
    {
      itemId: itemIds.flightTicket,
      customName: null,
      name: "機票",
      categoryId: categoryIds.docs,
      target: "digital",
      quantity: totalPeople,
      note: "電子機票與登機憑證截圖",
      tags: [ESSENTIAL_LOCK_TAG],
    },
    {
      itemId: itemIds.hotelBooking,
      customName: null,
      name: "住宿確認單",
      categoryId: categoryIds.docs,
      target: "digital",
      quantity: 1,
      note: "飯店英文名稱與地址截圖（海關常抽查）",
      tags: [ESSENTIAL_LOCK_TAG],
    },
    {
      itemId: itemIds.travelInsurance,
      customName: null,
      name: "旅平險保單電子檔",
      categoryId: categoryIds.docs,
      target: "digital",
      quantity: 1,
      note: "存下緊急救援電話與英文保單",
      tags: [ESSENTIAL_LOCK_TAG],
    },
  ];

  // 該國專屬簽證／數位入境卡
  if (countryReq) {
    for (const doc of countryReq.requiredDocs) {
      items.push({
        itemId: doc.itemId,
        customName: doc.itemId ? null : doc.name,
        name: doc.name,
        categoryId: categoryIds.docs,
        target: doc.target,
        quantity: doc.perPerson ? totalPeople : 1,
        note: doc.note,
        tags: doc.target === "carryon" ? [ESSENTIAL_LOCK_TAG, "essential_docs"] : [ESSENTIAL_LOCK_TAG],
      });
    }
  }

  // 海外自駕規定（拆開為獨立品項分別打勾）
  let drivingWarning: string | null = null;
  if (input.isDriving) {
    const rule: DrivingRuleType = countryReq?.drivingRule ?? "idp";
    if (rule === "not_recognized") {
      drivingWarning =
        countryReq?.drivingNote ??
        "此地區不承認台灣國際駕照，短期觀光無法直接自駕，建議改用包車或當地交通。";
    } else if (rule === "jp_translation") {
      items.push(
        {
          itemId: itemIds.driverLicense,
          customName: null,
          name: "駕照正本",
          categoryId: categoryIds.docs,
          target: "carryon",
          quantity: 1,
          note: "日本自駕必備，須與日文譯本同時出示",
          tags: [ESSENTIAL_LOCK_TAG, "essential_docs"],
        },
        {
          itemId: null,
          customName: "駕照日文譯本",
          name: "駕照日文譯本",
          categoryId: categoryIds.docs,
          target: "carryon",
          quantity: 1,
          note: "須由台灣監理所或駐日代表處核發（國際駕照在日本無效）",
          tags: [ESSENTIAL_LOCK_TAG, "essential_docs"],
        },
      );
    } else {
      items.push(
        {
          itemId: itemIds.driverLicense,
          customName: null,
          name: "駕照正本",
          categoryId: categoryIds.docs,
          target: "carryon",
          quantity: 1,
          note: "海外租車須與國際駕照同時出示",
          tags: [ESSENTIAL_LOCK_TAG, "essential_docs"],
        },
        {
          itemId: itemIds.intlLicense,
          customName: null,
          name: "國際駕照",
          categoryId: categoryIds.docs,
          target: "carryon",
          quantity: 1,
          note: "監理所申辦（效期最長 3 年），須搭配台灣駕照正本",
          tags: [ESSENTIAL_LOCK_TAG, "essential_docs"],
        },
      );
    }
  }

  return { countryReq, isInternational: true, items, drivingWarning };
}

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---

# EZpakku 專案開發與產品鐵律

## 0. 線上真實用戶保護紅線（最高原則，絕不可違反）
EZpakku **已有真實用戶在線使用**，任何更新都必須確保「**舊資料不遺失、舊版快取不崩潰、服務零中斷**」：
- **資料庫只增不破壞（Expand-and-Contract）**：絕不對線上 Supabase 執行破壞性變更（不 `DROP TABLE`、不 `DROP COLUMN`、不刪除／改名既有 enum 值、不清空用戶資料表）。新增欄位一律提供安全預設值或允許 `NULL`。
- **向下相容舊資料與舊快取**：讀取 `localStorage`（`STORAGE_KEY`、`DRAFT_KEY`）與雲端舊旅程時，必須對缺漏欄位做安全 fallback（例如舊版包型 `gear_bag`、`tote`、`packing_cube` 永遠保留顯示與圖示對照；舊草稿停在已隱藏步驟時自動安全導向）。
- **API 與 RPC 契約相容**：擴充現有 RPC 或 API 時，新參數一律設預設值，不刪除既有回傳欄位，避免用戶手機尚未重整的舊前端在部署切換瞬間報錯。
- **部署前強制驗收**：每次上線前必跑 `npm run lint && npm run typecheck && npm test -- --run && npm run build` 全部零錯誤才部署；嚴禁拿線上真實用戶資料做測試，測試一律使用本機環境或獨立測試帳號並事後清理。

## 1. 語言與文案規範（最高優先）
- 全站自然語言、註解、文件與 Git Commit Message 一律使用**繁體中文（台灣用語）**，**絕不使用中國用語**。
- 固定專有名詞：一律用「**託運**」（不用托運）、一律用「**包中包**」（不用袋中袋）、數位憑證區簡潔只稱「**電子檔**」。
- **物品與情境名稱不加斜線 `/`**（例如寫「發熱衣」「圍巾」「毛帽」「演唱會追星」，不寫「圍巾/毛帽」）。
- **減少表情符號**：按鈕與標籤保持俐落乾淨，不亂加裝飾性 Emoji。
- **不可動文案**：清單頁分享抽屜的「`產生唯讀連結`」「`產生共編連結`」文字不可任意更動。

## 2. 核心產品規則
- **新建流程**：目前「通用範本」暫時隱藏，點「新建」直接由「旅程資料」開始，共 4 步（`basics → bags → items → name`）；步驟 1 程式碼保留於 `src/components/wizard/step-mode.tsx`。
- **免費旅程欄位**：`FREE_JOURNEY_LIMIT = 5`（點數系統保留供未來解鎖）。
- **電子檔虛擬包（`type: "digital_docs"`）**：
  - 僅**出國行程**自動帶入，台灣國內旅遊不預帶。
  - **不可刪除**（步驟 3 與清單頁與底層 `deleteBag` 皆鎖定）；清單頁與步驟 4 永遠排在最後面。
  - 實體證件（護照正本、紙本簽證、台胞證、駕照正本／譯本／國際駕照）只放實體隨身包，**絕不可掉進電子檔或託運行李箱**。
- **30 國入境把關與自駕規定**：定義於 `src/lib/country-requirements.ts`，駕照組合一律拆成獨立品項分別打勾（日本＝駕照正本＋駕照日文譯本；中越＝不承認國際駕照顯示紅框警語；其餘承認國＝駕照正本＋國際駕照）。
- **導購與 `/rymin` 營運後台**：`/rymin` 發布的雲端 Catalog 同步驅動 `/items`、步驟 4 與清單頁未打勾物品的「推薦 ↗」膠囊；管理員即時統計由 `/api/admin/stats` 提供（伺服器端雙重驗證 `is_admin`）。

## 3. 環境、部署與資料庫
- **正式站**：`https://ezpakku.vercel.app`（Vercel Team：`just-ry`；手動部署指令：`npx --yes vercel@latest deploy --prod --yes --scope just-ry`）
- **GitHub**：`https://github.com/56webb/ezpakku`（主分支 `main`）
- **Supabase**：專案 `ezpakku`（ID `qmjuhixpgxevpgaxpaeb`，區域 `ap-southeast-1`）。
  - 注意：透過 `supabase_mcp` 執行 `apply_migration` 時，請避開含 `DROP` / `DELETE` 的破壞性語句以免觸發互動確認逾時（改用 `ALTER POLICY`、`CREATE OR REPLACE`、`ALTER TABLE ... ADD`）。
- **資安紅線**：`SUPABASE_SERVICE_ROLE_KEY`、`GOOGLE_CLIENT_SECRET`、`LINE_CHANNEL_SECRET` 僅限伺服器端使用，絕不可寫入前端或提交進 Git。

## 4. 開發與驗收指令
- 每次修改後必跑：`npm run lint && npm run typecheck && npm test -- --run`
- 無頭手機瀏覽器實測（免 Chrome 彈窗授權）：先啟動 `PORT=3000 npm run dev`，再以 Playwright Python 環境執行 `scripts/e2e-mobile.py`（Python 環境一律用 `uv` + `.venv`）。

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

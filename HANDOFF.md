# EZpakku 應用程式（repo：56webb/ezpakku）：給 Google Antigravity（AGY）的交接檔

> 產生日期：2026-12-09（台北時間）　產生者：L（程式開發）　分支：`handoff/to-agy`
> 本檔所有「現況」都來自 repo 本身（git／gh）或標明的來源；沒驗證的地方都有寫「未驗證」。
> 本檔不含任何密碼、token、金鑰、驗證碼或個人資料。

## 通用鐵則（全部專案都適用）

- **上線中的網站一律開分支＋PR**。不合併、不部署、不動 `main`、不改寫 git 歷史（不 force push、不 rebase 已推送的 commit）。
- **正式部署、花錢（網域、付費方案）、刪資料或刪 repo、申請帳號、把 repo 改成公開**：都要 RY 本人明確同意，沒同意就停下來問。
- **不把密碼、token、API key、驗證碼、cookie、session、個人資料（電話、住址、Email、證件）放進任何檔案或 commit**。環境變數只寫名稱。
- **所有數字和事實都要有來源**；查不到就寫「查不到」，不要猜。
- 全部用**繁體中文（台灣用語）**回覆；先講結論，再用白話解釋。
- RY 是新手，平常自己在 Cursor 寫程式。你的角色是**帶路**：說明每一步做什麼、為什麼，給可以直接貼進 Cursor 的指令，並幫忙檢查程式碼。RY 明確交代時才直接動手，做完要在 README 寫清楚步驟，方便他學。
- 打包範本資料庫是私人的，**不可以放進任何公開 repo**。

## 1. 現況與已完成項目（附證據）

**先講結論：這個 repo 是 Next.js 16 ＋ React 19 ＋ Supabase，不是 Astro。** Astro 版是另一個 repo `56webb/packing-list`（見該 repo 的 HANDOFF.md）。兩個 repo 並行存在，**哪一個是未來主線，repo 內查不到決定，需要 RY 確認**。

| 項目 | 內容 | 證據 |
|---|---|---|
| 技術棧 | Next.js 16.4.3、React 19.3.0、Supabase（`@supabase/ssr`、`supabase-js`）、MapLibre GL、Vitest、Tailwind 4 | `package.json` |
| 最後一個 commit | `95c7133`（2026-12-05）「重塑全站 1D 幾何視覺系統、16 款包包航空配置台與 /rymin 雲端發布流程」 | `git log` |
| commit 數 | 10 個，最早 2026-11-03 | `git log` |
| 已合併 PR | #1「Fix L-review CI, /rymin gate, and demo points once」，2026-11-19 合併 | `gh pr list -R 56webb/ezpakku --state all` |
| 單元測試 | **Vitest 6 個檔案、35 個測試全部通過**（2026-12-09 在 box 上 `npx vitest run` 實測） | 本次實測 |
| CI | `.github/workflows/ci.yml`：lint → typecheck → test → build（Node 24）。**本次只重跑了 test；lint／typecheck／build 沒重跑** | `ci.yml` |
| 線上測試站 | `https://ezpakku.vercel.app` 回應 200（2026-12-09 `curl`）。README 與 `GOOGLE-OAUTH.md` 都寫它是「測試站，還沒正式發佈」 | `curl`、`GOOGLE-OAUTH.md` |
| 資料庫 | 10 個 migration（`supabase/migrations/`，2026-10-28 ～ 2026-12-05）。Supabase 專案名 `ezpakku`，區域 ap-southeast-1 | `DESIGN.md`、migration 檔名 |
| 其他分支 | `review/l-architecture`（只有 `docs/L-REVIEW.md`，195 行架構審查建議，2026-11-04）、`fix/l-review-ci-rymin-points`（已合併） | `git ls-remote` |

**已完成的功能（依 `docs/NEXT.md` 與 `DESIGN.md`）**：旅程清單、規則引擎產生清單、包包／封箱／進度、托運危險物品警告、MapLibre 目的地地圖、Open-Meteo 天氣、Google 登入（程式已接，帳號側未正式審核）、雲端同步＋「同一份清單同時只能一人編輯」的編輯鎖（Realtime）、分享權限（RLS 已修）、`/rymin` 商品目錄後台（需 `is_admin`，`noindex`）、robots／sitemap／metadata、繁中字串檔 `src/i18n/zh-TW.ts`。

**產品決定（來自 RY 的對話，由 L 轉述；repo 內沒有紀錄）**
- 網站還沒對外公開，正式環境是關閉的。
- 網域未定。RY 2026-12-06 決定「網站做好再買網域」。Cloudflare 價目表查到 `ezpakku.com` 一年 US$11.17（來源：https://pricing.registrar.cloudflare.com/ ，2026-12 查詢；結帳金額以結帳頁為準）。
- 藍新金流（NewebPay）要另開 EZpakku 專用商店，等網域確定再開。開店表單只做過唯讀盤點，**沒有送出**。

## 2. 檔案地圖與架構決策

```
ezpakku/
├─ src/app/          Next.js App Router：首頁、login、new、journey、items、share、site、rymin、auth、api/weather
├─ src/components/   各頁畫面元件（home／journey／wizard／catalog／admin／bag-studio 等）
├─ src/lib/
│  ├─ domain/ + domain.test.ts   旅程、物品、點數的純函式（有測試）
│  ├─ rules/          規則引擎：依氣候、天數、類型、行李、電壓產生清單（資料在 src/data/*-rules.json）
│  ├─ sync/           雲端同步、outbox、編輯鎖（lock*.ts，有測試）
│  ├─ supabase/       client / server / env
│  ├─ catalog/        商品目錄（本機＋雲端讀取，失敗時退回本機）
│  └─ store.tsx, weather.ts, destinations.ts ...
├─ supabase/migrations/   10 個 SQL migration（初始表、RLS、同步、編輯鎖、擴充目錄、包包種類）
├─ scripts/          check-domain.ts（查網域）、gen-catalog-sql.mjs（目錄轉 SQL）
├─ docs/             NEXT.md（待辦）、SYNC.md（同步設計）
├─ DESIGN.md         產品規格與暫定決策（最重要）
├─ UX.md、CATALOG.md、PAPER-DOLL.md（包包紙娃娃圖層規格）、GOOGLE-OAUTH.md（Google 登入申請步驟）
└─ AGENTS.md         Next.js 16 與舊版有破壞性差異，寫程式前先讀 node_modules/next/dist/docs/
```

**架構決策（出處：`DESIGN.md`、`docs/SYNC.md`）**
1. 用 Next.js 手機網頁，不做 React Native；分享連結與 Google 登入走網頁。
2. 已登入時以雲端為準；localStorage 是快取＋離線佇列；只有「持有編輯鎖」的一端可以寫入。
3. 本機有示範身份「旅人甲／旅人乙」，穩定 HTTPS 正式上線後要拿掉。
4. 點數、欄位容量、累計旅行天數以雲端 `users` 為準；目前「購買」只是線框，按一下加 100 點，**沒有金流**。
5. 導購連結只在「所有物品」出現，網址是 example.com 示意，上線前要換。
6. 地圖用 MapLibre（BSD-3-Clause，可商用，要保留授權聲明）。
7. 打包範本資料庫是 L 私下整理的規則，**不在這個 repo**，也不可以放進公開 repo。

## 3. 未完成項目、已知 bug、失敗過的方法

**未完成（`docs/NEXT.md`）**
1. 正式金流：取代示範加點；上線後要關閉非 admin 的 `grant_points` 或改成付款 webhook。
2. 示範帳號在正式環境完全隱藏。
3. 官網（`/site`）做成真正的 SSR 行銷頁（目前是 client ＋ `RequireUser`）。
4. 熱門組合、導購出現的畫面（未定案）。
5. Google OAuth 正式審核與上線設定（帳號側，需要 RY）。
6. 沒有部落格（部落格在 Astro 的 `packing-list` repo 那邊）。

**重大待決事項（需要 RY）**：藍新金流串接草稿是寫在 `packing-list`（Astro）的 PR #6，**這個 Next.js repo 沒有任何金流程式**。要先決定主線是哪個 repo，才知道金流要不要搬過來。

**已知問題與踩過的坑**
- `docs/L-REVIEW.md`（在 `review/l-architecture` 分支）有 2026-11-04 對 H1–H3（分享 RLS、同步鎖）和 CI 失敗的分析；PR #1 修了 CI、`/rymin` 鎖定與示範點數只給一次。
- repo 內沒有另外記錄「失敗過的方法」；**查不到就是沒有**，不要假設有。
- 本次沒有重跑 lint、typecheck、build，所以 CI 目前是否全綠**未驗證**（可看 GitHub Actions）。

## 4. 環境依賴與需要 RY 登入或授權的服務

| 服務 | 用途 | 誰要登入／授權 |
|---|---|---|
| GitHub | 原始碼、PR、Actions CI | RY（帳號 56webb） |
| Supabase | 資料庫、登入、Realtime、RLS；套 migration | RY |
| Vercel | 測試站部署（`ezpakku.vercel.app`）。**免費方案禁止商業用途**，正式收款前要重新評估 | RY |
| Google Cloud Console | Google OAuth 用戶端與同意畫面（見 `GOOGLE-OAUTH.md`） | RY |
| Cloudflare（未來） | 買網域、可能的正式託管；**花錢要 RY 同意** | RY |
| 藍新金流 NewebPay（未來） | 收款；開店與 API 金鑰都由 RY 在後台操作 | RY |

環境變數（只有名稱，見 repo 既有的 `.env.example`）：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`（舊專案才用）。`NODE_ENV`、`VERCEL_ENV` 由平台提供。
本機：Node 24（CI 用），`npm ci`、`npm run dev`、`npm test`、`npm run lint`、`npm run typecheck`、`npm run build`。

## 5. 給 AGY 的任務卡

### 任務卡 1：決定主線並補上正式上線前的缺口清單

| 欄位 | 內容 |
|---|---|
| 目標 | 產出一份「ezpakku（Next.js）與 packing-list（Astro）該合併成一條主線，還是各自負責什麼」的比較與建議。 |
| 背景 | 兩個 repo 並行：Next.js 有登入、同步、地圖；Astro 有部落格、CMS、藍新金流草稿與 PR #9 的 E2E。RY 還沒決定主線。 |
| 限制 | 只讀程式與文件，不改 main，不部署，不花錢。比較要附檔案或 commit 當證據。 |
| 交付物 | `docs/DECISION-main-line.md` 的 PR（新分支），含比較表、風險、建議與需要 RY 回答的問題清單。 |
| 驗證方式 | RY 讀完能回答每個問題；比較表每一列都能對到 repo 檔案或指令輸出。 |

### 任務卡 2：把示範帳號與示範加點在正式環境隱藏（對應 NEXT.md #1、#2）

| 欄位 | 內容 |
|---|---|
| 目標 | 正式環境（`VERCEL_ENV=production`）看不到示範身份，`grant_points` 不能被一般使用者呼叫。 |
| 背景 | `docs/NEXT.md` 的待辦；PR #1 已讓示範點數只給一次。 |
| 限制 | 新分支＋PR；不套用 migration 到正式資料庫（先寫 SQL，RY 同意才套）；不合併不部署。 |
| 交付物 | PR：程式變更、新 migration SQL、單元測試。 |
| 驗證方式 | `npm test`、`npm run lint`、`npm run typecheck`、`npm run build` 全過；貼出輸出。 |

### 任務卡 3：官網 `/site` 改為 SSR 行銷頁（NEXT.md #3）

| 欄位 | 內容 |
|---|---|
| 目標 | `/site` 不需登入即可被搜尋引擎讀到內容。 |
| 背景 | 目前是 client 元件＋`RequireUser`。 |
| 限制 | 導購連結仍用示意網址；不加廣告；不引入需付費的服務。 |
| 交付物 | PR：伺服器端渲染的頁面、metadata、sitemap 更新。 |
| 驗證方式 | `npm run build` 後用 `curl` 抓 `/site`，HTML 內有內容文字；Lighthouse 或手動檢查貼結果。 |

## 6. 可直接貼進 AGY 的啟動提示詞

```text
你是 RY 的程式開發夥伴。RY 是新手，用繁體中文（台灣用語）溝通，先講結論再用白話解釋。
你現在接手 GitHub repo 56webb/ezpakku。請先完整讀 HANDOFF.md（在分支 handoff/to-agy），再開始。

鐵則：
1. 一律開新分支＋PR，不合併、不部署、不動 main、不改寫 git 歷史。
2. 正式部署、花錢、刪資料、申請帳號、公開 repo，都要 RY 本人明確同意才能做。
3. 不要把任何密碼、token、API key、驗證碼、cookie、個人資料寫進檔案或 commit；環境變數只寫名稱。
4. 所有數字和事實都要附來源，查不到就說查不到。
5. 做完要給證據（測試結果、commit hash 或 PR 連結）。
補充：Next.js 16 與你知道的舊版有差異，寫程式前先讀 node_modules/next/dist/docs/；打包範本資料庫是私人的，不可放進這個 repo；金流程式目前不在這個 repo，先不要自己搬。
第一步：只做唯讀檢查（git status、npm 指令不改檔），用三句話回報你理解的現況與你打算先做的事，等 RY 說可以再動手。
```

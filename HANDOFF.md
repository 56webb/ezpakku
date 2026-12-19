# EZpakku 完整交接（Cursor → Gemini IDE）

更新日期：2026-12-05  
交接目的：在 Gemini IDE 接續開發與部署。規格以 repo 內文件為準；本檔是「現況＋決策＋下一步」。

---

## 1. 產品是什麼

手機優先的旅行打包清單 **EZpakku**。

- 選模式（細節控／通用範本，**選定後不可切換**）→ 地點／天數／出發日 → 包包 → 物品分袋 → 分享
- 免費 2 個旅程欄位；100 點永久加一格（扣點與加欄位同一次更新）
- 單選物品必須立刻依志願序放進包包（無「稍後分配」）；可再點「已放入」改包
- 介面：**繁體中文**、手機優先
- 完整規格：`DESIGN.md`；紙娃娃：`PAPER-DOLL.md`；同步：`docs/SYNC.md`；catalog：`CATALOG.md`
- Cursor／Agent 規則：`.cursor/rules/ezpakku.mdc`、`AGENTS.md`（Next.js 請讀 `node_modules/next/dist/docs/`）
- L（協作者）意見只供參考，不自動照做：`.cursor/rules/collab-l.mdc`、`docs/L-REVIEW.md`

---

## 2. 技術棧與倉庫

| 項目 | 值 |
| --- | --- |
| Framework | Next.js 16 + React 19 + Tailwind |
| 後端／Auth／DB | Supabase（專案名 `ezpakku`，區域 ap-southeast-1） |
| 部署 | Vercel team `just-ry`，專案 `ezpakku` |
| GitHub | https://github.com/56webb/ezpakku |
| 正式站 | https://ezpakku.vercel.app |
| 本機路徑 | `/Users/chang/EZpakku_V2` |

**Git 現況（2026-12-05）**

- `main` 與 `fix/l-review-ci-rymin-points` 都在 **`e8e9f3c`**
- Commit 訊息：`Ship catalog UI, Taiwan-first map, weather, and edit-lock realtime.`
- 工作區幾乎乾淨；僅未追蹤 `refs/`（參考圖，不要當正式資產亂部署）
- 正式站曾以 CLI 部署：`dpl_BorHGUp54qfSPcnqhqhJGh6wkruL`（2026-11-19 READY）。之後若只 push `main`，確認 Vercel Git 連線是否自動部；不通就用 `vercel deploy --prod`

---

## 3. 主人偏好（必遵）

1. **直接用正式站測試** → 功能改完就部署到 https://ezpakku.vercel.app，不要只停本機  
2. 介面繁體中文  
3. 標成「暫定」的產品規則，主人沒改口前不要擅自換一套  
4. 不要把 **service role** 放進前端  
5. 沒有 Supabase env 時可用本機示範帳；正式環境目標是拿掉示範帳（尚未做完）

---

## 4. 重要網址

### App
- https://ezpakku.vercel.app/
- https://ezpakku.vercel.app/login
- https://ezpakku.vercel.app/new
- https://ezpakku.vercel.app/items
- https://ezpakku.vercel.app/site
- https://ezpakku.vercel.app/journey/[id]
- https://ezpakku.vercel.app/share/[token]
- https://ezpakku.vercel.app/rymin（Catalog 後台，需 `is_admin`）
- https://ezpakku.vercel.app/auth/callback

### Supabase
- Dashboard：https://supabase.com/dashboard/project/qmjuhixpgxevpgaxpaeb
- API：https://qmjuhixpgxevpgaxpaeb.supabase.co
- Auth callback（Google 重新導向 URI 必須一字不差）：  
  `https://qmjuhixpgxevpgaxpaeb.supabase.co/auth/v1/callback`
- Auth providers：…/auth/providers  
- URL Configuration：…/auth/url-configuration  
  - Site URL：`https://ezpakku.vercel.app`  
  - Redirect URLs：`http://localhost:3000/auth/callback`、`https://ezpakku.vercel.app/auth/callback`

### Google Cloud
- OAuth 用戶端（網頁應用程式）  
- JS 來源：`http://localhost:3000`、`https://ezpakku.vercel.app`  
- 重新導向 URI：僅 Supabase callback（上面那條）  
- 同意畫面應用名稱建議 EZpakku；畫面仍可能顯示 `*.supabase.co`（正常，非詐騙；要美化需自訂 Auth 網域）

### Vercel
- Team：`just-ry`  
- Project ID：`prj_jBDrvDtZ2fRGOT0yqruq6AacQfrT`  
- Env（Production／Preview／Development 皆有）：  
  - `NEXT_PUBLIC_SUPABASE_URL`  
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`  
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`  
- 本機：`.env.local`（已有同樣變數；勿 commit）

---

## 5. 帳號與權限

- 主人 Google：`skunkqq@gmail.com`（顯示名 朴信男）
- `public.users.is_admin = true`（可進 `/rymin`）
- 其他登入者預設 **不能** 進後台（會 404）
- 示範帳「旅人甲／乙」仍在登入頁（無／未就緒雲端或本機開發用）；正式環境隱藏尚未做

---

## 6. 已完成（這段對話＋先前 backlog）

### 產品／App
- 雲端同步骨架：編輯鎖、outbox、新建／複製／刪除上雲、衝突 pull
- Catalog `/rymin`：`is_admin` 閘道、`noindex`
- UI／打包大王物品、志願序自動入袋、建立時自動勾選建議
- 天氣：Open-Meteo API route + `WeatherHint`
- 地圖：初始 **台灣置中**、zoom ≈ 5.4、底圖改 **OpenFreeMap liberty（亮色）**、圓點青綠色  
  - 檔案：`src/components/destination-map.tsx`  
  - 曾有 bug：`fitBounds` 把全世界塞進畫面 → 已拿掉
- L1 大檔拆分：  
  - `src/components/wizard/*`  
  - `src/components/admin/*`  
  - `src/lib/domain/*`（`@/lib/domain` 仍可 import）
- Realtime 編輯鎖監聽：`src/lib/sync/lock-watch*.ts` + `use-edit-lock.ts`；migration 已加 publication
- SEO／i18n 起手、Vitest＋CI

### 基礎設施
- Supabase 專案曾暫停 → 已喚醒；Realtime publication for `journey_edit_locks` 已套
- Google OAuth 端到端打通（曾踩坑：`provider is not enabled`、`redirect_uri_mismatch`）
- Vercel 已寫入 Supabase 公開 env 並能上 production

---

## 7. 未完成／已知落差（優先看這裡）

見 `docs/NEXT.md`，重點：

1. **`/rymin` 仍多為瀏覽器 localStorage 草稿**；不是業界完整「後台寫雲端 → App 讀已發布」。雲端 catalog 讀有 fallback；**寫入上雲／發布流程未做完**（`CATALOG.md`）
2. **正式金流**；示範加點 `grant_points` 上線策略
3. **正式環境隱藏示範帳**
4. **L2** 官網真正 SSR 行銷頁
5. 熱門組合、導購出現畫面（未定案）
6. Google OAuth 正式審核／品牌同意畫面優化（自訂 Auth 網域）
7. 本機未追蹤 `refs/`：僅參考圖，勿當產品依賴

本地尚有 migration 檔（多半已寫入 repo，雲端是否全部 apply 請在 Supabase 再對一次）：

- `supabase/migrations/20261110153000_expand_packing_catalog.sql`
- `supabase/migrations/20261110160000_bag_prefs_and_defaults.sql`
- `supabase/migrations/20261119102000_edit_lock_realtime.sql`（Realtime：已確認 publication）
- `supabase/migrations/20261105024500_demo_points_once.sql`

---

## 8. 關鍵程式位置

| 主題 | 路徑 |
| --- | --- |
| 全域狀態 | `src/lib/store.tsx` |
| Domain 規則 | `src/lib/domain/*` |
| 同步／鎖 | `src/lib/sync/*`、`src/hooks/use-edit-lock.ts` |
| 建立流程 UI | `src/components/wizard-screen.tsx` + `src/components/wizard/*` |
| 清單頁 | `src/components/journey-screen.tsx` |
| 地圖 | `src/components/destination-map.tsx` |
| 天氣 | `src/lib/weather.ts`、`src/app/api/weather/route.ts`、`src/components/weather-hint.tsx` |
| Catalog 本機 | `src/lib/catalog/local.ts`、`src/hooks/use-catalog.ts` |
| 後台頁閘道 | `src/app/rymin/page.tsx` |
| 規則引擎 | `src/lib/rules/generator.ts`、`src/data/*-rules.json` |
| 目的地資料 | `src/lib/destinations.ts` |

---

## 9. 常用指令

```bash
cd /Users/chang/EZpakku_V2
npm install
npm run dev          # http://localhost:3000
npm test -- --run
npx tsc --noEmit
npm run build

# 正式部署（主人偏好）
# 1) commit + push main
# 2) 若 Git 自動部署沒觸發：
npx vercel@latest deploy --prod --yes --scope just-ry
```

測試帳：Google `skunkqq@gmail.com`。後台：登入後開 `/rymin`。

---

## 10. 給下一個 Agent 的工作原則

1. 先讀 `DESIGN.md` + 本 `HANDOFF.md` + `docs/NEXT.md`
2. 改完 → **部署正式站**（除非主人說不要）
3. 介面繁中；手機優先
4. 單選必分袋、模式鎖定、欄位／點數規則不可破壞
5. L 的意見評估後再採納，衝突以主人／DESIGN 為準
6. 密鑰：只用 publishable／anon；勿把 Client Secret／service role 寫進前端或 git
7. Next.js API 以套件內 docs 為準（`AGENTS.md`）

---

## 11. 建議下一步（若主人沒指定）

**A. 產品感最高：** `/rymin` 儲存／發布寫進 Supabase（結束 localStorage 營運草稿）  
**B. 上線清理：** 正式環境隱藏示範帳  
**C. 小修：** 地圖再調亮度／縮放（若正式站還不滿意）

開場可問主人：先做 A／B／C，或貼具體需求。

---

## 12. 一句話現況

EZpakku 已可在正式站用 **Google 登入**、主人可進 **`/rymin`**、地圖以台灣為中心且較亮；核心打包／同步／鎖已有。最大產品落差是 **營運後台尚未真正寫雲端 catalog**，以及示範帳／金流尚未收斂到上線態。

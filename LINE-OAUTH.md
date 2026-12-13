# LINE 登入申請與設定步驟

EZpakku 透過 Next.js 伺服器端 Route Handler（`/api/auth/line/login` 與 `/api/auth/line/callback`）串接 **LINE Login v2.1**，驗證成功後再於伺服器端以 Supabase Admin 建立／對應帳號並寫入標準 Supabase Auth Session Cookie（**所有密鑰均只存在伺服器端，不暴露給前端**）。

---

## 1. LINE Developers Console

1. 打開 https://developers.line.biz/console/ 並登入 LINE 帳號
2. 選擇或新建一個 **Provider**（例如 `EZpakku`）
3. 點選「**Create a new channel**」→ 選擇「**LINE Login**」
4. 填寫基本資訊：
   - Channel name：`EZpakku`
   - Channel description：旅行打包清單
   - App types：勾選 **Web app**
5. 建立完成後：
   - 在 **Basic settings** 分頁複製 **Channel ID** 與 **Channel secret**
   - 切到 **LINE Login** 分頁，在 **Callback URL** 加入以下兩條（一行一條，必須一字不差）：
     - `https://ezpakku.vercel.app/api/auth/line/callback`
     - `http://localhost:3000/api/auth/line/callback`
6. 狀態切換：
   - 開發測試時為 `Developing`（只有加入 Tester 的 LINE 帳號能登）
   - 要讓所有一般使用者都能用 LINE 登入時，點右上角按鈕切換成 **`Published`**

---

## 2. Supabase Service Role Key

1. 打開 https://supabase.com/dashboard/project/qmjuhixpgxevpgaxpaeb/settings/api
2. 複製 **`service_role`（secret）** 金鑰（或新版 Secret API Key）
3. 確認絕不要把這個金鑰加上 `NEXT_PUBLIC_` 前綴，也不要 commit 進 Git

---

## 3. 填入環境變數

在 **Vercel**（Project → Settings → Environment Variables，Production / Preview / Development）以及本機 **`.env.local`** 加入以下 3 個變數：

```bash
LINE_CHANNEL_ID=你的_LINE_Login_Channel_ID
LINE_CHANNEL_SECRET=你的_LINE_Login_Channel_Secret
SUPABASE_SERVICE_ROLE_KEY=你的_Supabase_Service_Role_Key
```

設定完成後重新部署（或重啟 `npm run dev`），即可在 `/login` 與首頁右上角「切換帳號」選單直接以 LINE 登入與切換帳號。

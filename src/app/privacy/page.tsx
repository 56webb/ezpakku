import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "隱私權政策",
  description: "EZpakku 旅行打包清單系統之隱私權保護與資料使用說明。",
};

/** EZpakku 隱私權政策頁面（亦供 Google / LINE OAuth 同意畫面連結使用） */
export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-dvh bg-[#F6F8F5] px-4 py-8 text-[#102A22]">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#DCE5DF] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-[#E8EFEA] pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#1F7A54]">EZPAKKU LEGAL</p>
            <h1 className="mt-1 text-2xl font-bold text-[#102A22]">隱私權政策</h1>
          </div>
          <Link
            href="/"
            className="rounded-full border border-[#D4E0D8] bg-[#F6F8F5] px-3.5 py-1.5 text-sm font-medium text-[#1F7A54] transition hover:bg-[#EAF3EE]"
          >
            回到首頁
          </Link>
        </div>

        <p className="text-xs text-[#5B7068]">最後更新日期：2026 年 12 月 14 日</p>

        <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#2C423A]">
          <section>
            <h2 className="text-base font-bold text-[#102A22]">一、我們蒐集的資料</h2>
            <p className="mt-2">
              當您使用 EZpakku（以下簡稱「本服務」）時，我們僅蒐集提供打包清單與雲端同步功能所必要的最少資料：
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>第三方登入基本資訊</strong>：若您選擇透過 Google 或 LINE 登入，我們僅會取得您授權的基本識別資訊（如顯示名稱、電子郵件地址與大頭貼網址），用於建立帳號與辨識身分。
              </li>
              <li>
                <strong>您主動建立的旅程與打包資料</strong>：包含您輸入的目的地、旅遊日期、包包配置、物品清單與勾選進度。
              </li>
              <li>
                <strong>基本運作紀錄</strong>：為維持系統穩定與排除異常，伺服器可能暫存必要的連線錯誤紀錄。
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">二、資料的使用方式</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>提供跨裝置的旅程打包清單儲存、雲端同步與旅伴共編功能。</li>
              <li>依據您選擇的目的地與日期查詢當地天氣預報、電壓與插座資訊（僅傳送地點座標與日期，不含個人身分資料）。</li>
              <li>
                <strong>行程文字解析</strong>：當您使用「貼行程產清單」功能時，系統會在送交 AI 補抽活動前自動遮罩護照號碼、身分證字號、電話與訂位代號；<strong>行程原文不會留存於伺服器或紀錄檔中</strong>，僅保存去識別化的內容雜湊與結構化打包訊號。
              </li>
              <li>我們<strong>不會</strong>將您的個人資料出售、出租或交換給任何第三方廣告商。</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">三、資料儲存與安全</h2>
            <p className="mt-2">
              您的資料會儲存於瀏覽器本機空間（localStorage）及受加密傳輸保護的雲端資料庫（Supabase）。您可以隨時在帳號設定中登出，或聯絡我們要求刪除您的雲端帳號與全部旅程資料。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">四、聯絡我們</h2>
            <p className="mt-2">
              如對本隱私權政策有任何疑問，或希望查詢、匯出、刪除您的個人資料，請來信至：{" "}
              <a
                href="mailto:skunkqq@gmail.com"
                className="font-semibold text-[#1F7A54] underline underline-offset-2"
              >
                skunkqq@gmail.com
              </a>
              。
            </p>
          </section>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-[#E8EFEA] pt-4 text-xs text-[#6B8078]">
          <span>© 2026 EZpakku</span>
          <Link href="/terms" className="font-medium text-[#1F7A54] hover:underline">
            查看服務條款
          </Link>
        </div>
      </div>
    </main>
  );
}

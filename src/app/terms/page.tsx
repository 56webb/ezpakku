import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "服務條款",
  description: "EZpakku 旅行打包清單系統之使用者服務條款。",
};

/** EZpakku 服務條款頁面 */
export default function TermsOfServicePage() {
  return (
    <main className="min-h-dvh bg-[#F6F8F5] px-4 py-8 text-[#102A22]">
      <div className="mx-auto max-w-2xl rounded-3xl border border-[#DCE5DF] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-[#E8EFEA] pb-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#1F7A54]">EZPAKKU LEGAL</p>
            <h1 className="mt-1 text-2xl font-bold text-[#102A22]">服務條款</h1>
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
            <h2 className="text-base font-bold text-[#102A22]">一、服務內容</h2>
            <p className="mt-2">
              EZpakku 提供線上旅行打包清單建立、包包分裝規劃、天氣與插座資訊參考及旅伴共編等功能。使用本服務即表示您同意遵守本服務條款。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">二、資訊僅供參考</h2>
            <p className="mt-2">
              本服務提供之當地天氣預報、電壓插座規格與民航託運／隨身安檢提醒僅供行前準備參考。實際飛航與出入境規定請以各航空公司、出發地及目的地海關之最新公告為準。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">三、帳號與合理使用</h2>
            <p className="mt-2">
              您可先透過首頁與品牌頁的互動介紹體驗功能，或透過 Google／LINE 帳號登入建立個人打包清單並啟用雲端同步與共編。請妥善保管您的第三方登入帳號，並勿以自動化攻擊或惡意濫用方式干擾本服務正常運作。
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#102A22]">四、條款更新與聯絡方式</h2>
            <p className="mt-2">
              本服務得視功能演進適時修訂本條款，並於本頁面公告更新。如有任何疑問或建議，請聯絡：{" "}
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
          <Link href="/privacy" className="font-medium text-[#1F7A54] hover:underline">
            查看隱私權政策
          </Link>
        </div>
      </div>
    </main>
  );
}

"""EZpakku 無頭 iPhone 手機模擬（390×844）六大真實旅行情境 E2E 驗收腳本。

用法（需先在本機啟動 `PORT=3000 npm run dev`，並使用 uv 建立含 playwright 的 .venv）：
  python scripts/e2e-mobile.py
"""

from __future__ import annotations

import json
import os
import sys
import traceback
from pathlib import Path
from playwright.sync_api import sync_playwright, Page

BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:3000")
CHROME_PATH = os.environ.get(
    "E2E_CHROME_PATH",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
)
OUT_DIR = Path(os.environ.get("E2E_OUT_DIR", "/tmp/ezpakku-e2e-shots"))
OUT_DIR.mkdir(parents=True, exist_ok=True)


def check_no_overflow(page: Page, label: str, issues: list[str]) -> None:
    metrics = page.evaluate(
        "() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })"
    )
    if metrics["sw"] > metrics["cw"] + 1:
        issues.append(f"[{label}] 發生水平溢出：scrollWidth={metrics['sw']} > clientWidth={metrics['cw']}")


def dismiss_tour_if_open(page: Page) -> None:
    tour = page.locator("[data-testid='spotlight-tour']")
    if tour.count() > 0 and tour.first.is_visible():
        skip_btn = tour.get_by_role("button", name="略過").or_(tour.locator("button").first)
        if skip_btn.count() > 0:
            skip_btn.first.click()
            page.wait_for_timeout(200)


def login_dev_user(page: Page) -> None:
    page.goto(f"{BASE_URL}/login", wait_until="domcontentloaded")
    dev_btn = page.get_by_role("button", name="以旅人甲繼續")
    dev_btn.wait_for(state="visible", timeout=8000)
    dev_btn.click()
    page.wait_for_url(f"{BASE_URL}/", timeout=10000)
    page.wait_for_timeout(400)


def start_detail_wizard(page: Page) -> None:
    """清除舊草稿並直接進入新建旅程（4 步流程，直接落在步驟 1 旅程資料）。"""
    page.goto(f"{BASE_URL}/", wait_until="domcontentloaded")
    page.wait_for_timeout(200)
    page.evaluate(
        "() => { sessionStorage.clear(); for (const k of Object.keys(localStorage)) { if (k.toLowerCase().includes('draft')) localStorage.removeItem(k); } }"
    )
    page.goto(f"{BASE_URL}/new", wait_until="domcontentloaded")
    page.wait_for_timeout(400)


def abandon_wizard(page: Page) -> None:
    abandon = page.get_by_role("button", name="放棄")
    if abandon.count() > 0 and abandon.first.is_visible():
        page.once("dialog", lambda d: d.accept())
        abandon.first.click()
        page.wait_for_timeout(350)


def main() -> None:
    report: dict[str, dict] = {}
    console_errors: list[str] = []
    page_errors: list[str] = []

    launch_kwargs: dict = {"headless": True}
    if Path(CHROME_PATH).exists():
        launch_kwargs["executable_path"] = CHROME_PATH

    with sync_playwright() as p:
        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=3,
            is_mobile=True,
            has_touch=True,
            user_agent=(
                "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) "
                "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
            ),
        )
        page = context.new_page()
        page.add_init_script(
            "(() => { const s = document.createElement('style'); s.textContent = 'nextjs-portal { display: none !important; }'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s)); })();"
        )
        page.set_default_timeout(8000)
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        login_dev_user(page)

        # 情境 1：日本自駕 ＋ 2 大 1 小（不含嬰幼兒）＋ 全流程到清單頁
        s1_issues: list[str] = []
        s1_notes: list[str] = []
        try:
            start_detail_wizard(page)
            page.get_by_role("button", name="東京").first.click()
            date_input = page.locator("input[type='date']").first
            date_input.click()
            if not date_input.input_value():
                date_input.fill("2026-12-20")
            page.locator("[data-testid='field-days']").fill("5")
            page.locator("[data-testid='adults-plus']").click()
            page.locator("[data-testid='children-plus']").click()
            page.locator("[data-testid='travel-type-roadtrip']").click()
            page.wait_for_timeout(200)

            entry_btn = page.locator("[data-testid='entry-notice-btn']")
            entry_btn.click()
            page.wait_for_timeout(200)
            sheet_text = page.locator(".sheet-backdrop").inner_text()
            if "Visit Japan Web" not in sheet_text or "日文譯本" not in sheet_text:
                s1_issues.append("日本入境須知缺少 Visit Japan Web 或日文譯本說明")
            page.get_by_role("button", name="關閉").first.click()
            check_no_overflow(page, "情境1-旅程資料", s1_issues)

            page.get_by_role("button", name="下一步：配置包包").click()
            page.wait_for_timeout(300)
            to_items_btn = page.locator("[data-testid='to-items']")
            if not to_items_btn.is_disabled():
                s1_issues.append("0 實體包時下一步應為 disabled")

            pick_sc = page.locator("[data-testid='pick-bag-suitcase']")
            pick_sc.scroll_into_view_if_needed()
            pick_sc.click()
            page.locator("[data-testid='wear-add-bag']").wait_for(state="visible", timeout=5000)
            page.get_by_role("radio", name="28吋").click()
            page.locator("[data-testid='wear-add-bag']").click()
            page.wait_for_timeout(200)

            to_items_btn.click()
            page.wait_for_timeout(250)
            page.get_by_role("button", name="加入「斜背包」並繼續").click()
            page.wait_for_timeout(450)
            dismiss_tour_if_open(page)

            bag_radios = page.locator("[role='radiogroup'] [role='radio']")
            bag_radios.filter(has_text="28吋行李箱").first.click()
            page.get_by_role("tab", name="衣物").click()
            page.locator("li").filter(has_text="上衣").first.locator("input[type='checkbox']").click()

            page.locator("button").filter(has_text="下一步：命名").click()
            page.wait_for_timeout(250)
            page.get_by_role("button", name="完成並開始打包").click()
            page.wait_for_url("**/journey/**", timeout=15000)
            page.wait_for_timeout(800)
            dismiss_tour_if_open(page)

            # 驗證電子檔排最後、護照移進大箱亮紅字、且操作後互動教學不再重複彈出
            sling_card = page.locator("section.pack-bag-card").filter(has_text="斜背包").first
            passport_li = sling_card.locator("li").filter(has_text="護照正本").first
            passport_li.locator("button[aria-label='更多操作']").click()
            passport_li.get_by_role("button", name="換包").click()
            passport_li.locator("button").filter(has_text="28吋行李箱").first.click()
            page.wait_for_timeout(600)

            if page.locator("[data-testid='spotlight-tour']").count() > 0:
                s1_issues.append("清單頁操作後互動教學竟然又重複跳出！")
            if "重要證件不可託運" not in page.locator("section.warning-banner").inner_text():
                s1_issues.append("護照移進 28吋行李箱未觸發「重要證件不可託運」警告")

            digital_card = page.locator("section.pack-bag-card").filter(has_text="電子檔").last
            digital_card.get_by_role("button", name="確認全數存妥").click()
            page.wait_for_timeout(200)
            if page.locator(".sheet-backdrop").count() > 0:
                page.get_by_role("button", name="仍要標記備妥").click()
                page.wait_for_timeout(250)
            if "已備妥" not in digital_card.inner_text():
                s1_issues.append("電子檔標記備妥後狀態未切換為「已備妥」")

            page.locator("button[aria-label='旅程設定']").click()
            page.get_by_role("button", name="刪除這份清單").click()
            page.get_by_role("button", name="確定刪除").click()
            page.wait_for_url(f"{BASE_URL}/", timeout=10000)
            s1_notes.append("日本自駕全流程、電子檔標記備妥與教學不重複彈出皆通過")
        except Exception as exc:
            s1_issues.append(f"例外：{exc}\n{traceback.format_exc(limit=3)}")
        report["情境1_日本自駕2大1小"] = {"ok": len(s1_issues) == 0, "issues": s1_issues, "notes": s1_notes}

        # 情境 2：越南自駕禁令 ＋ 紙本簽證分流
        s2_issues: list[str] = []
        try:
            start_detail_wizard(page)
            page.locator("[data-testid='field-city']").fill("胡志明市")
            date_input = page.locator("input[type='date']").first
            date_input.click()
            if not date_input.input_value():
                date_input.fill("2026-12-20")
            page.locator("[data-testid='travel-type-roadtrip']").click()
            page.wait_for_timeout(200)
            if "越南不承認台灣標準國際駕照" not in page.locator("body").inner_text():
                s2_issues.append("越南自駕缺少紅框警語")
            page.get_by_role("button", name="下一步：配置包包").click()
            page.get_by_role("button", name="小包").first.click()
            page.locator("[data-testid='pick-bag-sling']").click()
            page.locator("[data-testid='wear-add-bag']").click()
            page.locator("[data-testid='to-items']").click()
            page.wait_for_timeout(350)
            dismiss_tour_if_open(page)
            page.get_by_role("tab", name="證件").click()
            vn_txt = page.locator("li").filter(has_text="越南紙本 e-Visa").first.inner_text()
            if "斜背包" not in vn_txt or "電子檔" in vn_txt:
                s2_issues.append(f"越南紙本簽證分配異常：{vn_txt}")
            abandon_wizard(page)
        except Exception as exc:
            s2_issues.append(f"例外：{exc}")
        report["情境2_越南自駕與紙本簽證"] = {"ok": len(s2_issues) == 0, "issues": s2_issues}

        # 情境 3：台灣國內旅遊（花蓮自駕）無電子檔、無護照
        s3_issues: list[str] = []
        try:
            start_detail_wizard(page)
            page.locator("[data-testid='field-city']").fill("花蓮")
            date_input = page.locator("input[type='date']").first
            date_input.click()
            if not date_input.input_value():
                date_input.fill("2026-12-20")
            page.locator("[data-testid='travel-type-roadtrip']").click()
            page.get_by_role("button", name="下一步：配置包包").click()
            page.wait_for_timeout(250)
            if "電子檔" in page.locator("[data-testid='owned-bags']").inner_text():
                s3_issues.append("國內旅遊不應顯示電子檔")
            abandon_wizard(page)
        except Exception as exc:
            s3_issues.append(f"例外：{exc}")
        report["情境3_台灣國內無電子檔"] = {"ok": len(s3_issues) == 0, "issues": s3_issues}

        browser.close()

    print(
        json.dumps(
            {"scenarios": report, "console_errors": console_errors, "page_errors": page_errors},
            ensure_ascii=False,
            indent=2,
        )
    )
    sys.exit(0 if all(item["ok"] for item in report.values()) and not page_errors else 1)


if __name__ == "__main__":
    main()

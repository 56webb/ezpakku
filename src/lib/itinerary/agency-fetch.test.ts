import { describe, expect, it } from "vitest";
import {
  extractTextFromAgencyHtml,
  isPrivateOrReservedIp,
  validateAgencyUrl,
} from "@/lib/itinerary/agency-fetch";

describe("agency-fetch SSRF & whitelist", () => {
  it("僅允許白名單內旅行社 https 網址，拒絕非白名單、http、javascript 與內網位址", () => {
    const okLion = validateAgencyUrl("https://travel.liontravel.com/detail?NormGroupID=123");
    expect(okLion.ok).toBe(true);
    if (okLion.ok) expect(okLion.agency.name).toBe("雄獅旅遊");

    const okCola = validateAgencyUrl("https://www.colatour.com.tw/C10A_TourSell/C10A03_TourItinerary.aspx");
    expect(okCola.ok).toBe(true);

    // 拒絕 http / javascript / 非旅行社 / IP / 帶帳密 / 非 443 埠
    expect(validateAgencyUrl("http://travel.liontravel.com/detail").ok).toBe(false);
    expect(validateAgencyUrl("javascript:alert(1)").ok).toBe(false);
    expect(validateAgencyUrl("https://example.com/tour").ok).toBe(false);
    expect(validateAgencyUrl("https://evil-liontravel.com/tour").ok).toBe(false);
    expect(validateAgencyUrl("https://169.254.169.254/latest/meta-data").ok).toBe(false);
    expect(validateAgencyUrl("https://127.0.0.1/admin").ok).toBe(false);
    expect(validateAgencyUrl("https://user:pass@travel.liontravel.com/a").ok).toBe(false);
    expect(validateAgencyUrl("https://travel.liontravel.com:8443/a").ok).toBe(false);
  });

  it("isPrivateOrReservedIp 正確攔截所有內網、Loopback、Metadata 與 IPv4-mapped IPv6", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:169.254.169.254")).toBe(true);

    // 公開 IP 放行
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrReservedIp("1.1.1.1")).toBe(false);
  });

  it("extractTextFromAgencyHtml 移除 script/style/nav/footer 並保留乾淨每日行程換行", () => {
    const html = `
      <html>
        <head><title>藏王行程</title><style>.a{color:red}</style></head>
        <body>
          <nav>網站導覽列 登入 會員</nav>
          <main>
            <h1>藏王樹冰 5 日</h1>
            <p>DAY 1 桃園機場 → 仙台空港</p>
            <div>住宿：仙台大都會飯店</div>
          </main>
          <script>alert("xss")</script>
          <footer>版權所有</footer>
        </body>
      </html>
    `;
    const text = extractTextFromAgencyHtml(html);
    expect(text).toContain("藏王樹冰 5 日");
    expect(text).toContain("DAY 1 桃園機場 → 仙台空港");
    expect(text).toContain("住宿：仙台大都會飯店");
    expect(text).not.toContain("alert");
    expect(text).not.toContain("網站導覽列");
    expect(text).not.toContain("版權所有");
  });
});

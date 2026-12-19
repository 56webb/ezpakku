import type { CatalogAffiliate, CatalogItemCountryLink } from "@/lib/catalog/types";
import { resolveEsimCountry } from "@/lib/esim-recommendations";
import { countryCodeFromName } from "@/lib/rules/generator";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";

export type CountryLinkOption = {
  code: string;
  label: string;
};

/** 供 /rymin「依國家導購」下拉使用的國碼與區域清單 */
export const COUNTRY_LINK_OPTIONS: readonly CountryLinkOption[] = [
  { code: "JP", label: "日本" },
  { code: "KR", label: "韓國" },
  { code: "TH", label: "泰國" },
  { code: "VN", label: "越南" },
  { code: "CN", label: "中國" },
  { code: "HK", label: "香港" },
  { code: "MO", label: "澳門" },
  { code: "SG", label: "新加坡" },
  { code: "MY", label: "馬來西亞" },
  { code: "ID", label: "印尼" },
  { code: "PH", label: "菲律賓" },
  { code: "TW", label: "台灣" },
  { code: "US", label: "美國" },
  { code: "CA", label: "加拿大" },
  { code: "GB", label: "英國" },
  { code: "FR", label: "法國" },
  { code: "DE", label: "德國" },
  { code: "IT", label: "義大利" },
  { code: "ES", label: "西班牙" },
  { code: "CH", label: "瑞士" },
  { code: "NL", label: "荷蘭" },
  { code: "AT", label: "奧地利" },
  { code: "CZ", label: "捷克" },
  { code: "GR", label: "希臘" },
  { code: "TR", label: "土耳其" },
  { code: "AU", label: "澳洲" },
  { code: "NZ", label: "紐西蘭" },
  { code: "IS", label: "冰島" },
  { code: "ASIA", label: "亞洲（區域）" },
  { code: "EUROPE", label: "歐洲（區域）" },
  { code: "GLOBAL", label: "全球通用" },
];

const EXTRA_NAME_TO_CODE: Record<string, string> = {
  台灣: "TW",
  臺灣: "TW",
  香港: "HK",
  澳門: "MO",
  新加坡: "SG",
  馬來西亞: "MY",
  印尼: "ID",
  菲律賓: "PH",
  美國: "US",
  加拿大: "CA",
  英國: "GB",
  法國: "FR",
  德國: "DE",
  義大利: "IT",
  西班牙: "ES",
  瑞士: "CH",
  荷蘭: "NL",
  奧地利: "AT",
  捷克: "CZ",
  希臘: "GR",
  土耳其: "TR",
  澳洲: "AU",
  紐西蘭: "NZ",
  冰島: "IS",
  中國: "CN",
  日本: "JP",
  韓國: "KR",
  泰國: "TH",
  越南: "VN",
};

const CODE_TO_SHORT_LABEL = new Map<string, string>([
  ...COUNTRY_LINK_OPTIONS.map((opt) => [
    opt.code,
    opt.code === "ASIA"
      ? "亞洲"
      : opt.code === "EUROPE"
        ? "歐洲"
        : opt.code === "GLOBAL"
          ? "全球"
          : opt.label,
  ] as const),
]);

const ASIA_CODES = new Set([
  "JP",
  "KR",
  "TH",
  "VN",
  "CN",
  "HK",
  "MO",
  "SG",
  "MY",
  "ID",
  "PH",
  "TW",
]);

const EUROPE_CODES = new Set([
  "GB",
  "FR",
  "DE",
  "IT",
  "ES",
  "CH",
  "NL",
  "AT",
  "CZ",
  "GR",
  "IS",
  "PT",
  "BE",
  "SE",
  "NO",
  "DK",
  "FI",
  "PL",
  "HU",
  "IE",
]);

export function resolveLocationCountryContext(location: string): {
  countryCode: string | null;
  regionCode: "ASIA" | "EUROPE" | null;
  countryLabel: string | null;
} {
  const resolved = resolveEsimCountry(location);
  let countryCode: string | null = null;
  if (resolved.country) {
    countryCode =
      countryCodeFromName(resolved.country) ?? EXTRA_NAME_TO_CODE[resolved.country] ?? null;
  }
  if (!countryCode && location.trim()) {
    countryCode = countryCodeFromName(location.trim());
  }

  let regionCode: "ASIA" | "EUROPE" | null = null;
  if (countryCode && ASIA_CODES.has(countryCode)) regionCode = "ASIA";
  else if (countryCode && EUROPE_CODES.has(countryCode)) regionCode = "EUROPE";
  else if (resolved.region === "東北亞" || resolved.region === "東南亞") regionCode = "ASIA";
  else if (resolved.region === "歐洲多國") regionCode = "EUROPE";

  return {
    countryCode,
    regionCode,
    countryLabel: resolved.country ?? (countryCode ? CODE_TO_SHORT_LABEL.get(countryCode) ?? null : null),
  };
}

function isUsableAffiliateUrl(raw: string | null | undefined): raw is string {
  const u = (raw ?? "").trim();
  return isSafeExternalUrl(u, false) && !/^https:\/\/([^/]*\.)?example\.com(\/|$)/i.test(u);
}

export function resolveCountryLinkForItem(params: {
  itemId: string | null;
  itemName: string;
  location: string;
  countryLinks: readonly CatalogItemCountryLink[];
  affiliatesById: ReadonlyMap<string, CatalogAffiliate>;
  defaultAffiliateUrl: string | null;
  defaultButtonText: string;
  defaultGuideUrl: string | null;
}): {
  affiliateUrl: string | null;
  buttonText: string;
  guideUrl: string | null;
  countryCode: string | null;
  matchedScope: "country" | "region" | "global" | "default";
} {
  const {
    itemId,
    itemName,
    location,
    countryLinks,
    affiliatesById,
    defaultAffiliateUrl,
    defaultButtonText,
    defaultGuideUrl,
  } = params;

  const { countryCode, regionCode, countryLabel } = resolveLocationCountryContext(location);
  const candidates = itemId
    ? countryLinks
        .filter((entry) => entry.itemId === itemId)
        .slice()
        .sort((a, b) => a.priority - b.priority)
    : [];

  let matched: CatalogItemCountryLink | null = null;
  let matchedScope: "country" | "region" | "global" | "default" = "default";

  if (countryCode) {
    const exact = candidates.find((entry) => entry.countryCode.toUpperCase() === countryCode);
    if (exact) {
      matched = exact;
      matchedScope = "country";
    }
  }
  if (!matched && regionCode) {
    const region = candidates.find((entry) => entry.countryCode.toUpperCase() === regionCode);
    if (region) {
      matched = region;
      matchedScope = "region";
    }
  }
  if (!matched) {
    const global = candidates.find((entry) => entry.countryCode.toUpperCase() === "GLOBAL");
    if (global) {
      matched = global;
      matchedScope = "global";
    }
  }

  if (!matched) {
    return {
      affiliateUrl: isUsableAffiliateUrl(defaultAffiliateUrl) ? defaultAffiliateUrl.trim() : null,
      buttonText: defaultButtonText || "推薦",
      guideUrl: toSafeHref(defaultGuideUrl, false),
      countryCode,
      matchedScope: "default",
    };
  }

  const matchedAff = matched.affiliateId ? affiliatesById.get(matched.affiliateId) : undefined;
  const affUrl =
    matchedAff && matchedAff.isActive && isUsableAffiliateUrl(matchedAff.url)
      ? matchedAff.url.trim()
      : isUsableAffiliateUrl(defaultAffiliateUrl)
        ? defaultAffiliateUrl.trim()
        : null;

  const guideUrl = toSafeHref(matched.guideUrl, false) ?? toSafeHref(defaultGuideUrl, false);
  const customBtn = matched.buttonText.trim();
  const scopeLabel =
    matchedScope === "country"
      ? countryLabel ?? CODE_TO_SHORT_LABEL.get(matched.countryCode.toUpperCase()) ?? ""
      : CODE_TO_SHORT_LABEL.get(matched.countryCode.toUpperCase()) ?? "";
  const isEsimItem = /esim/i.test(itemName);
  const autoBtn =
    scopeLabel && isEsimItem
      ? `${scopeLabel} eSIM 購買`
      : scopeLabel
        ? `${scopeLabel}推薦`
        : defaultButtonText || "推薦";

  return {
    affiliateUrl: affUrl,
    buttonText: customBtn || matchedAff?.buttonText?.trim() || autoBtn,
    guideUrl,
    countryCode: countryCode ?? matched.countryCode.toUpperCase(),
    matchedScope,
  };
}

import { ensureUuid } from "@/components/admin/utils";
import { createDefaultCatalog } from "@/lib/catalog/local";
import type {
  CatalogAffiliate,
  CatalogBagPreset,
  CatalogItemCountryLink,
  CatalogItemRow,
  CatalogItemRule,
  CatalogSafetyTag,
  CatalogState,
} from "@/lib/catalog/types";
import { LEGACY_BAG_TYPE_FALLBACK } from "@/lib/constants";
import type { ClimateChoice, LuggagePlan, TravelType } from "@/lib/rules/generator";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { BagType } from "@/lib/types";

export type CloudCatalogMeta = {
  version: number;
  publishedAt: string | null;
  notes: string;
};

export type AdminCloudFetchResult = {
  catalog: CatalogState;
  meta: CloudCatalogMeta;
  hasCloudItems: boolean;
};

export type PublishCatalogResult =
  | {
      ok: true;
      catalog: CatalogState;
      meta: CloudCatalogMeta;
      usedLegacyBagFallback: boolean;
    }
  | {
      ok: false;
      error: string;
    };

function mapItemRow(item: Record<string, unknown>, index: number): CatalogItemRow {
  const defaultBag = (item.default_bag === "personal" ? "personal" : "main") as "personal" | "main";
  const bagPrefs = Array.isArray(item.bag_prefs) ? (item.bag_prefs as CatalogItemRow["bagPrefs"]) : [];
  return {
    id: item.id as string,
    categoryId: item.category_id as string,
    subgroup: typeof item.subgroup === "string" && item.subgroup.trim() ? item.subgroup.trim() : null,
    name: item.name as string,
    description: (item.description as string) ?? "",
    templateKey: (item.template_key as string | null) ?? null,
    defaultBag,
    bagPrefs,
    tags: Array.isArray(item.tags) ? (item.tags as string[]) : [],
    note: (item.note as string) ?? "",
    affiliateId: (item.affiliate_id as string | null) ?? null,
    affiliateUrl: (item.affiliate_url as string | null) ?? null,
    guideUrl: (item.guide_url as string | null) ?? null,
    isActive: Boolean(item.is_active),
    sortOrder: Number(item.sort_order ?? index),
  };
}

function mapAffiliateRow(row: Record<string, unknown>): CatalogAffiliate {
  return {
    id: row.id as string,
    key: row.key as string,
    label: row.label as string,
    url: row.url as string,
    platform: (row.platform as string) ?? "",
    buttonText: typeof row.button_text === "string" ? row.button_text.trim() : "",
    isActive: Boolean(row.is_active),
  };
}

function mapCountryLinkRow(row: Record<string, unknown>, index: number): CatalogItemCountryLink {
  return {
    id: String(row.id),
    itemId: String(row.item_id),
    countryCode: String(row.country_code ?? "").trim().toUpperCase(),
    affiliateId: (row.affiliate_id as string | null) ?? null,
    guideUrl: (row.guide_url as string | null) ?? null,
    buttonText: typeof row.button_text === "string" ? row.button_text : "",
    priority: Number(row.priority ?? (index + 1) * 10),
  };
}

function mapRuleRow(row: Record<string, unknown>): CatalogItemRule {
  return {
    itemId: row.item_id as string,
    international: typeof row.international === "boolean" ? row.international : null,
    climates: Array.isArray(row.climates) ? (row.climates as ClimateChoice[]) : [],
    travelTypes: Array.isArray(row.travel_types) ? (row.travel_types as TravelType[]) : [],
    luggage: Array.isArray(row.luggage)
      ? (row.luggage.filter((entry) => entry === "checked") as LuggagePlan[])
      : [],
    needsAdapter: typeof row.needs_adapter === "boolean" ? row.needs_adapter : null,
    highVoltage: typeof row.high_voltage === "boolean" ? row.high_voltage : null,
    minDays: typeof row.min_days === "number" ? row.min_days : null,
  };
}

function mapSafetyTagRow(row: Record<string, unknown>): CatalogSafetyTag {
  return {
    id: row.id as string,
    label: row.label as string,
    title: row.title as string,
    detail: row.detail as string,
    forbidChecked: Boolean(row.forbid_checked),
    internationalOnly: Boolean(row.international_only),
  };
}

function mapPresetRows(
  presets: Record<string, unknown>[],
  bags: Record<string, unknown>[],
): CatalogBagPreset[] {
  const bagsByPreset = new Map<string, CatalogBagPreset["bags"]>();
  for (const bag of bags) {
    const presetId = bag.preset_id as string;
    const list = bagsByPreset.get(presetId) ?? [];
    list.push({
      id: bag.id as string,
      name: bag.name as string,
      type: bag.type as BagType,
      color: (bag.color as string) || "#1F7A54",
      kind: (bag.kind as CatalogBagPreset["bags"][number]["kind"]) || "other",
      sortOrder: Number(bag.sort_order ?? list.length),
    });
    bagsByPreset.set(presetId, list);
  }
  return presets.map((preset, index) => ({
    id: preset.id as string,
    key: preset.key as string,
    name: preset.name as string,
    summary: (preset.summary as string) ?? "",
    luggagePlan: preset.luggage_plan === "checked" ? "checked" : null,
    isActive: Boolean(preset.is_active),
    sortOrder: Number(preset.sort_order ?? index),
    bags: (bagsByPreset.get(preset.id as string) ?? []).sort((a, b) => a.sortOrder - b.sortOrder),
  }));
}

/** 一般旅人端讀取已上架的雲端 Catalog；失敗則回 null（呼叫端沿用本機）。 */
export async function fetchCloudCatalog(): Promise<Partial<CatalogState> | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const [
      { data: items },
      { data: affiliates },
      { data: rules },
      { data: safetyTags },
      { data: presets },
      { data: presetBags },
      { data: meta },
      { data: countryLinksData },
    ] = await Promise.all([
      supabase
        .from("items")
        .select(
          "id, category_id, subgroup, name, description, template_key, default_bag, bag_prefs, tags, note, affiliate_id, affiliate_url, guide_url, is_active, sort_order",
        )
        .eq("is_active", true)
        .order("sort_order"),
      supabase.from("affiliates").select("id, key, label, url, platform, button_text, is_active").eq("is_active", true),
      supabase.from("item_rules").select("*"),
      supabase.from("safety_tags").select("id, label, title, detail, forbid_checked, international_only"),
      supabase.from("bag_presets").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("bag_preset_bags").select("*").order("sort_order"),
      supabase.from("catalog_meta").select("version").eq("id", 1).maybeSingle(),
      supabase.from("item_country_links").select("*").order("priority"),
    ]);
    if (!items?.length) return null;

    const base = createDefaultCatalog();
    const mappedItems = items.map((row, idx) => mapItemRow(row as Record<string, unknown>, idx));
    const mappedAffiliates = (affiliates ?? []).map((row) => mapAffiliateRow(row as Record<string, unknown>));
    const mappedRules = (rules ?? []).map((row) => mapRuleRow(row as Record<string, unknown>));
    const mappedTags = (safetyTags ?? []).map((row) => mapSafetyTagRow(row as Record<string, unknown>));
    const mappedPresets = mapPresetRows(
      (presets ?? []) as Record<string, unknown>[],
      (presetBags ?? []) as Record<string, unknown>[],
    );
    const mappedCountryLinks = (countryLinksData ?? []).map((row, idx) =>
      mapCountryLinkRow(row as Record<string, unknown>, idx),
    );

    return {
      items: mappedItems,
      affiliates: mappedAffiliates.length ? mappedAffiliates : base.affiliates,
      rules: mappedRules.length ? mappedRules : base.rules,
      safetyTags: mappedTags.length ? mappedTags : base.safetyTags,
      presets: mappedPresets.length ? mappedPresets : base.presets,
      countryLinks: mappedCountryLinks,
      version: Number(meta?.version ?? base.version),
    };
  } catch {
    return null;
  }
}

/** `/rymin` 後台完整讀取雲端 Catalog（含下架與停用項目及版本資訊）。 */
export async function fetchAdminCloudCatalog(): Promise<AdminCloudFetchResult | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const [
      { data: items, error: itemsError },
      { data: affiliates },
      { data: rules },
      { data: safetyTags },
      { data: presets },
      { data: presetBags },
      { data: meta },
      { data: countryLinksData },
    ] = await Promise.all([
      supabase
        .from("items")
        .select(
          "id, category_id, subgroup, name, description, template_key, default_bag, bag_prefs, tags, note, affiliate_id, affiliate_url, guide_url, is_active, sort_order",
        )
        .order("sort_order"),
      supabase.from("affiliates").select("id, key, label, url, platform, button_text, is_active").order("key"),
      supabase.from("item_rules").select("*"),
      supabase.from("safety_tags").select("id, label, title, detail, forbid_checked, international_only"),
      supabase.from("bag_presets").select("*").order("sort_order"),
      supabase.from("bag_preset_bags").select("*").order("sort_order"),
      supabase.from("catalog_meta").select("version, published_at, notes").eq("id", 1).maybeSingle(),
      supabase.from("item_country_links").select("*").order("priority"),
    ]);
    if (itemsError) return null;

    const base = createDefaultCatalog();
    const hasCloudItems = Boolean(items?.length);
    const mappedItems = hasCloudItems
      ? items!.map((row, idx) => mapItemRow(row as Record<string, unknown>, idx))
      : base.items;
    const mappedAffiliates = affiliates?.length
      ? affiliates.map((row) => mapAffiliateRow(row as Record<string, unknown>))
      : base.affiliates;
    const mappedRules = rules?.length
      ? rules.map((row) => mapRuleRow(row as Record<string, unknown>))
      : base.rules;
    const mappedTags = safetyTags?.length
      ? safetyTags.map((row) => mapSafetyTagRow(row as Record<string, unknown>))
      : base.safetyTags;
    const mappedPresets = presets?.length
      ? mapPresetRows(presets as Record<string, unknown>[], (presetBags ?? []) as Record<string, unknown>[])
      : base.presets;
    const mappedCountryLinks = (countryLinksData ?? []).map((row, idx) =>
      mapCountryLinkRow(row as Record<string, unknown>, idx),
    );

    const version = Number(meta?.version ?? base.version);
    return {
      hasCloudItems,
      meta: {
        version,
        publishedAt: (meta?.published_at as string | null) ?? null,
        notes: (meta?.notes as string) ?? "",
      },
      catalog: {
        items: mappedItems,
        affiliates: mappedAffiliates,
        rules: mappedRules,
        safetyTags: mappedTags,
        presets: mappedPresets,
        countryLinks: mappedCountryLinks,
        version,
      },
    };
  } catch {
    return null;
  }
}

/**
 * 將 `/rymin` 目前草稿發布至 Supabase 雲端 Catalog。
 * 嚴格使用已登入 admin 的瀏覽器 client（依 RLS `private.is_admin()` 驗證），絕不碰 service role。
 */
export async function publishCloudCatalog(
  draft: CatalogState,
  notes = "",
): Promise<PublishCatalogResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "目前環境未設定 Supabase，僅能使用本機草稿。" };
  }

  try {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      return { ok: false, error: "請先登入管理者帳號再發布至雲端。" };
    }

    // 1. 先正規化並同步 affiliates（比對雲端既有 key 保留原 UUID，避免 upsert 改動主鍵撞到 items_affiliate_id_fkey）
    const affiliateIdMap = new Map<string, string>();
    const normalizedAffiliates: CatalogAffiliate[] = [];
    if (draft.affiliates.length > 0) {
      const { data: existingAffRows } = await supabase.from("affiliates").select("id, key");
      const existingIdByKey = new Map<string, string>();
      for (const row of existingAffRows ?? []) {
        const k = String(row.key ?? "").trim();
        const id = String(row.id ?? "").trim();
        if (k && id) existingIdByKey.set(k, id);
      }

      const dedupByKey = new Map<
        string,
        {
          id: string;
          key: string;
          label: string;
          url: string;
          platform: string;
          button_text: string;
          is_active: boolean;
          updated_at: string;
        }
      >();
      for (const entry of draft.affiliates) {
        const key = entry.key.trim();
        if (!key) continue;
        const resolvedId = existingIdByKey.get(key) ?? ensureUuid(entry.id, "affiliate");
        dedupByKey.set(key, {
          id: resolvedId,
          key,
          label: entry.label.trim(),
          url: entry.url.trim(),
          platform: entry.platform.trim(),
          button_text: (entry.buttonText ?? "").trim().slice(0, 24),
          is_active: entry.isActive,
          updated_at: new Date().toISOString(),
        });
      }

      const affiliateRows = [...dedupByKey.values()];
      const { data: savedAffiliates, error: affErr } = await supabase
        .from("affiliates")
        .upsert(affiliateRows, { onConflict: "key" })
        .select("id, key, label, url, platform, button_text, is_active");
      if (affErr) return { ok: false, error: `業配資料寫入失敗：${affErr.message}` };

      const byKey = new Map<string, CatalogAffiliate>();
      for (const row of savedAffiliates ?? []) {
        const mapped = mapAffiliateRow(row as Record<string, unknown>);
        byKey.set(mapped.key, mapped);
        normalizedAffiliates.push(mapped);
      }
      for (const original of draft.affiliates) {
        const saved = byKey.get(original.key.trim());
        if (saved) affiliateIdMap.set(original.id, saved.id);
      }
    }

    // 2. 正規化並同步 items（保留雲端既有 template_key 對應 UUID、去重 id、防止 unique 衝突）
    const { data: existingCloudItemRows } = await supabase
      .from("items")
      .select("id, template_key");
    const existingItemIdByTemplateKey = new Map<string, string>();
    for (const row of existingCloudItemRows ?? []) {
      const tk = typeof row.template_key === "string" ? row.template_key.trim() : "";
      const id = String(row.id ?? "").trim();
      if (tk && id) existingItemIdByTemplateKey.set(tk, id);
    }

    const itemIdMap = new Map<string, string>();
    const usedTemplateKeys = new Set<string>();
    const dedupItemsById = new Map<string, CatalogItemRow>();

    draft.items.forEach((item, index) => {
      const rawTk = item.templateKey?.trim() || null;
      const cloudIdForTk = rawTk ? existingItemIdByTemplateKey.get(rawTk) : undefined;
      const resolvedId = cloudIdForTk ?? ensureUuid(item.id, "item");
      itemIdMap.set(item.id, resolvedId);

      // 防止草稿中兩筆物品共用同一個 template_key 撞到 DB unique index
      let safeTemplateKey = rawTk;
      if (safeTemplateKey) {
        if (usedTemplateKeys.has(safeTemplateKey)) {
          safeTemplateKey = null;
        } else {
          usedTemplateKeys.add(safeTemplateKey);
        }
      }

      const resolvedAffiliateId = item.affiliateId
        ? affiliateIdMap.get(item.affiliateId) ?? null
        : null;

      dedupItemsById.set(resolvedId, {
        ...item,
        id: resolvedId,
        affiliateId: resolvedAffiliateId,
        templateKey: safeTemplateKey,
        sortOrder: index,
      });
    });

    const normalizedItems: CatalogItemRow[] = [...dedupItemsById.values()];

    if (normalizedItems.length > 0) {
      const itemRows = normalizedItems.map((item) => ({
        id: item.id,
        category_id: item.categoryId,
        subgroup: item.subgroup?.trim() || null,
        name: item.name.trim(),
        description: item.description.trim(),
        template_key: item.templateKey,
        default_bag: item.defaultBag,
        bag_prefs: item.bagPrefs,
        tags: item.tags,
        note: item.note.trim(),
        affiliate_id: item.affiliateId,
        affiliate_url: item.affiliateUrl,
        guide_url: item.guideUrl?.trim() || null,
        is_active: item.isActive,
        sort_order: item.sortOrder,
      }));
      const { error: itemsErr } = await supabase
        .from("items")
        .upsert(itemRows, { onConflict: "id" });
      if (itemsErr) return { ok: false, error: `物品資料寫入失敗：${itemsErr.message}` };
    }

    // 對於雲端存在但已不在目前草稿的舊物品，改為軟下架以保護既有旅程外鍵
    const activeIds = new Set(normalizedItems.map((item) => item.id));
    const removedIds = (existingCloudItemRows ?? [])
      .map((row) => row.id as string)
      .filter((id) => !activeIds.has(id));
    if (removedIds.length > 0) {
      await supabase.from("items").update({ is_active: false }).in("id", removedIds);
    }

    // 3. 同步 item_rules（依 item_id 去重，避免單批 upsert 撞重複鍵）
    const dedupRules = new Map<string, CatalogItemRule>();
    for (const rule of draft.rules) {
      const mappedItemId = itemIdMap.get(rule.itemId) ?? ensureUuid(rule.itemId, "item");
      if (activeIds.has(mappedItemId)) {
        dedupRules.set(mappedItemId, { ...rule, itemId: mappedItemId });
      }
    }
    const normalizedRules: CatalogItemRule[] = [...dedupRules.values()];

    if (normalizedRules.length > 0) {
      const ruleRows = normalizedRules.map((rule) => ({
        item_id: rule.itemId,
        international: rule.international,
        climates: rule.climates,
        travel_types: rule.travelTypes,
        luggage: rule.luggage,
        needs_adapter: rule.needsAdapter,
        high_voltage: rule.highVoltage,
        min_days: rule.minDays,
      }));
      const { error: rulesErr } = await supabase
        .from("item_rules")
        .upsert(ruleRows, { onConflict: "item_id" });
      if (rulesErr) return { ok: false, error: `物品規則寫入失敗：${rulesErr.message}` };
    }

    const { data: existingRules } = await supabase.from("item_rules").select("item_id");
    const keptRuleIds = new Set(normalizedRules.map((r) => r.itemId));
    const staleRuleIds = (existingRules ?? [])
      .map((row) => row.item_id as string)
      .filter((id) => !keptRuleIds.has(id));
    if (staleRuleIds.length > 0) {
      await supabase.from("item_rules").delete().in("item_id", staleRuleIds);
    }

    // 3b. 同步 item_country_links（依國家導購與介紹文章對照）
    const activeAffiliateIdSet = new Set(normalizedAffiliates.map((entry) => entry.id));
    const normalizedCountryLinks: CatalogItemCountryLink[] = [];
    for (const link of draft.countryLinks ?? []) {
      const mappedItemId = itemIdMap.get(link.itemId) ?? ensureUuid(link.itemId, "item");
      if (!activeIds.has(mappedItemId)) continue;
      const mappedAffId = link.affiliateId
        ? (affiliateIdMap.get(link.affiliateId) ?? ensureUuid(link.affiliateId, "affiliate"))
        : null;
      const resolvedAffId = mappedAffId && activeAffiliateIdSet.has(mappedAffId) ? mappedAffId : null;
      normalizedCountryLinks.push({
        id: ensureUuid(link.id, "cl"),
        itemId: mappedItemId,
        countryCode: link.countryCode.trim().toUpperCase(),
        affiliateId: resolvedAffId,
        guideUrl: link.guideUrl?.trim() || null,
        buttonText: link.buttonText.trim(),
        priority: Number(link.priority) || 10,
      });
    }
    const { error: delLinksErr } = await supabase
      .from("item_country_links")
      .delete()
      .neq("id", "00000000-0000-0000-0000-000000000000");
    if (delLinksErr) {
      return { ok: false, error: `國家對照表清理失敗：${delLinksErr.message}` };
    }
    if (normalizedCountryLinks.length > 0) {
      const { error: insLinksErr } = await supabase.from("item_country_links").insert(
        normalizedCountryLinks.map((entry) => ({
          id: entry.id,
          item_id: entry.itemId,
          country_code: entry.countryCode,
          affiliate_id: entry.affiliateId,
          guide_url: entry.guideUrl,
          button_text: entry.buttonText,
          priority: entry.priority,
        })),
      );
      if (insLinksErr) {
        return { ok: false, error: `國家對照表寫入失敗：${insLinksErr.message}` };
      }
    }

    // 4. 同步 safety_tags（依 id 去重）
    if (draft.safetyTags.length > 0) {
      const dedupTags = new Map<
        string,
        {
          id: string;
          label: string;
          title: string;
          detail: string;
          forbid_checked: boolean;
          international_only: boolean;
          updated_at: string;
        }
      >();
      for (const tag of draft.safetyTags) {
        const id = tag.id.trim();
        if (!id) continue;
        dedupTags.set(id, {
          id,
          label: tag.label,
          title: tag.title,
          detail: tag.detail,
          forbid_checked: tag.forbidChecked,
          international_only: tag.internationalOnly,
          updated_at: new Date().toISOString(),
        });
      }
      const tagRows = [...dedupTags.values()];
      if (tagRows.length > 0) {
        const { error: tagsErr } = await supabase
          .from("safety_tags")
          .upsert(tagRows, { onConflict: "id" });
        if (tagsErr) return { ok: false, error: `安全標籤寫入失敗：${tagsErr.message}` };
      }
    }

    // 5. 同步 bag_presets 與 bag_preset_bags（先保留雲端既有 key 的原 UUID，避免撞到 bag_preset_bags_preset_id_fkey）
    let usedLegacyBagFallback = false;
    const normalizedPresets: CatalogBagPreset[] = [];
    if (draft.presets.length > 0) {
      const { data: existingPresetRows } = await supabase.from("bag_presets").select("id, key");
      const existingPresetIdByKey = new Map<string, string>();
      for (const row of existingPresetRows ?? []) {
        const k = String(row.key ?? "").trim();
        const id = String(row.id ?? "").trim();
        if (k && id) existingPresetIdByKey.set(k, id);
      }

      const dedupPresetsByKey = new Map<
        string,
        {
          preset: CatalogBagPreset;
          row: {
            id: string;
            key: string;
            name: string;
            summary: string;
            luggage_plan: LuggagePlan | null;
            is_active: boolean;
            sort_order: number;
            updated_at: string;
          };
        }
      >();
      draft.presets.forEach((preset, index) => {
        const key = preset.key.trim();
        if (!key) return;
        const resolvedPresetId = existingPresetIdByKey.get(key) ?? ensureUuid(preset.id, "preset");
        dedupPresetsByKey.set(key, {
          preset,
          row: {
            id: resolvedPresetId,
            key,
            name: preset.name.trim(),
            summary: preset.summary.trim(),
            luggage_plan: preset.luggagePlan,
            is_active: preset.isActive,
            sort_order: index,
            updated_at: new Date().toISOString(),
          },
        });
      });

      const presetEntries = [...dedupPresetsByKey.values()];
      const presetRows = presetEntries.map((entry) => entry.row);
      const { data: savedPresets, error: presetErr } = await supabase
        .from("bag_presets")
        .upsert(presetRows, { onConflict: "key" })
        .select("id, key, name, summary, luggage_plan, is_active, sort_order");
      if (presetErr) return { ok: false, error: `預設箱子寫入失敗：${presetErr.message}` };

      const presetByKey = new Map<string, string>();
      for (const row of savedPresets ?? []) {
        presetByKey.set(row.key as string, row.id as string);
      }

      for (let pIndex = 0; pIndex < presetEntries.length; pIndex += 1) {
        const { preset, row } = presetEntries[pIndex];
        const savedPresetId = presetByKey.get(row.key) ?? row.id;

        const { error: delBagsErr } = await supabase
          .from("bag_preset_bags")
          .delete()
          .eq("preset_id", savedPresetId);
        if (delBagsErr) {
          return { ok: false, error: `清除舊箱子設定失敗：${delBagsErr.message}` };
        }

        const seenBagIds = new Set<string>();
        const normalizedBags = preset.bags.map((bag, bIndex) => {
          let bagId = ensureUuid(bag.id, `preset-bag-${row.key}-${bIndex}`);
          if (seenBagIds.has(bagId)) bagId = crypto.randomUUID();
          seenBagIds.add(bagId);
          return {
            ...bag,
            id: bagId,
            sortOrder: bIndex,
          };
        });

        const bagRows = normalizedBags.map((bag) => ({
          id: bag.id,
          preset_id: savedPresetId,
          name: bag.name.trim() || "包包",
          type: bag.type,
          color: bag.color,
          kind: bag.kind,
          sort_order: bag.sortOrder,
        }));

        if (bagRows.length > 0) {
          let { error: bagsErr } = await supabase.from("bag_preset_bags").insert(bagRows);
          if (bagsErr && bagsErr.message.includes("invalid input value for enum bag_type")) {
            usedLegacyBagFallback = true;
            const fallbackRows = bagRows.map((bagRow) => ({
              ...bagRow,
              type: LEGACY_BAG_TYPE_FALLBACK[bagRow.type as BagType] ?? "suitcase",
            }));
            const retry = await supabase.from("bag_preset_bags").insert(fallbackRows);
            bagsErr = retry.error;
          }
          if (bagsErr) return { ok: false, error: `箱子內包包寫入失敗：${bagsErr.message}` };
        }

        normalizedPresets.push({
          ...preset,
          id: savedPresetId,
          key: row.key,
          sortOrder: pIndex,
          bags: normalizedBags,
        });
      }
    }

    // 6. 遞增 catalog_meta 版本號
    const { data: currentMeta } = await supabase
      .from("catalog_meta")
      .select("version")
      .eq("id", 1)
      .maybeSingle();
    const nextVersion = Math.max(Number(currentMeta?.version ?? 1), draft.version) + 1;
    const publishedAt = new Date().toISOString();
    const releaseNotes = notes.trim() || `由 /rymin 發布 v${nextVersion}`;

    const { error: metaErr } = await supabase.from("catalog_meta").upsert(
      {
        id: 1,
        version: nextVersion,
        published_at: publishedAt,
        notes: releaseNotes,
      },
      { onConflict: "id" },
    );
    if (metaErr) return { ok: false, error: `版本資訊更新失敗：${metaErr.message}` };

    const nextCatalog: CatalogState = {
      items: normalizedItems,
      affiliates: normalizedAffiliates.length ? normalizedAffiliates : draft.affiliates,
      rules: normalizedRules,
      presets: normalizedPresets.length ? normalizedPresets : draft.presets,
      safetyTags: draft.safetyTags,
      countryLinks: normalizedCountryLinks,
      version: nextVersion,
    };

    return {
      ok: true,
      catalog: nextCatalog,
      meta: {
        version: nextVersion,
        publishedAt,
        notes: releaseNotes,
      },
      usedLegacyBagFallback,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "發布至雲端時發生未知錯誤",
    };
  }
}

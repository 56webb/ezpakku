import { NextResponse } from "next/server";
import type {
  CatalogAffiliate,
  CatalogBagPreset,
  CatalogItemCountryLink,
  CatalogItemRow,
  CatalogItemRule,
  CatalogSafetyTag,
  CatalogState,
} from "@/lib/catalog/types";
import type { ClimateChoice, LuggagePlan, TravelType } from "@/lib/rules/generator";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { BagType } from "@/lib/types";

export async function GET() {
  if (!isSupabaseConfigured() || !supabaseServiceRoleKey()) {
    return NextResponse.json({ catalog: null }, { status: 200 });
  }

  try {
    const admin = createAdminClient();
    const [metaRes, itemsRes, affRes, rulesRes, presetsRes, presetBagsRes, tagsRes, countryLinksRes] =
      await Promise.all([
        admin.from("catalog_meta").select("version, published_at, notes").eq("id", 1).maybeSingle(),
        admin
          .from("items")
          .select(
            "id, category_id, subgroup, name, description, template_key, default_bag, bag_prefs, tags, note, affiliate_id, affiliate_url, guide_url, is_active, sort_order",
          )
          .order("sort_order", { ascending: true }),
        admin
          .from("affiliates")
          .select("id, key, label, url, platform, button_text, is_active")
          .order("key", { ascending: true }),
        admin
          .from("item_rules")
          .select(
            "item_id, international, climates, travel_types, luggage, needs_adapter, high_voltage, min_days",
          ),
        admin
          .from("bag_presets")
          .select("id, key, name, summary, luggage_plan, is_active, sort_order")
          .order("sort_order", { ascending: true }),
        admin
          .from("bag_preset_bags")
          .select("id, preset_id, name, type, color, kind, sort_order")
          .order("sort_order", { ascending: true }),
        admin
          .from("safety_tags")
          .select("id, label, title, detail, forbid_checked, international_only")
          .order("id", { ascending: true }),
        admin
          .from("item_country_links")
          .select("id, item_id, country_code, affiliate_id, guide_url, button_text, priority")
          .order("priority", { ascending: true }),
      ]);

    if (itemsRes.error || !itemsRes.data || itemsRes.data.length === 0) {
      return NextResponse.json({ catalog: null }, { status: 200 });
    }

    const items: CatalogItemRow[] = itemsRes.data.map((row, index) => ({
      id: String(row.id),
      categoryId: String(row.category_id),
      subgroup:
        typeof row.subgroup === "string" && row.subgroup.trim() ? row.subgroup.trim() : null,
      name: String(row.name ?? ""),
      description: String(row.description ?? ""),
      templateKey: (row.template_key as string | null) ?? null,
      defaultBag: row.default_bag === "personal" ? "personal" : "main",
      bagPrefs: Array.isArray(row.bag_prefs) ? (row.bag_prefs as CatalogItemRow["bagPrefs"]) : [],
      tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
      note: String(row.note ?? ""),
      affiliateId: (row.affiliate_id as string | null) ?? null,
      affiliateUrl: (row.affiliate_url as string | null) ?? null,
      guideUrl: (row.guide_url as string | null) ?? null,
      isActive: Boolean(row.is_active),
      sortOrder: Number(row.sort_order ?? index),
    }));

    const affiliates: CatalogAffiliate[] = (affRes.data ?? []).map((row) => ({
      id: String(row.id),
      key: String(row.key ?? ""),
      label: String(row.label ?? ""),
      url: String(row.url ?? ""),
      platform: String(row.platform ?? ""),
      buttonText: typeof row.button_text === "string" ? row.button_text.trim() : "",
      isActive: Boolean(row.is_active),
    }));

    const rules: CatalogItemRule[] = (rulesRes.data ?? []).map((row) => ({
      itemId: String(row.item_id),
      international: typeof row.international === "boolean" ? row.international : null,
      climates: Array.isArray(row.climates) ? (row.climates as ClimateChoice[]) : [],
      travelTypes: Array.isArray(row.travel_types) ? (row.travel_types as TravelType[]) : [],
      luggage: Array.isArray(row.luggage)
        ? (row.luggage.filter((entry) => entry === "checked") as LuggagePlan[])
        : [],
      needsAdapter: typeof row.needs_adapter === "boolean" ? row.needs_adapter : null,
      highVoltage: typeof row.high_voltage === "boolean" ? row.high_voltage : null,
      minDays: typeof row.min_days === "number" ? row.min_days : null,
    }));

    const bagsByPreset = new Map<string, CatalogBagPreset["bags"]>();
    for (const bag of presetBagsRes.data ?? []) {
      const presetId = String(bag.preset_id);
      const list = bagsByPreset.get(presetId) ?? [];
      list.push({
        id: String(bag.id),
        name: String(bag.name ?? "包包"),
        type: bag.type as BagType,
        color: String(bag.color || "#1F7A54"),
        kind: (bag.kind as CatalogBagPreset["bags"][number]["kind"]) || "other",
        sortOrder: Number(bag.sort_order ?? list.length),
      });
      bagsByPreset.set(presetId, list);
    }

    const presets: CatalogBagPreset[] = (presetsRes.data ?? []).map((preset, index) => ({
      id: String(preset.id),
      key: String(preset.key ?? ""),
      name: String(preset.name ?? ""),
      summary: String(preset.summary ?? ""),
      luggagePlan: (preset.luggage_plan as LuggagePlan | null) ?? null,
      isActive: Boolean(preset.is_active),
      sortOrder: Number(preset.sort_order ?? index),
      bags: bagsByPreset.get(String(preset.id)) ?? [],
    }));

    const safetyTags: CatalogSafetyTag[] = (tagsRes.data ?? []).map((row) => ({
      id: String(row.id),
      label: String(row.label ?? ""),
      title: String(row.title ?? ""),
      detail: String(row.detail ?? ""),
      forbidChecked: Boolean(row.forbid_checked),
      internationalOnly: Boolean(row.international_only),
    }));

    const countryLinks: CatalogItemCountryLink[] = (countryLinksRes.data ?? []).map((row, idx) => ({
      id: String(row.id),
      itemId: String(row.item_id),
      countryCode: String(row.country_code ?? "").trim().toUpperCase(),
      affiliateId: (row.affiliate_id as string | null) ?? null,
      guideUrl: (row.guide_url as string | null) ?? null,
      buttonText: typeof row.button_text === "string" ? row.button_text : "",
      priority: Number(row.priority ?? (idx + 1) * 10),
    }));

    const catalog: CatalogState = {
      items,
      affiliates,
      rules,
      presets,
      safetyTags,
      countryLinks,
      version: Number(metaRes.data?.version ?? 1),
    };

    return NextResponse.json(
      { catalog },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      },
    );
  } catch {
    return NextResponse.json({ catalog: null }, { status: 200 });
  }
}

import { BAG_TYPES, type BagZone } from "@/lib/constants";
import type { BagType } from "@/lib/types";

export type BagTypeCatalogEntry = {
  id: string;
  bagType: BagType;
  label: string;
  hint: string;
  zone: BagZone;
  sortOrder: number;
  isActive: boolean;
};

export type DbBagTypeCatalogRow = {
  id: string;
  bag_type: string;
  label: string;
  hint: string;
  zone: string;
  sort_order: number;
  is_active: boolean;
};

const VALID_BAG_TYPES = new Set<string>([...BAG_TYPES.map((b) => b.id), "stroller"]);

export function normalizeCatalogBagType(raw: string | null | undefined): BagType {
  if (raw && VALID_BAG_TYPES.has(raw)) return raw as BagType;
  return "custom";
}

export function normalizeCatalogBagZone(raw: string | null | undefined): BagZone {
  if (raw === "checked" || raw === "carryon" || raw === "organizer") return raw;
  return "organizer";
}

export function mapDbBagTypeCatalog(row: DbBagTypeCatalogRow): BagTypeCatalogEntry {
  return {
    id: String(row.id),
    bagType: normalizeCatalogBagType(row.bag_type),
    label: String(row.label ?? "").trim() || "包包",
    hint: String(row.hint ?? "").trim(),
    zone: normalizeCatalogBagZone(row.zone),
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 10,
    isActive: Boolean(row.is_active),
  };
}

export const DEFAULT_BAG_TYPE_CATALOG: BagTypeCatalogEntry[] = BAG_TYPES.map((entry, idx) => ({
  id: `builtin-${entry.id}`,
  bagType: entry.id,
  label: entry.label,
  hint: entry.hint,
  zone: entry.zone,
  sortOrder: entry.zone === "checked" ? (idx + 1) * 10 : 100 + (idx + 1) * 10,
  isActive: true,
}));

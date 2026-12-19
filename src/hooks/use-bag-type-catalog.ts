"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_BAG_TYPE_CATALOG,
  type BagTypeCatalogEntry,
} from "@/lib/bag-type-catalog";

let cachedBagTypes: BagTypeCatalogEntry[] | null = null;
let inflightBagTypes: Promise<BagTypeCatalogEntry[]> | null = null;

async function fetchPublicBagTypes(): Promise<BagTypeCatalogEntry[]> {
  if (cachedBagTypes !== null) return cachedBagTypes;
  if (!inflightBagTypes) {
    inflightBagTypes = fetch("/api/bag-types", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { bagTypes?: BagTypeCatalogEntry[] } | null) => {
        const list =
          Array.isArray(data?.bagTypes) && data.bagTypes.length > 0
            ? data.bagTypes
            : DEFAULT_BAG_TYPE_CATALOG;
        cachedBagTypes = list;
        return list;
      })
      .catch(() => DEFAULT_BAG_TYPE_CATALOG)
      .finally(() => {
        inflightBagTypes = null;
      });
  }
  return inflightBagTypes;
}

/** 取得目前前台啟用中的大箱與小包款式清單（即時同步 /rymin 箱包款式設定） */
export function useBagTypeCatalog() {
  const [all, setAll] = useState<BagTypeCatalogEntry[]>(
    () => cachedBagTypes ?? DEFAULT_BAG_TYPE_CATALOG,
  );

  useEffect(() => {
    let active = true;
    fetchPublicBagTypes().then((list) => {
      if (active) setAll(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const largeBags = useMemo(() => all.filter((entry) => entry.zone === "checked"), [all]);
  const smallBags = useMemo(() => all.filter((entry) => entry.zone !== "checked"), [all]);

  return { all, largeBags, smallBags };
}

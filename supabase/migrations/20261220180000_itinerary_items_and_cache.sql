-- 貼行程產清單 MVP：補齊 9 件物品 + 建立 hash 快取表、限額表與日預算監控表（不存原文）

-- 1. 補齊 9 件缺失物品（208 ~ 216）
INSERT INTO public.items (id, category_id, name, default_bag, bag_prefs, tags, is_active, sort_order)
SELECT v.id, v.category_id, v.name, v.default_bag, v.bag_prefs, v.tags, true, v.sort_order
FROM (
  VALUES
    ('20000000-0000-4000-8000-000000000208'::uuid, '10000000-0000-4000-8000-000000000009'::uuid, '冰爪', 'main', array['suitcase','carryon_case','duffel','large_backpack','backpack','gear_bag']::text[], '{}'::text[], 207),
    ('20000000-0000-4000-8000-000000000209'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, '雪褲', 'main', array['suitcase','carryon_case','duffel','large_backpack','packing_cube','backpack']::text[], '{}'::text[], 208),
    ('20000000-0000-4000-8000-000000000210'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, '雪地防滑鞋', 'main', array['suitcase','carryon_case','duffel','large_backpack','gear_bag']::text[], '{}'::text[], 209),
    ('20000000-0000-4000-8000-000000000211'::uuid, '10000000-0000-4000-8000-000000000001'::uuid, '保暖厚襪', 'main', array['suitcase','carryon_case','duffel','large_backpack','packing_cube','backpack']::text[], '{}'::text[], 210),
    ('20000000-0000-4000-8000-000000000212'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, '塑膠袋', 'main', array['suitcase','carryon_case','duffel','large_backpack','backpack','tote','sling']::text[], '{}'::text[], 211),
    ('20000000-0000-4000-8000-000000000213'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, '夾鏈袋', 'main', array['suitcase','carryon_case','duffel','large_backpack','backpack','tote','sling','pouch']::text[], '{}'::text[], 212),
    ('20000000-0000-4000-8000-000000000214'::uuid, '10000000-0000-4000-8000-000000000004'::uuid, '零錢包', 'personal', array['wallet','anti_theft','sling','backpack']::text[], '{}'::text[], 213),
    ('20000000-0000-4000-8000-000000000215'::uuid, '10000000-0000-4000-8000-000000000003'::uuid, '相機電池', 'personal', array['tech_pouch','backpack','briefcase','anti_theft','sling','carryon_case']::text[], array['lithium']::text[], 214),
    ('20000000-0000-4000-8000-000000000216'::uuid, '10000000-0000-4000-8000-000000000006'::uuid, '折疊購物袋', 'main', array['suitcase','carryon_case','duffel','large_backpack','backpack','tote','sling']::text[], '{}'::text[], 215)
) AS v(id, category_id, name, default_bag, bag_prefs, tags, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.items i WHERE i.name = v.name);

-- 2. 行程解析結果快取表（只存 SHA-256 hash 與結構化輸出，不存原文）
CREATE TABLE IF NOT EXISTS public.itinerary_parse_cache (
  text_hash text PRIMARY KEY,
  result jsonb NOT NULL,
  source text NOT NULL DEFAULT 'rule',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.itinerary_parse_cache ENABLE ROW LEVEL SECURITY;

-- 3. 行程解析限額與全站成本監控表（僅伺服器端 service_role 讀寫）
CREATE TABLE IF NOT EXISTS public.itinerary_rate_limits (
  bucket_key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0
);

ALTER TABLE public.itinerary_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.itinerary_daily_stats (
  stat_date date PRIMARY KEY,
  parse_count integer NOT NULL DEFAULT 0,
  cache_hit_count integer NOT NULL DEFAULT 0,
  degraded_count integer NOT NULL DEFAULT 0,
  injection_count integer NOT NULL DEFAULT 0,
  estimated_cost_usd numeric(10, 6) NOT NULL DEFAULT 0
);

ALTER TABLE public.itinerary_daily_stats ENABLE ROW LEVEL SECURITY;

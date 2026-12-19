-- 為 public.items 新增「介紹文章連結」（guide_url），支援物品雙入口（導購連結 + 看介紹文章）
alter table public.items
  add column if not exists guide_url text;

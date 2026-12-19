-- 物品依國家／區域自動配對導購連結與介紹文章（通用設計：eSIM 與其他依國家變動物品皆適用）
create table if not exists public.item_country_links (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  country_code text not null,
  affiliate_id uuid references public.affiliates(id) on delete set null,
  guide_url text,
  button_text text not null default '',
  priority integer not null default 10,
  created_at timestamptz not null default now(),
  constraint item_country_links_guide_url_https check (guide_url is null or guide_url ~* '^https://')
);

create index if not exists idx_item_country_links_lookup
  on public.item_country_links (item_id, country_code, priority);

alter table public.item_country_links enable row level security;

drop policy if exists "item_country_links_public_read" on public.item_country_links;
create policy "item_country_links_public_read"
  on public.item_country_links
  for select
  using (true);

drop policy if exists "item_country_links_admin_all" on public.item_country_links;
create policy "item_country_links_admin_all"
  on public.item_country_links
  for all
  using (private.is_admin())
  with check (private.is_admin());

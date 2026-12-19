-- 箱包款式目錄資料表（大箱／小包後台管理，純新增不影響既有用戶資料）
create table if not exists public.bag_type_catalog (
  id uuid primary key default gen_random_uuid(),
  bag_type text not null check (char_length(bag_type) between 1 and 40),
  label text not null check (char_length(label) between 1 and 40),
  hint text not null default '' check (char_length(hint) <= 80),
  zone text not null check (zone in ('checked', 'carryon', 'organizer')),
  sort_order integer not null default 10,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bag_type_catalog_sort
  on public.bag_type_catalog (is_active, zone, sort_order);

alter table public.bag_type_catalog enable row level security;

drop policy if exists bag_type_catalog_public_read on public.bag_type_catalog;
create policy bag_type_catalog_public_read on public.bag_type_catalog
for select to anon, authenticated
using (is_active = true);

drop policy if exists bag_type_catalog_admin_all on public.bag_type_catalog;
create policy bag_type_catalog_admin_all on public.bag_type_catalog
for all to authenticated
using (
  exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_admin = true
  )
)
with check (
  exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_admin = true
  )
);

-- 寫入預設 16 款箱包（大箱 5 款 + 小包 11 款，僅於資料表為空時寫入）
insert into public.bag_type_catalog (bag_type, label, hint, zone, sort_order, is_active)
select v.bag_type, v.label, v.hint, v.zone, v.sort_order, true
from (
  values
    ('suitcase',       '行李箱',       '24–32 吋硬殼箱',         'checked',   10),
    ('carryon_case',   '登機箱',       '20 吋隨身行李箱',        'checked',   20),
    ('duffel',         '大型手提袋',   '軟質波士頓行李袋',       'checked',   30),
    ('large_backpack', '大型後背包',   '長途・登山大容量',       'checked',   40),
    ('custom_large',   '自訂大行李',   '自由命名大型箱袋',       'checked',   50),
    ('backpack',       '後背包',       '筆電・行動電源主力',     'carryon',   110),
    ('sling',          '斜背包',       '護照・手機隨拿隨用',     'carryon',   120),
    ('anti_theft',     '防盜貼身包',   '歐洲・治安區必備',       'carryon',   130),
    ('briefcase',      '電腦公事包',   '商務出差・筆電文件',     'carryon',   140),
    ('camera_bag',     '相機包',       '機身・鏡頭・備用電池',   'carryon',   150),
    ('makeup_bag',     '化妝包',       '彩妝・口紅・刷具',       'organizer', 160),
    ('pouch',          '盥洗包',       '洗沐・保養・100ml 液體', 'organizer', 170),
    ('wallet',         '護照證件包',   '護照・外幣・登機證',     'organizer', 180),
    ('tech_pouch',     '3C 線材收納包','充電頭・轉接頭・線材',   'organizer', 190),
    ('diaper_bag',     '孩童用品包',   '尿布・奶瓶・孩童備品',   'organizer', 200),
    ('custom',         '自訂包包',     '自由命名隨身或小包',     'organizer', 210)
) as v(bag_type, label, hint, zone, sort_order)
where not exists (select 1 from public.bag_type_catalog);

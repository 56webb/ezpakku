-- 各國／區域 eSIM 部落格推薦資料表（純新增，不影響任何既有用戶資料）
create table if not exists public.esim_recommendations (
  id uuid primary key default gen_random_uuid(),
  scope_type text not null check (scope_type in ('country', 'region', 'global')),
  scope_value text not null default '' check (char_length(scope_value) <= 60),
  title text not null check (char_length(title) between 1 and 120),
  badge text not null default '' check (char_length(badge) <= 40),
  short_pitch text not null default '' check (char_length(short_pitch) <= 180),
  detail_pitch text not null default '' check (char_length(detail_pitch) <= 400),
  blog_url text not null default '' check (char_length(blog_url) <= 500),
  cta_label text not null default '看實測推薦' check (char_length(cta_label) <= 40),
  promo_code text not null default '' check (char_length(promo_code) <= 60),
  sort_order integer not null default 10,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_esim_recommendations_lookup
  on public.esim_recommendations (is_active, scope_type, scope_value, sort_order);

alter table public.esim_recommendations enable row level security;

-- 公開讀取僅檢查 is_active = true，不參考 public.users 避免 anon 42501 權限錯誤
drop policy if exists esim_recommendations_public_read on public.esim_recommendations;
create policy esim_recommendations_public_read on public.esim_recommendations
for select to anon, authenticated
using (is_active = true);

-- 管理員完整讀寫權限（後台 /rymin 與認證管理員使用）
drop policy if exists esim_recommendations_admin_all on public.esim_recommendations;
create policy esim_recommendations_admin_all on public.esim_recommendations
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

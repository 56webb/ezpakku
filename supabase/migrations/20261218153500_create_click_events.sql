-- 攻略與導購點擊事件紀錄表（純新增，不動任何既有用戶資料）
-- 寫入一律由伺服器端 /api/track 排除管理員後執行；僅管理員可讀取統計
create table if not exists public.click_events (
  id uuid primary key default gen_random_uuid(),
  slot text not null check (slot in ('area_a', 'area_b', 'area_c', 'blog_cta')),
  target_url text not null check (char_length(target_url) between 1 and 500),
  label text not null default '' check (char_length(label) <= 140),
  country text not null default '' check (char_length(country) <= 60),
  topic text not null default '' check (char_length(topic) <= 40),
  created_at timestamptz not null default now()
);

create index if not exists idx_click_events_created_at
  on public.click_events (created_at desc);

create index if not exists idx_click_events_slot_created
  on public.click_events (slot, created_at desc);

alter table public.click_events enable row level security;

drop policy if exists click_events_admin_read on public.click_events;
create policy click_events_admin_read on public.click_events
for select to authenticated
using (
  exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_admin = true
  )
);

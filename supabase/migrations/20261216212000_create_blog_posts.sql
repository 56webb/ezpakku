-- 建立站內導購與旅行攻略文章表（完全獨立新表，不影響既有使用者資料）
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  category text not null default '裝備評測',
  cover_image text not null default '',
  content text not null default '',
  cta_label text not null default '',
  cta_url text not null default '',
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_blog_posts_published
  on public.blog_posts (is_published, published_at desc);

alter table public.blog_posts enable row level security;

create policy blog_posts_public_read on public.blog_posts
for select to anon, authenticated
using (
  is_published = true
  or exists (
    select 1 from public.users as u
    where u.id = (select auth.uid()) and u.is_admin = true
  )
);

create policy blog_posts_admin_write on public.blog_posts
for all to authenticated
using (
  exists (
    select 1 from public.users as u
    where u.id = (select auth.uid()) and u.is_admin = true
  )
)
with check (
  exists (
    select 1 from public.users as u
    where u.id = (select auth.uid()) and u.is_admin = true
  )
);

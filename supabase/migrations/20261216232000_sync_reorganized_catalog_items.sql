-- 安全同步 4 項物品整理微調（只增與更新，絕不做 DELETE，100% 保護舊用戶旅途）
insert into public.items (id, category_id, name, description, is_active)
values (
  '20000000-0000-4000-8000-000000000190',
  '10000000-0000-4000-8000-000000000001',
  '發熱褲',
  '冬季低溫或滑雪保暖',
  true
)
on conflict (id) do update
set category_id = excluded.category_id,
    name = excluded.name,
    description = excluded.description,
    is_active = true;

update public.items
set is_active = false
where id = '20000000-0000-4000-8000-000000000010';

update public.items
set category_id = '10000000-0000-4000-8000-000000000001'
where id in (
  '20000000-0000-4000-8000-000000000123',
  '20000000-0000-4000-8000-000000000128'
);

update public.items
set category_id = '10000000-0000-4000-8000-000000000008'
where id = '20000000-0000-4000-8000-000000000058';

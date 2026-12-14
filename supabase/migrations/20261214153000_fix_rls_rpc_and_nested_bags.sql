-- 修復線上 Supabase 資料庫三大問題：
-- 1. 42P17: shares 與 share_members RLS 政策互查造成無限遞迴
-- 2. 42501: public.* 包裝函式為 security invoker 卻撤銷 private.* 權限，導致 acquire_edit_lock / upsert_journey_bundle 報 permission denied
-- 3. 擴充新包型 enum 並於 bags 表補上包中包欄位（parent_bag_id, packed_into_parent）

-- ============================================================
-- 1. 修復 shares / share_members RLS 無限遞迴（42P17）
-- ============================================================
create or replace function private.is_share_member(target_share_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.share_members as m
    where m.share_id = target_share_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function private.is_share_owner(target_share_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.shares as s
    where s.id = target_share_id
      and s.created_by = auth.uid()
  );
$$;

revoke all on function private.is_share_member(uuid) from public, anon, authenticated;
grant execute on function private.is_share_member(uuid) to authenticated;

revoke all on function private.is_share_owner(uuid) from public, anon, authenticated;
grant execute on function private.is_share_owner(uuid) to authenticated;

drop policy if exists shares_select_participant on public.shares;
create policy shares_select_participant on public.shares
for select to authenticated
using (
  created_by = auth.uid()
  or private.is_share_member(id)
);

drop policy if exists share_members_select on public.share_members;
create policy share_members_select on public.share_members
for select to authenticated
using (
  user_id = auth.uid()
  or private.is_share_owner(share_id)
);

-- ============================================================
-- 2. 擴充 bag_type 與包中包欄位（parent_bag_id, packed_into_parent）
-- ============================================================
alter type public.bag_type add value if not exists 'carryon_case';
alter type public.bag_type add value if not exists 'duffel';
alter type public.bag_type add value if not exists 'gear_bag';
alter type public.bag_type add value if not exists 'tote';
alter type public.bag_type add value if not exists 'briefcase';
alter type public.bag_type add value if not exists 'camera_bag';
alter type public.bag_type add value if not exists 'tech_pouch';
alter type public.bag_type add value if not exists 'packing_cube';
alter type public.bag_type add value if not exists 'diaper_bag';
alter type public.bag_type add value if not exists 'large_backpack';
alter type public.bag_type add value if not exists 'custom_large';
alter type public.bag_type add value if not exists 'makeup_bag';

alter table public.bags
  add column if not exists parent_bag_id uuid references public.bags(id) on delete set null;

alter table public.bags
  add column if not exists packed_into_parent boolean not null default false;

-- 更新 upsert_journey_bundle 以保存 parent_bag_id 與 packed_into_parent
create or replace function private.upsert_journey_bundle(
  p_journey_id uuid,
  p_session_id text,
  p_base_updated_at timestamptz,
  p_meta jsonb,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  current_updated timestamptz;
  lock_row public.journey_edit_locks%rowtype;
  bag jsonb;
  cat jsonb;
  item jsonb;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if not private.can_edit(p_journey_id) then
    raise exception 'cannot edit';
  end if;

  select * into lock_row from public.journey_edit_locks where journey_id = p_journey_id for update;
  if lock_row.journey_id is null
     or lock_row.holder_user_id <> uid
     or lock_row.holder_session_id <> p_session_id
     or private.lock_expired(lock_row.heartbeat_at) then
    raise exception 'edit lock required';
  end if;

  select updated_at into current_updated from public.journeys where id = p_journey_id;
  if current_updated is null then
    raise exception 'journey not found';
  end if;
  if p_base_updated_at is not null and current_updated > p_base_updated_at then
    return jsonb_build_object('ok', false, 'conflict', true, 'updated_at', current_updated);
  end if;

  update public.journeys
  set
    name = coalesce(nullif(trim(p_meta ->> 'name'), ''), name),
    location = coalesce(nullif(trim(p_meta ->> 'location'), ''), location),
    purpose = nullif(trim(coalesce(p_meta ->> 'purpose', '')), ''),
    days = coalesce((p_meta ->> 'days')::integer, days),
    start_date = coalesce((p_meta ->> 'start_date')::date, start_date),
    end_date = coalesce((p_meta ->> 'end_date')::date, end_date)
  where id = p_journey_id;

  delete from public.journey_items where journey_id = p_journey_id;
  delete from public.journey_categories where journey_id = p_journey_id;
  delete from public.bags where journey_id = p_journey_id;

  -- 第一輪：先寫入所有包包（parent_bag_id 暫時 null，避免子包排在母包前造成 FK 錯誤）
  for bag in select value from jsonb_array_elements(coalesce(p_bags, '[]'::jsonb)) loop
    insert into public.bags (
      id, journey_id, name, type, color, sort_order, sealed, parent_bag_id, packed_into_parent
    )
    values (
      (bag ->> 'id')::uuid,
      p_journey_id,
      trim(bag ->> 'name'),
      (bag ->> 'type')::public.bag_type,
      bag ->> 'color',
      coalesce((bag ->> 'sort_order')::integer, 0),
      coalesce((bag ->> 'sealed')::boolean, false),
      null,
      coalesce((bag ->> 'packed_into_parent')::boolean, false)
    );
  end loop;

  -- 第二輪：補上包中包的 parent_bag_id
  for bag in select value from jsonb_array_elements(coalesce(p_bags, '[]'::jsonb)) loop
    if nullif(bag ->> 'parent_bag_id', '') is not null then
      update public.bags
      set parent_bag_id = (bag ->> 'parent_bag_id')::uuid
      where id = (bag ->> 'id')::uuid
        and journey_id = p_journey_id
        and (bag ->> 'parent_bag_id')::uuid <> (bag ->> 'id')::uuid;
    end if;
  end loop;

  for cat in select value from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
    values (
      p_journey_id,
      (cat ->> 'category_id')::uuid,
      coalesce((cat ->> 'sort_order')::integer, 0),
      coalesce((cat ->> 'collapse_checked')::boolean, false)
    );
  end loop;

  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    insert into public.journey_items (
      id, journey_id, item_id, custom_name, category_id, bag_id,
      is_checked, sort_order, tags, note
    )
    values (
      (item ->> 'id')::uuid,
      p_journey_id,
      nullif(item ->> 'item_id', '')::uuid,
      nullif(trim(coalesce(item ->> 'custom_name', '')), ''),
      nullif(item ->> 'category_id', '')::uuid,
      nullif(item ->> 'bag_id', '')::uuid,
      coalesce((item ->> 'is_checked')::boolean, false),
      coalesce((item ->> 'sort_order')::integer, 0),
      coalesce(
        (select array_agg(tag) from jsonb_array_elements_text(coalesce(item -> 'tags', '[]'::jsonb)) as tag),
        '{}'::text[]
      ),
      coalesce(item ->> 'note', '')
    );
  end loop;

  update public.journeys set updated_at = now() where id = p_journey_id returning updated_at into current_updated;
  return jsonb_build_object('ok', true, 'updated_at', current_updated);
end;
$$;

-- ============================================================
-- 3. 修復 42501：外層 public.* RPC 改為 security definer（仍僅授權 authenticated）
-- ============================================================
create or replace function public.acquire_edit_lock(p_journey_id uuid, p_session_id text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.acquire_edit_lock(p_journey_id, p_session_id);
$$;

create or replace function public.renew_edit_lock(p_journey_id uuid, p_session_id text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.renew_edit_lock(p_journey_id, p_session_id);
$$;

create or replace function public.release_edit_lock(p_journey_id uuid, p_session_id text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.release_edit_lock(p_journey_id, p_session_id);
$$;

create or replace function public.upsert_journey_bundle(
  p_journey_id uuid,
  p_session_id text,
  p_base_updated_at timestamptz,
  p_meta jsonb,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb
)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.upsert_journey_bundle(
    p_journey_id, p_session_id, p_base_updated_at, p_meta, p_bags, p_categories, p_items
  );
$$;

create or replace function public.grant_points(p_amount integer)
returns integer
language sql
security definer
set search_path = public
as $$
  select private.grant_points(p_amount);
$$;

revoke all on function public.acquire_edit_lock(uuid, text) from public, anon;
revoke all on function public.renew_edit_lock(uuid, text) from public, anon;
revoke all on function public.release_edit_lock(uuid, text) from public, anon;
revoke all on function public.upsert_journey_bundle(uuid, text, timestamptz, jsonb, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.grant_points(integer) from public, anon;

grant execute on function public.acquire_edit_lock(uuid, text) to authenticated;
grant execute on function public.renew_edit_lock(uuid, text) to authenticated;
grant execute on function public.release_edit_lock(uuid, text) to authenticated;
grant execute on function public.upsert_journey_bundle(uuid, text, timestamptz, jsonb, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.grant_points(integer) to authenticated;

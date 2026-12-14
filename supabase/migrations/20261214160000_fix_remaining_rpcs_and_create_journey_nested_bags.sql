-- 補齊剩餘外層 RPC 的 security definer 權限，並讓 create_journey 直接支援包中包（parent_bag_key）
-- 1. 確保 bags.parent_bag_id 欄位存在（冪等）
-- 2. 更新 private.create_journey：兩輪寫入 public.bags，第二輪依 parent_bag_key 回填 parent_bag_id
-- 3. 將 public.create_journey / buy_slot / open_share / set_share_permission 改為 security definer

-- ============================================================
-- 1. 確保包中包欄位存在（冪等）
-- ============================================================
alter table public.bags
  add column if not exists parent_bag_id uuid references public.bags(id) on delete set null;

alter table public.bags
  add column if not exists packed_into_parent boolean not null default false;

-- ============================================================
-- 2. 更新 private.create_journey 以支援 parent_bag_key
-- ============================================================
create or replace function private.create_journey(
  p_name text,
  p_location text,
  p_days integer,
  p_purpose text,
  p_start date,
  p_mode public.list_mode,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  uid uuid := auth.uid();
  capacity integer;
  occupied integer;
  jid uuid;
  bag jsonb;
  cat jsonb;
  item jsonb;
  new_bag uuid;
  bag_map jsonb := '{}'::jsonb;
  bag_id uuid;
  v_bag_id uuid;
  v_parent_bag_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 or length(trim(coalesce(p_location, ''))) = 0 then
    raise exception 'name and location are required';
  end if;
  if p_days is null or p_days < 1 or p_days > 365 then
    raise exception 'invalid days';
  end if;
  if jsonb_typeof(p_bags) <> 'array' or jsonb_array_length(p_bags) < 1 then
    raise exception 'at least one bag';
  end if;

  select slot_capacity
  into capacity
  from public.users
  where id = uid
  for update;

  if capacity is null then
    raise exception 'profile missing';
  end if;

  select count(*)::integer
  into occupied
  from public.journeys
  where user_id = uid;

  if occupied >= capacity then
    raise exception 'no open slot';
  end if;

  insert into public.journeys (user_id, name, location, days, purpose, start_date, end_date, mode)
  values (
    uid,
    trim(p_name),
    trim(p_location),
    p_days,
    nullif(trim(coalesce(p_purpose, '')), ''),
    p_start,
    p_start + (p_days - 1),
    p_mode
  )
  returning id into jid;

  -- 第一輪：先寫入所有包包（parent_bag_id 暫時為 null，避免子包排在母包前造成 FK 錯誤）
  for bag in select value from jsonb_array_elements(p_bags) loop
    insert into public.bags (journey_id, name, type, color, sort_order, parent_bag_id, packed_into_parent)
    values (
      jid,
      trim(bag ->> 'name'),
      (bag ->> 'type')::public.bag_type,
      bag ->> 'color',
      coalesce((bag ->> 'sort_order')::integer, 0),
      null,
      coalesce((bag ->> 'packed_into_parent')::boolean, false)
    )
    returning id into new_bag;
    bag_map := bag_map || jsonb_build_object(bag ->> 'key', new_bag::text);
  end loop;

  -- 第二輪：依 parent_bag_key 回填包中包的 parent_bag_id
  for bag in select value from jsonb_array_elements(p_bags) loop
    if nullif(bag ->> 'parent_bag_key', '') is not null then
      v_bag_id := (bag_map ->> (bag ->> 'key'))::uuid;
      v_parent_bag_id := (bag_map ->> (bag ->> 'parent_bag_key'))::uuid;
      if v_bag_id is not null and v_parent_bag_id is not null and v_parent_bag_id <> v_bag_id then
        update public.bags
        set parent_bag_id = v_parent_bag_id
        where id = v_bag_id
          and journey_id = jid;
      end if;
    end if;
  end loop;

  for cat in select value from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    if coalesce((cat ->> 'is_system')::boolean, false) = false then
      insert into public.categories (id, name, is_system, user_id, sort_order)
      values (
        (cat ->> 'id')::uuid,
        trim(cat ->> 'name'),
        false,
        uid,
        coalesce((cat ->> 'sort_order')::integer, 0)
      )
      on conflict (id) do nothing;
    end if;

    insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
    values (
      jid,
      (cat ->> 'id')::uuid,
      coalesce((cat ->> 'sort_order')::integer, 0),
      coalesce((cat ->> 'collapse_checked')::boolean, false)
    );
  end loop;

  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    bag_id := (bag_map ->> (item ->> 'bag_key'))::uuid;
    if bag_id is null then
      raise exception 'item is not assigned to a bag';
    end if;
    insert into public.journey_items (
      journey_id, item_id, custom_name, category_id, bag_id, is_checked, sort_order, tags, note
    )
    values (
      jid,
      nullif(item ->> 'item_id', '')::uuid,
      nullif(trim(coalesce(item ->> 'custom_name', '')), ''),
      (item ->> 'category_id')::uuid,
      bag_id,
      false,
      coalesce((item ->> 'sort_order')::integer, 0),
      coalesce(
        array(select jsonb_array_elements_text(coalesce(item -> 'tags', '[]'::jsonb))),
        '{}'::text[]
      ),
      coalesce(item ->> 'note', '')
    );
  end loop;

  return jid;
end;
$$;

-- ============================================================
-- 3. 將剩餘 4 支外層 public.* RPC 改為 security definer（僅授權 authenticated）
-- ============================================================
create or replace function public.create_journey(
  p_name text,
  p_location text,
  p_days integer,
  p_purpose text,
  p_start date,
  p_mode public.list_mode,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb
)
returns uuid
language sql
security definer
set search_path = public
as $$
  select private.create_journey(
    p_name, p_location, p_days, p_purpose, p_start, p_mode, p_bags, p_categories, p_items
  );
$$;

create or replace function public.buy_slot()
returns integer
language sql
security definer
set search_path = public
as $$
  select private.buy_slot();
$$;

create or replace function public.open_share(p_token text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.open_share(p_token);
$$;

create or replace function public.set_share_permission(
  p_journey_id uuid,
  p_permission public.share_permission
)
returns text
language sql
security definer
set search_path = public
as $$
  select private.set_share_permission(p_journey_id, p_permission);
$$;

revoke all on function public.create_journey(text, text, integer, text, date, public.list_mode, jsonb, jsonb, jsonb) from public, anon;
revoke all on function public.buy_slot() from public, anon;
revoke all on function public.open_share(text) from public, anon;
revoke all on function public.set_share_permission(uuid, public.share_permission) from public, anon;

grant execute on function public.create_journey(text, text, integer, text, date, public.list_mode, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.buy_slot() to authenticated;
grant execute on function public.open_share(text) to authenticated;
grant execute on function public.set_share_permission(uuid, public.share_permission) to authenticated;

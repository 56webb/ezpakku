-- 修復新建旅程與同步寫入時，因新增系統分類（如 11 號藥品）或新增系統物品尚未寫入 public.categories / public.items
-- 造成 23503 外鍵約束失敗，導致旅程僅留在手機本機、登出重登後消失的問題。
-- 此 migration 同時讓 create_journey 與 upsert_journey_bundle 具備自動補齊系統分類與物品的能力，未來新增品項永不失敗。

-- 1. 補齊 11 號系統分類「藥品」（冪等）
insert into public.categories (id, name, is_system, user_id, sort_order)
values ('10000000-0000-4000-8000-000000000011', '藥品', true, null, 11)
on conflict (id) do nothing;

-- 2. 更新 private.create_journey：寫入前自動補齊缺少的系統分類與系統物品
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
  v_cat_id uuid;
  v_item_id uuid;
  v_custom_name text;
  v_item_name text;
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

  -- 寫入分類：不論系統分類或自訂分類，若 public.categories 尚無此 ID 皆自動補齊
  for cat in select value from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    v_cat_id := (cat ->> 'id')::uuid;
    if coalesce((cat ->> 'is_system')::boolean, false) then
      insert into public.categories (id, name, is_system, user_id, sort_order)
      values (
        v_cat_id,
        coalesce(nullif(trim(cat ->> 'name'), ''), '分類'),
        true,
        null,
        coalesce((cat ->> 'sort_order')::integer, 0)
      )
      on conflict (id) do nothing;
    else
      insert into public.categories (id, name, is_system, user_id, sort_order)
      values (
        v_cat_id,
        coalesce(nullif(trim(cat ->> 'name'), ''), '自訂分類'),
        false,
        uid,
        coalesce((cat ->> 'sort_order')::integer, 0)
      )
      on conflict (id) do nothing;
    end if;

    insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
    values (
      jid,
      v_cat_id,
      coalesce((cat ->> 'sort_order')::integer, 0),
      coalesce((cat ->> 'collapse_checked')::boolean, false)
    )
    on conflict (journey_id, category_id) do nothing;
  end loop;

  -- 寫入物品：若前端新增了系統物品但 public.items 尚未 seed，自動補齊避免 23503 外鍵錯誤
  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    bag_id := (bag_map ->> (item ->> 'bag_key'))::uuid;
    if bag_id is null then
      raise exception 'item is not assigned to a bag';
    end if;

    v_cat_id := nullif(item ->> 'category_id', '')::uuid;
    v_item_id := nullif(item ->> 'item_id', '')::uuid;
    v_custom_name := nullif(trim(coalesce(item ->> 'custom_name', '')), '');
    v_item_name := nullif(trim(coalesce(item ->> 'item_name', '')), '');

    if v_cat_id is not null and not exists (select 1 from public.categories where id = v_cat_id) then
      insert into public.categories (id, name, is_system, user_id, sort_order)
      values (v_cat_id, '其他', true, null, 99)
      on conflict (id) do nothing;
    end if;

    if v_item_id is not null and not exists (select 1 from public.items where id = v_item_id) then
      if v_cat_id is not null then
        insert into public.items (id, category_id, name, is_active)
        values (v_item_id, v_cat_id, coalesce(v_item_name, v_custom_name, '系統物品'), true)
        on conflict (id) do nothing;
      else
        v_custom_name := coalesce(v_custom_name, v_item_name, '物品');
        v_item_id := null;
      end if;
    end if;

    insert into public.journey_items (
      journey_id, item_id, custom_name, category_id, bag_id, is_checked, sort_order, tags, note
    )
    values (
      jid,
      v_item_id,
      v_custom_name,
      v_cat_id,
      bag_id,
      false,
      coalesce((item ->> 'sort_order')::integer, 0),
      coalesce(
        (select array_agg(tag) from jsonb_array_elements_text(coalesce(item -> 'tags', '[]'::jsonb)) as tag),
        '{}'::text[]
      ),
      coalesce(item ->> 'note', '')
    );
  end loop;

  return jid;
end;
$$;

-- 3. 同步強化 private.upsert_journey_bundle：修改或補塞新系統物品時也自動補齊，永不報 FK 錯誤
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
  v_cat_id uuid;
  v_item_id uuid;
  v_custom_name text;
  v_item_name text;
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
    v_cat_id := (cat ->> 'category_id')::uuid;
    if not exists (select 1 from public.categories where id = v_cat_id) then
      if coalesce((cat ->> 'is_system')::boolean, true) then
        insert into public.categories (id, name, is_system, user_id, sort_order)
        values (
          v_cat_id,
          coalesce(nullif(trim(cat ->> 'name'), ''), '分類'),
          true,
          null,
          coalesce((cat ->> 'sort_order')::integer, 0)
        )
        on conflict (id) do nothing;
      else
        insert into public.categories (id, name, is_system, user_id, sort_order)
        values (
          v_cat_id,
          coalesce(nullif(trim(cat ->> 'name'), ''), '自訂分類'),
          false,
          uid,
          coalesce((cat ->> 'sort_order')::integer, 0)
        )
        on conflict (id) do nothing;
      end if;
    end if;

    insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
    values (
      p_journey_id,
      v_cat_id,
      coalesce((cat ->> 'sort_order')::integer, 0),
      coalesce((cat ->> 'collapse_checked')::boolean, false)
    )
    on conflict (journey_id, category_id) do nothing;
  end loop;

  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_cat_id := nullif(item ->> 'category_id', '')::uuid;
    v_item_id := nullif(item ->> 'item_id', '')::uuid;
    v_custom_name := nullif(trim(coalesce(item ->> 'custom_name', '')), '');
    v_item_name := nullif(trim(coalesce(item ->> 'item_name', '')), '');

    if v_cat_id is not null and not exists (select 1 from public.categories where id = v_cat_id) then
      insert into public.categories (id, name, is_system, user_id, sort_order)
      values (v_cat_id, '其他', true, null, 99)
      on conflict (id) do nothing;
    end if;

    if v_item_id is not null and not exists (select 1 from public.items where id = v_item_id) then
      if v_cat_id is not null then
        insert into public.items (id, category_id, name, is_active)
        values (v_item_id, v_cat_id, coalesce(v_item_name, v_custom_name, '系統物品'), true)
        on conflict (id) do nothing;
      else
        v_custom_name := coalesce(v_custom_name, v_item_name, '物品');
        v_item_id := null;
      end if;
    end if;

    insert into public.journey_items (
      id, journey_id, item_id, custom_name, category_id, bag_id,
      is_checked, sort_order, tags, note
    )
    values (
      (item ->> 'id')::uuid,
      p_journey_id,
      v_item_id,
      v_custom_name,
      v_cat_id,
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

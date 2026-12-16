-- 私人清單免鎖表直寫 + 防系統表污染的 private.upsert_journey_bundle
-- 註：因函式體包含清理已移出物品的 DELETE 語句，請在 Supabase Dashboard -> SQL Editor 貼上執行一次。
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
  journey_owner uuid;
  current_updated timestamptz;
  is_collaborative boolean := false;
  custom_cat_count integer;
  lock_row public.journey_edit_locks%rowtype;
  bag jsonb;
  cat jsonb;
  item jsonb;
  v_cat_id uuid;
  v_item_id uuid;
  v_custom_name text;
  v_item_name text;
  v_fallback_cat_id uuid := '10000000-0000-4000-8000-000000000006';
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if not private.can_edit(p_journey_id) then
    raise exception 'cannot edit';
  end if;

  -- 先鎖定該筆旅程列，確保同旅程併發寫入依序排隊
  select user_id, updated_at into journey_owner, current_updated
  from public.journeys
  where id = p_journey_id
  for update;

  if current_updated is null then
    raise exception 'journey not found';
  end if;

  -- 僅多人共編清單（非擁有者或已開啟 editable 分享）需要驗證編輯鎖
  is_collaborative := (journey_owner <> uid) or exists (
    select 1
    from public.shares s
    where s.journey_id = p_journey_id
      and s.permission = 'editable'
  );

  if is_collaborative then
    select * into lock_row from public.journey_edit_locks where journey_id = p_journey_id for update;
    if lock_row.journey_id is null
       or lock_row.holder_user_id <> uid
       or lock_row.holder_session_id <> p_session_id
       or private.lock_expired(lock_row.heartbeat_at) then
      raise exception 'edit lock required';
    end if;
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

  select count(*)::integer into custom_cat_count
  from public.categories
  where user_id = uid and is_system = false;

  for cat in select value from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    v_cat_id := (cat ->> 'category_id')::uuid;
    if coalesce((cat ->> 'is_system')::boolean, true) = false then
      if not exists (select 1 from public.categories where id = v_cat_id) and custom_cat_count < 50 then
        insert into public.categories (id, name, is_system, user_id, sort_order)
        values (
          v_cat_id,
          left(coalesce(nullif(trim(cat ->> 'name'), ''), '自訂分類'), 40),
          false,
          uid,
          coalesce((cat ->> 'sort_order')::integer, 0)
        )
        on conflict (id) do nothing;
        custom_cat_count := custom_cat_count + 1;
      end if;
    end if;

    if exists (select 1 from public.categories where id = v_cat_id and (is_system = true or user_id = uid or user_id = journey_owner)) then
      insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
      values (
        p_journey_id,
        v_cat_id,
        coalesce((cat ->> 'sort_order')::integer, 0),
        coalesce((cat ->> 'collapse_checked')::boolean, false)
      )
      on conflict (journey_id, category_id) do nothing;
    end if;
  end loop;

  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_cat_id := nullif(item ->> 'category_id', '')::uuid;
    if v_cat_id is null or not exists (
      select 1 from public.categories where id = v_cat_id and (is_system = true or user_id = uid or user_id = journey_owner)
    ) then
      v_cat_id := v_fallback_cat_id;
    end if;

    v_item_id := nullif(item ->> 'item_id', '')::uuid;
    v_custom_name := nullif(trim(coalesce(item ->> 'custom_name', '')), '');
    v_item_name := nullif(trim(coalesce(item ->> 'item_name', '')), '');

    if v_item_id is not null and not exists (select 1 from public.items where id = v_item_id) then
      v_custom_name := coalesce(v_custom_name, v_item_name, '自訂物品');
      v_item_id := null;
    end if;

    if v_item_id is null and v_custom_name is null then
      v_custom_name := '自訂物品';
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

-- 新增 journeys.itinerary jsonb 欄位（僅存結構化每日行前摘要，不存旅行社原文）
ALTER TABLE public.journeys
  ADD COLUMN IF NOT EXISTS itinerary jsonb DEFAULT NULL;

-- 移除舊 9 參數版本避免 PostgREST 重載歧義，改為唯一 10 參數版本（p_itinerary DEFAULT NULL 向下相容）
DROP FUNCTION IF EXISTS public.create_journey(text, text, integer, text, date, list_mode, jsonb, jsonb, jsonb);
DROP FUNCTION IF EXISTS private.create_journey(text, text, integer, text, date, list_mode, jsonb, jsonb, jsonb);

create or replace function private.create_journey(
  p_name text,
  p_location text,
  p_days integer,
  p_purpose text,
  p_start date,
  p_mode list_mode,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb,
  p_itinerary jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  uid uuid := auth.uid();
  capacity integer;
  occupied integer;
  custom_cat_count integer;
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
  v_fallback_cat_id uuid := '10000000-0000-4000-8000-000000000006';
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
  if jsonb_array_length(p_bags) > 15 then
    raise exception 'too many bags';
  end if;
  if p_categories is not null and jsonb_typeof(p_categories) = 'array' and jsonb_array_length(p_categories) > 40 then
    raise exception 'too many categories';
  end if;
  if p_items is not null and jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) > 150 then
    raise exception 'too many items';
  end if;

  select slot_capacity into capacity from public.users where id = uid for update;
  if capacity is null then
    raise exception 'profile missing';
  end if;

  select count(*)::integer into occupied from public.journeys where user_id = uid;
  if occupied >= capacity then
    raise exception 'no open slot';
  end if;

  insert into public.journeys (user_id, name, location, days, purpose, start_date, end_date, mode, itinerary)
  values (
    uid,
    left(trim(p_name), 100),
    left(trim(p_location), 100),
    p_days,
    left(nullif(trim(coalesce(p_purpose, '')), ''), 120),
    p_start,
    p_start + (p_days - 1),
    p_mode,
    case
      when p_itinerary is not null and jsonb_typeof(p_itinerary) = 'object' and length(p_itinerary::text) <= 20000
        then p_itinerary
      else null
    end
  )
  returning id into jid;

  for bag in select value from jsonb_array_elements(p_bags) loop
    insert into public.bags (journey_id, name, type, color, sort_order, parent_bag_id, packed_into_parent)
    values (
      jid,
      left(trim(bag ->> 'name'), 60),
      (bag ->> 'type')::public.bag_type,
      left(coalesce(bag ->> 'color', ''), 32),
      coalesce((bag ->> 'sort_order')::integer, 0),
      null,
      coalesce((bag ->> 'packed_into_parent')::boolean, false)
    )
    returning id into new_bag;
    bag_map := bag_map || jsonb_build_object(bag ->> 'key', new_bag::text);
  end loop;

  for bag in select value from jsonb_array_elements(p_bags) loop
    if nullif(bag ->> 'parent_bag_key', '') is not null then
      v_bag_id := (bag_map ->> (bag ->> 'key'))::uuid;
      v_parent_bag_id := (bag_map ->> (bag ->> 'parent_bag_key'))::uuid;
      if v_bag_id is not null and v_parent_bag_id is not null and v_parent_bag_id <> v_bag_id then
        update public.bags
        set parent_bag_id = v_parent_bag_id
        where id = v_bag_id and journey_id = jid;
      end if;
    end if;
  end loop;

  select count(*)::integer into custom_cat_count
  from public.categories
  where user_id = uid and is_system = false;

  for cat in select value from jsonb_array_elements(coalesce(p_categories, '[]'::jsonb)) loop
    v_cat_id := (cat ->> 'id')::uuid;
    if coalesce((cat ->> 'is_system')::boolean, false) = false then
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

    if exists (select 1 from public.categories where id = v_cat_id and (is_system = true or user_id = uid)) then
      insert into public.journey_categories (journey_id, category_id, sort_order, collapse_checked)
      values (
        jid,
        v_cat_id,
        coalesce((cat ->> 'sort_order')::integer, 0),
        coalesce((cat ->> 'collapse_checked')::boolean, false)
      )
      on conflict (journey_id, category_id) do nothing;
    end if;
  end loop;

  for item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    bag_id := (bag_map ->> (item ->> 'bag_key'))::uuid;
    if bag_id is null then
      raise exception 'item is not assigned to a bag';
    end if;

    v_cat_id := nullif(item ->> 'category_id', '')::uuid;
    if v_cat_id is null or not exists (
      select 1 from public.categories where id = v_cat_id and (is_system = true or user_id = uid)
    ) then
      v_cat_id := v_fallback_cat_id;
    end if;

    v_item_id := nullif(item ->> 'item_id', '')::uuid;
    v_custom_name := left(nullif(trim(coalesce(item ->> 'custom_name', '')), ''), 120);
    v_item_name := left(nullif(trim(coalesce(item ->> 'item_name', '')), ''), 120);

    if v_item_id is not null and not exists (select 1 from public.items where id = v_item_id) then
      v_custom_name := coalesce(v_custom_name, v_item_name, '自訂物品');
      v_item_id := null;
    end if;

    if v_item_id is null and v_custom_name is null then
      v_custom_name := '自訂物品';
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
      coalesce((item ->> 'is_checked')::boolean, false),
      coalesce((item ->> 'sort_order')::integer, 0),
      coalesce(
        (select array_agg(left(tag, 40)) from jsonb_array_elements_text(coalesce(item -> 'tags', '[]'::jsonb)) as tag),
        '{}'::text[]
      ),
      left(coalesce(item ->> 'note', ''), 500)
    );
  end loop;

  return jid;
end;
$function$;

create or replace function public.create_journey(
  p_name text,
  p_location text,
  p_days integer,
  p_purpose text,
  p_start date,
  p_mode list_mode,
  p_bags jsonb,
  p_categories jsonb,
  p_items jsonb,
  p_itinerary jsonb default null
)
returns uuid
language sql
security definer
set search_path to 'public'
as $function$
  select private.create_journey(
    p_name, p_location, p_days, p_purpose, p_start, p_mode, p_bags, p_categories, p_items, p_itinerary
  );
$function$;

grant execute on function public.create_journey(text, text, integer, text, date, list_mode, jsonb, jsonb, jsonb, jsonb) to authenticated;

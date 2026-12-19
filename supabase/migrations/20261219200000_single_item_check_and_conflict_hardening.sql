-- 1. 新增逐項勾選 RPC（避免整包覆寫造成雙分頁 lost-update）
-- 2. 將登機箱（carryon_case）在目錄表的分區修正為 carryon（小型隨身）

update public.bag_type_catalog
set zone = 'carryon'
where bag_type = 'carryon_case';

create or replace function private.set_journey_item_checked(
  p_item_id uuid,
  p_is_checked boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_journey_id uuid;
  v_updated timestamptz;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select journey_id into v_journey_id
  from public.journey_items
  where id = p_item_id;

  if v_journey_id is null then
    return jsonb_build_object('ok', false, 'not_found', true);
  end if;

  if not private.can_edit(v_journey_id) then
    raise exception 'cannot edit';
  end if;

  update public.journey_items
  set is_checked = coalesce(p_is_checked, false)
  where id = p_item_id;

  update public.journeys
  set updated_at = now()
  where id = v_journey_id
  returning updated_at into v_updated;

  return jsonb_build_object(
    'ok', true,
    'is_checked', coalesce(p_is_checked, false),
    'updated_at', v_updated
  );
end;
$$;

create or replace function public.set_journey_item_checked(
  p_item_id uuid,
  p_is_checked boolean
)
returns jsonb
language sql
security invoker
set search_path = public
as $$
  select private.set_journey_item_checked(p_item_id, p_is_checked);
$$;

revoke all on function private.set_journey_item_checked(uuid, boolean) from public, anon, authenticated;
revoke all on function public.set_journey_item_checked(uuid, boolean) from public, anon;
grant execute on function public.set_journey_item_checked(uuid, boolean) to authenticated;

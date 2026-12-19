-- 修正 public.set_journey_item_checked 改為 security definer，才能呼叫已撤銷一般權限的 private.set_journey_item_checked
create or replace function public.set_journey_item_checked(
  p_item_id uuid,
  p_is_checked boolean
)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select private.set_journey_item_checked(p_item_id, p_is_checked);
$$;

revoke all on function public.set_journey_item_checked(uuid, boolean) from public, anon;
grant execute on function public.set_journey_item_checked(uuid, boolean) to authenticated;

-- 導遊模式 MVP：重設團員連結（舊連結失效）與停用團員連結（不影響已儲存副本）

create or replace function private.rotate_share_token(p_journey_id uuid)
returns text
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  uid uuid := auth.uid();
  new_token text := replace(gen_random_uuid()::text, '-', '');
  v_share_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (
    select 1 from public.journeys
    where id = p_journey_id and user_id = uid
  ) then
    raise exception 'only the owner can share';
  end if;

  select id into v_share_id
  from public.shares
  where journey_id = p_journey_id;

  if v_share_id is null then
    insert into public.shares (journey_id, share_token, permission, created_by)
    values (p_journey_id, new_token, 'read_only', uid);
  else
    update public.shares
    set share_token = new_token
    where id = v_share_id;
  end if;

  return new_token;
end;
$function$;

create or replace function public.rotate_share_token(p_journey_id uuid)
returns text
language sql
security definer
set search_path to 'public'
as $function$
  select private.rotate_share_token(p_journey_id);
$function$;

create or replace function private.disable_share(p_journey_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  uid uuid := auth.uid();
  v_share_id uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if not exists (
    select 1 from public.journeys
    where id = p_journey_id and user_id = uid
  ) then
    raise exception 'only the owner can share';
  end if;

  select id into v_share_id
  from public.shares
  where journey_id = p_journey_id;

  if v_share_id is null then
    return false;
  end if;

  delete from public.share_members where share_id = v_share_id;
  delete from public.shares where id = v_share_id;
  return true;
end;
$function$;

create or replace function public.disable_share(p_journey_id uuid)
returns boolean
language sql
security definer
set search_path to 'public'
as $function$
  select private.disable_share(p_journey_id);
$function$;

grant execute on function public.rotate_share_token(uuid) to authenticated;
grant execute on function public.disable_share(uuid) to authenticated;

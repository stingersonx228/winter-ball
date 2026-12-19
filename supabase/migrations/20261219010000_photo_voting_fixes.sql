-- Правки после аудита 20261219000000_photo_voting.sql. Идемпотентна.
-- * photos_public_read звала is_admin(), которую anon запускать не может: анонимное чтение фото падало
--   с 42501. Делим политику по ролям.
-- * cast_vote берёт settings на чтение с блокировкой, чтобы голос не проскочил в момент закрытия.

begin;

drop policy if exists photos_public_read on public.photos;
drop policy if exists photos_anon_read on public.photos;
drop policy if exists photos_auth_read on public.photos;

create policy photos_anon_read on public.photos
  for select to anon
  using (is_visible);

create policy photos_auth_read on public.photos
  for select to authenticated
  using (is_visible or (select public.is_admin()));

create or replace function public.cast_vote(p_voter_id uuid, p_photo_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number integer;
  v_open boolean;
begin
  select p.number into v_number
    from public.votes v
    join public.photos p on p.id = v.photo_id
   where v.voter_id = p_voter_id;
  if found then
    return v_number;
  end if;

  select s.voting_open into v_open from public.settings s where s.id for share;
  if not coalesce(v_open, false) then
    raise exception 'voting_closed' using errcode = 'P0001';
  end if;

  select p.number into v_number
    from public.photos p
   where p.id = p_photo_id and p.is_visible
     for share;
  if not found then
    raise exception 'photo_not_found' using errcode = 'P0001';
  end if;

  insert into public.votes (voter_id, photo_id)
  values (p_voter_id, p_photo_id)
  on conflict (voter_id) do nothing;

  select p.number into v_number
    from public.votes v
    join public.photos p on p.id = v.photo_id
   where v.voter_id = p_voter_id;
  return v_number;
end;
$$;

revoke execute on function public.cast_vote(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cast_vote(uuid, uuid) to service_role;

commit;

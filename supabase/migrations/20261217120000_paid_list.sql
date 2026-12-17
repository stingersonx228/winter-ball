-- Список оплативших и пропуск на месте. Применяется после 20261214120000_runway.sql. Идемпотентна.
--
--   * source: откуда заявка. 'site' — форма на сайте, 'list' — внесена из списка оплативших
--     (файл от классов). У внесённых из списка телефона может не быть.
--   * admit_at_door: на входе ученика нет среди оплативших, его спросили на месте и решили пустить.
--     Отмечает оплату, подтверждает заявку и сразу ставит вход одной операцией.

begin;

alter table public.registrations
  alter column phone drop not null;

alter table public.registrations
  add column if not exists source text not null default 'site';

alter table public.registrations drop constraint if exists registrations_source_check;
alter table public.registrations
  add constraint registrations_source_check check (source in ('site', 'list'));

-- С сайта заявка всегда с телефоном; без телефона бывают только внесённые из списка.
alter table public.registrations drop constraint if exists registrations_phone_required_for_site;
alter table public.registrations
  add constraint registrations_phone_required_for_site check (phone is not null or source = 'list');

create or replace function public.admit_at_door(p_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
  v_now timestamptz := now();
  v_uid uuid := (select auth.uid());
begin
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found or not public.can_manage_class(v_row.class_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_row.checked_in_at is not null then
    raise exception 'already_checked_in' using errcode = 'P0001';
  end if;

  update public.registrations r
     set status = 'verified',
         rejection_reason = null,
         status_changed_at = v_now,
         status_changed_by = v_uid,
         paid = true,
         paid_at = coalesce(r.paid_at, v_now),
         paid_by = coalesce(r.paid_by, v_uid),
         checked_in_at = v_now,
         checked_in_by = v_uid
   where r.id = p_id;

  return v_now;
end;
$$;

revoke execute on function public.admit_at_door(uuid) from public, anon;
grant execute on function public.admit_at_door(uuid) to authenticated;

commit;

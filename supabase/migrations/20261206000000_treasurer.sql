-- Учёт ведёт один казначей: проверяет квитанцию по выписке и подтверждает оплату.
-- Применяется после 20261204000000_partner_receipt.sql. Идемпотентна.
--
-- Что меняется:
--   * в заявке имя отправителя перевода (payer_name), без него регистрация не проходит;
--   * «подтверждена» и «оплачена» теперь одно и то же: paid = (status = 'verified').
--     set_registration_status сам ставит или снимает оплату, set_registration_paid
--     оставлена для совместимости и сводится к смене статуса.
-- Для сайта: новый код зовёт register_student с шестью параметрами, поэтому миграция
-- применяется до выкатки кода. Пока регистрация закрыта, порядок не важен.
-- Откат: вернуть функции из 20261204000000 и 20261126000000, снять ограничение
-- registrations_paid_iff_verified.

begin;

alter table public.registrations
  add column if not exists payer_name text
    check (payer_name is null or char_length(payer_name) between 2 and 120);

-- Приводим старые строки к правилу «оплачена = подтверждена».
update public.registrations
   set status = 'verified'
 where paid and status = 'pending';

update public.registrations
   set paid = false, paid_at = null, paid_by = null
 where paid and status <> 'verified';

update public.registrations
   set paid = true,
       paid_at = coalesce(paid_at, status_changed_at, now()),
       paid_by = coalesce(paid_by, status_changed_by)
 where status = 'verified' and not paid;

alter table public.registrations drop constraint if exists registrations_paid_iff_verified;
alter table public.registrations
  add constraint registrations_paid_iff_verified check (paid = (status = 'verified'));

-- ---------------------------------------------------------------------------
-- Регистрация: теперь с именем отправителя перевода
-- ---------------------------------------------------------------------------
drop function if exists public.register_student(text, uuid, text, text, text);

create or replace function public.register_student(
  p_full_name text,
  p_class_id uuid,
  p_phone text,
  p_partner_name text,
  p_receipt_path text,
  p_payer_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_partner text := nullif(regexp_replace(btrim(coalesce(p_partner_name, '')), '\s+', ' ', 'g'), '');
  v_payer text := nullif(regexp_replace(btrim(coalesce(p_payer_name, '')), '\s+', ' ', 'g'), '');
  v_id uuid;
  v_constraint text;
begin
  if not (select s.registration_open from public.settings s where s.id) then
    raise exception 'registration_closed' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.classes c where c.id = p_class_id) then
    raise exception 'unknown_class' using errcode = 'P0001';
  end if;

  if p_receipt_path is null then
    raise exception 'receipt_required' using errcode = 'P0001';
  end if;

  if v_payer is null then
    raise exception 'payer_required' using errcode = 'P0001';
  end if;

  begin
    insert into public.registrations
      (full_name, full_name_key, class_id, phone, partner_name, receipt_path, payer_name)
    values
      (v_name, public.normalize_name(v_name), p_class_id, p_phone, v_partner, p_receipt_path, v_payer)
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'registrations_phone_key' then
      raise exception 'duplicate_phone' using errcode = 'P0001';
    end if;
    if v_constraint = 'registrations_class_name_key' then
      raise exception 'duplicate_name' using errcode = 'P0001';
    end if;
    raise;
  end;

  return v_id;
end;
$$;

revoke execute on function public.register_student(text, uuid, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.register_student(text, uuid, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Статус и оплата меняются вместе
-- ---------------------------------------------------------------------------
create or replace function public.set_registration_status(
  p_id uuid,
  p_status public.registration_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found or not public.can_manage_class(v_row.class_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if p_status = 'rejected' and v_reason is null then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  if p_status <> 'verified' and v_row.checked_in_at is not null then
    raise exception 'already_checked_in' using errcode = 'P0001';
  end if;

  update public.registrations r
     set status = p_status,
         rejection_reason = case when p_status = 'rejected' then v_reason else null end,
         status_changed_at = now(),
         status_changed_by = (select auth.uid()),
         paid = (p_status = 'verified'),
         paid_at = case when p_status = 'verified' then coalesce(r.paid_at, now()) else null end,
         paid_by = case when p_status = 'verified' then coalesce(r.paid_by, (select auth.uid())) else null end
   where r.id = p_id;
end;
$$;

create or replace function public.set_registration_paid(p_id uuid, p_paid boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.set_registration_status(
    p_id,
    (case when p_paid then 'verified' else 'pending' end)::public.registration_status,
    null
  );
end;
$$;

commit;

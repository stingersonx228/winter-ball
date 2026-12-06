-- Чек об оплате больше не обязателен: заявку можно отправить без него.
-- Применяется после 20261206120000_pairs.sql. Идемпотентна.
-- Совместима со старым кодом сайта: тот всегда передаёт путь к чеку.

begin;

create or replace function public.register_student(
  p_full_name text,
  p_class_id uuid,
  p_phone text,
  p_attendance text,
  p_partner_name text,
  p_partner_class_id uuid,
  p_receipt_path text,
  p_payer_name text default null
)
returns table (id uuid, partner_full_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_partner text := nullif(regexp_replace(btrim(coalesce(p_partner_name, '')), '\s+', ' ', 'g'), '');
  v_payer text := nullif(regexp_replace(btrim(coalesce(p_payer_name, '')), '\s+', ' ', 'g'), '');
  v_id uuid;
  v_matched uuid;
  v_constraint text;
begin
  if not (select s.registration_open from public.settings s where s.id) then
    raise exception 'registration_closed' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.classes c where c.id = p_class_id) then
    raise exception 'unknown_class' using errcode = 'P0001';
  end if;

  if p_attendance = 'pair' then
    if v_partner is null then
      raise exception 'partner_required' using errcode = 'P0001';
    end if;
    if p_partner_class_id is null or not exists (select 1 from public.classes c where c.id = p_partner_class_id) then
      raise exception 'unknown_partner_class' using errcode = 'P0001';
    end if;
    if public.name_match_key(v_partner) = public.name_match_key(v_name) and p_partner_class_id = p_class_id then
      raise exception 'partner_is_self' using errcode = 'P0001';
    end if;
  elsif p_attendance = 'spectator' then
    v_partner := null;
    p_partner_class_id := null;
  else
    raise exception 'unknown_attendance' using errcode = 'P0001';
  end if;

  -- Две заявки одной пары могут прийти одновременно: без замка каждая не увидит другую.
  perform pg_advisory_xact_lock(hashtext('winter_ball_pairing'));

  begin
    insert into public.registrations
      (full_name, full_name_key, class_id, phone, attendance, partner_name, partner_class_id, receipt_path, payer_name)
    values
      (v_name, public.normalize_name(v_name), p_class_id, p_phone, p_attendance, v_partner, p_partner_class_id,
       p_receipt_path, v_payer)
    returning registrations.id into v_id;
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

  v_matched := public.match_partner(v_id);

  return query
    select v_id, (select r.full_name from public.registrations r where r.id = v_matched);
end;
$$;

revoke execute on function public.register_student(text, uuid, text, text, text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_student(text, uuid, text, text, text, uuid, text, text) to service_role;

commit;

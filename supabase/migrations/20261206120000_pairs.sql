-- Пара или зритель, класс пары и связывание пар.
-- Применяется после 20261206000000_treasurer.sql. Идемпотентна.
--
-- Что меняется:
--   * attendance: 'pair' (танцует с парой) или 'spectator' (зритель). Пара указывается
--     ФИО и классом; для зрителя оба поля пустые.
--   * partner_id: ссылка на заявку пары. Сайт связывает двоих сам, когда оба
--     зарегистрировались и указали друг друга (порядок слов в ФИО не важен).
--     Связь всегда взаимная. Если пара не нашлась, Council связывает вручную или
--     переводит ученика в зрители (link_partners, unlink_partner, make_spectator).
--   * Имя отправителя перевода больше не обязательно: деньги принимают разные
--     представители родкомитета, казначей проверяет сам чек.
-- Для сайта: новый код зовёт register_student с восемью параметрами, поэтому миграция
-- применяется до выкатки кода.

begin;

-- ---------------------------------------------------------------------------
-- Колонки
-- ---------------------------------------------------------------------------
alter table public.registrations
  add column if not exists attendance text,
  add column if not exists partner_class_id uuid references public.classes (id) on delete restrict,
  add column if not exists partner_id uuid references public.registrations (id) on delete set null;

update public.registrations
   set attendance = case when partner_name is null then 'spectator' else 'pair' end
 where attendance is null;

alter table public.registrations
  alter column attendance set default 'spectator',
  alter column attendance set not null;

alter table public.registrations drop constraint if exists registrations_attendance_check;
alter table public.registrations
  add constraint registrations_attendance_check check (attendance in ('pair', 'spectator'));

-- У старых заявок класса пары нет, поэтому требуем только имя.
alter table public.registrations drop constraint if exists registrations_partner_matches_attendance;
alter table public.registrations
  add constraint registrations_partner_matches_attendance check (
    (attendance = 'pair') = (partner_name is not null)
    and (attendance = 'pair' or (partner_class_id is null and partner_id is null))
  );

alter table public.registrations drop constraint if exists registrations_partner_not_self;
alter table public.registrations
  add constraint registrations_partner_not_self check (partner_id is null or partner_id <> id);

create unique index if not exists registrations_partner_id_key
  on public.registrations (partner_id)
  where partner_id is not null;

create index if not exists registrations_partner_class_id_idx on public.registrations (partner_class_id);

-- ---------------------------------------------------------------------------
-- Сравнение ФИО без учёта порядка слов: «Анарбек Азамат» = «Азамат Анарбек»
-- ---------------------------------------------------------------------------
create or replace function public.name_match_key(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(w, ' ' order by w), '')
    from unnest(string_to_array(public.normalize_name(p_value), ' ')) as w
   where w <> '';
$$;

-- Ищет взаимную пару для заявки и связывает обе. Возвращает id пары или null.
-- Только для вызова из других функций: прав не проверяет.
create or replace function public.match_partner(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.registrations;
  v_partner uuid;
begin
  select * into v_me from public.registrations r where r.id = p_id for update;
  if not found or v_me.attendance <> 'pair' or v_me.partner_id is not null or v_me.partner_class_id is null then
    return v_me.partner_id;
  end if;

  select r.id into v_partner
    from public.registrations r
   where r.id <> v_me.id
     and r.attendance = 'pair'
     and r.partner_id is null
     and r.class_id = v_me.partner_class_id
     and r.partner_class_id = v_me.class_id
     and public.name_match_key(r.full_name) = public.name_match_key(v_me.partner_name)
     and public.name_match_key(r.partner_name) = public.name_match_key(v_me.full_name)
   order by r.created_at
   limit 1
   for update;

  if v_partner is null then
    return null;
  end if;

  update public.registrations r set partner_id = v_partner where r.id = v_me.id;
  update public.registrations r set partner_id = v_me.id where r.id = v_partner;
  return v_partner;
end;
$$;

-- ---------------------------------------------------------------------------
-- Регистрация
-- ---------------------------------------------------------------------------
drop function if exists public.register_student(text, uuid, text, text, text, text);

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

  if p_receipt_path is null then
    raise exception 'receipt_required' using errcode = 'P0001';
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

-- ---------------------------------------------------------------------------
-- Ручное управление парами (только админ)
-- ---------------------------------------------------------------------------
create or replace function public.link_partners(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_a public.registrations;
  v_b public.registrations;
begin
  if not public.is_admin() then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_a = p_b then
    raise exception 'partner_is_self' using errcode = 'P0001';
  end if;

  select * into v_a from public.registrations r where r.id = p_a for update;
  select * into v_b from public.registrations r where r.id = p_b for update;
  if v_a.id is null or v_b.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_a.partner_id is not null or v_b.partner_id is not null then
    raise exception 'already_linked' using errcode = 'P0001';
  end if;

  -- Связанные вручную становятся парой и получают точное имя и класс друг друга.
  update public.registrations r
     set attendance = 'pair', partner_name = v_b.full_name, partner_class_id = v_b.class_id, partner_id = v_b.id
   where r.id = v_a.id;
  update public.registrations r
     set attendance = 'pair', partner_name = v_a.full_name, partner_class_id = v_a.class_id, partner_id = v_a.id
   where r.id = v_b.id;
end;
$$;

create or replace function public.unlink_partner(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
begin
  if not public.is_admin() then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_row.partner_id is null then
    return;
  end if;
  update public.registrations r set partner_id = null where r.id in (v_row.id, v_row.partner_id);
end;
$$;

create or replace function public.make_spectator(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
begin
  if not public.is_admin() then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if v_row.partner_id is not null then
    raise exception 'already_linked' using errcode = 'P0001';
  end if;
  update public.registrations r
     set attendance = 'spectator', partner_name = null, partner_class_id = null
   where r.id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Гранты
-- ---------------------------------------------------------------------------
revoke execute on function
  public.name_match_key(text),
  public.match_partner(uuid),
  public.register_student(text, uuid, text, text, text, uuid, text, text),
  public.link_partners(uuid, uuid),
  public.unlink_partner(uuid),
  public.make_spectator(uuid)
from public, anon, authenticated;

grant execute on function public.register_student(text, uuid, text, text, text, uuid, text, text) to service_role;
grant execute on function public.link_partners(uuid, uuid) to authenticated;
grant execute on function public.unlink_partner(uuid) to authenticated;
grant execute on function public.make_spectator(uuid) to authenticated;

commit;

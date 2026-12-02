-- Зимний бал: схема регистрации учеников.
-- Публичная регистрация идёт только через register_student (service_role, после капчи на сервере).
-- Персонал (админы и классные руководители) работает через authenticated + RLS и RPC с проверкой прав.

begin;

-- ---------------------------------------------------------------------------
-- Типы
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'staff_role' and typnamespace = 'public'::regnamespace) then
    create type public.staff_role as enum ('admin', 'teacher');
  end if;
  if not exists (select 1 from pg_type where typname = 'registration_status' and typnamespace = 'public'::regnamespace) then
    create type public.registration_status as enum ('pending', 'verified', 'rejected');
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Таблицы
-- ---------------------------------------------------------------------------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  grade smallint not null check (grade between 1 and 12),
  letter text not null default '' check (letter ~ '^[А-ЯЁA-Z]{0,2}$'),
  created_at timestamptz not null default now(),
  constraint classes_grade_letter_key unique (grade, letter)
);

create table if not exists public.settings (
  id boolean primary key default true check (id),
  registration_open boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role public.staff_role not null,
  class_id uuid references public.classes (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint staff_email_key unique (email),
  constraint staff_email_lower check (email = lower(email)),
  constraint staff_teacher_has_class check ((role = 'teacher') = (class_id is not null))
);

create index if not exists staff_class_id_idx on public.staff (class_id);

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 3 and 120),
  full_name_key text not null,
  class_id uuid not null references public.classes (id) on delete restrict,
  phone text not null check (phone ~ '^\+[0-9]{10,15}$'),
  status public.registration_status not null default 'pending',
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) between 1 and 300),
  status_changed_at timestamptz,
  status_changed_by uuid references auth.users (id) on delete set null,
  paid boolean not null default false,
  paid_at timestamptz,
  paid_by uuid references auth.users (id) on delete set null,
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint registrations_class_name_key unique (class_id, full_name_key),
  constraint registrations_phone_key unique (phone),
  constraint registrations_reason_only_rejected check (status = 'rejected' or rejection_reason is null),
  constraint registrations_paid_at check (paid = (paid_at is not null)),
  constraint registrations_checkin_requires_ok check (
    checked_in_at is null or (status = 'verified' and paid)
  )
);

create index if not exists registrations_class_id_idx on public.registrations (class_id);
create index if not exists registrations_status_idx on public.registrations (status);
create index if not exists registrations_status_changed_by_idx on public.registrations (status_changed_by);
create index if not exists registrations_paid_by_idx on public.registrations (paid_by);
create index if not exists registrations_checked_in_by_idx on public.registrations (checked_in_by);
create index if not exists settings_updated_by_idx on public.settings (updated_by);

-- ---------------------------------------------------------------------------
-- Вспомогательные функции
-- ---------------------------------------------------------------------------
create or replace function public.normalize_name(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- translate вместо одного lower(): lower() для кириллицы зависит от локали БД.
  select lower(
    regexp_replace(
      btrim(
        translate(
          coalesce(p_value, ''),
          'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯӘҒҚҢӨҰҮҺІё',
          'абвгдеежзийклмнопрстуфхцчшщъыьэюяәғқңөұүһіе'
        )
      ),
      '\s+', ' ', 'g'
    )
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists registrations_touch_updated_at on public.registrations;
create trigger registrations_touch_updated_at
  before update on public.registrations
  for each row execute function public.touch_updated_at();

create or replace function public.settings_stamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists settings_stamp on public.settings;
create trigger settings_stamp
  before update on public.settings
  for each row execute function public.settings_stamp();

-- Права текущего пользователя. SECURITY DEFINER, чтобы политики не упирались в RLS таблицы staff.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.role = 'admin'
  );
$$;

create or replace function public.can_manage_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid())
      and (s.role = 'admin' or (s.role = 'teacher' and s.class_id = p_class_id))
  );
$$;

-- ---------------------------------------------------------------------------
-- RPC: публичная регистрация (вызывает только сервер с service_role после капчи)
-- ---------------------------------------------------------------------------
create or replace function public.register_student(
  p_full_name text,
  p_class_id uuid,
  p_phone text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_id uuid;
  v_constraint text;
begin
  if not (select s.registration_open from public.settings s where s.id) then
    raise exception 'registration_closed' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.classes c where c.id = p_class_id) then
    raise exception 'unknown_class' using errcode = 'P0001';
  end if;

  begin
    insert into public.registrations (full_name, full_name_key, class_id, phone)
    values (v_name, public.normalize_name(v_name), p_class_id, p_phone)
    returning id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'registrations_phone_key' then
      raise exception 'duplicate_phone' using errcode = 'P0001';
    end if;
    raise exception 'duplicate_name' using errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: действия персонала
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
         status_changed_by = (select auth.uid())
   where r.id = p_id;
end;
$$;

create or replace function public.set_registration_paid(p_id uuid, p_paid boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
begin
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found or not public.can_manage_class(v_row.class_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if not p_paid and v_row.checked_in_at is not null then
    raise exception 'already_checked_in' using errcode = 'P0001';
  end if;

  if v_row.paid = p_paid then
    return;
  end if;

  update public.registrations r
     set paid = p_paid,
         paid_at = case when p_paid then now() else null end,
         paid_by = case when p_paid then (select auth.uid()) else null end
   where r.id = p_id;
end;
$$;

create or replace function public.set_checked_in(p_id uuid, p_checked_in boolean)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.registrations;
  v_at timestamptz;
begin
  select * into v_row from public.registrations r where r.id = p_id for update;
  if not found or not public.can_manage_class(v_row.class_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  if p_checked_in then
    if v_row.checked_in_at is not null then
      raise exception 'already_checked_in' using errcode = 'P0001';
    end if;
    if v_row.status <> 'verified' then
      raise exception 'not_verified' using errcode = 'P0001';
    end if;
    if not v_row.paid then
      raise exception 'not_paid' using errcode = 'P0001';
    end if;
    v_at := now();
  else
    v_at := null;
  end if;

  update public.registrations r
     set checked_in_at = v_at,
         checked_in_by = case when p_checked_in then (select auth.uid()) else null end
   where r.id = p_id;

  return v_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.classes enable row level security;
alter table public.settings enable row level security;
alter table public.staff enable row level security;
alter table public.registrations enable row level security;

drop policy if exists classes_read on public.classes;
create policy classes_read on public.classes
  for select to anon, authenticated using (true);

drop policy if exists classes_admin_insert on public.classes;
create policy classes_admin_insert on public.classes
  for insert to authenticated with check ((select public.is_admin()));

drop policy if exists classes_admin_delete on public.classes;
create policy classes_admin_delete on public.classes
  for delete to authenticated using ((select public.is_admin()));

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings
  for select to anon, authenticated using (true);

drop policy if exists settings_admin_update on public.settings;
create policy settings_admin_update on public.settings
  for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists staff_read on public.staff;
create policy staff_read on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists registrations_staff_read on public.registrations;
create policy registrations_staff_read on public.registrations
  for select to authenticated
  using ((select public.can_manage_class(class_id)));

drop policy if exists registrations_admin_delete on public.registrations;
create policy registrations_admin_delete on public.registrations
  for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Гранты: сначала забираем всё, потом выдаём только нужное
-- ---------------------------------------------------------------------------
revoke all on public.classes, public.settings, public.staff, public.registrations
  from public, anon, authenticated;

grant select on public.classes to anon, authenticated;
grant insert (grade, letter), delete on public.classes to authenticated;

grant select on public.settings to anon, authenticated;
grant update (registration_open) on public.settings to authenticated;

grant select on public.staff to authenticated;

grant select, delete on public.registrations to authenticated;

grant all on public.classes, public.settings, public.staff, public.registrations to service_role;

revoke execute on function
  public.normalize_name(text),
  public.touch_updated_at(),
  public.settings_stamp(),
  public.is_admin(),
  public.can_manage_class(uuid),
  public.register_student(text, uuid, text),
  public.set_registration_status(uuid, public.registration_status, text),
  public.set_registration_paid(uuid, boolean),
  public.set_checked_in(uuid, boolean)
from public, anon, authenticated;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_manage_class(uuid) to authenticated;
grant execute on function public.set_registration_status(uuid, public.registration_status, text) to authenticated;
grant execute on function public.set_registration_paid(uuid, boolean) to authenticated;
grant execute on function public.set_checked_in(uuid, boolean) to authenticated;
grant execute on function public.register_student(text, uuid, text) to service_role;
grant execute on function public.normalize_name(text) to service_role;

commit;

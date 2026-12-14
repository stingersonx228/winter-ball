-- Дефиле «Red Carpet Royalty»: отдельная запись девушек на проход по красной дорожке.
-- Применяется после 20261206200000_kazakh_name_match.sql. Идемпотентна.
--
--   * runway_entries: ФИО, класс, телефон и пара слов об образе (необязательно).
--     Одна запись на телефон и на ФИО в классе.
--   * registration_id: заявка на бал той же девушки (по телефону или ФИО и классу).
--     Нужна админке, чтобы видеть, кто записался на дефиле, но не на бал.
--   * settings.runway_open: запись на дефиле открывается и закрывается отдельно от бала.
--   * Форма пишет только через register_runway на сервере (service_role), читает и удаляет админ.

begin;

alter table public.settings
  add column if not exists runway_open boolean not null default true;

create table if not exists public.runway_entries (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 3 and 120),
  full_name_key text not null,
  class_id uuid not null references public.classes (id) on delete restrict,
  phone text not null,
  look text check (look is null or char_length(look) <= 300),
  registration_id uuid references public.registrations (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint runway_entries_phone_key unique (phone),
  constraint runway_entries_class_name_key unique (class_id, full_name_key)
);

create index if not exists runway_entries_registration_id_idx on public.runway_entries (registration_id);

alter table public.runway_entries enable row level security;

drop policy if exists runway_admin_read on public.runway_entries;
create policy runway_admin_read on public.runway_entries
  for select to authenticated using (public.is_admin());

drop policy if exists runway_admin_delete on public.runway_entries;
create policy runway_admin_delete on public.runway_entries
  for delete to authenticated using (public.is_admin());

revoke all on public.runway_entries from public, anon, authenticated;
grant select, delete on public.runway_entries to authenticated;
grant all on public.runway_entries to service_role;
grant update (runway_open) on public.settings to authenticated;

-- ---------------------------------------------------------------------------
-- Запись на дефиле
-- ---------------------------------------------------------------------------
create or replace function public.register_runway(
  p_full_name text,
  p_class_id uuid,
  p_phone text,
  p_look text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_look text := nullif(btrim(coalesce(p_look, '')), '');
  v_registration uuid;
  v_id uuid;
  v_constraint text;
begin
  if not (select s.runway_open from public.settings s where s.id) then
    raise exception 'runway_closed' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.classes c where c.id = p_class_id) then
    raise exception 'unknown_class' using errcode = 'P0001';
  end if;

  -- Заявка на бал той же девушки: сначала по телефону, потом по ФИО и классу.
  select r.id into v_registration
    from public.registrations r
   where r.phone = p_phone
      or (r.class_id = p_class_id and public.name_match_key(r.full_name) = public.name_match_key(v_name))
   order by (r.phone = p_phone) desc, r.created_at
   limit 1;

  begin
    insert into public.runway_entries (full_name, full_name_key, class_id, phone, look, registration_id)
    values (v_name, public.normalize_name(v_name), p_class_id, p_phone, v_look, v_registration)
    returning runway_entries.id into v_id;
  exception when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint = 'runway_entries_phone_key' then
      raise exception 'runway_duplicate_phone' using errcode = 'P0001';
    end if;
    if v_constraint = 'runway_entries_class_name_key' then
      raise exception 'runway_duplicate_name' using errcode = 'P0001';
    end if;
    raise;
  end;

  return v_id;
end;
$$;

revoke execute on function public.register_runway(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.register_runway(text, uuid, text, text) to service_role;

commit;

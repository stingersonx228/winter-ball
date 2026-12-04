-- Имя пары и квитанция об оплате в заявке.
-- Квитанции лежат в приватном бакете receipts. Политик на storage.objects нет намеренно:
-- загружает и читает только сервер с service_role, персонал получает временные ссылки
-- для заявок, которые ему уже отдал RLS.

begin;

alter table public.registrations
  add column if not exists partner_name text
    check (partner_name is null or char_length(partner_name) between 3 and 120),
  add column if not exists receipt_path text
    check (receipt_path is null or receipt_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|heic|pdf)$');

create unique index if not exists registrations_receipt_path_key
  on public.registrations (receipt_path)
  where receipt_path is not null;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop function if exists public.register_student(text, uuid, text);

create or replace function public.register_student(
  p_full_name text,
  p_class_id uuid,
  p_phone text,
  p_partner_name text,
  p_receipt_path text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := regexp_replace(btrim(coalesce(p_full_name, '')), '\s+', ' ', 'g');
  v_partner text := nullif(regexp_replace(btrim(coalesce(p_partner_name, '')), '\s+', ' ', 'g'), '');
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

  begin
    insert into public.registrations (full_name, full_name_key, class_id, phone, partner_name, receipt_path)
    values (v_name, public.normalize_name(v_name), p_class_id, p_phone, v_partner, p_receipt_path)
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

revoke execute on function public.register_student(text, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.register_student(text, uuid, text, text, text) to service_role;

commit;

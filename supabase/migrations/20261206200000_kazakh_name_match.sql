-- Пары находят друг друга, даже если одно имя написано казахскими буквами, а другое русскими:
-- «Саян Нұрлан» = «Нурлан Саян». Свёртка та же, что в репорт-боте Council:
-- ә→а, ғ→г, қ→к, ң→н, ө→о, ұ→у, ү→у, һ→х, і→и.
-- Меняется только поиск пары (name_match_key). Проверка дублей (full_name_key) прежняя.
-- После замены функции связываются заявки, которые уже ждут пару. Применяется после
-- 20261206170000_optional_receipt.sql. Идемпотентна.

begin;

create or replace function public.name_match_key(p_value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(string_agg(w, ' ' order by w), '')
    from unnest(string_to_array(translate(public.normalize_name(p_value), 'әғқңөұүһі', 'агкноуухи'), ' ')) as w
   where w <> '';
$$;

revoke execute on function public.name_match_key(text) from public, anon, authenticated;

-- Уже поданные заявки: та же логика, что при регистрации, по порядку подачи.
do $$
declare
  r record;
begin
  perform pg_advisory_xact_lock(hashtext('winter_ball_pairing'));
  for r in
    select id from public.registrations
     where attendance = 'pair' and partner_id is null and partner_class_id is not null
     order by created_at
  loop
    perform public.match_partner(r.id);
  end loop;
end;
$$;

commit;

-- Удачные фото показываются в начале ленты голосования. Идемпотентна.
-- Откат: alter table public.photos drop column featured;

begin;

alter table public.photos
  add column if not exists featured boolean not null default false;

commit;

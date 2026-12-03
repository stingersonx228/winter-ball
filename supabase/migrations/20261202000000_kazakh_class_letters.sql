-- Литеры классов с казахскими буквами (10Ә, 11Ғ): прежнее ограничение пропускало только А–Я, Ё и латиницу.
-- Повторный запуск безопасен.

begin;

alter table public.classes drop constraint if exists classes_letter_check;
alter table public.classes
  add constraint classes_letter_check check (letter ~ '^[А-ЯЁӘҒҚҢӨҰҮҺІA-Z]{0,2}$');

commit;

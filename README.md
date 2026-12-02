# Зимний бал — регистрация

Сайт школьного зимнего бала: лендинг с формой регистрации и админка для организаторов.

**Стек:** Next.js 16 (App Router) · TypeScript strict · Tailwind 4 · Supabase (Postgres + Auth) · Vercel · pnpm.

## Что умеет

- **Ученик** оставляет ФИО, класс и телефон. Дубли блокируются сразу: одинаковые ФИО в одном классе (регистр, лишние пробелы и «ё/е» не считаются разницей) и повторный номер телефона. От ботов форму защищает капча Cloudflare Turnstile.
- **Админ** открывает и закрывает регистрацию, ведёт список классов, приглашает организаторов, видит все заявки и может их удалять.
- **Куратор** видит и обрабатывает только заявки своего класса: подтверждает или отклоняет с причиной после сверки с официальным списком и отмечает оплату.
- **Вход на бал:** поиск по фамилии с телефона, кнопка «Пропустить». Пропустить можно только с подтверждённой заявкой и отмеченной оплатой. Повторно отметить уже вошедшего нельзя.
- **Excel-выгрузка:** лист со всеми заявками и лист «Список на вход» для печати.

Все права проверяются в базе (RLS и RPC-функции с проверкой роли), а не только в интерфейсе. Публичная форма пишет в базу только через сервер после проверки капчи.

## Тексты лендинга

Дата, место, цена, дресс-код, программа и контакты задаются в [`src/config/event.ts`](src/config/event.ts). Незаполненные поля (`null` или `[]`) на сайте просто не показываются. Если указан `startsAt`, обязательно укажите и `timeZone`.

## Настройка

### 1. Supabase

1. Создайте проект на [supabase.com](https://supabase.com).
2. Примените миграцию [`supabase/migrations/20261126000000_init.sql`](supabase/migrations/20261126000000_init.sql): вставьте её в SQL Editor и выполните, либо выполните `supabase link` и `supabase db push`. Повторный запуск безопасен.
3. **Authentication → Sign In / Providers:** отключите *Allow new users to sign up*. Организаторов добавляют только приглашением.
4. **Authentication → URL Configuration:**
   - Site URL: адрес сайта, например `https://ball.example.com`;
   - Redirect URLs: `https://ball.example.com/auth/confirm` и `http://localhost:3000/auth/confirm`.
5. **Authentication → Emails → Templates:** замените шаблоны *Invite user* и *Magic link* содержимым файлов [`supabase/templates/invite.html`](supabase/templates/invite.html) и [`supabase/templates/magic_link.html`](supabase/templates/magic_link.html). Без этого ссылки из писем не войдут в админку.
6. **Authentication → Emails → SMTP:** подключите свой SMTP, например Resend. Встроенная почта Supabase отправляет всего несколько писем в час, для приглашения всех кураторов этого не хватит.

### 2. Cloudflare Turnstile

Создайте виджет в разделе dash.cloudflare.com → Turnstile и добавьте домен сайта. Для локальной разработки подходят тестовые ключи из `.env.example`.

### 3. Переменные окружения

```bash
cp .env.example .env.local
```

Заполните `.env.local`. `SUPABASE_SECRET_KEY` и `TURNSTILE_SECRET_KEY` — секреты: только на сервере, никогда не с префиксом `NEXT_PUBLIC_`. На Vercel те же переменные задаются в Project Settings → Environment Variables.

### 4. Первый админ

```bash
pnpm admin:create you@example.com
```

Скрипт отправляет приглашение на почту и выдаёт роль админа. Остальных организаторов админ приглашает в разделе «Настройки».

### 5. Запуск

```bash
pnpm install
pnpm dev
```

Перед регистрацией админ добавляет классы и открывает регистрацию в «Настройках»: по умолчанию она закрыта.

## Проверки перед коммитом

```bash
pnpm lint && pnpm typecheck && pnpm build
```

## Структура

```
src/
  app/
    page.tsx               лендинг + форма
    actions/register.ts    регистрация (zod → Turnstile → RPC)
    login/                 вход по ссылке из письма
    auth/confirm/          приём ссылок из писем
    admin/                 заявки, вход на бал, настройки, выгрузка Excel
  config/event.ts          тексты и данные бала
  lib/                     Supabase-клиенты, авторизация, валидация, форматирование
  proxy.ts                 обновление сессии и защита /admin
supabase/
  migrations/              схема, RLS, RPC
  templates/               шаблоны писем
scripts/create-admin.ts    создание первого админа
```

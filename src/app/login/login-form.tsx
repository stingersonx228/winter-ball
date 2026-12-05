"use client";

import { useActionState, useState } from "react";
import { sendLoginLink, signInWithPassword, type LoginState, type PasswordState } from "./actions";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-ice-500";
const primaryButton =
  "h-11 w-full rounded-lg bg-night-900 text-sm font-semibold text-white transition hover:bg-night-800 disabled:opacity-60";

export function LoginForm() {
  const [mode, setMode] = useState<"password" | "link">("password");

  return (
    <div className="mt-6">
      {mode === "password" ? <PasswordForm /> : <LinkForm />}
      <button
        type="button"
        onClick={() => setMode(mode === "password" ? "link" : "password")}
        className="mt-4 min-h-11 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
      >
        {mode === "password" ? "Куратор? Войти по ссылке на почту" : "Войти по логину и паролю"}
      </button>
    </div>
  );
}

const initialPassword: PasswordState = { status: "idle" };

function PasswordForm() {
  const [state, action, pending] = useActionState(signInWithPassword, initialPassword);

  return (
    <form action={action} className="space-y-3">
      <div className="space-y-1.5">
        <label className="block text-sm font-medium" htmlFor="login">
          Логин
        </label>
        <input
          id="login"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={254}
          className={inputClass}
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-sm font-medium" htmlFor="password">
          Пароль
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          className={inputClass}
        />
      </div>
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}

const initialLink: LoginState = { status: "idle" };

function LinkForm() {
  const [state, action, pending] = useActionState(sendLoginLink, initialLink);

  if (state.status === "sent") {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
        Если этот адрес есть в списке организаторов, письмо со ссылкой уже в пути. Проверьте
        почту и папку «Спам».
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium" htmlFor="email">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        maxLength={254}
        className={inputClass}
        placeholder="teacher@example.com"
      />
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Отправляем…" : "Получить ссылку"}
      </button>
    </form>
  );
}

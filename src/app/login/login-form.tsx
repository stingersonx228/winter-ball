"use client";

import { useActionState } from "react";
import { signInWithPassword, type PasswordState } from "./actions";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-ice-500";
const primaryButton =
  "h-11 w-full rounded-lg bg-night-900 text-sm font-semibold text-white transition hover:bg-night-800 disabled:opacity-60";

export function LoginForm() {
  return (
    <div className="mt-6">
      <PasswordForm />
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

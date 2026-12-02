"use client";

import { useActionState } from "react";
import { sendLoginLink, type LoginState } from "./actions";

const initial: LoginState = { status: "idle" };

export function LoginForm() {
  const [state, action, pending] = useActionState(sendLoginLink, initial);

  if (state.status === "sent") {
    return (
      <p role="status" className="mt-6 rounded-lg bg-emerald-50 px-3 py-3 text-sm text-emerald-800">
        Если этот адрес есть в списке организаторов, письмо со ссылкой уже в пути. Проверьте
        почту и папку «Спам».
      </p>
    );
  }

  return (
    <form action={action} className="mt-6 space-y-3">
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
        className="h-11 w-full rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-ice-500"
        placeholder="teacher@example.com"
      />
      {state.status === "error" ? (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-11 w-full rounded-lg bg-night-900 text-sm font-semibold text-white transition hover:bg-night-800 disabled:opacity-60"
      >
        {pending ? "Отправляем…" : "Получить ссылку"}
      </button>
    </form>
  );
}

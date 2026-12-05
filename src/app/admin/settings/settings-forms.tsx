"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/errors";
import { addClass, deleteClass, setRegistrationOpen } from "../actions";

const input =
  "h-10 rounded-lg border border-line bg-white px-3 text-sm outline-none focus:border-ice-500";
const primary =
  "h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white hover:bg-night-800 disabled:opacity-50";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = <T,>(fn: () => Promise<ActionResult<T>>, onOk?: (data: T) => void) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) onOk?.(res.data);
      else setError(res.error);
    });
  };
  return { pending, error, run };
}

function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="mt-2 text-sm text-red-700">
      {error}
    </p>
  ) : null;
}

export function RegistrationToggle({ open }: { open: boolean }) {
  const { pending, error, run } = useAction();
  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
            open ? "bg-emerald-50 text-emerald-800" : "bg-frost-100 text-muted"
          }`}
        >
          <span className={`size-2 rounded-full ${open ? "bg-emerald-500" : "bg-frost-300"}`} />
          {open ? "Открыта" : "Закрыта"}
        </span>
        <button
          disabled={pending}
          onClick={() => {
            const msg = open
              ? "Закрыть регистрацию? Новые заявки перестанут приниматься."
              : "Открыть регистрацию? Форма сразу появится на сайте.";
            if (window.confirm(msg)) run(() => setRegistrationOpen(!open));
          }}
          className={primary}
        >
          {open ? "Закрыть регистрацию" : "Открыть регистрацию"}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

export function ClassesManager({ classes }: { classes: { id: string; name: string }[] }) {
  const { pending, error, run } = useAction();
  const [grade, setGrade] = useState("11");
  const [letter, setLetter] = useState("");

  return (
    <div>
      {classes.length === 0 ? (
        <p className="text-sm text-muted">Классов пока нет.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {classes.map((c) => (
            <li key={c.id} className="flex items-center gap-1 rounded-lg border border-line py-1 pl-3 pr-1 text-sm font-semibold">
              {c.name}
              <button
                disabled={pending}
                onClick={() => {
                  if (window.confirm(`Удалить класс ${c.name}?`)) run(() => deleteClass(c.id));
                }}
                aria-label={`Удалить класс ${c.name}`}
                className="grid size-7 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-700"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="mt-4 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => addClass({ grade, letter }), () => setLetter(""));
        }}
      >
        <label className="flex flex-col gap-1 text-xs text-muted">
          Номер
          <input
            type="number"
            min={1}
            max={12}
            required
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            className={`${input} w-20`}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Литера
          <input
            maxLength={2}
            value={letter}
            onChange={(e) => setLetter(e.target.value.toUpperCase())}
            placeholder="А"
            className={`${input} w-20`}
          />
        </label>
        <button disabled={pending} className={primary}>
          Добавить класс
        </button>
      </form>
      <ErrorText error={error} />
    </div>
  );
}

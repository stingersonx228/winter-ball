"use client";

import { useState, useTransition } from "react";
import { deleteRunwayEntry, setRunwayOpen } from "../actions";

export function RunwayToggle({ open }: { open: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span
        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
          open ? "bg-emerald-50 text-emerald-800" : "bg-frost-100 text-muted"
        }`}
      >
        <span className={`size-2 rounded-full ${open ? "bg-emerald-500" : "bg-frost-300"}`} />
        {open ? "Запись открыта" : "Запись закрыта"}
      </span>
      <button
        disabled={pending}
        onClick={() => {
          const msg = open ? "Закрыть запись на дефиле?" : "Открыть запись на дефиле?";
          if (!window.confirm(msg)) return;
          setError(null);
          startTransition(async () => {
            const res = await setRunwayOpen(!open);
            if (!res.ok) setError(res.error);
          });
        }}
        className="h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white hover:bg-night-800 disabled:opacity-50"
      >
        {open ? "Закрыть запись" : "Открыть запись"}
      </button>
      {error ? (
        <p role="alert" className="w-full text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function DeleteRunwayButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Удалить «${name}» из списка дефиле?`)) return;
        startTransition(async () => {
          const res = await deleteRunwayEntry(id);
          if (!res.ok) window.alert(res.error);
        });
      }}
      aria-label={`Удалить ${name} из дефиле`}
      className="h-9 rounded-lg px-3 text-sm font-medium text-muted transition hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
    >
      Удалить
    </button>
  );
}

"use client";

import { useState, useTransition } from "react";
import { setPhotoVisible, setVotingOpen } from "../actions";

export function VotingToggle({ open }: { open: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
            open ? "bg-emerald-50 text-emerald-800" : "bg-frost-100 text-muted"
          }`}
        >
          <span className={`size-2 rounded-full ${open ? "bg-emerald-500" : "bg-frost-300"}`} />
          {open ? "Голосование открыто" : "Голосование закрыто"}
        </span>
        <button
          disabled={pending}
          onClick={() => {
            const msg = open
              ? "Закрыть голосование? Новые голоса перестанут приниматься."
              : "Открыть голосование? Гости сразу смогут голосовать.";
            if (!window.confirm(msg)) return;
            setError(null);
            startTransition(async () => {
              const res = await setVotingOpen(!open);
              if (!res.ok) setError(res.error);
            });
          }}
          className="h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white hover:bg-night-800 disabled:opacity-50"
        >
          {open ? "Закрыть голосование" : "Открыть голосование"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function PhotoVisibilityButton({ id, number, visible }: { id: string; number: number; visible: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="text-right">
      <button
        disabled={pending}
        onClick={() => {
          if (visible && !window.confirm(`Скрыть фото №${number}? Гости перестанут его видеть, голоса сохранятся.`)) {
            return;
          }
          setError(null);
          startTransition(async () => {
            const res = await setPhotoVisible({ id, visible: !visible });
            if (!res.ok) setError(res.error);
          });
        }}
        className="rounded-md px-3 py-1.5 text-sm text-muted hover:bg-frost-50 hover:text-ink disabled:opacity-50"
      >
        {visible ? "Скрыть" : "Вернуть"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

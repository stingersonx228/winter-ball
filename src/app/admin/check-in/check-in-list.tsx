"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState, useTransition } from "react";
import type { RegistrationStatus } from "@/lib/database.types";
import { LocalTime } from "@/components/local-time";
import { admitAtDoor, setCheckedIn } from "../actions";
import { StatusBadge } from "../badges";

type Row = {
  id: string;
  fullName: string;
  className: string;
  partnerName: string | null;
  status: RegistrationStatus;
  paid: boolean;
  checkedInAt: string | null;
};

// Ищем без разницы между казахскими и русскими буквами: «Нурлан» находит «Нұрлан».
const KZ = "әғқңөұүһі";
const RU = "агкноуухи";
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[әғқңөұүһі]/g, (c) => RU[KZ.indexOf(c)])
    .replace(/\s+/g, " ")
    .trim();

const REFRESH_MS = 20_000;
const MAX_RESULTS = 30;

export function CheckInList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);

  // На входе может стоять несколько человек: периодически подтягиваем свежие отметки.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [router]);

  const admitted = rows.filter((r) => r.status === "verified" && r.paid).length;
  const arrived = rows.filter((r) => r.checkedInAt).length;

  const results = useMemo(() => {
    const q = normalize(deferred);
    if (!q) return [];
    const words = q.split(" ");
    return rows
      .filter((r) => {
        const name = normalize(`${r.fullName} ${r.className} ${r.partnerName ?? ""}`);
        return words.every((w) => name.includes(w));
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "ru"))
      .slice(0, MAX_RESULTS);
  }, [rows, deferred]);

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <div className="flex-1 rounded-xl border border-line bg-white px-4 py-3">
          <p className="text-xs text-muted">Пришло</p>
          <p className="text-2xl font-semibold tabular-nums">
            {arrived} <span className="text-base font-normal text-muted">из {admitted} допущенных</span>
          </p>
        </div>
      </div>

      <input
        type="search"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Фамилия, имя или класс"
        aria-label="Поиск ученика"
        className="h-14 w-full rounded-xl border border-line bg-white px-4 text-lg outline-none focus:border-ice-500"
      />

      {query.trim() === "" ? (
        <p className="py-8 text-center text-sm text-muted">Начните вводить фамилию.</p>
      ) : results.length === 0 ? (
        <p className="rounded-xl border border-dashed border-red-200 bg-red-50 px-4 py-8 text-center text-sm text-red-700">
          Никого не нашли. Попробуйте другое написание фамилии или только имя. Если ученика нет совсем — решает организатор.
        </p>
      ) : (
        <ul className="space-y-2">
          {results.map((r) => (
            <CheckInRow key={r.id} row={r} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CheckInRow({ row }: { row: Row }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Server Action делает revalidatePath, поэтому свежие данные приходят в props сразу после ответа.
  const checkedInAt = row.checkedInAt;
  const allowed = row.status === "verified" && row.paid;

  const toggle = (next: boolean) => {
    setError(null);
    startTransition(async () => {
      const res = await setCheckedIn({ id: row.id, checkedIn: next });
      if (!res.ok) setError(res.error);
    });
  };

  return (
    <li
      className={`rounded-xl border bg-white p-4 ${
        checkedInAt ? "border-emerald-300" : allowed ? "border-line" : "border-red-200"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold">
            {row.fullName} <span className="text-muted">· {row.className}</span>
          </p>
          <p className="text-sm text-muted">{row.partnerName ? `Пара: ${row.partnerName}` : "Без пары"}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            <StatusBadge status={row.status} />
          </div>
        </div>

        {checkedInAt ? (
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-emerald-700">
              Вошёл в <LocalTime iso={checkedInAt} />
            </span>
            <button
              disabled={pending}
              onClick={() => {
                if (window.confirm(`Отменить отметку входа для «${row.fullName}»?`)) toggle(false);
              }}
              className="h-10 rounded-lg border border-line px-3 text-sm text-muted hover:bg-frost-50 disabled:opacity-50"
            >
              Отменить
            </button>
          </div>
        ) : allowed ? (
          <button
            disabled={pending}
            onClick={() => toggle(true)}
            className="h-12 rounded-xl bg-emerald-600 px-6 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {pending ? "Отмечаем…" : "Пропустить"}
          </button>
        ) : (
          <div className="flex flex-col items-end gap-2">
            <span className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {row.status === "rejected" ? "Заявка отклонена" : "Нет в списке оплативших"}
            </span>
            <button
              disabled={pending}
              onClick={() => {
                const ok = window.confirm(
                  `«${row.fullName}» нет среди оплативших. Спросили на месте и пускаем? Оплата отметится, вход — тоже.`,
                );
                if (!ok) return;
                setError(null);
                startTransition(async () => {
                  const res = await admitAtDoor(row.id);
                  if (!res.ok) setError(res.error);
                });
              }}
              className="h-10 rounded-lg border border-amber-300 bg-amber-50 px-3 text-sm font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              {pending ? "Отмечаем…" : "Спросили — пропустить"}
            </button>
          </div>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </li>
  );
}

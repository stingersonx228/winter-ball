"use client";

import { useState, useTransition } from "react";
import type { RegistrationRow } from "@/lib/admin-data";
import type { ActionResult } from "@/lib/errors";
import { LocalTime } from "@/components/local-time";
import { formatPhone } from "@/lib/format";
import { deleteRegistration, setRegistrationPaid, setRegistrationStatus } from "./actions";
import { PaidBadge, StatusBadge } from "./badges";

const btn =
  "h-9 rounded-lg px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

export function RegistrationItem({
  row,
  receiptUrl,
  canDelete,
}: {
  row: RegistrationRow;
  receiptUrl: string | null;
  canDelete: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<ActionResult<unknown>>, onOk?: () => void) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error);
      else onOk?.();
    });
  };

  const locked = row.checkedInAt !== null;

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{row.fullName}</p>
          <span className="rounded-md bg-frost-100 px-1.5 py-0.5 text-xs font-semibold text-night-800">
            {row.className}
          </span>
          <StatusBadge status={row.status} />
          <PaidBadge paid={row.paid} />
          {row.checkedInAt ? (
            <span className="inline-flex rounded-full bg-night-900 px-2 py-0.5 text-xs font-medium text-white">
              Пришёл
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-ink">
          {row.partnerName ? (
            <>
              <span className="text-muted">Пара:</span> {row.partnerName}
            </>
          ) : (
            <span className="text-muted">Без пары</span>
          )}
        </p>
        <p className="mt-1 text-sm text-muted">
          {receiptUrl ? (
            <>
              <a
                href={receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sky-700 underline-offset-2 hover:underline"
              >
                Квитанция
              </a>
              <span className="mx-2">·</span>
            </>
          ) : row.receiptPath ? null : (
            <>
              <span>Без квитанции</span>
              <span className="mx-2">·</span>
            </>
          )}
          <a href={`tel:${row.phone}`} className="hover:text-ink">
            {formatPhone(row.phone)}
          </a>
          <span className="mx-2">·</span>
          заявка <LocalTime iso={row.createdAt} />
        </p>
        {row.status === "rejected" && row.rejectionReason ? (
          <p className="mt-1 text-sm text-red-700">Причина: {row.rejectionReason}</p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </div>

      {rejecting ? (
        <form
          className="flex w-full flex-wrap items-center gap-2 md:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => setRegistrationStatus({ id: row.id, status: "rejected", reason }),
              () => {
                setRejecting(false);
                setReason("");
              },
            );
          }}
        >
          <input
            autoFocus
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Причина: нет в списке, дубль…"
            className="h-9 min-w-56 flex-1 rounded-lg border border-line px-3 text-sm outline-none focus:border-ice-500"
          />
          <button disabled={pending || !reason.trim()} className={`${btn} bg-red-600 text-white hover:bg-red-700`}>
            Отклонить
          </button>
          <button type="button" onClick={() => setRejecting(false)} className={`${btn} text-muted hover:bg-frost-50`}>
            Отмена
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {row.status !== "verified" ? (
            <button
              disabled={pending}
              onClick={() => run(() => setRegistrationStatus({ id: row.id, status: "verified" }))}
              className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}
            >
              Подтвердить
            </button>
          ) : null}
          {row.status !== "rejected" ? (
            <button
              disabled={pending || locked}
              title={locked ? "Сначала отмените вход" : undefined}
              onClick={() => setRejecting(true)}
              className={`${btn} border border-line bg-white hover:bg-red-50 hover:text-red-700`}
            >
              Отклонить
            </button>
          ) : null}
          {row.status !== "pending" ? (
            <button
              disabled={pending || locked}
              onClick={() => run(() => setRegistrationStatus({ id: row.id, status: "pending" }))}
              className={`${btn} border border-line bg-white hover:bg-frost-50`}
            >
              На проверку
            </button>
          ) : null}
          <button
            disabled={pending || (row.paid && locked)}
            onClick={() => run(() => setRegistrationPaid({ id: row.id, paid: !row.paid }))}
            className={`${btn} ${
              row.paid ? "border border-line bg-white hover:bg-frost-50" : "bg-sky-600 text-white hover:bg-sky-700"
            }`}
          >
            {row.paid ? "Снять оплату" : "Оплачено"}
          </button>
          {canDelete ? (
            <button
              disabled={pending}
              onClick={() => {
                if (window.confirm(`Удалить заявку «${row.fullName}» без возможности восстановления?`)) {
                  run(() => deleteRegistration(row.id));
                }
              }}
              className={`${btn} text-muted hover:bg-red-50 hover:text-red-700`}
              aria-label={`Удалить заявку ${row.fullName}`}
            >
              Удалить
            </button>
          ) : null}
        </div>
      )}
    </li>
  );
}

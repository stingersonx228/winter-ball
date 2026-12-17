"use client";

import { useState, useTransition } from "react";
import type { RegistrationRow } from "@/lib/admin-data";
import type { ActionResult } from "@/lib/errors";
import { LocalTime } from "@/components/local-time";
import { formatPhone } from "@/lib/format";
import { deleteRegistration, linkPartners, makeSpectator, setRegistrationStatus, unlinkPartner } from "./actions";
import { StatusBadge } from "./badges";
import { useLinkCandidates } from "./link-candidates";

const btn =
  "h-9 rounded-lg px-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

// Карточка заявки для казначея: чек, пара и решение по оплате.
export function RegistrationItem({
  row,
  receiptUrl,
  canDelete,
  canManagePairs,
}: {
  row: RegistrationRow;
  receiptUrl: string | null;
  canDelete: boolean;
  canManagePairs: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [linking, setLinking] = useState(false);
  const [linkTo, setLinkTo] = useState("");
  const candidates = useLinkCandidates();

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
          <PairingBadge row={row} />
          {row.checkedInAt ? (
            <span className="inline-flex rounded-full bg-night-900 px-2 py-0.5 text-xs font-medium text-white">
              Пришёл
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-ink">
          {row.attendance === "spectator" ? (
            <span className="text-muted">Зритель</span>
          ) : (
            <>
              <span className="text-muted">Пара:</span> {row.partnerName}
              {row.partnerClassName ? <span className="text-muted">, {row.partnerClassName}</span> : null}
            </>
          )}
          <span className="mx-2 text-muted">·</span>
          {receiptUrl ? (
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-sky-700 underline-offset-2 hover:underline"
            >
              Открыть чек
            </a>
          ) : (
            <span className="text-muted">{row.receiptPath ? "Чек недоступен" : "Без чека"}</span>
          )}
        </p>
        <p className="mt-1 text-sm text-muted">
          {row.payerName ? (
            <>
              Отправитель: {row.payerName}
              <span className="mx-2">·</span>
            </>
          ) : null}
          {row.phone ? (
            <a href={`tel:${row.phone}`} className="hover:text-ink">
              {formatPhone(row.phone)}
            </a>
          ) : (
            <span>без телефона</span>
          )}
          <span className="mx-2">·</span>
          {row.source === "list" ? "из списка оплативших" : <>заявка <LocalTime iso={row.createdAt} /></>}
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

      {linking ? (
        <form
          className="flex w-full flex-wrap items-center gap-2 md:w-auto"
          onSubmit={(e) => {
            e.preventDefault();
            run(
              () => linkPartners({ a: row.id, b: linkTo }),
              () => {
                setLinking(false);
                setLinkTo("");
              },
            );
          }}
        >
          <select
            autoFocus
            required
            value={linkTo}
            onChange={(e) => setLinkTo(e.target.value)}
            aria-label={`Пара для ${row.fullName}`}
            className="h-9 max-w-72 min-w-56 flex-1 rounded-lg border border-line bg-white px-2 text-sm outline-none focus:border-ice-500"
          >
            <option value="" disabled>
              Выберите ученика без пары
            </option>
            {candidates
              .filter((c) => c.id !== row.id)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
          </select>
          <button disabled={pending || !linkTo} className={`${btn} bg-night-900 text-white hover:bg-night-800`}>
            Связать
          </button>
          <button type="button" onClick={() => setLinking(false)} className={`${btn} text-muted hover:bg-frost-50`}>
            Отмена
          </button>
        </form>
      ) : rejecting ? (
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
            placeholder="Причина: перевода нет в выписке…"
            aria-label="Причина отклонения"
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
          {row.status === "pending" ? (
            <>
              <button
                disabled={pending}
                onClick={() => run(() => setRegistrationStatus({ id: row.id, status: "verified" }))}
                className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}
              >
                Подтвердить оплату
              </button>
              <button
                disabled={pending}
                onClick={() => setRejecting(true)}
                className={`${btn} border border-line bg-white hover:bg-red-50 hover:text-red-700`}
              >
                Отклонить
              </button>
            </>
          ) : (
            <button
              disabled={pending || locked}
              title={locked ? "Сначала отмените отметку входа" : undefined}
              onClick={() => run(() => setRegistrationStatus({ id: row.id, status: "pending" }))}
              className={`${btn} border border-line bg-white hover:bg-frost-50`}
            >
              {row.status === "verified" ? "Снять подтверждение" : "Вернуть на проверку"}
            </button>
          )}
          {canManagePairs && !row.partnerId ? (
            <button
              disabled={pending}
              onClick={() => setLinking(true)}
              className={`${btn} border border-line bg-white hover:bg-frost-50`}
            >
              Связать с парой
            </button>
          ) : null}
          {canManagePairs && row.partnerId ? (
            <button
              disabled={pending}
              onClick={() => {
                if (window.confirm(`Разорвать пару «${row.fullName} и ${row.partnerName}»?`)) {
                  run(() => unlinkPartner(row.id));
                }
              }}
              className={`${btn} border border-line bg-white hover:bg-frost-50`}
            >
              Разорвать пару
            </button>
          ) : null}
          {canManagePairs && row.attendance === "pair" && !row.partnerId ? (
            <button
              disabled={pending}
              onClick={() => run(() => makeSpectator(row.id))}
              className={`${btn} border border-line bg-white hover:bg-frost-50`}
            >
              В зрители
            </button>
          ) : null}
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

function PairingBadge({ row }: { row: RegistrationRow }) {
  if (row.attendance === "spectator") {
    return (
      <span className="inline-flex rounded-full bg-frost-50 px-2 py-0.5 text-xs font-medium text-muted ring-1 ring-inset ring-line">
        Зритель
      </span>
    );
  }
  return row.partnerId ? (
    <span className="inline-flex rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 ring-1 ring-inset ring-sky-200">
      Пара связана
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-800 ring-1 ring-inset ring-orange-200">
      Пара не найдена
    </span>
  );
}

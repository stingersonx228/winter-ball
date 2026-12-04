import Form from "next/form";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { computeStats, filtersSchema, listClasses, listRegistrations, signReceiptUrls } from "@/lib/admin-data";
import { RegistrationItem } from "./registration-item";

export const metadata = { title: "Заявки" };

export default async function RegistrationsPage({ searchParams }: PageProps<"/admin">) {
  const staff = await requireStaff();
  const raw = await searchParams;
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = filtersSchema.parse({
    q: pick(raw.q),
    class: pick(raw.class),
    status: pick(raw.status),
    paid: pick(raw.paid),
  });

  const hasFilters = Boolean(filters.q || filters.class || filters.status || filters.paid);
  const [rows, all, classes] = await Promise.all([
    listRegistrations(filters),
    hasFilters ? listRegistrations() : null,
    staff.role === "admin" ? listClasses() : Promise.resolve([]),
  ]);
  const stats = computeStats(all ?? rows);
  const receiptUrls = await signReceiptUrls(rows);

  const exportParams = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) exportParams.set(k, v);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Заявки{staff.role === "teacher" && staff.className ? ` · ${staff.className}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Сверьте заявку с официальным списком и квитанцию, затем отметьте оплату.
          </p>
        </div>
        <a
          href={`/admin/export${exportParams.size ? `?${exportParams}` : ""}`}
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:bg-frost-50"
        >
          Скачать Excel
        </a>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Всего", stats.total],
          ["На проверке", stats.pending],
          ["Подтверждено", stats.verified],
          ["Оплачено", stats.paid],
          ["Допущено", stats.admitted],
          ["Пришло", stats.arrived],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line bg-white px-4 py-3">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <Form action="/admin" className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs text-muted">
          Поиск по ФИО
          <input
            name="q"
            defaultValue={filters.q}
            maxLength={100}
            placeholder="Фамилия или имя"
            className="h-10 rounded-lg border border-line px-3 text-sm text-ink outline-none focus:border-ice-500"
          />
        </label>
        {staff.role === "admin" ? (
          <label className="flex flex-col gap-1 text-xs text-muted">
            Класс
            <select
              name="class"
              defaultValue={filters.class ?? ""}
              className="h-10 rounded-lg border border-line bg-white px-2 text-sm text-ink"
            >
              <option value="">Все</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1 text-xs text-muted">
          Статус
          <select
            name="status"
            defaultValue={filters.status ?? ""}
            className="h-10 rounded-lg border border-line bg-white px-2 text-sm text-ink"
          >
            <option value="">Все</option>
            <option value="pending">На проверке</option>
            <option value="verified">Подтверждена</option>
            <option value="rejected">Отклонена</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Оплата
          <select
            name="paid"
            defaultValue={filters.paid ?? ""}
            className="h-10 rounded-lg border border-line bg-white px-2 text-sm text-ink"
          >
            <option value="">Все</option>
            <option value="yes">Оплачено</option>
            <option value="no">Не оплачено</option>
          </select>
        </label>
        <button className="h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white hover:bg-night-800">
          Показать
        </button>
        {hasFilters ? (
          <Link href="/admin" className="h-10 px-2 text-sm leading-10 text-muted hover:text-ink">
            Сбросить
          </Link>
        ) : null}
      </Form>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center text-sm text-muted">
          {hasFilters ? "По этим фильтрам заявок нет." : "Заявок пока нет."}
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {rows.map((r) => (
            <RegistrationItem
              key={r.id}
              row={r}
              receiptUrl={r.receiptPath ? (receiptUrls.get(r.receiptPath) ?? null) : null}
              canDelete={staff.role === "admin"}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

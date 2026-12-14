import { requireAdmin } from "@/lib/auth";
import { listRunway } from "@/lib/admin-data";
import { formatPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { LocalTime } from "@/components/local-time";
import { DeleteRunwayButton, RunwayToggle } from "./runway-controls";

export const metadata = { title: "Дефиле" };

export default async function RunwayAdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [rows, settings] = await Promise.all([
    listRunway(),
    supabase.from("settings").select("runway_open").eq("id", true).single(),
  ]);
  if (settings.error) throw new Error(`Не удалось загрузить настройки: ${settings.error.message}`);
  const notOnBall = rows.filter((r) => !r.ball).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Дефиле</h1>
          <p className="mt-1 text-sm text-muted">
            Девушки, которые записались на проход по красной дорожке на странице /defile. Запись на бал у них
            отдельная: «Не зарегистрирована на бал» значит, что заявку на бал по телефону и ФИО не нашли.
          </p>
        </div>
        <a
          href="/admin/defile/export"
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:bg-frost-50"
        >
          Скачать Excel
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <dl className="flex gap-3">
          {[
            ["Записались", rows.length],
            ["Не на балу", notOnBall],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-white px-4 py-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="ml-auto">
          <RunwayToggle open={settings.data.runway_open} />
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-line bg-white px-5 py-10 text-center text-muted">Пока никто не записался.</p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {rows.map((r, i) => (
            <li key={r.id} className="flex flex-wrap items-start gap-x-6 gap-y-2 px-4 py-4 sm:flex-nowrap">
              <span className="w-6 shrink-0 pt-0.5 text-sm text-muted tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {r.fullName} <span className="font-normal text-muted">· {r.className}</span>
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  <a href={`tel:${r.phone}`} className="hover:text-ink">
                    {formatPhone(r.phone)}
                  </a>{" "}
                  · <LocalTime iso={r.createdAt} />
                </p>
                {r.look ? <p className="mt-2 text-sm leading-relaxed">«{r.look}»</p> : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <BallBadge ball={r.ball} />
                <DeleteRunwayButton id={r.id} name={r.fullName} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function BallBadge({ ball }: { ball: Awaited<ReturnType<typeof listRunway>>[number]["ball"] }) {
  if (!ball) {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200">
        Не зарегистрирована на бал
      </span>
    );
  }
  const label =
    ball.attendance === "spectator"
      ? "На балу · зритель"
      : `На балу · пара${ball.partnerName ? `: ${ball.partnerName}` : ""}`;
  return (
    <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
      {label}
    </span>
  );
}

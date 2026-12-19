import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { photoUrl } from "@/lib/voting";
import { PhotoVisibilityButton, VotingToggle } from "./voting-controls";

export const metadata = { title: "Голосование" };

export default async function VotingAdminPage() {
  await connection();
  await requireAdmin();
  const supabase = await createClient();

  const [settings, photos] = await Promise.all([
    supabase.from("settings").select("voting_open").eq("id", true).single(),
    supabase.from("photos").select("id, number, thumb_path, is_visible, votes(count)").order("number"),
  ]);
  if (settings.error) throw new Error(`Не удалось загрузить настройки: ${settings.error.message}`);
  if (photos.error) throw new Error(`Не удалось загрузить фото: ${photos.error.message}`);

  const rows = photos.data
    .map((p) => ({
      id: p.id,
      number: p.number,
      thumbUrl: photoUrl(p.thumb_path),
      visible: p.is_visible,
      votes: p.votes[0]?.count ?? 0,
    }))
    .sort((a, b) => b.votes - a.votes || a.number - b.number);

  const totalVotes = rows.reduce((sum, r) => sum + r.votes, 0);
  const visibleCount = rows.filter((r) => r.visible).length;
  const voteUrl = `${publicEnv().NEXT_PUBLIC_SITE_URL}/vote`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Голосование за фото</h1>

      <section className="grid gap-4 rounded-xl border border-line bg-white p-5 md:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <VotingToggle open={settings.data.voting_open} />
          <dl className="flex flex-wrap gap-6 text-sm">
            <div>
              <dt className="text-muted">Голосов</dt>
              <dd className="text-2xl font-semibold">{totalVotes}</dd>
            </div>
            <div>
              <dt className="text-muted">Фото на голосовании</dt>
              <dd className="text-2xl font-semibold">{visibleCount}</dd>
            </div>
            <div>
              <dt className="text-muted">Скрыто</dt>
              <dd className="text-2xl font-semibold">{rows.length - visibleCount}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted">
            Ссылка для гостей:{" "}
            <a href={voteUrl} target="_blank" rel="noreferrer" className="font-medium text-ink underline">
              {voteUrl}
            </a>
            . Счёт видят только админы.
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- статичный PNG из public */}
        <img src="/vote-qr.png" alt={`QR-код на ${voteUrl}`} width={160} height={160} className="rounded-lg border border-line" />
      </section>

      <section className="rounded-xl border border-line bg-white">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted">Фото ещё не загружены.</p>
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((r, i) => (
              <li key={r.id} className={`flex items-center gap-4 px-4 py-3 ${r.visible ? "" : "opacity-50"}`}>
                <span className="w-8 text-right text-sm font-semibold text-muted">{i + 1}</span>
                <a href={r.thumbUrl} target="_blank" rel="noreferrer" className="shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element -- миниатюра уже ужата */}
                  <img src={r.thumbUrl} alt={`Фото №${r.number}`} loading="lazy" className="size-14 rounded-md object-cover" />
                </a>
                <div className="flex-1">
                  <p className="font-semibold">Фото №{r.number}</p>
                  {!r.visible && <p className="text-xs text-muted">Скрыто от гостей</p>}
                </div>
                <span className="text-lg font-semibold tabular-nums">{r.votes}</span>
                <PhotoVisibilityButton id={r.id} number={r.number} visible={r.visible} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

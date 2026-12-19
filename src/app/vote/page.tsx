import type { Metadata } from "next";
import { cookies } from "next/headers";
import { event } from "@/config/event";
import { getVotingData, VOTER_COOKIE, voterIdSchema } from "@/lib/voting";
import { VoteGallery } from "./vote-gallery";

export const metadata: Metadata = {
  title: "Голосование за лучшее фото",
  robots: { index: false, follow: false },
};

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default async function VotePage() {
  const raw = (await cookies()).get(VOTER_COOKIE)?.value;
  const voterId = raw && voterIdSchema.safeParse(raw).success ? raw : null;
  const data = await getVotingData(voterId);

  return (
    <main className="flex-1 bg-midnight text-ivory">
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-8">
        <p className="text-xs uppercase tracking-[0.25em] text-champagne">{event.title}</p>
        <h1 className="mt-2 font-display text-4xl font-medium leading-tight sm:text-5xl">
          Лучшее фото вечера
        </h1>
        <p className="mt-3 max-w-xl text-sm text-mist">
          Нажмите на фото, чтобы рассмотреть его, и отдайте голос за самое лучшее. Голос один, изменить его
          нельзя.
        </p>
        {/* Удачные фото идут первыми; внутри каждой группы порядок перемешивается при каждой загрузке,
            чтобы первые в списке не собирали голоса за счёт места. */}
        <VoteGallery
          open={data.open}
          photos={[...shuffle(data.photos.filter((p) => p.featured)), ...shuffle(data.photos.filter((p) => !p.featured))]}
          initialVotedNumber={data.votedNumber}
        />
      </div>
    </main>
  );
}

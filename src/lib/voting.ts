import "server-only";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const VOTER_COOKIE = "wb_voter";
export const voterIdSchema = z.uuid();

export type VotePhoto = {
  id: string;
  number: number;
  thumbUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  featured: boolean;
};

export type VotingData = {
  open: boolean;
  photos: VotePhoto[];
  votedNumber: number | null;
};

export function photoUrl(path: string): string {
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL.replace(/\/+$/, "");
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/public/photos/${encoded}`;
}

// Читаем секретным ключом: гостю нужно узнать, голосовал ли он, а таблица голосов закрыта от anon.
export async function getVotingData(voterId: string | null): Promise<VotingData> {
  const supabase = createAdminClient();

  const [settings, photos, vote] = await Promise.all([
    supabase.from("settings").select("voting_open").eq("id", true).single(),
    supabase
      .from("photos")
      .select("id, number, thumb_path, full_path, width, height, featured")
      .eq("is_visible", true)
      .order("number"),
    voterId
      ? supabase.from("votes").select("photos(number)").eq("voter_id", voterId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (settings.error) throw new Error(`Не удалось загрузить настройки: ${settings.error.message}`);
  if (photos.error) throw new Error(`Не удалось загрузить фото: ${photos.error.message}`);
  if (vote.error) throw new Error(`Не удалось проверить голос: ${vote.error.message}`);

  return {
    open: settings.data.voting_open,
    photos: photos.data.map((p) => ({
      id: p.id,
      number: p.number,
      thumbUrl: photoUrl(p.thumb_path),
      fullUrl: photoUrl(p.full_path),
      width: p.width,
      height: p.height,
      featured: p.featured,
    })),
    votedNumber: vote.data?.photos?.number ?? null,
  };
}

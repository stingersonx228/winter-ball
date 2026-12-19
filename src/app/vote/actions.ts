"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { rpcErrorMessage, type ActionResult } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { VOTER_COOKIE, voterIdSchema } from "@/lib/voting";

const photoIdSchema = z.uuid();

export async function castVote(photoId: string): Promise<ActionResult<{ number: number }>> {
  if (!photoIdSchema.safeParse(photoId).success) {
    return { ok: false, error: "Некорректное фото. Обновите страницу." };
  }

  const store = await cookies();
  const existing = store.get(VOTER_COOKIE)?.value;
  const voterId = existing && voterIdSchema.safeParse(existing).success ? existing : crypto.randomUUID();

  if (voterId !== existing) {
    store.set(VOTER_COOKIE, voterId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  const { data, error } = await createAdminClient().rpc("cast_vote", {
    p_voter_id: voterId,
    p_photo_id: photoId,
  });
  if (error) {
    if (error.message !== "voting_closed" && error.message !== "photo_not_found") {
      console.error("cast_vote failed", { message: error.message, code: error.code });
    }
    return { ok: false, error: rpcErrorMessage(error) };
  }
  return { ok: true, data: { number: data } };
}

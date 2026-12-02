"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

const emailSchema = z.email("Введите корректный email").max(254);

export async function sendLoginLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase());
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Некорректный email" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm`,
    },
  });

  if (error?.status === 429) {
    return { status: "error", message: "Слишком много попыток. Подождите минуту и попробуйте снова." };
  }
  if (error && error.status !== undefined && error.status >= 500) {
    return { status: "error", message: "Не удалось отправить письмо. Попробуйте позже." };
  }

  // Неизвестный email не выдаём: ответ одинаковый, чтобы нельзя было перебирать адреса персонала.
  return { status: "sent" };
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type PasswordState = { status: "idle" | "error"; message?: string };

// Общий аккаунт организаторов входит по короткому логину: он превращается в служебный email.
const SHARED_LOGIN_DOMAIN = "winter-ball.local";

const passwordSchema = z.object({
  login: z.string().trim().toLowerCase().min(1, "Введите логин").max(254),
  password: z.string().min(1, "Введите пароль").max(128),
});

export async function signInWithPassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = passwordSchema.safeParse({
    login: String(formData.get("login") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]?.message ?? "Проверьте логин и пароль" };
  }
  const { login, password } = parsed.data;
  const email = login.includes("@") ? login : `${login}@${SHARED_LOGIN_DOMAIN}`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error?.status === 429) {
    return { status: "error", message: "Слишком много попыток. Подождите минуту и попробуйте снова." };
  }
  if (error && error.status !== undefined && error.status >= 500) {
    return { status: "error", message: "Сервер входа недоступен. Попробуйте позже." };
  }
  if (error) {
    return { status: "error", message: "Неверный логин или пароль." };
  }
  redirect("/admin");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

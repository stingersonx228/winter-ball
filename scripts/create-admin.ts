// Создаёт первого админа: приглашает email в Supabase Auth и добавляет в staff с ролью admin.
// Запуск: pnpm admin:create you@example.com
// Читает NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY и NEXT_PUBLIC_SITE_URL из .env.local.
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/database.types";

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
    NEXT_PUBLIC_SITE_URL: z.url().transform((v) => v.replace(/\/+$/, "")),
  })
  .parse(process.env);

const email = z
  .email()
  .transform((v) => v.trim().toLowerCase())
  .parse(process.argv[2]);

const supabase = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserId(): Promise<string | null> {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

async function main() {
  let userId = await findUserId();
  if (userId) {
    console.log(`Пользователь ${email} уже есть в Auth.`);
  } else {
    const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/confirm`,
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Приглашение отправлено на ${email}.`);
  }

  const { error } = await supabase
    .from("staff")
    .upsert({ user_id: userId, email, role: "admin", class_id: null }, { onConflict: "user_id" });
  if (error) throw error;

  console.log(`Готово: ${email} — админ. Вход: ${env.NEXT_PUBLIC_SITE_URL}/login`);
}

main().catch((error: unknown) => {
  console.error("Ошибка:", error instanceof Error ? error.message : error);
  process.exit(1);
});

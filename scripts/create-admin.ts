// Создаёт аккаунт казначея (админа) с паролем или задаёт ему новый пароль.
// Запуск: pnpm admin:create admin
// Логин без «@» превращается в служебный email admin@winter-ball.local, как на странице входа.
// Пароль генерируется и печатается один раз. Читает NEXT_PUBLIC_SUPABASE_URL и SUPABASE_SECRET_KEY из .env.local.
import { randomInt } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/lib/database.types";

const SHARED_LOGIN_DOMAIN = "winter-ball.local";

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    SUPABASE_SECRET_KEY: z.string().min(1),
  })
  .parse(process.env);

const login = z
  .string({ error: "Укажи логин: pnpm admin:create admin" })
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]+(@[a-z0-9.-]+)?$/, "Логин: латиница, цифры, точка, дефис")
  .parse(process.argv[2]);
const email = login.includes("@") ? login : `${login}@${SHARED_LOGIN_DOMAIN}`;

// Без похожих символов (l/1, o/0): пароль будут переписывать с экрана.
function generatePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const group = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return [group(), group(), group(), group()].join("-");
}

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
  const password = generatePassword();
  let userId = await findUserId();

  if (userId) {
    const { error } = await supabase.auth.admin.updateUserById(userId, { password });
    if (error) throw error;
    console.log(`Аккаунт ${login} уже был, пароль заменён.`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Аккаунт ${login} создан.`);
  }

  const { error } = await supabase
    .from("staff")
    .upsert({ user_id: userId, email, role: "admin", class_id: null }, { onConflict: "user_id" });
  if (error) throw error;

  console.log(`Логин: ${login}\nПароль: ${password}\nСохрани пароль: повторно его не показать.`);
}

main().catch((error: unknown) => {
  console.error("Ошибка:", error instanceof Error ? error.message : error);
  process.exit(1);
});

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, type Staff } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { rpcErrorMessage, type ActionResult } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type AdminClient = ReturnType<typeof createAdminClient>;

const idSchema = z.uuid();

async function currentStaff(): Promise<Staff | null> {
  const session = await getSession();
  return session.kind === "staff" ? session.staff : null;
}

const fail = (error: string): ActionResult<never> => ({ ok: false, error });
const done = <T>(data: T): ActionResult<T> => ({ ok: true, data });

function refreshAdmin() {
  revalidatePath("/admin", "layout");
}

// ---------------------------------------------------------------------------
// Заявки
// ---------------------------------------------------------------------------
const statusInput = z.object({
  id: idSchema,
  status: z.enum(["pending", "verified", "rejected"]),
  reason: z.string().trim().max(300, "Причина слишком длинная").optional(),
});

export async function setRegistrationStatus(input: z.input<typeof statusInput>): Promise<ActionResult> {
  const parsed = statusInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Некорректные данные");
  if (!(await currentStaff())) return fail("Сессия истекла. Войдите снова.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_registration_status", {
    p_id: parsed.data.id,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason ?? null,
  });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done(undefined);
}

const paidInput = z.object({ id: idSchema, paid: z.boolean() });

export async function setRegistrationPaid(input: z.input<typeof paidInput>): Promise<ActionResult> {
  const parsed = paidInput.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  if (!(await currentStaff())) return fail("Сессия истекла. Войдите снова.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_registration_paid", {
    p_id: parsed.data.id,
    p_paid: parsed.data.paid,
  });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done(undefined);
}

const checkInInput = z.object({ id: idSchema, checkedIn: z.boolean() });

export async function setCheckedIn(
  input: z.input<typeof checkInInput>,
): Promise<ActionResult<{ checkedInAt: string | null }>> {
  const parsed = checkInInput.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  if (!(await currentStaff())) return fail("Сессия истекла. Войдите снова.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_checked_in", {
    p_id: parsed.data.id,
    p_checked_in: parsed.data.checkedIn,
  });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done({ checkedInAt: data ?? null });
}

export async function deleteRegistration(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Удалять заявки может только админ.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("registrations")
    .delete()
    .eq("id", id)
    .select("id, receipt_path");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Заявка не найдена.");

  // Заявка уже удалена; если файл не удалился, это не повод показывать админу ошибку.
  const paths = data.map((r) => r.receipt_path).filter((p): p is string => Boolean(p));
  if (paths.length) {
    const { error: storageError } = await createAdminClient().storage.from("receipts").remove(paths);
    if (storageError) console.error("receipt delete failed", { paths, message: storageError.message });
  }
  refreshAdmin();
  return done(undefined);
}

// ---------------------------------------------------------------------------
// Настройки (только админ)
// ---------------------------------------------------------------------------
export async function setRegistrationOpen(open: boolean): Promise<ActionResult> {
  if (typeof open !== "boolean") return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ registration_open: open })
    .eq("id", true)
    .select("registration_open");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Недостаточно прав.");
  refreshAdmin();
  revalidatePath("/");
  return done(undefined);
}

const classInput = z.object({
  grade: z.coerce.number().int("Номер класса — целое число").min(1).max(12),
  letter: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[А-ЯЁA-Z]{0,2}$/, "Литера — одна-две буквы или пусто"),
});

export async function addClass(input: z.input<typeof classInput>): Promise<ActionResult> {
  const parsed = classInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { error } = await supabase.from("classes").insert(parsed.data);
  if (error) {
    return fail(error.code === "23505" ? "Такой класс уже есть." : rpcErrorMessage(error));
  }
  refreshAdmin();
  revalidatePath("/");
  return done(undefined);
}

export async function deleteClass(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("classes").delete().eq("id", id).select("id");
  if (error) {
    return fail(
      error.code === "23503"
        ? "В классе есть заявки или куратор — сначала уберите их."
        : rpcErrorMessage(error),
    );
  }
  if (!data.length) return fail("Класс не найден.");
  refreshAdmin();
  revalidatePath("/");
  return done(undefined);
}

// ---------------------------------------------------------------------------
// Персонал (только админ). Пишем через секретный ключ после проверки роли.
// ---------------------------------------------------------------------------
const inviteInput = z
  .object({
    email: z.email("Некорректный email").max(254).transform((v) => v.trim().toLowerCase()),
    role: z.enum(["admin", "teacher"]),
    classId: z.uuid().nullable(),
  })
  .refine((v) => v.role === "admin" || v.classId !== null, {
    message: "Выберите класс для куратора",
    path: ["classId"],
  });

async function findUserIdByEmail(admin: AdminClient, email: string): Promise<string | null> {
  const perPage = 1000;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(error.message);
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found) return found.id;
    if (data.users.length < perPage) return null;
  }
  return null;
}

export async function inviteStaff(
  input: z.input<typeof inviteInput>,
): Promise<ActionResult<{ invited: boolean }>> {
  const parsed = inviteInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const { email, role } = parsed.data;
  const classId = role === "teacher" ? parsed.data.classId : null;
  const admin = createAdminClient();

  const existing = await admin.from("staff").select("user_id").eq("email", email).maybeSingle();
  if (existing.error) return fail(rpcErrorMessage(existing.error));
  if (existing.data) return fail("Этот email уже в списке организаторов.");

  let userId: string | null = null;
  let invited = false;
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm`,
  });

  if (!error && data.user) {
    userId = data.user.id;
    invited = true;
  } else if (error && (error.code === "email_exists" || error.status === 422)) {
    // Пользователь уже есть в Auth (например, его удалили из персонала и добавляют снова).
    try {
      userId = await findUserIdByEmail(admin, email);
    } catch (e) {
      console.error("listUsers failed", e);
      return fail("Не удалось проверить пользователя. Попробуйте позже.");
    }
  } else if (error?.status === 429) {
    return fail("Слишком много писем подряд. Подождите и попробуйте снова.");
  } else if (error) {
    console.error("inviteUserByEmail failed", { status: error.status, code: error.code });
    return fail("Не удалось отправить приглашение. Проверьте настройки почты в Supabase.");
  }

  if (!userId) return fail("Не удалось создать пользователя.");

  const { error: insertError } = await admin
    .from("staff")
    .insert({ user_id: userId, email, role, class_id: classId });
  if (insertError) {
    return fail(insertError.code === "23505" ? "Этот пользователь уже в списке." : rpcErrorMessage(insertError));
  }

  refreshAdmin();
  return done({ invited });
}

export async function removeStaff(userId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(userId).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");
  if (staff.userId === userId) return fail("Нельзя удалить самого себя.");

  const admin = createAdminClient();
  const { data, error } = await admin.from("staff").delete().eq("user_id", userId).select("user_id");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Сотрудник не найден.");

  // Удаляем и Auth-пользователя: его сессии сразу перестают работать.
  const { error: authError } = await admin.auth.admin.deleteUser(userId);
  if (authError) console.error("deleteUser failed", { status: authError.status, code: authError.code });

  refreshAdmin();
  return done(undefined);
}

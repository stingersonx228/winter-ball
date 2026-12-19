"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, type Staff } from "@/lib/auth";
import { rpcErrorMessage, type ActionResult } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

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

// Ученика нет среди оплативших: спросили на месте и решили пустить. Оплата и вход ставятся сразу.
export async function admitAtDoor(id: string): Promise<ActionResult<{ checkedInAt: string }>> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  if (!(await currentStaff())) return fail("Сессия истекла. Войдите снова.");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admit_at_door", { p_id: id });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done({ checkedInAt: data });
}

// ---------------------------------------------------------------------------
// Пары (только админ): связать вручную, разорвать связь, перевести в зрители
// ---------------------------------------------------------------------------
const linkInput = z.object({ a: idSchema, b: idSchema });

export async function linkPartners(input: z.input<typeof linkInput>): Promise<ActionResult> {
  const parsed = linkInput.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Связывать пары может только админ.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("link_partners", { p_a: parsed.data.a, p_b: parsed.data.b });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done(undefined);
}

export async function unlinkPartner(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Разрывать пары может только админ.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("unlink_partner", { p_id: id });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done(undefined);
}

export async function makeSpectator(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Менять участие может только админ.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("make_spectator", { p_id: id });
  if (error) return fail(rpcErrorMessage(error));
  refreshAdmin();
  return done(undefined);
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
        ? "В классе есть заявки — сначала удалите их."
        : rpcErrorMessage(error),
    );
  }
  if (!data.length) return fail("Класс не найден.");
  refreshAdmin();
  revalidatePath("/");
  return done(undefined);
}

// ---------------------------------------------------------------------------
// Дефиле
// ---------------------------------------------------------------------------
export async function deleteRunwayEntry(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase.from("runway_entries").delete().eq("id", id).select("id");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Запись не найдена.");
  revalidatePath("/admin/defile");
  return done(undefined);
}

export async function setRunwayOpen(open: boolean): Promise<ActionResult> {
  if (typeof open !== "boolean") return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ runway_open: open })
    .eq("id", true)
    .select("runway_open");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Недостаточно прав.");
  revalidatePath("/admin/defile");
  revalidatePath("/defile");
  return done(undefined);
}

// ---------------------------------------------------------------------------
// Голосование за фото (только админ)
// ---------------------------------------------------------------------------
export async function setVotingOpen(open: boolean): Promise<ActionResult> {
  if (typeof open !== "boolean") return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings")
    .update({ voting_open: open })
    .eq("id", true)
    .select("voting_open");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Недостаточно прав.");
  refreshAdmin();
  revalidatePath("/vote");
  return done(undefined);
}

const photoVisibilityInput = z.object({ id: idSchema, visible: z.boolean() });

export async function setPhotoVisible(input: z.input<typeof photoVisibilityInput>): Promise<ActionResult> {
  const parsed = photoVisibilityInput.safeParse(input);
  if (!parsed.success) return fail("Некорректные данные");
  const staff = await currentStaff();
  if (staff?.role !== "admin") return fail("Только для админа.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("photos")
    .update({ is_visible: parsed.data.visible })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return fail(rpcErrorMessage(error));
  if (!data.length) return fail("Фото не найдено.");
  refreshAdmin();
  revalidatePath("/vote");
  return done(undefined);
}

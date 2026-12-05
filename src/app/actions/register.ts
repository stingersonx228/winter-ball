"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { rpcErrorMessage } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, sniffReceiptMime } from "@/lib/receipt";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";

export type RegisterField = "fullName" | "classId" | "phone" | "partnerName" | "payerName" | "receipt" | "consent";

type TextValues = Partial<Record<"fullName" | "classId" | "phone" | "partnerName" | "payerName", string>>;

export type RegisterState =
  | { status: "idle" }
  | { status: "success"; fullName: string; partnerName: string | null }
  | {
      status: "error";
      // Уникален для каждого ответа: клиент по нему перемонтирует форму и капчу.
      id: string;
      message?: string;
      fieldErrors?: Partial<Record<RegisterField, string>>;
      values?: TextValues & { consent?: boolean; solo?: boolean };
    };

const personName = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(3, "Слишком коротко")
      .max(120, "Слишком длинно")
      .regex(/^[\p{L}][\p{L}' ’.-]*$/u, "Только буквы, пробелы и дефис")
      .refine((v) => v.split(" ").length >= 2, "Укажи фамилию и имя"),
  );

const schema = z.object({
  fullName: personName,
  classId: z.uuid("Выбери класс"),
  phone: z
    .string()
    .max(32, "Некорректный номер")
    .transform((v, ctx) => {
      const normalized = normalizePhone(v);
      if (!normalized) {
        ctx.addIssue({ code: "custom", message: "Некорректный номер" });
        return z.NEVER;
      }
      return normalized;
    }),
  payerName: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(2, "Укажи имя отправителя перевода")
        .max(120, "Слишком длинно")
        .regex(/^[\p{L}][\p{L}' ’.-]*$/u, "Только буквы, пробелы, точка и дефис"),
    ),
  receipt: z
    .instanceof(File, { error: "Приложи квитанцию об оплате" })
    .refine((f) => f.size > 0, "Приложи квитанцию об оплате")
    .refine((f) => f.size <= RECEIPT_MAX_BYTES, "Файл больше 4 МБ"),
  consent: z.literal("on", { error: "Нужно согласие" }),
  turnstileToken: z.string().min(1, "Подтверди, что ты не робот").max(2048),
});

// Пару проверяем отдельно, чтобы её ошибка показывалась вместе с остальными.
function parsePartner(solo: boolean, value: string): { ok: true; name: string | null } | { ok: false; error: string } {
  if (solo) return { ok: true, name: null };
  if (!value.trim()) return { ok: false, error: "Укажи имя пары или отметь, что идёшь без пары" };
  const parsed = personName.safeParse(value);
  return parsed.success
    ? { ok: true, name: parsed.data }
    : { ok: false, error: parsed.error.issues[0]?.message ?? "Некорректное имя" };
}

function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return h.get("x-real-ip");
}

export async function registerStudent(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const receipt = formData.get("receipt");
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    classId: String(formData.get("classId") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    solo: formData.get("solo") === "on",
    partnerName: String(formData.get("partnerName") ?? ""),
    payerName: String(formData.get("payerName") ?? ""),
    receipt: receipt instanceof File ? receipt : undefined,
    consent: formData.get("consent") ?? undefined,
    turnstileToken: String(formData.get("cf-turnstile-response") ?? ""),
  };
  const values = {
    fullName: raw.fullName,
    classId: raw.classId,
    phone: raw.phone,
    partnerName: raw.partnerName,
    payerName: raw.payerName,
    solo: raw.solo,
    consent: raw.consent === "on",
  };
  const fail = (extra: Omit<Extract<RegisterState, { status: "error" }>, "status" | "id" | "values">): RegisterState => ({
    status: "error",
    id: crypto.randomUUID(),
    values,
    ...extra,
  });

  const parsed = schema.safeParse(raw);
  const partner = parsePartner(raw.solo, raw.partnerName);
  if (!parsed.success || !partner.ok) {
    const fieldErrors: Partial<Record<RegisterField, string>> = {};
    let message: string | undefined;
    for (const issue of parsed.error?.issues ?? []) {
      const key = issue.path[0];
      if (key === "turnstileToken") message = issue.message;
      else if (typeof key === "string" && !(key in fieldErrors)) {
        fieldErrors[key as RegisterField] = issue.message;
      }
    }
    if (!partner.ok) fieldErrors.partnerName = partner.error;
    return fail({ fieldErrors, message });
  }
  const data = { ...parsed.data, partnerName: partner.name };
  const supabase = createAdminClient();

  // Закрытая регистрация отсекается до капчи и загрузки файла: не гоняем мегабайты впустую.
  const settings = await supabase.from("settings").select("registration_open").eq("id", true).single();
  if (settings.error) {
    console.error("settings read failed", { message: settings.error.message });
    return fail({ message: "Регистрация временно недоступна. Попробуй позже." });
  }
  if (!settings.data.registration_open) {
    return fail({ message: rpcErrorMessage({ message: "registration_closed" }) });
  }

  const bytes = new Uint8Array(await data.receipt.arrayBuffer());
  const mime = sniffReceiptMime(bytes);
  if (!mime) {
    return fail({ fieldErrors: { receipt: "Нужна фотография (JPG, PNG, WEBP, HEIC) или PDF" } });
  }

  const ok = await verifyTurnstile(data.turnstileToken, clientIp(await headers()));
  if (!ok) {
    return fail({ message: "Проверка на робота не прошла. Попробуй ещё раз." });
  }

  const path = `${crypto.randomUUID()}.${RECEIPT_TYPES[mime]}`;
  const upload = await supabase.storage
    .from("receipts")
    .upload(path, bytes, { contentType: mime, upsert: false, cacheControl: "private, max-age=0" });
  if (upload.error) {
    console.error("receipt upload failed", { message: upload.error.message });
    return fail({ message: "Не получилось загрузить квитанцию. Попробуй ещё раз." });
  }

  const { error } = await supabase.rpc("register_student", {
    p_full_name: data.fullName,
    p_class_id: data.classId,
    p_phone: data.phone,
    p_partner_name: data.partnerName,
    p_receipt_path: path,
    p_payer_name: data.payerName,
  });

  if (error) {
    // Заявка не создана: квитанция без заявки никому не нужна.
    const cleanup = await supabase.storage.from("receipts").remove([path]);
    if (cleanup.error) console.error("receipt cleanup failed", { path, message: cleanup.error.message });

    const message = rpcErrorMessage(error);
    if (error.message === "duplicate_phone") return fail({ fieldErrors: { phone: message } });
    if (error.message === "duplicate_name") return fail({ fieldErrors: { fullName: message } });
    if (error.message === "unknown_class") return fail({ fieldErrors: { classId: message } });
    if (error.message !== "registration_closed") {
      console.error("register_student failed", { code: error.code, message: error.message });
    }
    return fail({ message });
  }

  return { status: "success", fullName: data.fullName, partnerName: data.partnerName };
}

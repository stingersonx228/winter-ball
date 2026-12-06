"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getDictionary, type Dictionary } from "@/i18n/dictionary";
import { getLocale } from "@/i18n/locale";
import { normalizePhone } from "@/lib/phone";
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, sniffReceiptMime } from "@/lib/receipt";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";

export type Attendance = "pair" | "spectator";

export type RegisterField =
  | "fullName"
  | "classId"
  | "phone"
  | "attendance"
  | "partnerName"
  | "partnerClassId"
  | "receipt"
  | "consent";

type TextValues = Partial<Record<"fullName" | "classId" | "phone" | "partnerName" | "partnerClassId", string>>;

export type RegisterState =
  | { status: "idle" }
  | {
      status: "success";
      fullName: string;
      attendance: Attendance;
      partnerName: string | null;
      // Пара уже зарегистрировалась и указала этого ученика: сайт их связал.
      matchedPartner: string | null;
    }
  | {
      status: "error";
      // Уникален для каждого ответа: клиент по нему перемонтирует форму и капчу.
      id: string;
      message?: string;
      fieldErrors?: Partial<Record<RegisterField, string>>;
      values?: TextValues & { consent?: boolean; attendance?: Attendance };
    };

function personName(e: Dictionary["errors"]) {
  return z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, " "))
    .pipe(
      z
        .string()
        .min(3, e.tooShort)
        .max(120, e.tooLong)
        .regex(/^[\p{L}][\p{L}' ’.-]*$/u, e.lettersOnly)
        .refine((v) => v.split(" ").length >= 2, e.needSurname),
    );
}

function buildSchema(e: Dictionary["errors"]) {
  const name = personName(e);
  const base = z.object({
    fullName: name,
    classId: z.uuid(e.chooseClass),
    phone: z
      .string()
      .max(32, e.badPhone)
      .transform((v, ctx) => {
        const normalized = normalizePhone(v);
        if (!normalized) {
          ctx.addIssue({ code: "custom", message: e.badPhone });
          return z.NEVER;
        }
        return normalized;
      }),
    // Чек необязателен: пустое поле файла приходит как undefined.
    receipt: z
      .instanceof(File)
      .refine((f) => f.size <= RECEIPT_MAX_BYTES, e.receiptTooBig)
      .optional(),
    consent: z.literal("on", { error: e.consent }),
    turnstileToken: z.string().min(1, e.robot).max(2048),
  });

  return z.discriminatedUnion(
    "attendance",
    [
      base.extend({
        attendance: z.literal("pair"),
        partnerName: z.string().trim().min(1, e.partnerRequired).pipe(name),
        partnerClassId: z.uuid(e.partnerClass),
      }),
      base.extend({
        attendance: z.literal("spectator"),
        partnerName: z.any().transform(() => null),
        partnerClassId: z.any().transform(() => null),
      }),
    ],
    { error: e.chooseAttendance },
  );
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
  const t = getDictionary(await getLocale());
  const e = t.errors;
  const rpcMessage = (code: string) => e.rpc[code] ?? e.generic;

  const receipt = formData.get("receipt");
  const attendanceRaw = String(formData.get("attendance") ?? "");
  const attendance: Attendance | undefined =
    attendanceRaw === "pair" || attendanceRaw === "spectator" ? attendanceRaw : undefined;
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    classId: String(formData.get("classId") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    attendance: attendanceRaw,
    partnerName: String(formData.get("partnerName") ?? ""),
    partnerClassId: String(formData.get("partnerClassId") ?? ""),
    receipt: receipt instanceof File && receipt.size > 0 ? receipt : undefined,
    consent: formData.get("consent") ?? undefined,
    turnstileToken: String(formData.get("cf-turnstile-response") ?? ""),
  };
  const values = {
    fullName: raw.fullName,
    classId: raw.classId,
    phone: raw.phone,
    attendance,
    partnerName: raw.partnerName,
    partnerClassId: raw.partnerClassId,
    consent: raw.consent === "on",
  };
  const fail = (extra: Omit<Extract<RegisterState, { status: "error" }>, "status" | "id" | "values">): RegisterState => ({
    status: "error",
    id: crypto.randomUUID(),
    values,
    ...extra,
  });

  const parsed = buildSchema(e).safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<RegisterField, string>> = {};
    let message: string | undefined;
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "turnstileToken") message = issue.message;
      else if (typeof key === "string" && !(key in fieldErrors)) {
        fieldErrors[key as RegisterField] = issue.message;
      }
    }
    // Без выбора «пара или зритель» discriminatedUnion не проверяет остальные поля.
    if (!attendance) fieldErrors.attendance = e.chooseAttendance;
    return fail({ fieldErrors, message });
  }
  const data = parsed.data;
  const supabase = createAdminClient();

  // Закрытая регистрация отсекается до капчи и загрузки файла: не гоняем мегабайты впустую.
  const settings = await supabase.from("settings").select("registration_open").eq("id", true).single();
  if (settings.error) {
    console.error("settings read failed", { message: settings.error.message });
    return fail({ message: e.unavailable });
  }
  if (!settings.data.registration_open) {
    return fail({ message: rpcMessage("registration_closed") });
  }

  let receiptFile: { bytes: Uint8Array; mime: keyof typeof RECEIPT_TYPES } | null = null;
  if (data.receipt) {
    const bytes = new Uint8Array(await data.receipt.arrayBuffer());
    const mime = sniffReceiptMime(bytes);
    if (!mime) {
      return fail({ fieldErrors: { receipt: e.receiptType } });
    }
    receiptFile = { bytes, mime };
  }

  const ok = await verifyTurnstile(data.turnstileToken, clientIp(await headers()));
  if (!ok) {
    return fail({ message: e.robotFailed });
  }

  let path: string | null = null;
  if (receiptFile) {
    path = `${crypto.randomUUID()}.${RECEIPT_TYPES[receiptFile.mime]}`;
    const upload = await supabase.storage
      .from("receipts")
      .upload(path, receiptFile.bytes, { contentType: receiptFile.mime, upsert: false, cacheControl: "private, max-age=0" });
    if (upload.error) {
      console.error("receipt upload failed", { message: upload.error.message });
      return fail({ message: e.uploadFailed });
    }
  }

  const { data: result, error } = await supabase
    .rpc("register_student", {
      p_full_name: data.fullName,
      p_class_id: data.classId,
      p_phone: data.phone,
      p_attendance: data.attendance,
      p_partner_name: data.partnerName,
      p_partner_class_id: data.partnerClassId,
      p_receipt_path: path,
    })
    .single();

  if (error) {
    // Заявка не создана: квитанция без заявки никому не нужна.
    if (path) {
      const cleanup = await supabase.storage.from("receipts").remove([path]);
      if (cleanup.error) console.error("receipt cleanup failed", { path, message: cleanup.error.message });
    }

    const message = rpcMessage(error.message);
    switch (error.message) {
      case "duplicate_phone":
        return fail({ fieldErrors: { phone: message } });
      case "duplicate_name":
        return fail({ fieldErrors: { fullName: message } });
      case "unknown_class":
        return fail({ fieldErrors: { classId: message } });
      case "unknown_partner_class":
        return fail({ fieldErrors: { partnerClassId: message } });
      case "partner_required":
      case "partner_is_self":
        return fail({ fieldErrors: { partnerName: message } });
      case "registration_closed":
        return fail({ message });
      default:
        console.error("register_student failed", { code: error.code, message: error.message });
        return fail({ message });
    }
  }

  return {
    status: "success",
    fullName: data.fullName,
    attendance: data.attendance,
    partnerName: data.partnerName,
    matchedPartner: result.partner_full_name,
  };
}

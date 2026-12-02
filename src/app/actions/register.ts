"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { rpcErrorMessage } from "@/lib/errors";
import { normalizePhone } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";

export type RegisterField = "fullName" | "classId" | "phone" | "consent";

export type RegisterState =
  | { status: "idle" }
  | { status: "success"; fullName: string }
  | {
      status: "error";
      // Уникален для каждого ответа: клиент по нему перемонтирует форму и капчу.
      id: string;
      message?: string;
      fieldErrors?: Partial<Record<RegisterField, string>>;
      values?: Partial<Record<"fullName" | "classId" | "phone", string>> & { consent?: boolean };
    };

const schema = z.object({
  fullName: z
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
    ),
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
  consent: z.literal("on", { error: "Нужно согласие" }),
  turnstileToken: z.string().min(1, "Подтверди, что ты не робот").max(2048),
});

function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return h.get("x-real-ip");
}

export async function registerStudent(
  _prev: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    classId: String(formData.get("classId") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    consent: formData.get("consent") ?? undefined,
    turnstileToken: String(formData.get("cf-turnstile-response") ?? ""),
  };
  const values = {
    fullName: raw.fullName,
    classId: raw.classId,
    phone: raw.phone,
    consent: raw.consent === "on",
  };

  const parsed = schema.safeParse(raw);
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
    return { status: "error", id: crypto.randomUUID(), fieldErrors, message, values };
  }

  const ok = await verifyTurnstile(parsed.data.turnstileToken, clientIp(await headers()));
  if (!ok) {
    return { status: "error", id: crypto.randomUUID(), message: "Проверка на робота не прошла. Попробуй ещё раз.", values };
  }

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("register_student", {
    p_full_name: parsed.data.fullName,
    p_class_id: parsed.data.classId,
    p_phone: parsed.data.phone,
  });

  if (error) {
    const message = rpcErrorMessage(error);
    if (error.message === "duplicate_phone") {
      return { status: "error", id: crypto.randomUUID(), fieldErrors: { phone: message }, values };
    }
    if (error.message === "duplicate_name") {
      return { status: "error", id: crypto.randomUUID(), fieldErrors: { fullName: message }, values };
    }
    if (error.message === "unknown_class") {
      return { status: "error", id: crypto.randomUUID(), fieldErrors: { classId: message }, values };
    }
    if (error.message !== "registration_closed") {
      console.error("register_student failed", { code: error.code, message: error.message });
    }
    return { status: "error", id: crypto.randomUUID(), message, values };
  }

  return { status: "success", fullName: parsed.data.fullName };
}

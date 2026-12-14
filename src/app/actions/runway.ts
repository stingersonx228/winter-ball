"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getDictionary, type Dictionary } from "@/i18n/dictionary";
import { getLocale } from "@/i18n/locale";
import { personName } from "@/lib/person-name";
import { normalizePhone } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";

export type RunwayField = "fullName" | "classId" | "phone" | "look" | "consent";

export type RunwayState =
  | { status: "idle" }
  | { status: "success"; fullName: string }
  | {
      status: "error";
      // Уникален для каждого ответа: клиент по нему перемонтирует форму и капчу.
      id: string;
      message?: string;
      fieldErrors?: Partial<Record<RunwayField, string>>;
      values?: Partial<Record<"fullName" | "classId" | "phone" | "look", string>> & { consent?: boolean };
    };

function buildSchema(e: Dictionary["errors"]) {
  return z.object({
    fullName: personName(e),
    classId: z.uuid(e.chooseClass),
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const normalized = normalizePhone(v);
        if (!normalized) {
          ctx.addIssue({ code: "custom", message: e.badPhone });
          return z.NEVER;
        }
        return normalized;
      }),
    look: z.string().trim().max(300, e.lookTooLong),
    consent: z.literal("on", { error: e.consent }),
    turnstileToken: z.string().min(1, e.robot).max(2048),
  });
}

function clientIp(h: Headers): string | null {
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return h.get("x-real-ip");
}

// Запись девушки на дефиле. Пишет только сервер через register_runway.
export async function registerRunway(_prev: RunwayState, formData: FormData): Promise<RunwayState> {
  const t = getDictionary(await getLocale());
  const e = t.errors;
  const rpcMessage = (code: string) => e.rpc[code] ?? e.generic;

  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    classId: String(formData.get("classId") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    look: String(formData.get("look") ?? ""),
    consent: formData.get("consent") ?? undefined,
    turnstileToken: String(formData.get("cf-turnstile-response") ?? ""),
  };
  const values = {
    fullName: raw.fullName,
    classId: raw.classId,
    phone: raw.phone,
    look: raw.look,
    consent: raw.consent === "on",
  };
  const fail = (extra: { message?: string; fieldErrors?: Partial<Record<RunwayField, string>> }): RunwayState => ({
    status: "error",
    id: crypto.randomUUID(),
    values,
    ...extra,
  });

  const parsed = buildSchema(e).safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Partial<Record<RunwayField, string>> = {};
    let message: string | undefined;
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (key === "turnstileToken") message = issue.message;
      else if (typeof key === "string" && !(key in fieldErrors)) fieldErrors[key as RunwayField] = issue.message;
    }
    return fail({ fieldErrors, message });
  }
  const data = parsed.data;

  const ok = await verifyTurnstile(data.turnstileToken, clientIp(await headers()));
  if (!ok) return fail({ message: e.robotFailed });

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("register_runway", {
    p_full_name: data.fullName,
    p_class_id: data.classId,
    p_phone: data.phone,
    p_look: data.look || null,
  });
  if (error) {
    const message = rpcMessage(error.message);
    switch (error.message) {
      case "runway_duplicate_phone":
        return fail({ fieldErrors: { phone: message } });
      case "runway_duplicate_name":
        return fail({ fieldErrors: { fullName: message } });
      case "unknown_class":
        return fail({ fieldErrors: { classId: message } });
      case "runway_closed":
        return fail({ message });
      default:
        console.error("register_runway failed", { code: error.code, message: error.message });
        return fail({ message });
    }
  }

  return { status: "success", fullName: data.fullName };
}

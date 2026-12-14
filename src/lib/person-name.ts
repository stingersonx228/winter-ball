import { z } from "zod";
import type { Dictionary } from "@/i18n/dictionary";

// Фамилия и имя ученика: буквы, пробел, дефис, апостроф; минимум два слова.
export function personName(e: Dictionary["errors"]) {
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

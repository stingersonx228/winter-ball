import type { RegistrationStatus } from "@/lib/database.types";

export function formatClass(grade: number, letter: string): string {
  return `${grade}${letter}`;
}

export function compareClasses(
  a: { grade: number; letter: string },
  b: { grade: number; letter: string },
): number {
  return a.grade - b.grade || a.letter.localeCompare(b.letter, "ru");
}

export const statusLabel: Record<RegistrationStatus, string> = {
  pending: "На проверке",
  verified: "Подтверждена",
  rejected: "Отклонена",
};

const LOOKALIKES: Record<string, string> = {
  ё: "е", ә: "а", ғ: "г", қ: "к", ң: "н", ө: "о", ұ: "у", ү: "у", һ: "х", і: "и",
};

// Ключ для поиска по ФИО: «Алиев» с русской раскладки находит «Әлиев». Только для поиска, не для дублей.
export function searchKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ёәғқңөұүһі]/g, (c) => LOOKALIKES[c] ?? c)
    .replace(/\s+/g, " ")
    .trim();
}

// +77001234567 → +7 700 123 45 67
export function formatPhone(phone: string): string {
  const m = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+7 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}


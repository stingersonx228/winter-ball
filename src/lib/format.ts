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
  pending: "Ждёт проверки",
  verified: "Оплата подтверждена",
  rejected: "Отклонена",
};

// +77001234567 → +7 700 123 45 67
export function formatPhone(phone: string | null): string {
  if (!phone) return "";
  const m = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+7 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}


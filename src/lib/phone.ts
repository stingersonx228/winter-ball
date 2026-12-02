import { PHONE_COUNTRY_CODE } from "@/config/event";

// Приводит номер к виду +<код страны><номер>. Возвращает null, если номер невалиден.
// 8 700 123-45-67 → +77001234567; 700 123 45 67 → +77001234567; +44 20 7946 0958 → +442079460958
export function normalizePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+")) {
    return /^\d{10,15}$/.test(digits) ? `+${digits}` : null;
  }
  if (PHONE_COUNTRY_CODE === "7") {
    if (digits.length === 11 && (digits.startsWith("8") || digits.startsWith("7"))) {
      return `+7${digits.slice(1)}`;
    }
    if (digits.length === 10) return `+7${digits}`;
    return null;
  }
  const full = `${PHONE_COUNTRY_CODE}${digits}`;
  return /^\d{10,15}$/.test(full) ? `+${full}` : null;
}

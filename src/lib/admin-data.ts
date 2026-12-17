import "server-only";
import { z } from "zod";
import type { Attendance, RegistrationStatus } from "@/lib/database.types";
import { compareClasses, formatClass } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type RegistrationRow = {
  id: string;
  fullName: string;
  className: string;
  classId: string;
  phone: string | null;
  // site — заявка с сайта, list — внесён из списка оплативших.
  source: "site" | "list";
  attendance: Attendance;
  partnerName: string | null;
  partnerClassName: string | null;
  partnerId: string | null;
  receiptPath: string | null;
  payerName: string | null;
  status: RegistrationStatus;
  rejectionReason: string | null;
  paid: boolean;
  checkedInAt: string | null;
  createdAt: string;
};

// pairing: matched — пара связана, missing — указал пару, но она не найдена, spectator — зритель.
export const filtersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  class: z.uuid().optional().catch(undefined),
  status: z.enum(["pending", "verified", "rejected"]).optional().catch(undefined),
  paid: z.enum(["yes", "no"]).optional().catch(undefined),
  pairing: z.enum(["matched", "missing", "spectator"]).optional().catch(undefined),
});

export type Filters = z.infer<typeof filtersSchema>;

const SELECT =
  "id, full_name, class_id, phone, source, attendance, partner_name, partner_class_id, partner_id, receipt_path, payer_name, status, rejection_reason, paid, checked_in_at, created_at, classes!registrations_class_id_fkey(grade, letter), partner_class:classes!registrations_partner_class_id_fkey(grade, letter)";

type RawRow = {
  id: string;
  full_name: string;
  class_id: string;
  phone: string | null;
  source: "site" | "list";
  attendance: Attendance;
  partner_name: string | null;
  partner_class_id: string | null;
  partner_id: string | null;
  receipt_path: string | null;
  payer_name: string | null;
  status: RegistrationStatus;
  rejection_reason: string | null;
  paid: boolean;
  checked_in_at: string | null;
  created_at: string;
  classes: { grade: number; letter: string } | null;
  partner_class: { grade: number; letter: string } | null;
};

function mapRow(r: RawRow): RegistrationRow {
  return {
    id: r.id,
    fullName: r.full_name,
    classId: r.class_id,
    className: r.classes ? formatClass(r.classes.grade, r.classes.letter) : "—",
    phone: r.phone,
    source: r.source,
    attendance: r.attendance,
    partnerName: r.partner_name,
    partnerClassName: r.partner_class ? formatClass(r.partner_class.grade, r.partner_class.letter) : null,
    partnerId: r.partner_id,
    receiptPath: r.receipt_path,
    payerName: r.payer_name,
    status: r.status,
    rejectionReason: r.rejection_reason,
    paid: r.paid,
    checkedInAt: r.checked_in_at,
    createdAt: r.created_at,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// Выборка идёт от имени текущего пользователя: классрук получает только свой класс (RLS).
export async function listRegistrations(filters: Filters = {}): Promise<RegistrationRow[]> {
  const supabase = await createClient();
  let query = supabase.from("registrations").select(SELECT).order("created_at", { ascending: false });

  if (filters.class) query = query.eq("class_id", filters.class);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.paid) query = query.eq("paid", filters.paid === "yes");
  if (filters.pairing === "matched") query = query.not("partner_id", "is", null);
  if (filters.pairing === "missing") query = query.eq("attendance", "pair").is("partner_id", null);
  if (filters.pairing === "spectator") query = query.eq("attendance", "spectator");
  if (filters.q) {
    // Ищем по ученику, его паре и отправителю перевода. Символы синтаксиса фильтра PostgREST убираем.
    // В кавычках PostgREST сам снимает один уровень обратных слэшей, поэтому удваиваем их.
    const q = escapeLike(filters.q.replace(/[,()"\\]/g, " ").trim()).replace(/\\/g, "\\\\");
    if (q) query = query.or(`full_name.ilike."%${q}%",partner_name.ilike."%${q}%",payer_name.ilike."%${q}%"`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Не удалось загрузить заявки: ${error.message}`);
  return data.map(mapRow);
}

// Временные ссылки на квитанции. Пути берутся только из строк, которые пользователю уже отдал RLS,
// поэтому подписывать их секретным ключом безопасно: чужую квитанцию так не получить.
export async function signReceiptUrls(rows: Pick<RegistrationRow, "receiptPath">[]): Promise<Map<string, string>> {
  const paths = rows.map((r) => r.receiptPath).filter((p): p is string => Boolean(p));
  if (paths.length === 0) return new Map();
  const { data, error } = await createAdminClient().storage.from("receipts").createSignedUrls(paths, 60 * 60);
  if (error) {
    console.error("sign receipts failed", { message: error.message });
    return new Map();
  }
  const urls = new Map<string, string>();
  for (const item of data) {
    if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  return urls;
}

export async function listClasses(): Promise<{ id: string; name: string; grade: number; letter: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("classes").select("id, grade, letter");
  if (error) throw new Error(`Не удалось загрузить классы: ${error.message}`);
  return [...data].sort(compareClasses).map((c) => ({ ...c, name: formatClass(c.grade, c.letter) }));
}

export type Stats = {
  total: number;
  pending: number;
  verified: number;
  rejected: number;
  arrived: number;
  pairs: number;
  missing: number;
  spectators: number;
};

export function computeStats(
  rows: Pick<RegistrationRow, "status" | "checkedInAt" | "attendance" | "partnerId">[],
): Stats {
  const s: Stats = { total: 0, pending: 0, verified: 0, rejected: 0, arrived: 0, pairs: 0, missing: 0, spectators: 0 };
  for (const r of rows) {
    s.total++;
    s[r.status]++;
    if (r.checkedInAt) s.arrived++;
    if (r.attendance === "spectator") s.spectators++;
    else if (r.partnerId) s.pairs++;
    else s.missing++;
  }
  // Каждая пара — две заявки.
  s.pairs = Math.floor(s.pairs / 2);
  return s;
}

// ---------------------------------------------------------------------------
// Дефиле
// ---------------------------------------------------------------------------
export type RunwayRow = {
  id: string;
  fullName: string;
  className: string;
  grade: number;
  letter: string;
  phone: string;
  look: string | null;
  createdAt: string;
  // Её заявка на бал, если нашлась (по телефону или ФИО и классу).
  ball: { attendance: "pair" | "spectator"; partnerName: string | null; linked: boolean } | null;
};

// Ключ для сравнения ФИО: как name_match_key в базе (регистр, ё, казахские буквы, порядок слов).
function nameKey(value: string): string {
  const folded = value
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[әғқңөұүһі]/g, (c) => "агкноуухи"["әғқңөұүһі".indexOf(c)]);
  return folded.split(/[^\p{L}]+/u).filter(Boolean).sort().join(" ");
}

// Список дефиле читает только админ (RLS). Заявки на бал подтягиваются, чтобы видеть, кто ещё не зарегистрирован.
export async function listRunway(): Promise<RunwayRow[]> {
  const supabase = await createClient();
  const [entries, regs] = await Promise.all([
    supabase
      .from("runway_entries")
      .select("id, full_name, class_id, phone, look, registration_id, created_at, classes(grade, letter)")
      .order("created_at", { ascending: true }),
    supabase.from("registrations").select("id, full_name, class_id, phone, attendance, partner_name, partner_id"),
  ]);
  if (entries.error) throw new Error(`Не удалось загрузить дефиле: ${entries.error.message}`);
  if (regs.error) throw new Error(`Не удалось загрузить заявки: ${regs.error.message}`);

  const byId = new Map(regs.data.map((r) => [r.id, r]));
  const byPhone = new Map(regs.data.filter((r) => r.phone).map((r) => [r.phone, r]));
  const byName = new Map(regs.data.map((r) => [`${r.class_id}|${nameKey(r.full_name)}`, r]));

  return entries.data.map((e) => {
    const reg =
      (e.registration_id ? byId.get(e.registration_id) : undefined) ??
      byPhone.get(e.phone) ??
      byName.get(`${e.class_id}|${nameKey(e.full_name)}`);
    return {
      id: e.id,
      fullName: e.full_name,
      className: e.classes ? formatClass(e.classes.grade, e.classes.letter) : "—",
      grade: e.classes?.grade ?? 0,
      letter: e.classes?.letter ?? "",
      phone: e.phone,
      look: e.look,
      createdAt: e.created_at,
      ball: reg
        ? { attendance: reg.attendance, partnerName: reg.partner_name, linked: Boolean(reg.partner_id) }
        : null,
    };
  });
}

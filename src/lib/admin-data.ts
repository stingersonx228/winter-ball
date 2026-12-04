import "server-only";
import { z } from "zod";
import type { RegistrationStatus } from "@/lib/database.types";
import { compareClasses, formatClass } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type RegistrationRow = {
  id: string;
  fullName: string;
  className: string;
  classId: string;
  phone: string;
  partnerName: string | null;
  receiptPath: string | null;
  status: RegistrationStatus;
  rejectionReason: string | null;
  paid: boolean;
  checkedInAt: string | null;
  createdAt: string;
};

export const filtersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  class: z.uuid().optional().catch(undefined),
  status: z.enum(["pending", "verified", "rejected"]).optional().catch(undefined),
  paid: z.enum(["yes", "no"]).optional().catch(undefined),
});

export type Filters = z.infer<typeof filtersSchema>;

const SELECT =
  "id, full_name, class_id, phone, partner_name, receipt_path, status, rejection_reason, paid, checked_in_at, created_at, classes(grade, letter)";

type RawRow = {
  id: string;
  full_name: string;
  class_id: string;
  phone: string;
  partner_name: string | null;
  receipt_path: string | null;
  status: RegistrationStatus;
  rejection_reason: string | null;
  paid: boolean;
  checked_in_at: string | null;
  created_at: string;
  classes: { grade: number; letter: string } | null;
};

function mapRow(r: RawRow): RegistrationRow {
  return {
    id: r.id,
    fullName: r.full_name,
    classId: r.class_id,
    className: r.classes ? formatClass(r.classes.grade, r.classes.letter) : "—",
    phone: r.phone,
    partnerName: r.partner_name,
    receiptPath: r.receipt_path,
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
  if (filters.q) query = query.ilike("full_name", `%${escapeLike(filters.q)}%`);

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

export type Stats = { total: number; pending: number; verified: number; paid: number; admitted: number; arrived: number };

export function computeStats(rows: Pick<RegistrationRow, "status" | "paid" | "checkedInAt">[]): Stats {
  const s: Stats = { total: 0, pending: 0, verified: 0, paid: 0, admitted: 0, arrived: 0 };
  for (const r of rows) {
    s.total++;
    if (r.status === "pending") s.pending++;
    if (r.status === "verified") s.verified++;
    if (r.paid) s.paid++;
    if (r.status === "verified" && r.paid) s.admitted++;
    if (r.checkedInAt) s.arrived++;
  }
  return s;
}

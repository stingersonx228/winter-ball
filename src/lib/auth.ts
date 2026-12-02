import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { StaffRole } from "@/lib/database.types";
import { formatClass } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type Staff = {
  userId: string;
  email: string;
  role: StaffRole;
  classId: string | null;
  className: string | null;
};

export type Session =
  | { kind: "anonymous" }
  | { kind: "no_access"; email: string | null }
  | { kind: "staff"; staff: Staff };

// Один запрос на рендер: React cache дедуплицирует вызовы внутри запроса.
export const getSession = cache(async (): Promise<Session> => {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError || !claims?.sub) return { kind: "anonymous" };

  const { data, error } = await supabase
    .from("staff")
    .select("user_id, email, role, class_id, classes(grade, letter)")
    .eq("user_id", claims.sub)
    .maybeSingle();

  if (error) {
    throw new Error(`Не удалось загрузить профиль сотрудника: ${error.message}`);
  }
  const email = typeof claims.email === "string" ? claims.email : null;
  if (!data) return { kind: "no_access", email };

  return {
    kind: "staff",
    staff: {
      userId: data.user_id,
      email: data.email,
      role: data.role,
      classId: data.class_id,
      className: data.classes ? formatClass(data.classes.grade, data.classes.letter) : null,
    },
  };
});

export async function requireStaff(): Promise<Staff> {
  const session = await getSession();
  if (session.kind !== "staff") redirect("/login");
  return session.staff;
}

export async function requireAdmin(): Promise<Staff> {
  const staff = await requireStaff();
  if (staff.role !== "admin") redirect("/admin");
  return staff;
}

import { requireStaff } from "@/lib/auth";
import { listRegistrations } from "@/lib/admin-data";
import { CheckInList } from "./check-in-list";

export const metadata = { title: "Вход на бал" };

export default async function CheckInPage() {
  const staff = await requireStaff();
  const rows = await listRegistrations();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">
          Вход на бал{staff.role === "teacher" && staff.className ? ` · ${staff.className}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Найдите ученика по фамилии и отметьте вход. Пропустить можно только с подтверждённой
          заявкой и оплатой.
        </p>
      </div>
      <CheckInList
        rows={rows.map((r) => ({
          id: r.id,
          fullName: r.fullName,
          className: r.className,
          partnerName: r.partnerName,
          status: r.status,
          paid: r.paid,
          checkedInAt: r.checkedInAt,
        }))}
      />
    </div>
  );
}

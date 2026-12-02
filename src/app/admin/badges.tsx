import type { RegistrationStatus } from "@/lib/database.types";
import { statusLabel } from "@/lib/format";

const statusStyle: Record<RegistrationStatus, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  verified: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
};

export function StatusBadge({ status }: { status: RegistrationStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle[status]}`}>
      {statusLabel[status]}
    </span>
  );
}

export function PaidBadge({ paid }: { paid: boolean }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        paid ? "bg-sky-50 text-sky-800 ring-sky-200" : "bg-white text-muted ring-line"
      }`}
    >
      {paid ? "Оплачено" : "Не оплачено"}
    </span>
  );
}

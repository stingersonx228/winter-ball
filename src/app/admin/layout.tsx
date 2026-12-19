import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = {
  title: { default: "Админка", template: "%s · Админка" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const staff = await requireStaff();

  const links = [
    { href: "/admin", label: "Заявки" },
    { href: "/admin/check-in", label: "Вход на бал" },
    ...(staff.role === "admin"
      ? [
          { href: "/admin/defile", label: "Дефиле" },
          { href: "/admin/voting", label: "Голосование" },
          { href: "/admin/settings", label: "Настройки" },
        ]
      : []),
  ];

  return (
    <div className="flex flex-1 flex-col bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="font-display text-xl font-semibold text-night-900">
            Зимний бал
          </Link>
          <AdminNav links={links} />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="hidden text-muted sm:inline">
              {staff.email}
              {staff.role === "teacher" && staff.className ? ` · ${staff.className}` : ""}
              {staff.role === "admin" ? " · админ" : ""}
            </span>
            <form action={signOut}>
              <button className="rounded-md px-2 py-1 text-muted hover:bg-frost-50 hover:text-ink">
                Выйти
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</div>
    </div>
  );
}

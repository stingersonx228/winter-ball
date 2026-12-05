import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { signOut } from "./actions";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Вход для организаторов", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await getSession();
  if (session.kind === "staff") redirect("/admin");

  const { error } = await searchParams;
  const linkError = error === "link";

  return (
    <main className="flex flex-1 items-center justify-center bg-paper px-4 py-16 text-ink">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-display text-2xl font-semibold text-night-900">
          Зимний бал
        </Link>
        <h1 className="mt-6 text-xl font-semibold">Вход для организаторов</h1>

        {session.kind === "no_access" ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted">
              Аккаунт {session.email ? <b className="text-ink">{session.email}</b> : null} не
              добавлен в список организаторов. Попросите админа пригласить вас.
            </p>
            <form action={signOut}>
              <button className="h-11 w-full rounded-lg border border-line bg-white text-sm font-medium hover:bg-frost-50">
                Выйти
              </button>
            </form>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Войдите по логину и паролю организаторов. Кураторы могут войти по ссылке на почту.
            </p>
            {linkError ? (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                Ссылка недействительна или устарела. Запросите новую.
              </p>
            ) : null}
            <LoginForm />
          </>
        )}
      </div>
    </main>
  );
}

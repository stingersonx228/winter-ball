import { requireAdmin } from "@/lib/auth";
import { listClasses } from "@/lib/admin-data";
import { formatClass } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ClassesManager, RegistrationToggle, StaffManager } from "./settings-forms";

export const metadata = { title: "Настройки" };

export default async function SettingsPage() {
  const me = await requireAdmin();
  const supabase = await createClient();

  const [settings, classes, staff] = await Promise.all([
    supabase.from("settings").select("registration_open").eq("id", true).single(),
    listClasses(),
    supabase.from("staff").select("user_id, email, role, class_id, classes(grade, letter)").order("created_at"),
  ]);
  if (settings.error) throw new Error(`Не удалось загрузить настройки: ${settings.error.message}`);
  if (staff.error) throw new Error(`Не удалось загрузить персонал: ${staff.error.message}`);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Настройки</h1>

      <Section title="Регистрация" description="Пока регистрация закрыта, на сайте вместо формы видно сообщение.">
        <RegistrationToggle open={settings.data.registration_open} />
      </Section>

      <Section
        title="Классы"
        description="Только эти классы появятся в форме. Добавляйте старшие классы, которые идут на бал."
      >
        <ClassesManager classes={classes.map((c) => ({ id: c.id, name: c.name }))} />
      </Section>

      <Section
        title="Организаторы"
        description="Админ видит всё. Куратор — только заявки своего класса. Вход по ссылке из письма."
      >
        <StaffManager
          meId={me.userId}
          classes={classes.map((c) => ({ id: c.id, name: c.name }))}
          staff={staff.data.map((s) => ({
            userId: s.user_id,
            email: s.email,
            role: s.role,
            className: s.classes ? formatClass(s.classes.grade, s.classes.letter) : null,
          }))}
        />
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-line bg-white p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

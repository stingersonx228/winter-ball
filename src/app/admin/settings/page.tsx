import { requireAdmin } from "@/lib/auth";
import { listClasses } from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/server";
import { ClassesManager, RegistrationToggle } from "./settings-forms";

export const metadata = { title: "Настройки" };

export default async function SettingsPage() {
  await requireAdmin();
  const supabase = await createClient();

  const [settings, classes] = await Promise.all([
    supabase.from("settings").select("registration_open").eq("id", true).single(),
    listClasses(),
  ]);
  if (settings.error) throw new Error(`Не удалось загрузить настройки: ${settings.error.message}`);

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

import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/env";
import { compareClasses, formatClass } from "@/lib/format";

export type PublicData = {
  registrationOpen: boolean;
  runwayOpen: boolean;
  classes: { id: string; name: string }[];
};

// Публичные данные для лендинга: читаются анонимным ключом, без cookie-сессии.
export async function getPublicData(): Promise<PublicData | null> {
  const env = publicEnv();
  const supabase = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );

  try {
    const [settings, classes] = await Promise.all([
      supabase.from("settings").select("registration_open, runway_open").eq("id", true).single(),
      supabase.from("classes").select("id, grade, letter"),
    ]);
    if (settings.error || classes.error) {
      console.error("getPublicData failed", settings.error ?? classes.error);
      return null;
    }
    return {
      registrationOpen: settings.data.registration_open,
      runwayOpen: settings.data.runway_open,
      classes: [...classes.data]
        .sort(compareClasses)
        .map((c) => ({ id: c.id, name: formatClass(c.grade, c.letter) })),
    };
  } catch (error) {
    console.error("getPublicData failed", error);
    return null;
  }
}

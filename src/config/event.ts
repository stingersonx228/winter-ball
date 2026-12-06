import { z } from "zod";

// Код страны для номеров без "+": 8 700 ... и 700 ... превращаются в +7 700 ...
export const PHONE_COUNTRY_CODE = "7";

// Всё, что видно на лендинге. Пустые поля (null или []) просто не показываются.
const eventSchema = z
  .object({
    title: z.string().min(1),
    // Тема вечера: крупно под названием на первом экране
    theme: z.string().min(1).nullable(),
    schoolName: z.string().min(1).nullable(),
    // ISO-время со смещением, например "2026-12-26T18:00:00+05:00"
    startsAt: z.iso.datetime({ offset: true }).nullable(),
    endsAt: z.iso.datetime({ offset: true }).nullable(),
    // IANA-зона для показа даты, например "Asia/Almaty"
    timeZone: z.string().min(1).nullable(),
    venue: z.string().min(1).nullable(),
    address: z.string().min(1).nullable(),
    price: z.string().min(1).nullable(),
    dressCode: z.string().min(1).nullable(),
    program: z.array(z.object({ time: z.string().min(1), title: z.string().min(1) })),
    contacts: z.array(z.object({ label: z.string().min(1), href: z.url() })),
  })
  .refine((e) => !e.endsAt || (e.startsAt !== null && Date.parse(e.endsAt) > Date.parse(e.startsAt)), {
    message: "endsAt должен быть позже startsAt",
    path: ["endsAt"],
  })
  .refine((e) => !e.startsAt || e.timeZone, {
    message: "Если задано startsAt, укажи timeZone",
    path: ["timeZone"],
  })
  .refine((e) => !e.timeZone || isValidTimeZone(e.timeZone), {
    message: "Неизвестная timeZone",
    path: ["timeZone"],
  });

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("ru-RU", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export type EventInfo = z.infer<typeof eventSchema>;

// Тексты на двух языках (описание, дресс-код, шаги) лежат в src/i18n/dictionary.ts.
export const event: EventInfo = eventSchema.parse({
  title: "Winter Ball 2026",
  theme: "Hollywood Glam",
  schoolName: null,
  startsAt: "2026-12-19T13:00:00+05:00",
  endsAt: "2026-12-19T18:00:00+05:00",
  timeZone: "Asia/Almaty",
  venue: "Aziza Grand Hall",
  address: null,
  price: "3000 ₸",
  dressCode: "Hollywood Glam",
  program: [],
  contacts: [],
});

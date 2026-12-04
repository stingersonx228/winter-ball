import { connection } from "next/server";
import { event } from "@/config/event";
import { MotionRoot } from "@/components/motion-root";
import { HeroScene } from "@/components/scenes/hero-scene";
import { KineticHeading, ScrollReveal } from "@/components/scenes/scroll-reveal";
import { StepsScene } from "@/components/scenes/steps-scene";
import { publicEnv } from "@/lib/env";
import { getPublicData } from "@/lib/public-data";
import { RegistrationForm } from "./registration-form";

function formatEventDate(iso: string, timeZone: string) {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone,
  }).format(date);
  const time = new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
  return { day, time };
}

export default async function Home() {
  await connection();
  const data = await getPublicData();
  const env = publicEnv();

  const when = event.startsAt && event.timeZone ? formatEventDate(event.startsAt, event.timeZone) : null;

  const details = [
    when ? { label: "Когда", value: `${when.day}, ${when.time}` } : null,
    event.venue
      ? { label: "Где", value: event.address ? `${event.venue}, ${event.address}` : event.venue }
      : null,
    event.price ? { label: "Стоимость", value: event.price } : null,
    event.dressCode ? { label: "Дресс-код", value: event.dressCode } : null,
  ].filter((d): d is { label: string; value: string } => d !== null);

  const isOpen = data?.registrationOpen === true && data.classes.length > 0;

  const steps = [
    { title: "Оплати участие", text: event.paymentInfo },
    {
      title: "Зарегистрируйся",
      text: "Укажи себя, пару и приложи квитанцию в форме ниже. Бал только для старших классов.",
    },
    {
      title: "Приходи по списку",
      text: "Куратор проверит квитанцию и сверит заявку со списком школы. На входе тебя найдут по фамилии.",
    },
  ];

  return (
    <MotionRoot>
      <div className="flex flex-1 flex-col overflow-x-clip bg-ivory text-midnight">
        <HeroScene
          schoolName={event.schoolName}
          dateLabel={when ? when.day : "Скоро"}
          tagline={event.tagline}
          ctaLabel={isOpen ? "Зарегистрироваться" : "Как попасть на бал"}
          startsAt={event.startsAt}
        />

        <main>
          {details.length > 0 ? (
            <section aria-labelledby="details" className="bg-ivory px-6 pt-24 sm:px-10 sm:pt-32">
              <ScrollReveal className="mx-auto max-w-3xl">
                <div className="border border-champagne-deep/40 px-6 py-14 text-center outline outline-offset-[-9px] outline-champagne-deep/20 sm:px-16 sm:py-20">
                  <p className="caps text-champagne-deep">Приглашение</p>
                  <h2 id="details" className="mt-5 font-display text-5xl font-light sm:text-6xl">
                    Детали <span className="italic">вечера</span>
                  </h2>
                  <div aria-hidden className="rule-diamond mx-auto mt-8 w-40 text-champagne-deep">
                    <span />
                  </div>
                  <dl className="mt-10 grid gap-x-12 gap-y-9 sm:grid-cols-2">
                    {details.map((d) => (
                      <div key={d.label}>
                        <dt className="caps text-pewter">{d.label}</dt>
                        <dd className="mt-2 font-display text-2xl leading-snug first-letter:uppercase">{d.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </ScrollReveal>
            </section>
          ) : null}

          {event.program.length > 0 ? (
            <section aria-labelledby="program" className="bg-ivory px-6 pt-24 sm:px-10 sm:pt-32">
              <div className="mx-auto max-w-3xl">
                <div className="text-center">
                  <p className="caps text-champagne-deep">Вечер</p>
                  <KineticHeading
                    id="program"
                    className="mt-5 font-display text-[clamp(3rem,7vw,6rem)] leading-[0.95] font-light"
                  >
                    Программа
                  </KineticHeading>
                </div>
                <ScrollReveal className="mt-14">
                  <ol>
                    {event.program.map((item) => (
                      <li
                        key={`${item.time}-${item.title}`}
                        className="grid grid-cols-[5.5rem_1fr] items-baseline gap-6 border-t border-midnight/15 py-5 last:border-b sm:grid-cols-[8rem_1fr]"
                      >
                        <span className="font-display text-2xl text-champagne-deep tabular-nums italic">
                          {item.time}
                        </span>
                        <span className="font-display text-2xl">{item.title}</span>
                      </li>
                    ))}
                  </ol>
                </ScrollReveal>
              </div>
            </section>
          ) : null}

          <StepsScene steps={steps} />

          <section
            id="register"
            aria-labelledby="register-title"
            className="relative scroll-mt-0 bg-midnight px-6 py-24 text-ivory sm:px-10 sm:py-32"
          >
            <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <div className="lg:pt-6">
                <p className="caps text-champagne">Регистрация</p>
                <KineticHeading
                  id="register-title"
                  className="mt-5 font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-light"
                >
                  Твой вечер
                  <br />
                  <span className="italic text-champagne">начинается здесь</span>
                </KineticHeading>
                <div aria-hidden className="rule-diamond mt-10 w-40 text-champagne">
                  <span />
                </div>
                <p className="mt-8 max-w-sm leading-relaxed text-mist">
                  Одна заявка на одного ученика: себя и пару, если идёшь не один. Квитанцию проверяет куратор.
                </p>
              </div>

              <ScrollReveal>
                <div className="border border-champagne/30 px-6 py-10 outline outline-offset-[-8px] outline-champagne/10 sm:px-12 sm:py-14">
                  {data === null ? (
                    <Notice title="Регистрация временно недоступна">
                      Не получилось связаться с сервером. Обнови страницу через пару минут.
                    </Notice>
                  ) : !data.registrationOpen ? (
                    <Notice title="Регистрация пока закрыта">
                      Следи за новостями в чате класса: как только регистрацию откроют, форма
                      появится здесь.
                    </Notice>
                  ) : data.classes.length === 0 ? (
                    <Notice title="Регистрация скоро откроется">
                      Организаторы ещё добавляют список классов.
                    </Notice>
                  ) : (
                    <RegistrationForm
                      classes={data.classes}
                      turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                      paymentInfo={event.paymentInfo}
                    />
                  )}
                </div>
              </ScrollReveal>
            </div>
          </section>
        </main>

        <footer className="bg-midnight px-6 pb-10 text-ivory sm:px-10">
          <div className="mx-auto max-w-6xl border-t border-champagne/20 pt-20 text-center sm:pt-28">
            <KineticHeading
              as="p"
              className="font-display text-[clamp(3.25rem,9vw,8rem)] leading-[0.95] font-light italic"
            >
              До встречи <span className="text-champagne">на балу</span>
            </KineticHeading>
            <div aria-hidden className="rule-diamond mx-auto mt-10 w-40 text-champagne">
              <span />
            </div>
            <div className="caps mt-10 flex flex-col items-center gap-4 text-mist sm:flex-row sm:justify-between">
              <p>{event.schoolName ? `${event.title}, ${event.schoolName}` : event.title}</p>
              {event.contacts.length > 0 ? (
                <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2">
                  {event.contacts.map((c) => (
                    <li key={c.href}>
                      <a
                        href={c.href}
                        className="link-line inline-block py-2 transition-colors hover:text-champagne"
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {c.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </footer>
      </div>
    </MotionRoot>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="py-2 text-center sm:py-6">
      <p className="font-display text-3xl font-light italic sm:text-4xl">{title}</p>
      <div aria-hidden className="rule-diamond mx-auto mt-6 w-28 text-champagne">
        <span />
      </div>
      <p className="mx-auto mt-6 max-w-sm leading-relaxed text-mist">{children}</p>
    </div>
  );
}

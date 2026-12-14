import { connection } from "next/server";
import { event } from "@/config/event";
import { MotionRoot } from "@/components/motion-root";
import { DressCodeScene } from "@/components/scenes/dress-code-scene";
import { HeroScene } from "@/components/scenes/hero-scene";
import { RunwayTeaser } from "@/components/scenes/runway-teaser";
import { KineticHeading, ScrollReveal } from "@/components/scenes/scroll-reveal";
import { StatementsSection } from "@/components/scenes/statements-section";
import { StepsScene } from "@/components/scenes/steps-scene";
import { getDictionary } from "@/i18n/dictionary";
import { getLocale } from "@/i18n/locale";
import { publicEnv } from "@/lib/env";
import { getPublicData } from "@/lib/public-data";
import { RegistrationForm } from "./registration-form";

function formatEventTime(startsAt: string, endsAt: string | null, timeZone: string, intlLocale: string) {
  const day = new Intl.DateTimeFormat(intlLocale, { weekday: "long", day: "numeric", month: "long", timeZone }).format(
    new Date(startsAt),
  );
  const short = new Intl.DateTimeFormat(intlLocale, { day: "numeric", month: "long", timeZone }).format(
    new Date(startsAt),
  );
  const time = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale, { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(iso));
  const hours = endsAt ? `${time(startsAt)}–${time(endsAt)}` : time(startsAt);
  return { day, short, hours };
}

export default async function Home() {
  await connection();
  const [data, locale] = await Promise.all([getPublicData(), getLocale()]);
  const t = getDictionary(locale);
  const env = publicEnv();

  const when =
    event.startsAt && event.timeZone
      ? formatEventTime(event.startsAt, event.endsAt, event.timeZone, t.intlLocale)
      : null;

  const details = [
    when ? { label: t.details.when, value: `${when.day}, ${when.hours}` } : null,
    event.venue
      ? { label: t.details.where, value: event.address ? `${event.venue}, ${event.address}` : event.venue }
      : null,
    event.price ? { label: t.details.price, value: event.price } : null,
    event.dressCode ? { label: t.details.dressCode, value: event.dressCode } : null,
  ].filter((d): d is { label: string; value: string } => d !== null);

  const isOpen = data?.registrationOpen === true && data.classes.length > 0;

  return (
    <MotionRoot>
      <div className="flex flex-1 flex-col overflow-x-clip bg-ivory text-midnight">
        <HeroScene
          locale={locale}
          texts={{ hero: t.hero, nav: t.nav, countdown: t.countdown }}
          theme={event.theme}
          dateLabel={when ? `${when.short} · ${when.hours}` : t.hero.soon}
          ctaLabel={isOpen ? t.hero.ctaOpen : t.hero.ctaClosed}
          startsAt={event.startsAt}
        />

        <main>
          <StatementsSection statements={t.hero.statements} />

          {details.length > 0 ? (
            <section aria-labelledby="details" className="bg-ivory px-6 py-24 sm:px-10 sm:py-32">
              <ScrollReveal className="mx-auto max-w-3xl">
                <div className="border border-champagne-deep/40 px-6 py-14 text-center outline outline-offset-[-9px] outline-champagne-deep/20 sm:px-16 sm:py-20">
                  <p className="caps text-champagne-deep">{t.details.eyebrow}</p>
                  <h2 id="details" className="mt-5 font-display text-5xl font-light sm:text-6xl">
                    {t.details.title1} <span className="italic">{t.details.title2}</span>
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

          {event.theme ? <DressCodeScene texts={t.dress} theme={event.theme} /> : null}

          {data?.runwayOpen ? <RunwayTeaser texts={t.runway} /> : null}

          {event.program.length > 0 ? (
            <section aria-labelledby="program" className="bg-ivory px-6 pt-24 sm:px-10 sm:pt-32">
              <div className="mx-auto max-w-3xl">
                <div className="text-center">
                  <KineticHeading
                    id="program"
                    className="font-display text-[clamp(3rem,7vw,6rem)] leading-[0.95] font-light"
                  >
                    {t.program}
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

          <StepsScene
            eyebrow={t.steps.eyebrow}
            title1={t.steps.title1}
            title2={t.steps.title2}
            steps={t.steps.items}
          />

          <section
            id="register"
            aria-labelledby="register-title"
            className="relative scroll-mt-0 bg-midnight px-6 py-24 text-ivory sm:px-10 sm:py-32"
          >
            <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
              <div className="lg:pt-6">
                <p className="caps text-champagne">{t.register.eyebrow}</p>
                <KineticHeading
                  id="register-title"
                  className="mt-5 font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-light"
                >
                  {t.register.title1}
                  <br />
                  <span className="italic text-champagne">{t.register.title2}</span>
                </KineticHeading>
                <div aria-hidden className="rule-diamond mt-10 w-40 text-champagne">
                  <span />
                </div>
                <p className="mt-8 max-w-sm leading-relaxed text-mist">{t.register.intro}</p>
              </div>

              <ScrollReveal>
                <div className="border border-champagne/30 px-6 py-10 outline outline-offset-[-8px] outline-champagne/10 sm:px-12 sm:py-14">
                  {data === null ? (
                    <Notice title={t.register.unavailableTitle}>{t.register.unavailableText}</Notice>
                  ) : !data.registrationOpen ? (
                    <Notice title={t.register.closedTitle}>{t.register.closedText}</Notice>
                  ) : data.classes.length === 0 ? (
                    <Notice title={t.register.soonTitle}>{t.register.soonText}</Notice>
                  ) : (
                    <RegistrationForm
                      classes={data.classes}
                      turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                      locale={locale}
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
              {t.footer.line1} <span className="text-champagne">{t.footer.line2}</span>
            </KineticHeading>
            <div aria-hidden className="rule-diamond mx-auto mt-10 w-40 text-champagne">
              <span />
            </div>
            <div className="caps mt-10 flex flex-col items-center gap-4 text-mist sm:flex-row sm:justify-between">
              <p>{event.theme ? `${event.title} · ${event.theme}` : event.title}</p>
              <a href="/login" className="inline-flex min-h-11 items-center px-2 transition-colors hover:text-champagne sm:hidden">
                <span className="link-line">{t.nav.organizers}</span>
              </a>
              {event.contacts.length > 0 ? (
                <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2">
                  {event.contacts.map((c) => (
                    <li key={c.href}>
                      <a
                        href={c.href}
                        className="inline-flex min-h-11 items-center transition-colors hover:text-champagne"
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        <span className="link-line">{c.label}</span>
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

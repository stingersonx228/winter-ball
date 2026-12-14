import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr";
import { event } from "@/config/event";
import { LangSwitch } from "@/components/lang-switch";
import { getDictionary } from "@/i18n/dictionary";
import { getLocale } from "@/i18n/locale";
import { publicEnv } from "@/lib/env";
import { getPublicData } from "@/lib/public-data";
import { RedCarpet } from "./red-carpet";
import { RunwayForm } from "./runway-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await getLocale());
  return {
    title: t.runway.metaTitle,
    description: t.runway.metaDescription,
    openGraph: { title: t.runway.metaTitle, description: t.runway.metaDescription },
  };
}

const MARKS = ["I", "II", "III"];

export default async function RunwayPage() {
  await connection();
  const [data, locale] = await Promise.all([getPublicData(), getLocale()]);
  const t = getDictionary(locale);
  const r = t.runway;
  const env = publicEnv();

  return (
    <div className="flex flex-1 flex-col overflow-x-clip bg-midnight text-ivory">
      <header className="relative min-h-[100svh] overflow-hidden bg-[#12070d]">
        <RedCarpet />

        {/* Рамка с огнями, как на главной */}
        <div
          aria-hidden
          className="absolute inset-3 border border-champagne/35 outline outline-offset-[-7px] outline-champagne/15 sm:inset-5"
        />
        <div aria-hidden className="marquee-lights absolute inset-[18px] sm:inset-[26px]" />

        <nav
          aria-label={t.nav.label}
          className="relative z-10 flex items-center justify-between px-8 pt-8 sm:px-14 sm:pt-12"
        >
          <Link
            href="/"
            className="caps inline-flex min-h-11 items-center gap-2 text-ivory/80 transition-colors hover:text-champagne"
          >
            <ArrowLeftIcon size={14} aria-hidden />
            <span className="link-line">{r.back}</span>
          </Link>
          <LangSwitch locale={locale} />
        </nav>

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center px-8 pt-[9svh] pb-[46svh] text-center sm:pt-[11svh] sm:pb-[40svh]">
          <p className="caps text-champagne">{r.eyebrow}</p>
          <h1 className="marquee-type mt-6 text-[clamp(3.25rem,11vw,8.5rem)] tracking-[0.06em]">
            <span className="text-gold">
              Red Carpet
              <br />
              Royalty
            </span>
          </h1>
          <div aria-hidden className="rule-diamond mt-8 w-40 text-champagne">
            <span />
          </div>
          <p className="mt-8 max-w-xl font-display text-[clamp(1.375rem,2.6vw,1.875rem)] leading-snug font-light text-ivory/90 italic">
            {r.lead}
          </p>
          <a href="#runway-form" className="btn-invite btn-invite-solid mt-10 w-full max-w-xs sm:w-auto">
            {r.cta}
          </a>
        </div>
      </header>

      <main>
        <section aria-labelledby="runway-how" className="bg-ivory px-6 py-24 text-midnight sm:px-10 sm:py-32">
          <div className="mx-auto max-w-6xl">
            <div className="text-center">
              <p className="caps text-champagne-deep">{event.title}</p>
              <h2 id="runway-how" className="mt-5 font-display text-[clamp(2.75rem,6vw,5rem)] leading-[1] font-light">
                {r.howEyebrow}
              </h2>
              <div aria-hidden className="rule-diamond mx-auto mt-8 w-40 text-champagne-deep">
                <span />
              </div>
            </div>
            <ol className="mt-16 grid gap-14 md:grid-cols-3 md:gap-10">
              {r.points.map((p, i) => (
                <li key={p.title} className="border-t border-burgundy/30 pt-8 text-center md:text-left">
                  <p className="caps text-burgundy">
                    {MARKS[i]} <span className="text-pewter">/ III</span>
                  </p>
                  <h3 className="mt-5 font-display text-[clamp(2.25rem,3.6vw,3.25rem)] leading-[1] font-light italic">
                    {p.title}
                  </h3>
                  <p className="mx-auto mt-5 max-w-sm leading-relaxed text-pewter md:mx-0">{p.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section
          id="runway-form"
          aria-labelledby="runway-form-title"
          className="relative bg-midnight px-6 py-24 sm:px-10 sm:py-32"
        >
          <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
            <div className="lg:pt-6">
              <p className="caps text-champagne">{r.formEyebrow}</p>
              <h2
                id="runway-form-title"
                className="mt-5 font-display text-[clamp(3rem,6vw,5.5rem)] leading-[0.95] font-light"
              >
                {r.formTitle1}
                <br />
                <span className="text-champagne italic">{r.formTitle2}</span>
              </h2>
              <div aria-hidden className="rule-diamond mt-10 w-40 text-champagne">
                <span />
              </div>
              <p className="mt-8 max-w-sm leading-relaxed text-mist">{r.formIntro}</p>
            </div>

            <div className="border border-champagne/30 px-6 py-10 outline outline-offset-[-8px] outline-champagne/10 sm:px-12 sm:py-14">
              {data === null ? (
                <Notice title={t.register.unavailableTitle}>{t.register.unavailableText}</Notice>
              ) : !data.runwayOpen || data.classes.length === 0 ? (
                <Notice title={r.closedTitle}>{r.closedText}</Notice>
              ) : (
                <RunwayForm
                  classes={data.classes}
                  turnstileSiteKey={env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                  locale={locale}
                />
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-midnight px-6 pb-10 sm:px-10">
        <div className="caps mx-auto flex max-w-6xl flex-col items-center gap-4 border-t border-champagne/20 pt-10 text-mist sm:flex-row sm:justify-between">
          <p>{event.theme ? `${event.title} · ${event.theme}` : event.title}</p>
          <Link href="/" className="inline-flex min-h-11 items-center transition-colors hover:text-champagne">
            <span className="link-line">{r.back}</span>
          </Link>
        </div>
      </footer>
    </div>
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

"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { Countdown } from "@/components/countdown";
import { LangSwitch } from "@/components/lang-switch";
import { Ornament, type OrnamentFinish } from "@/components/ornament";
import type { Dictionary, Locale } from "@/i18n/dictionary";

const EASE = [0.22, 1, 0.36, 1] as const;

const MARKS = ["I", "II", "III"];

type Statement = { mark: string; title: string; note: string };

// Шары висят на верхней линии рамки. На телефоне они мельче и на коротких нитях.
const ORNAMENTS: {
  finish: OrnamentFinish;
  size: number;
  thread: string;
  period: number;
  drop: number;
  place: string;
}[] = [
  { finish: "ruby", size: 118, thread: "20svh", period: 11, drop: 0.5, place: "left-[7%] sm:left-[9%]" },
  { finish: "gold", size: 66, thread: "8svh", period: 8, drop: 0.7, place: "left-[27%] sm:left-[20%]" },
  { finish: "mirror", size: 60, thread: "27svh", period: 12, drop: 0.85, place: "right-[27%] max-sm:[--thread-scale:0.3] sm:right-[20%]" },
  { finish: "emerald", size: 100, thread: "12svh", period: 10, drop: 0.6, place: "right-[7%] sm:right-[9%]" },
];

type HeroSceneProps = {
  locale: Locale;
  texts: Pick<Dictionary, "hero" | "nav" | "countdown">;
  theme: string | null;
  dateLabel: string;
  ctaLabel: string;
  startsAt: string | null;
};

export function HeroScene({ locale, texts, theme, dateLabel, ctaLabel, startsAt }: HeroSceneProps) {
  const { hero, nav } = texts;
  const statements: Statement[] = hero.statements.map((s, i) => ({ ...s, mark: MARKS[i] ?? String(i + 1) }));
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const still = useMotionValue(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.6, restDelta: 0.0001 });
  const p = reduce ? still : smooth;

  const heroOpacity = useTransform(p, [0.02, 0.1], [1, 0]);
  const heroY = useTransform(p, [0, 0.12], ["0vh", "-8vh"]);
  const ornamentsY = useTransform(p, [0, 0.14], ["0vh", "-48vh"]);
  const curtain = useTransform(
    p,
    [0.86, 0.99],
    ["circle(0% at 50% 55%)", "circle(75% at 50% 55%)"],
  );

  return (
    <header ref={ref} className="relative h-[420svh] bg-midnight text-ivory motion-reduce:h-auto">
      <div className="sticky top-0 h-[100svh] min-h-[580px] overflow-hidden motion-reduce:static">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_42%,#17264a_0%,transparent_70%)]"
        />

        {/* Двойная рамка, как у печатного приглашения: прорисовывается от центра */}
        <motion.div
          aria-hidden
          initial={{ clipPath: "inset(50% 50% 50% 50%)" }}
          animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
          transition={{ duration: 1.8, ease: EASE }}
          className="absolute inset-3 border border-champagne/35 outline outline-offset-[-7px] outline-champagne/15 sm:inset-5"
        />
        {/* Лампочки афиши по рамке */}
        <motion.div
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, ease: EASE, delay: 1.6 }}
          className="marquee-lights absolute inset-[18px] sm:inset-[26px]"
        />

        <motion.div style={{ y: ornamentsY }} className="absolute inset-x-3 top-3 sm:inset-x-5 sm:top-5">
          {ORNAMENTS.map((o) => (
            <Ornament
              key={o.finish}
              finish={o.finish}
              size={o.size}
              thread={o.thread}
              period={o.period}
              drop={o.drop}
              className={`absolute top-0 [--ornament-scale:0.62] [--thread-scale:0.75] sm:[--ornament-scale:0.85] lg:[--ornament-scale:1] lg:[--thread-scale:1] ${o.place}`}
            />
          ))}
        </motion.div>

        <motion.nav
          aria-label="Главная навигация"
          style={{ opacity: heroOpacity }}
          className="absolute inset-x-3 top-3 z-20 flex items-center justify-between px-5 py-5 sm:inset-x-5 sm:top-5 sm:px-8 sm:py-6"
        >
          <Link href="/" className="caps text-ivory/85 transition-colors hover:text-champagne">
            {nav.home}
          </Link>
          <div className="flex items-center gap-4 sm:gap-8">
            <LangSwitch locale={locale} />
            <Link
              href="/login"
              className="caps link-line hidden text-ivory/85 transition-colors hover:text-champagne sm:inline-block"
            >
              {nav.organizers}
            </Link>
          </div>
        </motion.nav>

        <motion.div
          style={{ opacity: heroOpacity, y: heroY }}
          className="relative z-10 flex h-full flex-col items-center justify-center px-9 pt-24 pb-[8svh] text-center sm:px-6 sm:pt-20"
        >
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.4, ease: EASE, delay: 0.3 }}
            className="caps flex items-center gap-4 text-champagne"
          >
            <span aria-hidden className="hidden h-px w-8 bg-champagne/60 sm:block" />
            {hero.eyebrow}
            <span aria-hidden className="hidden h-px w-8 bg-champagne/60 sm:block" />
          </motion.p>

          <h1 className="mt-6 sm:mt-8">
            <span className="block font-display text-[clamp(3.75rem,12vw,10.5rem)] leading-[0.82] font-light tracking-[-0.02em]">
              <Letters text="Winter" delay={0.45} />
              <motion.span
                initial={{ opacity: 0, letterSpacing: "0.18em" }}
                animate={{ opacity: 1, letterSpacing: "-0.01em" }}
                transition={{ duration: 2, ease: EASE, delay: 1 }}
                className="block pl-[0.9em] text-champagne italic sm:-mt-[0.06em] sm:pl-[1.6em]"
              >
                Ball
              </motion.span>
            </span>
            {theme ? (
              <motion.span
                initial={{ opacity: 0, letterSpacing: "0.6em" }}
                animate={{ opacity: 1, letterSpacing: "0.14em" }}
                transition={{ duration: 2.2, ease: EASE, delay: 1.3 }}
                className="marquee-type text-gold mt-5 block text-[clamp(1.6rem,4.6vw,3.6rem)] sm:mt-7"
              >
                {theme}
              </motion.span>
            ) : null}
          </h1>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.4, ease: EASE, delay: 1.5 }}
            className="mt-8 flex flex-col items-center sm:mt-10"
          >
            <div aria-hidden className="rule-diamond w-48 text-champagne">
              <span />
            </div>
            <p className="mt-6 max-w-md font-display text-xl leading-snug text-mist italic sm:text-2xl">
              {hero.tagline}
            </p>
            <a href="#register" className="btn-invite mt-9">
              {ctaLabel}
            </a>
            {startsAt ? (
              <div className="mt-8">
                <Countdown target={startsAt} texts={texts.countdown} />
              </div>
            ) : null}
          </motion.div>
        </motion.div>

        <motion.div
          style={{ opacity: heroOpacity }}
          className="caps absolute inset-x-3 bottom-3 z-10 flex items-end justify-between px-5 py-5 text-mist sm:inset-x-5 sm:bottom-5 sm:px-8 sm:py-6"
        >
          <p>
            <span className="text-champagne">{hero.when}</span>&nbsp;&nbsp;{dateLabel}
          </p>
          <p className="hidden sm:block">{hero.scroll}</p>
        </motion.div>

        <div className="pointer-events-none absolute inset-0 z-20 motion-reduce:hidden">
          {statements.map((s, i) => (
            <StatementLayer key={s.title} statement={s} index={i} progress={p} last={i === statements.length - 1} />
          ))}
        </div>

        {/* Занавес цвета инея: раскрывается от центра и передаёт сцену следующей секции */}
        <motion.div
          aria-hidden
          style={{ clipPath: curtain }}
          className="absolute inset-0 z-30 bg-ivory motion-reduce:hidden"
        />
      </div>

      <div className="hidden px-6 pb-24 motion-reduce:block">
        {statements.map((s) => (
          <div key={s.title} className="mx-auto max-w-3xl border-t border-champagne/25 py-16 text-center">
            <p className="caps text-champagne">{s.mark}</p>
            <p className="mt-5 font-display text-5xl font-light italic">{s.title}</p>
            <p className="mx-auto mt-5 max-w-sm text-mist">{s.note}</p>
          </div>
        ))}
      </div>
    </header>
  );
}

// Буквы проявляются по очереди и мягко поднимаются.
function Letters({ text, delay }: { text: string; delay: number }) {
  return (
    <span className="block" aria-label={text}>
      {Array.from(text).map((ch, i) => (
        <motion.span
          key={i}
          aria-hidden
          className="inline-block"
          initial={{ opacity: 0, y: "0.25em" }}
          animate={{ opacity: 1, y: "0em" }}
          transition={{ duration: 1.6, ease: EASE, delay: delay + i * 0.08 }}
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

function StatementLayer({
  statement,
  index,
  progress,
  last,
}: {
  statement: Statement;
  index: number;
  progress: MotionValue<number>;
  last: boolean;
}) {
  const s = 0.14 + index * 0.24;
  const inEnd = s + 0.08;
  const outStart = s + 0.16;
  const outEnd = s + 0.22;

  // Последняя фраза уходит позже, под раскрывающийся занавес.
  const out = last ? [0.86, 0.94] : [outStart, outEnd];
  const opacity = useTransform(progress, [s, inEnd, out[0], out[1]], [0, 1, 1, 0]);
  const y = useTransform(progress, [s, inEnd, out[0], out[1]], [40, 0, 0, -30]);
  const letterSpacing = useTransform(progress, [s, inEnd + 0.04], ["0.08em", "-0.01em"]);
  const line = useTransform(progress, [inEnd - 0.02, inEnd + 0.06], [0, 1]);

  return (
    <motion.div
      style={{ opacity, y }}
      className="absolute inset-0 flex flex-col items-center justify-center px-6 pb-[6svh] text-center"
    >
      <p className="caps text-champagne">
        {statement.mark} <span className="text-mist">/ III</span>
      </p>
      <motion.p
        style={{ letterSpacing }}
        className="mt-6 font-display text-[clamp(3.25rem,9vw,8.5rem)] leading-[0.95] font-light text-ivory italic"
      >
        {statement.title}
      </motion.p>
      <motion.span aria-hidden style={{ scaleX: line }} className="mt-9 h-px w-40 bg-champagne/60" />
      <p className="mt-7 max-w-sm leading-relaxed text-mist">{statement.note}</p>
    </motion.div>
  );
}

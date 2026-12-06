import type { Dictionary } from "@/i18n/dictionary";
import { KineticHeading, ScrollReveal } from "./scroll-reveal";

// Цвета дресс-кода в том же порядке, что и названия в словаре.
const SWATCHES = [
  "#0b0b0d",
  "#6e1b2b",
  "linear-gradient(135deg, #f6e1b0, #c9953f 55%, #8a6a2e)",
  "linear-gradient(135deg, #f4f5f7, #b9bec8 55%, #7d8494)",
  "#0f5545",
  "#14254a",
  "#ead5aa",
];

// Дресс-код Hollywood Glam: повторяет карусель из анонса (синий фон, золотой заголовок).
export function DressCodeScene({ texts, theme }: { texts: Dictionary["dress"]; theme: string }) {
  return (
    <section aria-labelledby="dress-code" className="bg-navy px-6 py-24 text-ivory sm:px-10 sm:py-32">
      <div className="mx-auto max-w-5xl">
        <div className="text-center">
          <p className="caps text-champagne">{texts.eyebrow}</p>
          <KineticHeading
            id="dress-code"
            className="marquee-type mt-5 text-[clamp(2.75rem,8vw,6.5rem)] tracking-[0.08em]"
          >
            {/* Градиент на самом тексте: у родителя анимируется transform, и background-clip с ним ломается */}
            <span className="text-gold">{theme}</span>
          </KineticHeading>
          <div aria-hidden className="rule-diamond mx-auto mt-8 w-40 text-champagne">
            <span />
          </div>
        </div>

        <ScrollReveal className="mt-14">
          <p className="caps text-center text-champagne">{texts.colorsLabel}</p>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-5 sm:gap-x-9">
            {texts.colors.map((name, i) => (
              <li key={name} className="flex w-16 flex-col items-center gap-2.5 text-center">
                <span
                  aria-hidden
                  className="size-12 rounded-full ring-1 ring-champagne/40 ring-offset-4 ring-offset-navy"
                  style={{ background: SWATCHES[i] }}
                />
                <span className="text-xs leading-tight text-ivory/85">{name}</span>
              </li>
            ))}
          </ul>
        </ScrollReveal>

        <ScrollReveal className="mt-16">
          <dl className="grid gap-px overflow-hidden border border-champagne/25 bg-champagne/25 sm:grid-cols-2">
            {texts.rules.map((rule) => (
              <div key={rule.label} className="bg-navy px-6 py-7 sm:px-8 sm:py-9">
                <dt className="marquee-type text-lg tracking-[0.12em] text-champagne">{rule.label}</dt>
                <dd className="mt-3 leading-relaxed text-ivory/85">{rule.text}</dd>
              </div>
            ))}
          </dl>
        </ScrollReveal>
      </div>
    </section>
  );
}

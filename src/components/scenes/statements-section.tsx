import type { Dictionary } from "@/i18n/dictionary";

const MARKS = ["I", "II", "III"];

// Три обещания вечера сразу под первым экраном: статичная полоса, без анимации прокрутки.
export function StatementsSection({ statements }: { statements: Dictionary["hero"]["statements"] }) {
  return (
    <section className="bg-midnight px-6 py-20 text-ivory sm:px-10 sm:py-28">
      <ol className="mx-auto grid max-w-6xl gap-14 md:grid-cols-3 md:gap-10">
        {statements.map((s, i) => (
          <li key={s.title} className="border-t border-champagne/25 pt-8 text-center md:text-left">
            <p className="caps text-champagne">
              {MARKS[i] ?? i + 1} <span className="text-mist">/ {MARKS[statements.length - 1] ?? statements.length}</span>
            </p>
            <h2 className="mt-5 font-display text-[clamp(2.5rem,4.2vw,3.75rem)] leading-[1] font-light italic">{s.title}</h2>
            <p className="mx-auto mt-5 max-w-sm leading-relaxed text-mist md:mx-0">{s.note}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

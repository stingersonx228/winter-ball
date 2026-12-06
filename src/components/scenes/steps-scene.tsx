import { Ornament, type OrnamentFinish } from "@/components/ornament";
import { KineticHeading } from "./scroll-reveal";

const ROMAN = ["I", "II", "III", "IV", "V"];

// Шары висят на провисающей гирлянде: top совпадает с высотой кривой над центром колонки.
const STEP_ORNAMENTS: { finish: OrnamentFinish; thread: string; top: number }[] = [
  { finish: "ruby", thread: "48px", top: 32 },
  { finish: "gold", thread: "72px", top: 56 },
  { finish: "emerald", thread: "48px", top: 32 },
];

export function StepsScene({
  eyebrow,
  title1,
  title2,
  steps,
}: {
  eyebrow: string;
  title1: string;
  title2: string;
  steps: { title: string; text: string }[];
}) {
  return (
    <section
      id="evening"
      aria-labelledby="how"
      className="relative bg-ivory px-6 pt-24 pb-24 text-midnight sm:px-10 sm:pt-32 sm:pb-32"
    >
      <div className="mx-auto max-w-6xl">
        <div className="text-center">
          <p className="caps text-champagne-deep">{eyebrow}</p>
          <KineticHeading
            id="how"
            className="mt-5 font-display text-[clamp(3rem,7vw,6rem)] leading-[0.95] font-light tracking-[-0.01em]"
          >
            {title1} <span className="italic text-champagne-deep">{title2}</span>
          </KineticHeading>
        </div>

        <div className="relative mt-16 md:mt-24">
          <svg
            aria-hidden
            viewBox="0 0 1000 80"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 hidden h-20 w-full overflow-visible md:block"
          >
            <path
              d="M0 2 Q 500 110 1000 2"
              fill="none"
              stroke="rgb(133 103 47 / 0.55)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            aria-hidden
            className="absolute top-0 bottom-0 left-[31px] w-px bg-champagne-deep/35 md:hidden"
          />

          <ol className="grid gap-14 md:grid-cols-3 md:gap-12">
            {steps.map((step, i) => {
              const o = STEP_ORNAMENTS[i % STEP_ORNAMENTS.length];
              return (
                <li
                  key={step.title}
                  className="grid grid-cols-[64px_1fr] items-start gap-6 md:flex md:flex-col md:items-center md:text-center"
                >
                  <div
                    style={{ "--top": `${o.top}px` } as React.CSSProperties}
                    className="flex justify-center md:pt-[var(--top)]"
                  >
                    <Ornament
                      finish={o.finish}
                      size={88}
                      thread={o.thread}
                      period={8 + i * 1.5}
                      amp={1.6}
                      className="[--ornament-scale:0.7] [--thread-scale:0.25] md:[--ornament-scale:1] md:[--thread-scale:1]"
                    >
                      {ROMAN[i] ?? i + 1}
                    </Ornament>
                  </div>
                  <div className="pt-2 md:max-w-xs md:pt-8">
                    <h3 className="font-display text-3xl leading-tight font-medium">{step.title}</h3>
                    <p className="mt-3 leading-relaxed text-pewter">{step.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

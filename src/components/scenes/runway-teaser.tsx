import Link from "next/link";
import type { Dictionary } from "@/i18n/dictionary";

// Приглашение на дефиле с главной: бордовая полоса с афишным заголовком и ссылкой на /defile.
export function RunwayTeaser({ texts }: { texts: Dictionary["runway"] }) {
  return (
    <section
      aria-labelledby="runway-teaser"
      className="relative overflow-hidden bg-[#2a0a12] px-6 py-24 text-ivory sm:px-10 sm:py-28"
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_60%_80%_at_50%_120%,rgb(155_31_51/0.55),transparent_70%)]"
      />
      {/* Дорожка уходит к горизонту за заголовком */}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 mx-auto h-2/3 max-w-3xl bg-gradient-to-t from-[#8e1b2e]/70 to-transparent [clip-path:polygon(44%_0,56%_0,100%_100%,0_100%)]"
      />
      <div className="relative mx-auto max-w-3xl text-center">
        <p className="caps text-champagne">{texts.teaser.eyebrow}</p>
        <h2 id="runway-teaser" className="marquee-type mt-5 text-[clamp(2.75rem,8vw,6rem)] tracking-[0.06em]">
          <span className="text-gold">{texts.title}</span>
        </h2>
        <div aria-hidden className="rule-diamond mx-auto mt-8 w-40 text-champagne">
          <span />
        </div>
        <p className="mx-auto mt-8 max-w-lg leading-relaxed text-ivory/85">{texts.teaser.text}</p>
        <Link href="/defile" className="btn-invite mt-10 w-full max-w-xs sm:w-auto">
          {texts.teaser.cta}
        </Link>
      </div>
    </section>
  );
}

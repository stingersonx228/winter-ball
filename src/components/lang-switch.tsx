"use client";

import { useTransition } from "react";
import { setLocale } from "@/app/actions/locale";
import { getDictionary, LOCALES, type Locale } from "@/i18n/dictionary";

// Переключатель языка: сервер запоминает выбор в cookie и перерисовывает страницу.
export function LangSwitch({ locale, className }: { locale: Locale; className?: string }) {
  const [pending, startTransition] = useTransition();

  const choose = (next: Locale) => {
    if (next === locale) return;
    startTransition(() => setLocale(next));
  };

  return (
    <div
      role="group"
      aria-label={getDictionary(locale).langLabel}
      aria-busy={pending}
      className={`caps flex items-center gap-1 ${className ?? ""}`}
    >
      {LOCALES.map((l, i) => (
        <span key={l} className="flex items-center gap-1">
          {i > 0 ? <span aria-hidden className="text-ivory/30">/</span> : null}
          <button
            type="button"
            lang={l}
            onClick={() => choose(l)}
            aria-pressed={l === locale}
            className={`min-h-11 px-1.5 transition-colors ${
              l === locale ? "text-champagne" : "text-ivory/60 hover:text-ivory"
            }`}
          >
            {getDictionary(l).langShort}
          </button>
        </span>
      ))}
    </div>
  );
}

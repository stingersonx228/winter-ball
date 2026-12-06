"use client";

import { useSyncExternalStore } from "react";
import type { Dictionary } from "@/i18n/dictionary";

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, 1000);
  return () => window.clearInterval(id);
}

// Снимок меняется раз в секунду; на сервере времени нет (null).
const getSecond = () => Math.floor(Date.now() / 1000) * 1000;
const getServerSecond = () => null;

function parts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return [
    Math.floor(total / 86400),
    Math.floor((total % 86400) / 3600),
    Math.floor((total % 3600) / 60),
    total % 60,
  ];
}

// Русские формы: 1 день, 2 дня, 5 дней. В казахском все три формы одинаковые.
function plural(n: number, forms: [string, string, string]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

export function Countdown({ target, texts }: { target: string; texts: Dictionary["countdown"] }) {
  const targetMs = new Date(target).getTime();
  const now = useSyncExternalStore(subscribe, getSecond, getServerSecond);

  // До гидрации время неизвестно: резервируем место, чтобы не прыгала вёрстка.
  if (now === null) return <div className="h-[62px]" aria-hidden />;
  if (now >= targetMs) {
    return <p className="font-display text-2xl text-champagne italic">{texts.started}</p>;
  }

  const values = parts(targetMs - now);

  return (
    <dl className="flex divide-x divide-champagne/25" aria-label={texts.label}>
      {values.map((value, i) => {
        const forms = texts.units[i];
        return (
          <div key={i} className="px-3 text-center min-[380px]:px-4 sm:px-6">
            <dt className="sr-only">{forms[2]}</dt>
            <dd className="marquee-type text-3xl font-medium tabular-nums sm:text-4xl">
              {String(value).padStart(2, "0")}
            </dd>
            <dd className="caps mt-1.5 text-[0.6rem] text-mist">{plural(value, forms)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

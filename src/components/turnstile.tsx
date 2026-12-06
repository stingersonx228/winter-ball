"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

// Виджет Cloudflare Turnstile. Токен попадает в форму скрытым полем cf-turnstile-response.
// Токен одноразовый: чтобы получить новый, перемонтируй компонент (key у формы).
// Казахского в Turnstile нет, поэтому сам виджет всегда на русском.
export function Turnstile({ siteKey, failedText }: { siteKey: string; failedText: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [ready, setReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.turnstile),
  );
  const [failed, setFailed] = useState(false);

  const render = useCallback(() => {
    if (!ref.current || !window.turnstile || widgetId.current) return;
    widgetId.current = window.turnstile.render(ref.current, {
      sitekey: siteKey,
      language: "ru",
      theme: "dark",
      "error-callback": () => setFailed(true),
      callback: () => setFailed(false),
    });
  }, [siteKey]);

  useEffect(() => {
    if (ready) render();
  }, [ready, render]);

  useEffect(
    () => () => {
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    },
    [],
  );

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={ref} className="min-h-[65px]" />
      {failed ? (
        <p className="text-sm text-red-300">{failedText}</p>
      ) : null}
    </>
  );
}

"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

// Время в часовом поясе браузера. На сервере зона неизвестна, поэтому рендерим после гидрации.
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const text = isClient
    ? new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso))
    : "";
  return (
    <time dateTime={iso} className={className}>
      {text}
    </time>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { VotePhoto } from "@/lib/voting";
import { castVote } from "./actions";

type Props = {
  open: boolean;
  photos: VotePhoto[];
  initialVotedNumber: number | null;
};

export function VoteGallery({ open, photos: initialPhotos, initialVotedNumber }: Props) {
  // Сервер перемешивает фото на каждый рендер, а после голоса страница обновляется (ставится cookie).
  // Держим порядок первого показа, чтобы сетка и открытое фото не прыгали.
  const [photos] = useState(initialPhotos);
  const [votedNumber, setVotedNumber] = useState<number | null>(initialVotedNumber);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);

  const indexByNumber = useMemo(() => new Map(photos.map((p, i) => [p.number, i])), [photos]);
  const activeIndex = activeId === null ? -1 : photos.findIndex((p) => p.id === activeId);
  const step = (delta: number) => {
    if (activeIndex < 0) return;
    setActiveId(photos[(activeIndex + delta + photos.length) % photos.length].id);
  };
  // Кнопку показываем всем, кто не голосовал: страница могла открыться до старта, а сервер
  // всё равно проверит, открыто ли голосование, и вернёт понятную ошибку.
  const canVote = votedNumber === null;

  const findByNumber = (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number.parseInt(search, 10);
    if (!Number.isFinite(n) || !indexByNumber.has(n)) {
      setSearchError("Фото с таким номером нет.");
      return;
    }
    setSearchError(null);
    setHighlight(n);
    document.getElementById(`photo-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <>
      <StatusBanner open={open} votedNumber={votedNumber} total={photos.length} />

      {photos.length > 0 && (
        <form onSubmit={findByNumber} className="mt-6 flex flex-wrap items-center gap-2">
          <label htmlFor="photo-number" className="text-sm text-mist">
            Найти по номеру
          </label>
          <input
            id="photo-number"
            inputMode="numeric"
            pattern="[0-9]*"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value.replace(/\D/g, ""));
              setSearchError(null);
            }}
            placeholder="42"
            className="h-10 w-24 rounded-lg border border-white/15 bg-white/5 px-3 text-ivory outline-none focus:border-champagne"
          />
          <button className="h-10 rounded-lg border border-white/15 px-4 text-sm font-medium text-ivory hover:bg-white/10">
            Показать
          </button>
          {searchError && (
            <p role="alert" className="w-full text-sm text-red-300">
              {searchError}
            </p>
          )}
        </form>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
        {photos.map((photo) => {
          const isVoted = photo.number === votedNumber;
          const isHighlighted = photo.number === highlight;
          return (
            <li key={photo.id} id={`photo-${photo.number}`} className="scroll-mt-24">
              <button
                type="button"
                onClick={() => setActiveId(photo.id)}
                aria-label={`Открыть фото №${photo.number}`}
                className={`group relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-midnight-soft ring-2 transition ${
                  isVoted ? "ring-champagne" : isHighlighted ? "ring-ice-400" : "ring-transparent"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- файлы уже ужаты под размер, оптимизатор не нужен */}
                <img
                  src={photo.thumbUrl}
                  alt={`Фото №${photo.number}`}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                  №{photo.number}
                </span>
                {isVoted && (
                  <span className="absolute inset-x-2 bottom-2 rounded-lg bg-champagne px-2 py-1 text-center text-xs font-semibold text-midnight">
                    Ваш голос
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {activeIndex >= 0 && (
        <Lightbox
          photo={photos[activeIndex]}
          canVote={canVote}
          votedNumber={votedNumber}
          onClose={() => setActiveId(null)}
          onPrev={() => step(-1)}
          onNext={() => step(1)}
          onVoted={setVotedNumber}
        />
      )}
    </>
  );
}

function StatusBanner({ open, votedNumber, total }: { open: boolean; votedNumber: number | null; total: number }) {
  if (votedNumber !== null) {
    return (
      <div role="status" className="mt-6 rounded-xl border border-champagne/40 bg-champagne/10 p-4">
        <p className="font-semibold text-champagne">Спасибо! Ваш голос за фото №{votedNumber} учтён.</p>
        <p className="mt-1 text-sm text-mist">Победителя объявят организаторы.</p>
      </div>
    );
  }
  if (!open) {
    return (
      <div role="status" className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4">
        <p className="font-semibold">Голосование ещё не открыто.</p>
        <p className="mt-1 text-sm text-mist">
          Фото уже можно смотреть. Когда организаторы объявят старт, просто нажмите на фото и голосуйте.
        </p>
      </div>
    );
  }
  if (total === 0) {
    return (
      <div role="status" className="mt-6 rounded-xl border border-white/15 bg-white/5 p-4">
        <p className="font-semibold">Фото скоро появятся.</p>
        <p className="mt-1 text-sm text-mist">Обновите страницу через пару минут.</p>
      </div>
    );
  }
  return null;
}

function Lightbox({
  photo,
  canVote,
  votedNumber,
  onClose,
  onPrev,
  onNext,
  onVoted,
}: {
  photo: VotePhoto;
  canVote: boolean;
  votedNumber: number | null;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onVoted: (n: number) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Обработчики меняются на каждый рендер; держим свежие в ref, а эффект запускаем один раз на открытие.
  const handlers = useRef({ onClose, onPrev, onNext });
  useEffect(() => {
    handlers.current = { onClose, onPrev, onNext };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handlers.current.onClose();
      if (e.key === "ArrowLeft") handlers.current.onPrev();
      if (e.key === "ArrowRight") handlers.current.onNext();
    };
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Фото №${photo.number}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-ivory"
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm font-semibold">Фото №{photo.number}</span>
        <button
          ref={closeRef}
          onClick={onClose}
          className="rounded-lg px-3 py-2 text-sm text-mist hover:bg-white/10 hover:text-ivory"
        >
          Закрыть
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-2"
        onTouchStart={(e) => {
          // Два пальца или увеличенное фото — это рассматривание, а не перелистывание.
          const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
          const t = e.touches[0];
          touchStart.current = e.touches.length === 1 && !zoomed && t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchMove={(e) => {
          if (e.touches.length > 1) touchStart.current = null;
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          const t = e.changedTouches[0];
          touchStart.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          if (dx > 0) onPrev();
          else onNext();
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- файлы уже ужаты под размер, оптимизатор не нужен */}
        <img
          key={photo.id}
          src={photo.fullUrl}
          alt={`Фото №${photo.number}`}
          width={photo.width}
          height={photo.height}
          className="max-h-full max-w-full rounded-lg object-contain"
        />
        <button
          onClick={onPrev}
          aria-label="Предыдущее фото"
          className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl hover:bg-white/20"
        >
          ‹
        </button>
        <button
          onClick={onNext}
          aria-label="Следующее фото"
          className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl hover:bg-white/20"
        >
          ›
        </button>
      </div>

      <VoteControls key={photo.id} photo={photo} canVote={canVote} votedNumber={votedNumber} onVoted={onVoted} />
    </div>
  );
}

// Отдельный компонент с key={photo.id}: при смене фото подтверждение и ошибка сбрасываются сами.
function VoteControls({
  photo,
  canVote,
  votedNumber,
  onVoted,
}: {
  photo: VotePhoto;
  canVote: boolean;
  votedNumber: number | null;
  onVoted: (n: number) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const vote = () => {
    setError(null);
    startTransition(async () => {
      const res = await castVote(photo.id);
      if (res.ok) {
        onVoted(res.data.number);
        setConfirming(false);
      } else {
        setError(res.error);
      }
    });
  };

  return (
    <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      <div className="mx-auto max-w-md">
        {votedNumber === photo.number ? (
          <p className="rounded-xl bg-champagne px-4 py-3 text-center font-semibold text-midnight">
            Ваш голос за это фото учтён
          </p>
        ) : canVote ? (
          confirming ? (
            <div className="space-y-2">
              <p className="text-center text-sm text-mist">Голос нельзя будет изменить. Голосуем за фото №{photo.number}?</p>
              <div className="flex gap-2">
                <button
                  onClick={() => setConfirming(false)}
                  disabled={pending}
                  className="h-12 flex-1 rounded-xl border border-white/20 font-medium hover:bg-white/10 disabled:opacity-50"
                >
                  Отмена
                </button>
                <button
                  onClick={vote}
                  disabled={pending}
                  className="h-12 flex-1 rounded-xl bg-champagne font-semibold text-midnight hover:brightness-105 disabled:opacity-60"
                >
                  {pending ? "Отправляем…" : "Да, голосую"}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="h-12 w-full rounded-xl bg-champagne font-semibold text-midnight hover:brightness-105"
            >
              Голосую за фото №{photo.number}
            </button>
          )
        ) : (
          <p className="text-center text-sm text-mist">
            {votedNumber !== null ? `Вы уже проголосовали за фото №${votedNumber}.` : "Голосование сейчас закрыто."}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-center text-sm text-red-300">
            {error}
          </p>
        )}
        <p className="mt-2 text-center text-xs text-mist sm:hidden">Листайте фото свайпом</p>
      </div>
    </div>
  );
}

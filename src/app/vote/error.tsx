"use client";

export default function VoteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-midnight px-4 text-ivory">
      <div className="max-w-sm text-center">
        <h1 className="font-display text-3xl">Не получилось загрузить фото</h1>
        <p className="mt-2 text-sm text-mist">
          Сейчас много гостей одновременно. Подождите пару секунд и попробуйте ещё раз.
          {error.digest ? ` Код ошибки: ${error.digest}` : ""}
        </p>
        <button
          onClick={() => retry()}
          className="mt-5 h-12 w-full rounded-xl bg-champagne font-semibold text-midnight hover:brightness-105"
        >
          Обновить
        </button>
      </div>
    </main>
  );
}

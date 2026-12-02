"use client";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h1 className="text-lg font-semibold text-red-800">Не удалось загрузить страницу</h1>
      <p className="mt-1 text-sm text-red-700">
        Проверьте интернет и попробуйте ещё раз.
        {error.digest ? ` Код ошибки: ${error.digest}` : ""}
      </p>
      <button
        onClick={() => retry()}
        className="mt-4 h-10 rounded-lg bg-night-900 px-4 text-sm font-semibold text-white hover:bg-night-800"
      >
        Повторить
      </button>
    </div>
  );
}

"use client";

import { FileArrowUpIcon, FilePdfIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionary";
import { RECEIPT_ACCEPT, RECEIPT_MAX_BYTES, isReceiptMime } from "@/lib/receipt";

const MAX_SIDE = 2000;
const COMPRESS_FROM = 1.5 * 1024 * 1024;

// Большие фото уменьшаем в браузере: снимок экрана с телефона весит 3–8 МБ, а квитанции хватит 2000 px.
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/heic") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= COMPRESS_FROM) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || blob.size >= file.size) return file;
  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
}

type Texts = Dictionary["form"]["receipt"];

function formatSize(bytes: number, t: Texts): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} ${t.kb}`
    : `${(bytes / 1024 / 1024).toFixed(1)} ${t.mb}`;
}

type Props = {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
  texts: Texts;
};

// Поле квитанции. Файл хранится у родителя, чтобы пережить перемонтирование формы после ошибки.
export function ReceiptInput({ file, onChange, error, texts: t }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Синхронизируем настоящее поле формы с выбранным файлом: именно оно уходит на сервер.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const dt = new DataTransfer();
    if (file) dt.items.add(file);
    input.files = dt.files;
  }, [file]);

  const preview = useMemo(
    () => (file && file.type.startsWith("image/") && file.type !== "image/heic" ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const reject = (message: string) => {
    setLocalError(message);
    if (inputRef.current) inputRef.current.value = "";
    onChange(null);
  };

  const pick = async (picked: File | undefined) => {
    setLocalError(null);
    if (!picked) return;
    if (!isReceiptMime(picked.type)) {
      reject(t.badType);
      return;
    }
    setBusy(true);
    try {
      const ready = await shrinkImage(picked);
      if (ready.size > RECEIPT_MAX_BYTES) {
        reject(t.tooBig);
        return;
      }
      onChange(ready);
    } finally {
      setBusy(false);
    }
  };

  const shownError = localError ?? error;

  return (
    <div className="space-y-2">
      <span id="receipt-label" className="caps block text-champagne">
        {t.label}
      </span>

      <input
        ref={inputRef}
        id="receipt"
        name="receipt"
        type="file"
        accept={RECEIPT_ACCEPT}
        aria-labelledby="receipt-label"
        aria-invalid={Boolean(shownError)}
        aria-describedby={shownError ? "receipt-error" : "receipt-hint"}
        className="sr-only"
        onChange={(e) => void pick(e.target.files?.[0])}
      />

      {file ? (
        <div className="flex items-center gap-4 border border-ivory/20 p-3">
          {preview ? (
            // Локальный blob-адрес: next/image для него не нужен.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="size-14 shrink-0 object-cover" />
          ) : (
            <span className="grid size-14 shrink-0 place-items-center border border-champagne/40 text-champagne">
              <FilePdfIcon size={26} weight="light" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-ivory">{file.name}</p>
            <p className="mt-0.5 text-xs text-mist">{formatSize(file.size, t)}</p>
          </div>
          <label
            htmlFor="receipt"
            className="caps link-line cursor-pointer py-2 text-mist transition-colors hover:text-champagne"
          >
            {t.replace}
          </label>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="grid size-10 place-items-center text-mist transition-colors hover:text-champagne"
            aria-label={t.remove}
          >
            <XIcon size={18} aria-hidden />
          </button>
        </div>
      ) : (
        <label
          htmlFor="receipt"
          className={`flex cursor-pointer items-center gap-4 border border-dashed px-4 py-5 transition-colors duration-500 hover:border-champagne/70 ${
            shownError ? "border-red-300" : "border-ivory/25"
          }`}
        >
          <FileArrowUpIcon size={26} weight="light" aria-hidden className="shrink-0 text-champagne" />
          <span className="text-sm leading-snug text-mist">
            {busy ? t.preparing : (
              <>
                <span className="text-ivory">{t.choose}</span> {t.orPhoto}
                <span id="receipt-hint" className="mt-0.5 block text-xs">
                  {t.hint}
                </span>
              </>
            )}
          </span>
        </label>
      )}

      {shownError ? (
        <p id="receipt-error" className="text-sm text-red-300">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}

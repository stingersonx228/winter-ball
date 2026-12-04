// Общие ограничения для квитанции: их проверяют и браузер, и сервер.

export const RECEIPT_MAX_BYTES = 4 * 1024 * 1024;

export const RECEIPT_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "application/pdf": "pdf",
} as const;

export type ReceiptMime = keyof typeof RECEIPT_TYPES;

export const RECEIPT_ACCEPT = Object.keys(RECEIPT_TYPES).join(",");

export function isReceiptMime(type: string): type is ReceiptMime {
  return type in RECEIPT_TYPES;
}

function startsWith(bytes: Uint8Array, sig: number[], offset = 0): boolean {
  return sig.every((b, i) => bytes[offset + i] === b);
}

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

// Тип файла по первым байтам: заявленному браузером MIME-типу доверять нельзя.
export function sniffReceiptMime(bytes: Uint8Array): ReceiptMime | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) return "image/webp";
  if (startsWith(bytes, ascii("%PDF-"))) return "application/pdf";
  if (startsWith(bytes, ascii("ftyp"), 4)) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (["heic", "heix", "heim", "heis", "mif1", "msf1"].includes(brand)) return "image/heic";
  }
  return null;
}

"""Загрузка отобранных фото в Supabase для голосования.

Каждое фото ужимается в две версии (миниатюра 640 px и большое 1600 px, JPEG), кладётся в бакет photos
и получает строку в таблице photos с номером. Секретный ключ берётся из .env.local.

    python upload_photos.py photos-selected/selected [--env .env.local]

Повторный запуск безопасен: папка в бакете — хеш содержимого файла, файлы перезаписываются, а строка
с тем же full_path не дублируется. Если загрузка оборвалась, просто запустите её ещё раз.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except ImportError:
    pass

EXTS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}


def read_env(path: Path) -> dict[str, str]:
    env: dict[str, str] = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def jpeg(img: Image.Image, max_side: int, quality: int) -> tuple[bytes, int, int]:
    copy = img.copy()
    copy.thumbnail((max_side, max_side), Image.LANCZOS)
    buf = io.BytesIO()
    copy.save(buf, "JPEG", quality=quality, optimize=True, progressive=True)
    return buf.getvalue(), copy.width, copy.height


def request(url: str, key: str, method: str, body: bytes, content_type: str, extra: dict[str, str] | None = None):
    # Storage без Authorization не принимает запрос; шлюз Supabase сам меняет sb_secret_ на JWT.
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": content_type}
    headers.update(extra or {})
    last: Exception | None = None
    for attempt in range(3):  # Wi-Fi на балу нестабильный: три попытки с паузой
        req = urllib.request.Request(url, data=body, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                return res.read()
        except urllib.error.HTTPError as e:
            detail = e.read().decode(errors="replace")[:300]
            last = RuntimeError(f"{method} {url.split('?')[0]} -> {e.code}: {detail}")
            if e.code < 500 and e.code != 429:
                break
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = RuntimeError(f"{method} {url.split('?')[0]}: {e}")
        time.sleep(1.5 * (attempt + 1))
    raise last if last else RuntimeError("неизвестная ошибка")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("--env", type=Path, default=Path(".env.local"))
    args = ap.parse_args()

    env = read_env(args.env)
    base = env["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
    key = env["SUPABASE_SECRET_KEY"]

    files = sorted(p for p in args.folder.iterdir() if p.suffix.lower() in EXTS and not p.name.startswith("."))
    if not files:
        print(f"В {args.folder} нет фото", file=sys.stderr)
        return 1

    failed = 0
    for n, path in enumerate(files, 1):
        try:
            img = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
            thumb, _, _ = jpeg(img, 640, 78)
            full, w, h = jpeg(img, 1600, 82)
            folder = hashlib.sha256(path.read_bytes()).hexdigest()[:32]
            thumb_path, full_path = f"{folder}/thumb.jpg", f"{folder}/full.jpg"
            for obj, data in ((thumb_path, thumb), (full_path, full)):
                request(
                    f"{base}/storage/v1/object/photos/{obj}",
                    key,
                    "POST",
                    data,
                    "image/jpeg",
                    {"cache-control": "max-age=31536000", "x-upsert": "true"},
                )
            row = json.dumps(
                {"thumb_path": thumb_path, "full_path": full_path, "width": w, "height": h, "source_name": path.name}
            ).encode()
            res = request(
                f"{base}/rest/v1/photos?on_conflict=full_path&select=number",
                key,
                "POST",
                row,
                "application/json",
                {"Prefer": "return=representation,resolution=ignore-duplicates"},
            )
            rows = json.loads(res)
            label = f"фото №{rows[0]['number']}" if rows else "уже было загружено"
            print(f"[{n}/{len(files)}] {path.name} -> {label} ({len(thumb) // 1024}+{len(full) // 1024} КБ)", flush=True)
        except Exception as e:  # одно битое фото не должно останавливать загрузку остальных
            failed += 1
            print(f"[{n}/{len(files)}] {path.name}: ОШИБКА {e}", file=sys.stderr, flush=True)

    print(f"\nГотово: загружено {len(files) - failed}, ошибок {failed}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

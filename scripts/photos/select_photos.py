"""Отбор фото для голосования: как можно больше разных людей, каждое фото добавляет хотя бы одного нового.

Работает локально, лица никуда не отправляются. Нужны opencv-python, numpy, pillow, pillow-heif и две модели
OpenCV Zoo, переименованные в yunet.onnx (face_detection_yunet_2023mar) и sface.onnx
(face_recognition_sface_2021dec).

    python select_photos.py --in photos-inbox --out photos-selected --models <папка с .onnx>

Что получается в --out:
  selected/       отобранные фото (копии оригиналов; поворот по EXIF делает загрузчик)
  report.json     какие фото взяты, сколько людей на каждом, какие отброшены и почему
  people/         листы с лицами каждого найденного человека, чтобы глазами проверить склейки
  sheet-*.jpg     обзорные листы отобранных фото с номерами
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageOps

try:
    import pillow_heif

    pillow_heif.register_heif_opener()
except ImportError:  # HEIC с айфонов тогда просто не прочитаются
    pass

EXTS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
DETECT_MAX_SIDE = 1600
# Порог похожести SFace (косинус) для средней связи кластеров. Выше — строже: меньше ложных склеек,
# но один человек может стать двумя. Склейка двоих хуже (человек выпадает из галереи), чем раскол
# одного (просто лишний похожий кадр), поэтому средняя связь, а не одиночная.
DEFAULT_MATCH = 0.5
# Мелкие и обрезанные краем лица дают шумные векторы и ложные «новые люди».
MIN_FACE_PX = 48
MIN_SCORE = 0.85
CROP_PX = 96
# Главные люди кадра: лицо не меньше этой доли от самого крупного лица на фото. Фон и толпа не считаются.
DEFAULT_MAIN_RATIO = 0.45


@dataclass
class Face:
    photo: int
    box: tuple[int, int, int, int]
    score: float
    feat: np.ndarray
    area: int
    crop: Image.Image
    person: int = -1


@dataclass
class Photo:
    path: Path
    size: tuple[int, int]
    sharpness: float
    faces: list[int] = field(default_factory=list)


def load_rgb(path: Path) -> Image.Image:
    img = Image.open(path)
    img = ImageOps.exif_transpose(img)
    if img.mode in ("I", "I;16", "I;16B", "I;16L"):  # 16-битный PNG иначе станет белым
        img = img.point(lambda v: v / 256).convert("L")
    return img.convert("RGB")


def to_bgr(img: Image.Image) -> np.ndarray:
    return cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2BGR)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--models", required=True, type=Path)
    ap.add_argument("--match", type=float, default=DEFAULT_MATCH)
    ap.add_argument("--main-ratio", type=float, default=DEFAULT_MAIN_RATIO)
    ap.add_argument(
        "--allow-repeats",
        action="store_true",
        help="брать фото, даже если на нём уже показанных людей больше, чем новых",
    )
    args = ap.parse_args()

    inp, out = args.inp.resolve(), args.out.resolve()
    if out == inp or out in inp.parents or inp in out.parents:
        print("--out не должен совпадать с --in, лежать внутри него или содержать его", file=sys.stderr)
        return 2
    if out.exists() and any(out.iterdir()) and not (out / "report.json").exists():
        print(f"{out} уже существует и это не прошлый результат отбора, не трогаю", file=sys.stderr)
        return 2

    files = sorted(p for p in args.inp.rglob("*") if p.suffix.lower() in EXTS and not p.name.startswith("."))
    if not files:
        print(f"В {args.inp} нет фото", file=sys.stderr)
        return 1

    detector = cv2.FaceDetectorYN.create(
        str(args.models / "yunet.onnx"), "", (320, 320), MIN_SCORE, 0.3, 5000
    )
    recognizer = cv2.FaceRecognizerSF.create(str(args.models / "sface.onnx"), "")

    photos: list[Photo] = []
    faces: list[Face] = []
    skipped: list[dict] = []

    for n, path in enumerate(files, 1):
        try:  # одно битое или странное фото не должно ронять весь прогон
            photo, found = detect(path, detector, recognizer, len(photos), args.main_ratio)
        except Exception as e:
            skipped.append({"file": str(path.relative_to(args.inp)), "reason": f"не обработано: {e}"})
            print(f"[{n}/{len(files)}] {path.name}: пропущено ({e})", flush=True)
            continue
        photos.append(photo)
        for face in found:
            faces.append(face)
            photo.faces.append(len(faces) - 1)
        print(f"[{n}/{len(files)}] {path.name}: лиц {len(photo.faces)}", flush=True)

    if not faces:
        print("Лиц не найдено ни на одном фото", file=sys.stderr)
        return 1

    # Кластеризация: идём по парам лиц от самых похожих; два кластера сливаем, только если средняя
    # похожесть всех их лиц выше порога. Лица одного фото никогда не склеиваем.
    feats = np.stack([f.feat for f in faces]).astype(np.float32)
    # numpy на macOS (Accelerate) иногда сыпет ложными предупреждениями в matmul; NaN на всякий случай обнуляем.
    with np.errstate(all="ignore"):
        sim = np.nan_to_num(feats @ feats.T)
    ii, jj = np.nonzero(np.triu(sim, 1) >= args.match)
    order = np.argsort(-sim[ii, jj], kind="stable")
    del sim

    parent = list(range(len(faces)))

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    members: dict[int, set[int]] = {i: {faces[i].photo} for i in range(len(faces))}
    sums: dict[int, np.ndarray] = {i: feats[i].astype(np.float64) for i in range(len(faces))}
    size: dict[int, int] = {i: 1 for i in range(len(faces))}
    for k in order:
        ri, rj = find(int(ii[k])), find(int(jj[k]))
        if ri == rj or members[ri] & members[rj]:
            continue
        if float(sums[ri] @ sums[rj]) / (size[ri] * size[rj]) < args.match:
            continue
        parent[rj] = ri
        members[ri] |= members.pop(rj)
        sums[ri] += sums.pop(rj)
        size[ri] += size.pop(rj)

    roots: dict[int, int] = {}
    for i, f in enumerate(faces):
        f.person = roots.setdefault(find(i), len(roots))
    person_count = len(roots)

    # Жадное покрытие: берём фото, которое добавляет больше всего новых людей и меньше всего повторяет
    # уже показанных; при равенстве — где лица крупнее и фото резче. Чтобы один человек не кочевал по
    # множеству снимков, фото берём, только если новых людей на нём не меньше, чем уже показанных.
    covered: set[int] = set()
    chosen: list[int] = []
    remaining = {i for i, p in enumerate(photos) if p.faces}

    def people_of(i: int) -> set[int]:
        return {faces[f].person for f in photos[i].faces}

    def gain(i: int) -> tuple[float, int, float, float]:
        ppl = people_of(i)
        new = ppl - covered
        old = len(ppl) - len(new)
        new_area = sum(faces[f].area for f in photos[i].faces if faces[f].person in new)
        return (len(new) - 0.5 * old, len(new), new_area, photos[i].sharpness)

    while remaining:
        eligible = [
            i
            for i in remaining
            if (n := len(people_of(i) - covered)) > 0 and (args.allow_repeats or n >= len(people_of(i)) - n)
        ]
        if not eligible:
            break
        best = max(eligible, key=gain)
        chosen.append(best)
        covered |= people_of(best)
        remaining.discard(best)

    out_sel = out / "selected"
    if out.exists():  # выше проверено, что это прошлый результат отбора, а не чужая папка
        shutil.rmtree(out)
    out_sel.mkdir(parents=True)
    (out / "people").mkdir()

    report = {"total": len(photos), "people": person_count, "selected": [], "dropped": []}
    for rank, i in enumerate(chosen, 1):
        p = photos[i]
        dest = out_sel / f"{rank:04d}{p.path.suffix.lower()}"
        shutil.copy2(p.path, dest)
        report["selected"].append(
            {
                "rank": rank,
                "file": str(p.path.relative_to(args.inp)),
                "saved_as": dest.name,
                "people": sorted({faces[f].person for f in p.faces}),
            }
        )
    chosen_set = set(chosen)
    for i, p in enumerate(photos):
        if i in chosen_set:
            continue
        if not p.faces:
            reason = "лиц не найдено"
        elif people_of(i) - covered:
            reason = "уже показанных людей больше, чем новых"
        else:
            reason = "все люди уже есть на других фото"
        report["dropped"].append(
            {
                "file": str(p.path.relative_to(args.inp)),
                "reason": reason,
                "people": sorted({faces[f].person for f in p.faces}),
            }
        )
    report["dropped"].extend(skipped)
    (args.out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))

    write_people_sheets(args.out / "people", photos, faces, person_count)
    write_overview(args.out, [photos[i] for i in chosen])

    print(
        f"\nФото: {len(photos)}, людей: {person_count}, отобрано: {len(chosen)}, "
        f"без лиц: {sum(1 for p in photos if not p.faces)}, не прочитано: {len(skipped)}"
    )
    return 0


def detect(path: Path, detector, recognizer, idx: int, main_ratio: float) -> tuple[Photo, list[Face]]:
    img = load_rgb(path)
    scale = min(1.0, DETECT_MAX_SIDE / max(img.size))
    small = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale)))) if scale < 1 else img
    bgr = to_bgr(small)
    h, w = bgr.shape[:2]
    detector.setInputSize((w, h))
    _, dets = detector.detect(bgr)

    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    photo = Photo(path=path, size=img.size, sharpness=float(cv2.Laplacian(gray, cv2.CV_64F).var()))
    found: list[Face] = []
    for d in dets if dets is not None else []:
        x, y, fw, fh = (int(v) for v in d[:4])
        if min(fw, fh) < MIN_FACE_PX or x < 0 or y < 0 or x + fw > w or y + fh > h:
            continue
        aligned = recognizer.alignCrop(bgr, d)
        feat = recognizer.feature(aligned).flatten()
        feat = feat / (np.linalg.norm(feat) + 1e-9)
        pad = int(0.25 * max(fw, fh))
        crop = small.crop((max(0, x - pad), max(0, y - pad), min(w, x + fw + pad), min(h, y + fh + pad)))
        found.append(
            Face(
                photo=idx,
                box=(x, y, fw, fh),
                score=float(d[-1]),
                feat=feat,
                area=fw * fh,
                crop=crop.resize((CROP_PX, CROP_PX)),
            )
        )
    if found:  # оставляем только главных людей кадра, толпу на фоне не считаем
        biggest = max(max(f.box[2], f.box[3]) for f in found)
        found = [f for f in found if max(f.box[2], f.box[3]) >= main_ratio * biggest]
    return photo, found


def write_people_sheets(folder: Path, photos: list[Photo], faces: list[Face], person_count: int) -> None:
    """Один лист на 40 человек: строка = человек, в строке до 8 его лиц с разных фото."""
    by_person: dict[int, list[Face]] = {}
    for f in faces:
        by_person.setdefault(f.person, []).append(f)
    size, per_row, rows_per_sheet = 96, 8, 40
    people = sorted(by_person)
    for sheet_no, start in enumerate(range(0, len(people), rows_per_sheet), 1):
        chunk = people[start : start + rows_per_sheet]
        sheet = Image.new("RGB", (60 + per_row * size, len(chunk) * size), "white")
        draw = ImageDraw.Draw(sheet)
        for row, pid in enumerate(chunk):
            draw.text((4, row * size + size // 2 - 6), f"#{pid}", fill="black")
            for col, f in enumerate(by_person[pid][:per_row]):
                sheet.paste(f.crop, (60 + col * size, row * size))
        sheet.save(folder / f"people-{sheet_no:02d}.jpg", quality=80)


def write_overview(folder: Path, chosen: list[Photo]) -> None:
    size, cols, per_sheet = 220, 6, 48
    for sheet_no, start in enumerate(range(0, len(chosen), per_sheet), 1):
        chunk = chosen[start : start + per_sheet]
        rows = (len(chunk) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * size, rows * size), "white")
        draw = ImageDraw.Draw(sheet)
        for k, p in enumerate(chunk):
            thumb = ImageOps.fit(load_rgb(p.path), (size - 4, size - 4))
            x, y = (k % cols) * size, (k // cols) * size
            sheet.paste(thumb, (x + 2, y + 2))
            draw.rectangle((x + 2, y + 2, x + 50, y + 18), fill="black")
            draw.text((x + 5, y + 4), f"{start + k + 1:04d}", fill="white")
        sheet.save(folder / f"sheet-{sheet_no:02d}.jpg", quality=80)


if __name__ == "__main__":
    sys.exit(main())

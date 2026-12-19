#!/usr/bin/env python3
"""
Extracts MCQs from SSC Eduquity (2025/2026+) candidate response-sheet PDFs
(including Adda247 / third-party watermarked PDFs where promo pages have no
`Q.No:` text and each Q/option is stored as its own raw image `xref`).

Key advantages:
  - Reads the RAW embedded `xref` PNGs directly (ZERO red watermark, ZERO borders!)
  - Automatically skips ALL promo / banner / result pages (no `Q.No:` text)
  - Reads the exact vector green rectangle (`fill=(0.0, 0.5, 0.0)`) for the
    100% official answer key (`0=A, 1=B, 2=C, 3=D`)
  - Uses `rapidocr_onnxruntime` (offline ONNX, no Tesseract install needed)

Example:
  python scripts/parse-eduquity-pdf.py \
    papers/inbox/SSC-CGL-Tier-1-Question-Paper-30-Sep-2026-S2-exam.pdf \
    --out papers/inbox/ssc_cgl_tier1_2026-09-30_s2.csv
"""

import argparse
import csv
import io
import os
import re
import sys

import numpy as np
import pymupdf
from PIL import Image, ImageOps
from rapidocr_onnxruntime import RapidOCR

PART_MAP = [
    (("reasoning", "general intelligence"), ("reasoning", "General Intelligence & Reasoning")),
    (("general awareness", "general knowledge", "general science"), ("ga", "General Awareness")),
    (("quantitative", "mathematics", "math"), ("quant", "Quantitative Aptitude")),
    (("english", "comprehension"), ("english", "English Comprehension")),
    (("computer",), ("computer", "Computer Knowledge")),
]


def map_part(raw_name: str):
    low = raw_name.lower()
    for keys, val in PART_MAP:
        if any(k in low for k in keys):
            return val
    slug = re.sub(r"[^a-z0-9]+", "_", low).strip("_") or "general"
    return (slug, raw_name.strip())


def ocr_xref(doc: pymupdf.Document, ocr: RapidOCR, xref: int, cache: dict) -> str:
    if xref in cache:
        return cache[xref]
    raw = doc.extract_image(xref)
    img = Image.open(io.BytesIO(raw["image"])).convert("RGBA")
    # Flatten transparency onto crisp white background
    bg = Image.new("RGBA", img.size, (255, 255, 255, 255))
    bg.alpha_composite(img)
    rgb = bg.convert("RGB")

    # Scale up small images (especially single-digit options like "4", "6", "8")
    w, h = rgb.size
    if h < 22 or w < 30:
        scale = 4
    elif h < 45:
        scale = 3
    else:
        scale = 2
    rgb = rgb.resize((w * scale, h * scale), Image.Resampling.LANCZOS)
    # Add generous white margin so OCR never clips edge glyphs
    pad = max(16, scale * 6)
    padded = ImageOps.expand(rgb, border=pad, fill=(255, 255, 255))
    arr = np.array(padded)

    res, _ = ocr(arr)
    if not res:
        text = ""
    else:
        # Sort detected boxes top-to-bottom, left-to-right within same line
        boxes = []
        for box, txt, _score in res:
            ys = [pt[1] for pt in box]
            xs = [pt[0] for pt in box]
            boxes.append((min(ys), sum(ys) / 4.0, min(xs), txt.strip()))
        # Group into lines by vertical midpoint proximity
        boxes.sort(key=lambda b: (b[1], b[2]))
        lines = []
        cur_line = []
        cur_y = None
        tol = max(14.0, scale * 6.5)
        for _y0, ym, x0, txt in boxes:
            if not txt:
                continue
            if cur_y is None or abs(ym - cur_y) <= tol:
                cur_line.append((x0, txt))
                cur_y = ym if cur_y is None else (cur_y + ym) / 2.0
            else:
                cur_line.sort(key=lambda t: t[0])
                lines.append(" ".join(t[1] for t in cur_line))
                cur_line = [(x0, txt)]
                cur_y = ym
        if cur_line:
            cur_line.sort(key=lambda t: t[0])
            lines.append(" ".join(t[1] for t in cur_line))
        text = " ".join(lines)

    text = re.sub(r"\s+", " ", text).strip()
    cache[xref] = text
    return text


def extract_eduquity_pdf(pdf_path: str):
    doc = pymupdf.open(pdf_path)
    ocr = RapidOCR()
    cache = {}

    cur_sec_id, cur_sec_name = "general", "General"
    cur_q = None
    ordered_q = []

    for pi, page in enumerate(doc):
        events = []
        for b in page.get_text("blocks"):
            txt = b[4].replace("\xa0", " ").strip()
            if not txt:
                continue
            m_part = re.search(r"PART-[A-D]\s*\(([^)]+)\)", txt, re.IGNORECASE)
            if m_part:
                events.append((b[1], "PART", m_part.group(1)))
            for m in re.finditer(r"Q\.No:\s*(\d+)", txt):
                events.append((b[1], "QNO", int(m.group(1))))

        # Promo pages have no PART and no Q.No — skip immediately
        if not any(k in ("PART", "QNO") for _, k, _ in events):
            continue

        for im in page.get_image_info(xrefs=True):
            x0, y0, _x1, y1 = im["bbox"]
            # Clean raw Q & option PNGs all start at x0 ≈ 85.5
            if im["xref"] > 0 and 78.0 <= x0 <= 98.0:
                events.append((y0, "IMG", (im["xref"], im["width"], im["height"], (y0 + y1) / 2.0, pi + 1)))

        for dr in page.get_drawings():
            fill = dr.get("fill")
            r = dr["rect"]
            # Official correct option is a bright green fill box on the left column
            if (
                fill
                and len(fill) == 3
                and fill[1] > fill[0] + 0.15
                and fill[1] > fill[2] + 0.15
                and r.x0 < 80
                and r.y0 > 60
            ):
                events.append((r.y0, "GREEN", ((r.y0 + r.y1) / 2.0, pi + 1)))

        events.sort(key=lambda e: (e[0], 0 if e[1] in ("PART", "QNO") else 1))
        for _y0, kind, payload in events:
            if kind == "PART":
                cur_sec_id, cur_sec_name = map_part(payload)
            elif kind == "QNO":
                cur_q = {
                    "num": payload,
                    "section_id": cur_sec_id,
                    "section_name": cur_sec_name,
                    "imgs": [],
                    "greens": [],
                }
                ordered_q.append(cur_q)
            elif kind == "IMG" and cur_q is not None:
                cur_q["imgs"].append(payload)
            elif kind == "GREEN" and cur_q is not None:
                cur_q["greens"].append(payload)

    clean_rows = []
    flagged_rows = []
    for idx, q in enumerate(ordered_q, start=1):
        imgs = q["imgs"]
        greens = q["greens"]
        reasons = []
        if len(imgs) != 5:
            reasons.append(f"expected_5_images_got_{len(imgs)}")
        if len(greens) != 1:
            reasons.append(f"expected_1_green_got_{len(greens)}")

        # Match green box midpoint to the nearest option image on the same page
        ans_idx = -1
        if len(imgs) >= 5 and len(greens) == 1:
            gy, gpage = greens[0]
            best_dist = 1e9
            for oi in range(4):
                _xref, _w, _h, iy, ipage = imgs[oi + 1]
                if ipage == gpage:
                    d = abs(iy - gy)
                    if d < best_dist:
                        best_dist = d
                        ans_idx = oi
            if ans_idx < 0 or best_dist > 40.0:
                reasons.append(f"green_match_uncertain_{best_dist:.1f}")

        q_text = ocr_xref(doc, ocr, imgs[0][0], cache) if len(imgs) >= 1 else ""
        opts = [ocr_xref(doc, ocr, imgs[i + 1][0], cache) if len(imgs) > i + 1 else "" for i in range(4)]

        if len(q_text) < 5:
            reasons.append("short_or_empty_question")
        if any(not o for o in opts):
            reasons.append("empty_option")
        if len({o.lower().strip() for o in opts if o}) < 4:
            reasons.append("duplicate_ocr_option")
        if re.search(r"\b(figure|mirror image|paper fold|embedded figure|venn diagram|water image|next figure|dice shown)\b", q_text, re.IGNORECASE):
            reasons.append("possible_diagram_question")

        row = {
            "section_id": q["section_id"],
            "section_name": q["section_name"],
            "question": q_text,
            "option_a": opts[0],
            "option_b": opts[1],
            "option_c": opts[2],
            "option_d": opts[3],
            "answer": "ABCD"[ans_idx] if ans_idx in (0, 1, 2, 3) else "",
            "explain": "",
            "passage": "",
            "passage_group": "",
        }
        if reasons:
            row["q_num"] = q["num"]
            row["reason"] = ";".join(reasons)
            flagged_rows.append(row)
        else:
            clean_rows.append(row)

        if idx % 20 == 0 or idx == len(ordered_q):
            print(f"  OCR progress: {idx}/{len(ordered_q)} questions...", flush=True)

    return clean_rows, flagged_rows


def write_csv(path: str, rows, fieldnames):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description="OCR extract MCQs from SSC Eduquity response-sheet PDFs.")
    parser.add_argument("pdf", help="Path to the PDF file.")
    parser.add_argument("--out", help="Output CSV path.")
    args = parser.parse_args()

    if not os.path.exists(args.pdf):
        sys.exit(f"File not found: {args.pdf}")

    out_csv = args.out or (os.path.splitext(args.pdf)[0] + ".csv")
    print(f"Extracting {args.pdf} ...")
    clean, flagged = extract_eduquity_pdf(args.pdf)

    base_fields = [
        "section_id",
        "section_name",
        "question",
        "option_a",
        "option_b",
        "option_c",
        "option_d",
        "answer",
        "explain",
        "passage",
        "passage_group",
    ]
    write_csv(out_csv, clean, base_fields)
    print(f"Clean rows: {len(clean)} -> {out_csv}")
    if flagged:
        flag_csv = os.path.splitext(out_csv)[0] + "_flagged.csv"
        write_csv(flag_csv, flagged, ["q_num", "reason"] + base_fields)
        print(f"Flagged rows: {len(flagged)} -> {flag_csv}")


if __name__ == "__main__":
    main()

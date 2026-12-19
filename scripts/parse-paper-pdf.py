#!/usr/bin/env python3
"""
Extracts MCQs from official SSC / RRB DigiALM response-sheet PDFs into a draft
CSV ready for `scripts/build-paper-pack.py`.

Never guesses missing options or answers: incomplete / diagram-based rows are
written to `<out>_flagged.csv` for quick manual review before packing.

Requires one PDF text extractor:
  pip install pdfplumber   (recommended)
  # or: pip install pypdf

Example:
  python scripts/parse-paper-pdf.py papers/inbox/cgl_2025_09_12_s1.pdf \
    --out papers/inbox/cgl_2025_09_12_s1.csv

Then verify flagged rows (if any) and run:
  python scripts/build-paper-pack.py \
    --input papers/inbox/cgl_2025_09_12_s1.csv \
    --exam ssc_cgl --stage tier1 --date 2025-09-12 --shift "Shift 1"
"""

import argparse
import csv
import os
import re
import sys

SECTION_MAP = [
    (("english", "comprehension"), ("english", "English Comprehension")),
    (("general intelligence", "reasoning"), ("reasoning", "General Intelligence & Reasoning")),
    (("quantitative", "mathematics", "math"), ("quant", "Quantitative Aptitude")),
    (("general awareness", "general knowledge", "general science"), ("ga", "General Awareness")),
    (("computer",), ("computer", "Computer Knowledge")),
]

SECTION_RE = re.compile(r"^\s*Section\s*[:\-]\s*(.+?)\s*$", re.IGNORECASE)
QUESTION_START_RE = re.compile(r"^\s*Q\.\s*(\d+)\s*(.*)$")
OPTION_RE = re.compile(r"^\s*(?:[✔✓✗✘×*]\s*)?([1-4A-D])[\.\)]\s*(.+?)\s*$")
CHOSEN_STOP_RE = re.compile(
    r"^\s*(?:Question\s+ID|Option\s+\d+\s+ID|Status\s*:|Chosen\s+Option|Given\s+Answer)",
    re.IGNORECASE,
)
ANS_HINT_RE = re.compile(
    r"(?:Correct\s+(?:Answer|Option)|Answer\s*[:\-])\s*([1-4A-D])\b",
    re.IGNORECASE,
)
TICK_PREFIX_RE = re.compile(r"^\s*[✔✓]")


def map_section(raw_name: str):
    low = raw_name.lower()
    for keys, val in SECTION_MAP:
        if any(k in low for k in keys):
            return val
    slug = re.sub(r"[^a-z0-9]+", "_", low).strip("_") or "general"
    return (slug, raw_name.strip())


def extract_pdf_text(pdf_path: str) -> str:
    try:
        import pdfplumber  # type: ignore

        chunks = []
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                txt = page.extract_text() or ""
                if txt.strip():
                    chunks.append(txt)
        return "\n".join(chunks)
    except ImportError:
        pass

    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(pdf_path)
        return "\n".join((p.extract_text() or "") for p in reader.pages)
    except ImportError:
        sys.exit(
            "No PDF library found. Install one first:\n"
            "  pip install pdfplumber\n"
            "or:\n"
            "  pip install pypdf"
        )


def parse_questions_from_text(text: str):
    """Returns (clean_rows, flagged_rows) parsed from SSC/RRB response-sheet text."""
    lines = [ln.rstrip() for ln in text.splitlines()]
    cur_sec_id, cur_sec_name = "general", "General"

    blocks = []
    cur = None

    def flush():
        if cur is not None:
            blocks.append(cur)

    for raw in lines:
        line = raw.strip()
        if not line:
            continue

        sm = SECTION_RE.match(line)
        if sm:
            flush()
            cur = None
            cur_sec_id, cur_sec_name = map_section(sm.group(1))
            continue

        qm = QUESTION_START_RE.match(line)
        if qm:
            flush()
            cur = {
                "num": qm.group(1),
                "section_id": cur_sec_id,
                "section_name": cur_sec_name,
                "q_lines": [qm.group(2).strip()] if qm.group(2).strip() else [],
                "options": {},
                "answer": None,
                "in_options": False,
                "last_opt_idx": None,
                "stopped": False,
            }
            continue

        if cur is None:
            continue

        ah = ANS_HINT_RE.search(line)
        if ah:
            tok = ah.group(1).upper()
            cur["answer"] = "ABCD".index(tok) if tok in "ABCD" else int(tok) - 1
            cur["stopped"] = True
            continue

        if CHOSEN_STOP_RE.match(line):
            cur["stopped"] = True
            continue

        if cur["stopped"]:
            continue

        om = OPTION_RE.match(line)
        if om and (cur["in_options"] or cur["q_lines"]):
            label = om.group(1).upper()
            opt_idx = "ABCD".index(label) if label in "ABCD" else int(label) - 1
            if opt_idx not in cur["options"]:
                cur["in_options"] = True
                cur["last_opt_idx"] = opt_idx
                opt_text = re.sub(r"\s*[✔✓]\s*$", "", om.group(2)).strip()
                cur["options"][opt_idx] = opt_text
                if TICK_PREFIX_RE.match(line) or om.group(2).rstrip().endswith(("✔", "✓")):
                    cur["answer"] = opt_idx
                continue

        if not cur["in_options"]:
            cur["q_lines"].append(line)
        elif cur["last_opt_idx"] is not None:
            cur["options"][cur["last_opt_idx"]] += " " + line

    flush()

    clean_rows = []
    flagged_rows = []
    for b in blocks:
        q_text = re.sub(r"\s+", " ", " ".join(b["q_lines"])).strip()
        opts = [re.sub(r"\s+", " ", b["options"].get(i, "")).strip() for i in range(4)]
        ans = b["answer"]

        reasons = []
        if len(q_text) < 5:
            reasons.append("short_or_empty_question")
        if any(not o for o in opts):
            reasons.append("missing_option")
        if ans not in (0, 1, 2, 3):
            reasons.append("answer_not_detected")
        if re.search(r"\b(figure|diagram|image|chart|shown below|given below)\b", q_text, re.IGNORECASE):
            reasons.append("possible_image_question")

        row = {
            "section_id": b["section_id"],
            "section_name": b["section_name"],
            "question": q_text,
            "option_a": opts[0],
            "option_b": opts[1],
            "option_c": opts[2],
            "option_d": opts[3],
            "answer": "ABCD"[ans] if ans in (0, 1, 2, 3) else "",
            "explain": "",
            "passage": "",
            "passage_group": "",
        }
        if reasons:
            row["q_num"] = b["num"]
            row["reason"] = ";".join(reasons)
            flagged_rows.append(row)
        else:
            clean_rows.append(row)

    return clean_rows, flagged_rows


def write_csv(path: str, rows, fieldnames):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(rows)


def self_test():
    sample = """
Section : General Awareness
Q.1 Which river is known as the Dakshin Ganga?
1. Yamuna
✔ 2. Godavari
3. Narmada
4. Tapi
Question ID : 123456
Status : Answered
Chosen Option : 2

Q.2 Look at the figure given below and find the mirror image.
1. Option A
2. Option B
3. Option C
4. Option D
Answer: B

Section : Quantitative Aptitude
Q.3 What is 25% of 400?
A) 80
B) 90
C) 100
D) 120
Correct Answer: C
"""
    clean, flagged = parse_questions_from_text(sample)
    assert len(clean) == 2, f"expected 2 clean rows, got {len(clean)}: {clean}"
    assert clean[0]["section_id"] == "ga" and clean[0]["answer"] == "B"
    assert clean[1]["section_id"] == "quant" and clean[1]["answer"] == "C"
    assert len(flagged) == 1 and "possible_image_question" in flagged[0]["reason"]
    print("Self-test passed (2 clean, 1 image-flagged).")


def main():
    parser = argparse.ArgumentParser(description="Extract draft CSV from SSC/RRB response-sheet PDF.")
    parser.add_argument("pdf", nargs="?", help="Path to the official PDF.")
    parser.add_argument("--out", help="Output CSV path.")
    parser.add_argument("--self-test", action="store_true", help="Run built-in parser check.")
    args = parser.parse_args()

    if args.self_test:
        self_test()
        return

    if not args.pdf:
        parser.error("Provide a PDF path or run --self-test.")
    if not os.path.exists(args.pdf):
        sys.exit(f"File not found: {args.pdf}")

    out_csv = args.out or (os.path.splitext(args.pdf)[0] + ".csv")
    text = extract_pdf_text(args.pdf)
    clean, flagged = parse_questions_from_text(text)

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
    print(f"Wrote {len(clean)} clean row(s) -> {out_csv}")

    if flagged:
        flag_csv = os.path.splitext(out_csv)[0] + "_flagged.csv"
        write_csv(flag_csv, flagged, ["q_num", "reason"] + base_fields)
        print(f"Flagged {len(flagged)} row(s) for review -> {flag_csv}")


if __name__ == "__main__":
    main()

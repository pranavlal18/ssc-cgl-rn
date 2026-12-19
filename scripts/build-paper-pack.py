#!/usr/bin/env python3
"""
Validates and packages an official finished exam paper (CSV or JSON) into
`papers/<id>.json` and regenerates `papers/index.json` sorted newest-first.

Read-only safety:
  - Opens `assets/data/sscmock.db` STRICTLY read-only (`mode=ro`) to build the
    SHA-256 fingerprint baseline so NO existing question is ever modified.
  - Checks every incoming row against:
      1. existing DB fingerprints (read-only)
      2. all previously published `papers/*.json`
      3. earlier rows inside the same incoming paper
  - Duplicate rows are skipped and logged to `skipped_duplicates.csv`.

Supported exams: ssc_cgl, ssc_chsl, rrb_ntpc
Supported stages: tier1, tier2, cbt1, cbt2_level6

Example:
  python scripts/build-paper-pack.py \\
    --input papers/inbox/ssc_cgl_2025-09-12_s1.csv \\
    --exam ssc_cgl --stage tier1 --date 2025-09-12 --shift "Shift 1"
"""

import argparse
import csv
import hashlib
import json
import os
import re
import sqlite3
import sys
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAPERS_DIR = os.path.join(ROOT, "papers")
INDEX_PATH = os.path.join(PAPERS_DIR, "index.json")
DB_PATH = os.path.join(ROOT, "assets", "data", "sscmock.db")
BASELINE_PATH = os.path.join(PAPERS_DIR, ".baseline.sha256")

VALID_EXAMS = {
    "ssc_cgl": ("SSC CGL", "ssc"),
    "ssc_chsl": ("SSC CHSL", "ssc"),
    "rrb_ntpc": ("RRB NTPC", "railway"),
}

STAGE_DEFAULTS = {
    "tier1": ("Tier-I", 3600, 2.0, -0.5),
    "tier2": ("Tier-II", 7200, 3.0, -1.0),
    "cbt1": ("CBT-1", 5400, 1.0, -0.33),
    "cbt2_level6": ("CBT-2 (Level-6 · Station Master)", 5400, 1.0, -0.33),
}


def norm_text(s) -> str:
    if s is None:
        return ""
    s = str(s).replace("**", "")
    s = re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()
    return s


def fingerprint(q_text: str, options, answer_idx: int, passage=None) -> str:
    opts = [str(o or "") for o in options]
    correct_text = opts[answer_idx] if 0 <= answer_idx < len(opts) else ""
    parts = [
        norm_text(passage),
        norm_text(q_text),
        "|".join(sorted(norm_text(o) for o in opts)),
        norm_text(correct_text),
    ]
    return hashlib.sha256("||".join(parts).encode("utf-8")).hexdigest()


def is_valid_iso_date(value: str) -> bool:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value or ""):
        return False
    try:
        datetime.strptime(value, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def format_display_date(iso: str) -> str:
    return datetime.strptime(iso, "%Y-%m-%d").strftime("%d %b %Y")


def parse_answer(raw) -> int:
    s = str(raw if raw is not None else "").strip().upper()
    if s in ("A", "B", "C", "D"):
        return "ABCD".index(s)
    if s in ("0", "1", "2", "3"):
        return int(s)
    return -1


def load_baseline_hashes() -> set:
    hashes = set()
    if os.path.exists(BASELINE_PATH):
        with open(BASELINE_PATH, "r", encoding="utf-8") as f:
            for line in f:
                h = line.strip()
                if len(h) == 64:
                    hashes.add(h)
        return hashes

    if not os.path.exists(DB_PATH):
        return hashes

    # Strictly read-only SQLite connection — never modifies sscmock.db
    uri = f"file:{DB_PATH.replace(os.sep, '/')}?mode=ro"
    conn = sqlite3.connect(uri, uri=True)
    cur = conn.cursor()
    for table in ("bank_questions", "aptitude_questions", "pyq_questions"):
        for q, opts_json, ans, passage in cur.execute(
            f"SELECT q, options_json, answer, passage FROM {table}"
        ):
            try:
                opts = json.loads(opts_json) if opts_json else []
            except json.JSONDecodeError:
                opts = []
            hashes.add(fingerprint(q, opts, int(ans or 0), passage))
    conn.close()
    return hashes


def load_existing_pack_hashes(exclude_id: str) -> set:
    hashes = set()
    if not os.path.isdir(PAPERS_DIR):
        return hashes
    for fname in os.listdir(PAPERS_DIR):
        if not fname.endswith(".json") or fname == "index.json":
            continue
        pid = fname[:-5]
        if pid == exclude_id:
            continue
        path = os.path.join(PAPERS_DIR, fname)
        try:
            with open(path, "r", encoding="utf-8") as f:
                pack = json.load(f)
        except Exception:
            continue
        for sec in pack.get("sections", []):
            for q in sec.get("questions", []):
                hashes.add(fingerprint(q.get("q", ""), q.get("options", []), int(q.get("answer", 0)), q.get("passage")))
    return hashes


def load_rows_from_csv(path: str):
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def load_rows_from_json(path: str):
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict) and isinstance(data.get("sections"), list):
        rows = []
        for sec in data["sections"]:
            sid = sec.get("id", "general")
            sname = sec.get("name", sid)
            for q in sec.get("questions", []):
                opts = q.get("options", [])
                rows.append({
                    "section_id": sid,
                    "section_name": sname,
                    "question": q.get("q", ""),
                    "option_a": opts[0] if len(opts) > 0 else "",
                    "option_b": opts[1] if len(opts) > 1 else "",
                    "option_c": opts[2] if len(opts) > 2 else "",
                    "option_d": opts[3] if len(opts) > 3 else "",
                    "answer": q.get("answer", ""),
                    "explain": q.get("explain", ""),
                    "passage": q.get("passage") or "",
                    "passage_group": q.get("passageGroup") or "",
                })
        return rows
    if isinstance(data, list):
        return data
    raise ValueError("JSON input must be either a list of row objects or an object with 'sections'.")


def rebuild_index():
    os.makedirs(PAPERS_DIR, exist_ok=True)
    entries = []
    for fname in sorted(os.listdir(PAPERS_DIR)):
        if not fname.endswith(".json") or fname == "index.json":
            continue
        fpath = os.path.join(PAPERS_DIR, fname)
        with open(fpath, "rb") as bf:
            raw_bytes = bf.read()
        pack = json.loads(raw_bytes.decode("utf-8"))
        sections = pack.get("sections", [])
        q_count = sum(len(s.get("questions", [])) for s in sections)
        entries.append({
            "id": pack["id"],
            "examId": pack["examId"],
            "examCategory": pack["examCategory"],
            "stage": pack.get("stage", ""),
            "examDate": pack["examDate"],
            "shift": pack.get("shift", ""),
            "title": pack["title"],
            "durationSec": pack["durationSec"],
            "correctMark": pack["correctMark"],
            "wrongMark": pack["wrongMark"],
            "questionCount": q_count,
            "sectionCount": len(sections),
            "sizeBytes": len(raw_bytes),
            "sha256": hashlib.sha256(raw_bytes).hexdigest(),
            "url": f"papers/{fname}",
        })

    # Sort strictly newest examDate first, then shift descending, then id
    entries.sort(key=lambda e: (e["examDate"], e["shift"], e["id"]), reverse=True)
    manifest = {
        "schemaVersion": 1,
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "papers": entries,
    }
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"Updated {INDEX_PATH} with {len(entries)} paper(s).")


def export_baseline():
    os.makedirs(PAPERS_DIR, exist_ok=True)
    hashes = sorted(load_baseline_hashes())
    with open(BASELINE_PATH, "w", encoding="utf-8") as f:
        for h in hashes:
            f.write(h + "\n")
    print(f"Exported {len(hashes)} unique read-only fingerprints to {BASELINE_PATH}.")


def main():
    parser = argparse.ArgumentParser(description="Build deduped official exam paper pack.")
    parser.add_argument("--rebuild-index", action="store_true", help="Only regenerate papers/index.json.")
    parser.add_argument("--export-baseline", action="store_true", help="Export read-only SHA-256 baseline.")
    parser.add_argument("--input", help="Path to CSV or JSON file with official paper questions.")
    parser.add_argument("--exam", choices=sorted(VALID_EXAMS.keys()), help="Target exam ID.")
    parser.add_argument("--stage", choices=sorted(STAGE_DEFAULTS.keys()), help="Exam stage.")
    parser.add_argument("--date", help="Exam date in YYYY-MM-DD format.")
    parser.add_argument("--shift", default="Shift 1", help="Shift label (e.g. 'Shift 1').")
    parser.add_argument("--duration", type=int, help="Override duration in seconds.")
    parser.add_argument("--correct-mark", type=float, help="Override positive mark.")
    parser.add_argument("--wrong-mark", type=float, help="Override negative mark (negative float).")
    parser.add_argument("--id", dest="pack_id", help="Optional custom pack ID.")
    parser.add_argument("--skip-db-check", action="store_true", help="Skip baseline DB duplicate check (not recommended).")
    args = parser.parse_args()

    if args.export_baseline:
        export_baseline()
        return
    if args.rebuild_index:
        rebuild_index()
        return

    if not args.input or not args.exam or not args.stage or not args.date:
        parser.error("--input, --exam, --stage, and --date are required unless using --rebuild-index or --export-baseline.")
    if not is_valid_iso_date(args.date):
        sys.exit(f"Invalid --date '{args.date}'. Expected YYYY-MM-DD.")

    exam_name, exam_category = VALID_EXAMS[args.exam]
    stage_label, def_dur, def_cm, def_wm = STAGE_DEFAULTS[args.stage]
    shift_slug = re.sub(r"[^a-z0-9]+", "", args.shift.lower()) or "s1"
    pack_id = args.pack_id or f"{args.exam}_{args.stage}_{args.date}_{shift_slug}"

    rows = load_rows_from_csv(args.input) if args.input.lower().endswith(".csv") else load_rows_from_json(args.input)

    seen = set()
    if not args.skip_db_check:
        seen |= load_baseline_hashes()
    seen |= load_existing_pack_hashes(pack_id)

    sections_map = {}
    sections_order = []
    skipped = []
    invalid = []
    added = 0

    for i, row in enumerate(rows, start=1):
        sid = str(row.get("section_id") or "general").strip().lower()
        sname = str(row.get("section_name") or sid.title()).strip()
        q_text = str(row.get("question") or "").replace("**", "").strip()
        opts = [
            str(row.get("option_a") or "").replace("**", "").strip(),
            str(row.get("option_b") or "").replace("**", "").strip(),
            str(row.get("option_c") or "").replace("**", "").strip(),
            str(row.get("option_d") or "").replace("**", "").strip(),
        ]
        ans = parse_answer(row.get("answer"))
        explain = str(row.get("explain") or "").replace("**", "").strip()
        passage = str(row.get("passage") or "").strip() or None
        pgroup = str(row.get("passage_group") or "").strip() or None

        if len(q_text) < 5 or any(not o for o in opts) or len({norm_text(o) for o in opts}) < 4 or ans < 0:
            invalid.append((i, q_text[:80], "missing/invalid question, options, or answer"))
            continue

        fp = fingerprint(q_text, opts, ans, passage)
        if fp in seen:
            skipped.append((i, fp[:12], q_text[:100]))
            continue
        seen.add(fp)

        if sid not in sections_map:
            sections_map[sid] = {"id": sid, "name": sname, "questions": []}
            sections_order.append(sid)

        item = {"q": q_text, "options": opts, "answer": ans, "explain": explain}
        if passage:
            item["passage"] = passage
        if pgroup:
            item["passageGroup"] = pgroup
        sections_map[sid]["questions"].append(item)
        added += 1

    if skipped:
        log_path = os.path.join(PAPERS_DIR, "inbox", f"{pack_id}_skipped_duplicates.csv")
        os.makedirs(os.path.dirname(log_path), exist_ok=True)
        with open(log_path, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow(["row", "sha256_prefix", "question"])
            w.writerows(skipped)
        print(f"Skipped {len(skipped)} duplicate(s) -> {log_path}")

    if invalid:
        print(f"Rejected {len(invalid)} invalid row(s):")
        for r in invalid[:10]:
            print(f"  Row {r[0]}: {r[2]} ({r[1]!r})")

    if added == 0:
        sys.exit("No unique valid questions found; pack not written.")

    pack = {
        "id": pack_id,
        "examId": args.exam,
        "examCategory": exam_category,
        "stage": args.stage,
        "examDate": args.date,
        "shift": args.shift,
        "title": f"{exam_name} {stage_label} · {format_display_date(args.date)} · {args.shift}",
        "durationSec": args.duration if args.duration is not None else def_dur,
        "correctMark": args.correct_mark if args.correct_mark is not None else def_cm,
        "wrongMark": args.wrong_mark if args.wrong_mark is not None else def_wm,
        "sections": [sections_map[sid] for sid in sections_order],
    }

    os.makedirs(PAPERS_DIR, exist_ok=True)
    out_path = os.path.join(PAPERS_DIR, f"{pack_id}.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, indent=2)
    print(f"Wrote {out_path} ({added} unique question(s)).")
    rebuild_index()


if __name__ == "__main__":
    main()

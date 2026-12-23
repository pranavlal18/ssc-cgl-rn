#!/usr/bin/env python3
"""Release-scoped content identity pipeline for SSC Mock.

Two commands:
  bootstrap --db <released db>  Assign immutable IDs to the exact rows of a
                                released database and freeze a baseline.
  link [--check]                Attach baseline IDs to canonical JSON records
                                by exact scope + full-record equality only.

Identity is never derived from content. Content hashes are used solely to
prove that a canonical JSON record is exactly the row that received the ID.
Positional order, fuzzy matching and tie-breaking are deliberately absent:
missing, duplicate or ambiguous links fail the whole run.
"""

import argparse
import hashlib
import json
import os
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "assets", "data")
RELEASE_DIR = os.path.join(ROOT, "scripts", "released-content")
BASELINE_PATH = os.path.join(RELEASE_DIR, "v2_baseline.json")
LINEAGE_PATH = os.path.join(RELEASE_DIR, "current_lineage.json")
CONTENT_RELEASE = "2026.12.1"


def canonical(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def norm_db_bank(row):
    options = json.loads(row[4]) if row[4] else []
    opts = [str(options[i] if i < len(options) and options[i] is not None else "") for i in range(4)]
    ans = row[5] if row[5] in (0, 1, 2, 3) else 0
    passage = row[6] if isinstance(row[6], str) else None
    pgroup = row[7] if isinstance(row[7], str) else None
    return [str(row[3] or ""), opts, ans, str(row[8] or ""), passage, pgroup]


def norm_db_oneliner(row):
    return [str(row[0] or ""), str(row[1] or "")]


def norm_json_question(raw):
    if not isinstance(raw, list):
        return ["", ["", "", "", ""], 0, "", None, None]
    q = raw[0] if len(raw) > 0 and isinstance(raw[0], str) else str(raw[0] if len(raw) > 0 and raw[0] is not None else "")
    opts_raw = raw[1] if len(raw) > 1 and isinstance(raw[1], list) else []
    opts = [str(opts_raw[i] if i < len(opts_raw) and opts_raw[i] is not None else "") for i in range(4)]
    ans_raw = raw[2] if len(raw) > 2 else 0
    ans = ans_raw if ans_raw in (0, 1, 2, 3) else 0
    exp = raw[3] if len(raw) > 3 and isinstance(raw[3], str) else ""
    passage = raw[4] if len(raw) > 4 else None
    if passage is not None and not isinstance(passage, str):
        passage = str(passage)
    pgroup = raw[5] if len(raw) > 5 else None
    if pgroup is not None and not isinstance(pgroup, str):
        pgroup = str(pgroup)
    return [q, opts, ans, exp, passage, pgroup]


def record_hash(normalized):
    return sha256_text(canonical(normalized))


def bootstrap(db_path, out_path):
    if not os.path.isfile(db_path):
        raise SystemExit(f"Database not found: {db_path}")
    db_hash = sha256_file(db_path)
    size = os.path.getsize(db_path)
    con = sqlite3.connect(db_path)
    try:
        meta = dict(con.execute("SELECT key, value FROM meta").fetchall())
        bank_rows = con.execute(
            """SELECT c.topic_id, c.id, q.q_idx, q.q, q.options_json, q.answer,
                      q.passage, q.passage_group, q.explain
               FROM bank_questions q
               JOIN bank_chapters c ON c.rowid = q.chapter_pk
               ORDER BY c.topic_id, c.id, q.q_idx"""
        ).fetchall()
        # Order by the database's catalogue order, not alphabetical topic/chapter
        # names, so baseline IDs follow the released content structure.
        bank_rows = con.execute(
            """SELECT t.idx, t.key, c.idx, c.id, q.q_idx, q.q, q.options_json,
                      q.answer, q.explain, q.passage, q.passage_group
               FROM bank_questions q
               JOIN bank_chapters c ON c.rowid = q.chapter_pk
               JOIN bank_topics t ON t.id = c.topic_id
               ORDER BY t.idx, c.idx, q.q_idx"""
        ).fetchall()
        ol_rows = con.execute(
            """SELECT s.idx, s.id, c.idx, c.id, i.item_idx, i.q, i.a
               FROM oneliner_items i
               JOIN oneliner_chapters c ON c.pk = i.chapter_pk
               JOIN oneliner_subjects s ON s.id = c.subject_id
               ORDER BY s.idx, c.idx, i.item_idx"""
        ).fetchall()
    finally:
        con.close()

    bank = []
    seen_bank_ids = set()
    for idx, (t_idx, topic_key, c_idx, chapter_id, q_idx, q, opts_json, ans, exp, passage, pgroup) in enumerate(bank_rows, 1):
        normalized = norm_db_bank((None, None, None, q, opts_json, ans, passage, pgroup, exp))
        stable_id = f"bq_{idx:06d}"
        legacy_qid = f"{topic_key}|{chapter_id}|{q_idx}"
        if stable_id in seen_bank_ids:
            raise SystemExit(f"Duplicate stable id {stable_id}")
        seen_bank_ids.add(stable_id)
        bank.append([legacy_qid, stable_id, record_hash(normalized)])

    oneliner = []
    for idx, (s_idx, subject_id, c_idx, chapter_id, item_idx, q, a) in enumerate(ol_rows, 1):
        normalized = norm_db_oneliner((q, a))
        stable_id = f"ol_{idx:06d}"
        legacy_qid = f"ol:{subject_id}|{chapter_id}|{item_idx}"
        oneliner.append([legacy_qid, stable_id, record_hash(normalized)])

    baseline = {
        "schema": 1,
        "contentRelease": CONTENT_RELEASE,
        "artifact": {
            "name": os.path.basename(db_path),
            "bytes": size,
            "sha256": db_hash,
            "meta": meta,
        },
        "bank": bank,
        "oneliner": oneliner,
        "retired": [],
    }
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp = out_path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        json.dump(baseline, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, out_path)
    print(f"Froze baseline {out_path}: bank={len(bank)} oneliner={len(oneliner)} artifact_sha256={db_hash}")


def load_baseline(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def build_index(rows, kind):
    index = {}
    for legacy_qid, stable_id, content_hash in rows:
        scope = legacy_qid.rsplit("|", 1)[0] if kind == "bank" else legacy_qid.split(":", 1)[1].rsplit("|", 1)[0]
        key = (scope, content_hash)
        index.setdefault(key, []).append((legacy_qid, stable_id))
    return index


def link(check_only=False, baseline_path=BASELINE_PATH):
    baseline = load_baseline(baseline_path)
    bank_index = build_index(baseline["bank"], "bank")
    ol_index = build_index(baseline["oneliner"], "oneliner")
    used_bank = set()
    used_ol = set()
    errors = []

    bank_path = os.path.join(DATA_DIR, "bank.json")
    with open(bank_path, "r", encoding="utf-8") as f:
        bank = json.load(f)
    bank_changed = False
    for t_idx, topic in enumerate(bank.get("topics") or []):
        topic_key = topic.get("key") or topic.get("id") or f"topic_{t_idx}"
        for c_idx, ch in enumerate(topic.get("chapters") or []):
            chapter_id = f"ch_{c_idx + 1}"
            scope = f"{topic_key}|{chapter_id}"
            raw_qs = ch.get("qs") if ch.get("qs") is not None else (ch.get("questions") or [])
            for q_idx, raw in enumerate(raw_qs):
                normalized = norm_json_question(raw)
                h = record_hash(normalized)
                candidates = bank_index.get((scope, h), [])
                existing_id = raw[6] if isinstance(raw, list) and len(raw) > 6 else None
                if len(candidates) == 0:
                    errors.append(f"unresolved bank {scope}|{q_idx} hash={h[:12]}")
                    continue
                if len(candidates) > 1:
                    errors.append(f"ambiguous bank {scope}|{q_idx} candidates={[c[1] for c in candidates]}")
                    continue
                legacy_qid, stable_id = candidates[0]
                if stable_id in used_bank:
                    errors.append(f"duplicate link bank {legacy_qid} -> {stable_id}")
                    continue
                used_bank.add(stable_id)
                if existing_id is not None and existing_id != stable_id:
                    errors.append(f"id mismatch bank {legacy_qid}: file has {existing_id}, baseline says {stable_id}")
                    continue
                if not check_only and existing_id != stable_id:
                    raw.append(stable_id)
                    bank_changed = True

    ol_path = os.path.join(DATA_DIR, "oneliners.json")
    with open(ol_path, "r", encoding="utf-8") as f:
        ol = json.load(f)
    ol_changed = False
    for s_idx, sub in enumerate(ol.get("subjects") or []):
        subject_id = sub.get("id")
        for c_idx, ch in enumerate(sub.get("chapters") or []):
            chapter_id = ch.get("id")
            scope = f"{subject_id}|{chapter_id}"
            for item_idx, pair in enumerate(ch.get("items") or []):
                if not isinstance(pair, list) or len(pair) < 2:
                    errors.append(f"malformed oneliner {scope}|{item_idx}")
                    continue
                normalized = norm_db_oneliner((pair[0], pair[1]))
                h = record_hash(normalized)
                candidates = ol_index.get((scope, h), [])
                existing_id = pair[2] if len(pair) > 2 else None
                if len(candidates) == 0:
                    errors.append(f"unresolved oneliner {scope}|{item_idx} hash={h[:12]}")
                    continue
                if len(candidates) > 1:
                    errors.append(f"ambiguous oneliner {scope}|{item_idx} candidates={[c[1] for c in candidates]}")
                    continue
                legacy_qid, stable_id = candidates[0]
                if stable_id in used_ol:
                    errors.append(f"duplicate link oneliner {legacy_qid} -> {stable_id}")
                    continue
                used_ol.add(stable_id)
                if existing_id is not None and existing_id != stable_id:
                    errors.append(f"id mismatch oneliner {legacy_qid}: file has {existing_id}, baseline says {stable_id}")
                    continue
                if not check_only and existing_id != stable_id:
                    pair.append(stable_id)
                    ol_changed = True

    for legacy_qid, stable_id, _ in baseline["bank"]:
        if stable_id not in used_bank:
            retired = any(r.get("stableId") == stable_id for r in baseline.get("retired", []))
            if not retired:
                errors.append(f"unlinked baseline bank row {legacy_qid} -> {stable_id}")
    for legacy_qid, stable_id, _ in baseline["oneliner"]:
        if stable_id not in used_ol:
            retired = any(r.get("stableId") == stable_id for r in baseline.get("retired", []))
            if not retired:
                errors.append(f"unlinked baseline oneliner row {legacy_qid} -> {stable_id}")

    if errors:
        for e in errors[:40]:
            print("ERROR:", e, file=sys.stderr)
        raise SystemExit(f"Identity link failed with {len(errors)} error(s); no files written.")

    if not check_only:
        for path, data, changed in ((bank_path, bank, bank_changed), (ol_path, ol, ol_changed)):
            if changed:
                tmp = path + ".tmp"
                with open(tmp, "w", encoding="utf-8", newline="\n") as f:
                    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
                os.replace(tmp, path)

    lineage = {
        "schema": 1,
        "contentRelease": baseline["contentRelease"],
        "baselineSha256": sha256_file(baseline_path),
        "artifact": baseline["artifact"],
        "counts": {
            "bank": len(used_bank),
            "oneliner": len(used_ol),
            "unresolved": 0,
            "ambiguous": 0,
        },
        "bankJsonSha256": sha256_file(bank_path),
        "onelinerJsonSha256": sha256_file(ol_path),
    }
    if not check_only:
        os.makedirs(os.path.dirname(LINEAGE_PATH), exist_ok=True)
        tmp = LINEAGE_PATH + ".tmp"
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            json.dump(lineage, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp, LINEAGE_PATH)
    print(f"Linked bank={len(used_bank)} oneliner={len(used_ol)} check_only={check_only}")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("bootstrap")
    b.add_argument("--db", required=True)
    b.add_argument("--out", default=BASELINE_PATH)
    l = sub.add_parser("link")
    l.add_argument("--check", action="store_true")
    l.add_argument("--baseline", default=BASELINE_PATH)
    args = ap.parse_args()
    if args.cmd == "bootstrap":
        bootstrap(args.db, args.out)
    else:
        link(check_only=args.check, baseline_path=args.baseline)


if __name__ == "__main__":
    main()

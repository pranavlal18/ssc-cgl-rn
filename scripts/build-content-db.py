#!/usr/bin/env python3
"""
Builds assets/data/sscmock.db from the four large offline JSON banks
(bank.json, aptitude.json, oneliners.json, pyq.json) so Metro/Hermes
does not compile 51+ MB of JSON into the JS bytecode bundle.
"""

import hashlib
import json
import os
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "assets", "data")
OUT_DB = os.path.join(DATA_DIR, "sscmock.db")
TMP_DB = OUT_DB + ".tmp"
MANIFEST_PATH = os.path.join(DATA_DIR, "sscmock.manifest.json")
BASELINE_PATH = os.path.join(ROOT, "scripts", "released-content", "v2_baseline.json")
SCHEMA_VERSION = "3"
CONTENT_RELEASE = "2026.12.1"


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def validate_and_manifest(db_path):
    con = sqlite3.connect(db_path)
    try:
        quick = con.execute("PRAGMA quick_check").fetchone()[0]
        if quick != "ok":
            raise SystemExit(f"quick_check failed: {quick}")
        fk = con.execute("PRAGMA foreign_key_check").fetchall()
        if fk:
            raise SystemExit(f"foreign_key_check failed: {fk[:3]}")
        con.execute("INSERT INTO bank_q_fts(bank_q_fts) VALUES('integrity-check')")
        con.execute("INSERT INTO oneliner_fts(oneliner_fts) VALUES('integrity-check')")
        meta = dict(con.execute("SELECT key, value FROM meta").fetchall())
        if meta.get("schema_version") != SCHEMA_VERSION or meta.get("db_version") != SCHEMA_VERSION:
            raise SystemExit(f"schema version mismatch: {meta}")
        if meta.get("content_release") != CONTENT_RELEASE:
            raise SystemExit(f"content release mismatch: {meta}")
        table_rows = con.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' "
            "AND name NOT IN ('bank_q_fts','bank_q_fts_config','bank_q_fts_data','bank_q_fts_docsize','bank_q_fts_idx',"
            "'oneliner_fts','oneliner_fts_config','oneliner_fts_data','oneliner_fts_docsize','oneliner_fts_idx') "
            "ORDER BY name"
        ).fetchall()
        tables = [r[0] for r in table_rows]
        counts = {t: con.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tables}
        if counts.get("bank_questions") != 38863 or counts.get("oneliner_items") != 38513:
            raise SystemExit(f"unexpected core counts: {counts}")
        if counts.get("legacy_qid_aliases") != 38863 + 38513:
            raise SystemExit(f"unexpected alias count: {counts.get('legacy_qid_aliases')}")
        first_bank = con.execute(
            """SELECT q.qid, c.topic_id || '|' || c.id
               FROM bank_questions q JOIN bank_chapters c ON c.rowid = q.chapter_pk
               ORDER BY q.id LIMIT 1"""
        ).fetchone()
        first_ol = con.execute("SELECT qid FROM oneliner_items ORDER BY id LIMIT 1").fetchone()
        first_alias = con.execute(
            "SELECT legacy_qid, stable_id FROM legacy_qid_aliases WHERE kind = 'bank' ORDER BY rowid LIMIT 1"
        ).fetchone()
        if not first_bank or not first_ol or not first_alias:
            raise SystemExit("smoke rows missing")
        digest = sha256_file(db_path)
        return {
            "schema": 1,
            "schemaVersion": int(SCHEMA_VERSION),
            "contentRelease": CONTENT_RELEASE,
            "assetFile": "sscmock.db",
            "installFileName": f"sscmock_v{SCHEMA_VERSION}_{digest[:12]}.db",
            "bytes": os.path.getsize(db_path),
            "sha256": digest,
            "tables": tables,
            "counts": counts,
            "smoke": {
                "bankQid": first_bank[0],
                "bankChapterKey": first_bank[1],
                "onelinerQid": first_ol[0],
                "legacyAlias": first_alias[0],
                "legacyAliasTarget": first_alias[1],
            },
        }
    finally:
        con.close()


def norm_q(raw):
    if not isinstance(raw, list):
        return ("", "", '["","","",""]', 0, "", None, None)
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
    qid = raw[6] if len(raw) > 6 and isinstance(raw[6], str) else ""
    return (qid, q, json.dumps(opts, ensure_ascii=False), ans, exp, passage, pgroup)


def norm_ol_item(pair):
    if not isinstance(pair, list) or len(pair) < 2:
        raise SystemExit(f"Malformed one-liner item (expected [q, a, id]): {pair!r}")
    q_text = str(pair[0])
    a_text = str(pair[1])
    qid = pair[2] if len(pair) > 2 and isinstance(pair[2], str) else ""
    if not qid:
        raise SystemExit(f"One-liner item has no stable id: {q_text[:60]!r}")
    return q_text, a_text, qid


def load_json(name):
    path = os.path.join(DATA_DIR, name)
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def main():
    if os.path.exists(TMP_DB):
        os.remove(TMP_DB)

    conn = sqlite3.connect(TMP_DB)
    cur = conn.cursor()
    cur.executescript(
        """
        PRAGMA journal_mode = OFF;
        PRAGMA synchronous = OFF;
        PRAGMA temp_store = MEMORY;
        PRAGMA page_size = 4096;

        CREATE TABLE meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE bank_topics (
            idx INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            key TEXT NOT NULL,
            name TEXT NOT NULL,
            blurb TEXT,
            grad_json TEXT,
            folder TEXT
        );

        CREATE TABLE bank_chapters (
            rowid INTEGER PRIMARY KEY,
            topic_id TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            question_count INTEGER NOT NULL,
            UNIQUE(topic_id, id)
        );

        CREATE TABLE bank_questions (
            id INTEGER PRIMARY KEY,
            qid TEXT NOT NULL UNIQUE,
            chapter_pk INTEGER NOT NULL,
            q_idx INTEGER NOT NULL,
            q TEXT NOT NULL,
            options_json TEXT NOT NULL,
            answer INTEGER NOT NULL,
            explain TEXT NOT NULL,
            passage TEXT,
            passage_group TEXT
        );

        CREATE TABLE aptitude_subjects (
            idx INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            icon TEXT
        );

        CREATE TABLE aptitude_chapters (
            pk INTEGER PRIMARY KEY,
            subject_id TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            emoji TEXT,
            question_count INTEGER NOT NULL,
            UNIQUE(subject_id, id)
        );

        CREATE TABLE aptitude_types (
            pk INTEGER PRIMARY KEY,
            subject_id TEXT NOT NULL,
            chapter_id TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            question_count INTEGER NOT NULL
        );

        CREATE TABLE aptitude_sets (
            pk INTEGER PRIMARY KEY,
            type_pk INTEGER NOT NULL,
            level_idx INTEGER NOT NULL,
            level_id TEXT NOT NULL,
            level_name TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            tier INTEGER NOT NULL,
            question_count INTEGER NOT NULL
        );

        CREATE TABLE aptitude_questions (
            id INTEGER PRIMARY KEY,
            set_pk INTEGER NOT NULL,
            subject_id TEXT NOT NULL,
            q_idx INTEGER NOT NULL,
            q TEXT NOT NULL,
            options_json TEXT NOT NULL,
            answer INTEGER NOT NULL,
            explain TEXT NOT NULL,
            passage TEXT,
            passage_group TEXT
        );

        CREATE TABLE oneliner_subjects (
            idx INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            subtitle TEXT,
            icon TEXT,
            grad_json TEXT
        );

        CREATE TABLE oneliner_chapters (
            pk INTEGER PRIMARY KEY,
            subject_id TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            title TEXT NOT NULL,
            item_count INTEGER NOT NULL,
            UNIQUE(subject_id, id)
        );

        CREATE TABLE oneliner_items (
            id INTEGER PRIMARY KEY,
            qid TEXT NOT NULL UNIQUE,
            chapter_pk INTEGER NOT NULL,
            item_idx INTEGER NOT NULL,
            q TEXT NOT NULL,
            a TEXT NOT NULL
        );

        CREATE TABLE legacy_qid_aliases (
            legacy_qid TEXT PRIMARY KEY,
            stable_id TEXT NOT NULL,
            kind TEXT NOT NULL,
            content_release TEXT NOT NULL
        );
        CREATE INDEX idx_legacy_alias_stable ON legacy_qid_aliases(stable_id);

        CREATE TABLE pyq_exams (
            idx INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            emoji TEXT,
            category TEXT,
            paper_type TEXT,
            sets_declared INTEGER NOT NULL
        );

        CREATE TABLE pyq_sections (
            idx INTEGER PRIMARY KEY,
            id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            emoji TEXT
        );

        CREATE TABLE pyq_topics (
            pk INTEGER PRIMARY KEY,
            section_id TEXT NOT NULL,
            idx INTEGER NOT NULL,
            id TEXT NOT NULL,
            name TEXT NOT NULL,
            exams_json TEXT NOT NULL,
            set_idx_json TEXT NOT NULL
        );

        CREATE TABLE pyq_sets (
            set_idx INTEGER PRIMARY KEY,
            file TEXT NOT NULL,
            question_count INTEGER NOT NULL
        );

        CREATE TABLE pyq_questions (
            id INTEGER PRIMARY KEY,
            set_idx INTEGER NOT NULL,
            q_idx INTEGER NOT NULL,
            q TEXT NOT NULL,
            options_json TEXT NOT NULL,
            answer INTEGER NOT NULL,
            explain TEXT NOT NULL,
            passage TEXT,
            passage_group TEXT
        );
        """
    )

    # 1. Bank
    bank = load_json("bank.json")
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("db_version", SCHEMA_VERSION))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("schema_version", SCHEMA_VERSION))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("content_release", CONTENT_RELEASE))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("bank_meta_json", json.dumps(bank.get("meta") or {})))

    bank_q_rows = []
    bank_qids = set()
    bank_ch_pk = 0
    for t_idx, topic in enumerate(bank.get("topics") or []):
        t_key = topic.get("key") or topic.get("id") or f"topic_{t_idx}"
        grad = json.dumps(topic.get("grad")) if topic.get("grad") is not None else None
        cur.execute(
            "INSERT INTO bank_topics(idx, id, key, name, blurb, grad_json, folder) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (t_idx, t_key, t_key, topic.get("name") or "", topic.get("blurb"), grad, topic.get("folder")),
        )
        for c_idx, ch in enumerate(topic.get("chapters") or []):
            bank_ch_pk += 1
            ch_id = f"ch_{c_idx + 1}"
            ch_name = ch.get("name") or ch.get("title") or f"Chapter {c_idx + 1}"
            raw_qs = ch.get("qs") if ch.get("qs") is not None else (ch.get("questions") or [])
            cur.execute(
                "INSERT INTO bank_chapters(rowid, topic_id, idx, id, name, question_count) VALUES (?, ?, ?, ?, ?, ?)",
                (bank_ch_pk, t_key, c_idx, ch_id, ch_name, len(raw_qs)),
            )
            for q_idx, raw_q in enumerate(raw_qs):
                qid, q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
                if not qid:
                    raise SystemExit(f"Bank question has no stable id: {t_key}|{ch_id}|{q_idx}")
                if qid in bank_qids:
                    raise SystemExit(f"Duplicate bank stable id: {qid}")
                bank_qids.add(qid)
                bank_q_rows.append((qid, bank_ch_pk, q_idx, q, opts_json, ans, exp, passage, pgroup))

    cur.executemany(
        "INSERT INTO bank_questions(qid, chapter_pk, q_idx, q, options_json, answer, explain, passage, passage_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        bank_q_rows,
    )

    # 2. Aptitude
    apt = load_json("aptitude.json")
    apt_q_rows = []
    set_pk_seq = 0
    type_pk_seq = 0
    for s_idx, sub in enumerate(apt.get("subjects") or []):
        sub_id = sub.get("id")
        cur.execute(
            "INSERT INTO aptitude_subjects(idx, id, name, icon) VALUES (?, ?, ?, ?)",
            (s_idx, sub_id, sub.get("name") or "", sub.get("icon")),
        )
        for c_idx, ch in enumerate(sub.get("chapters") or []):
            ch_id = ch.get("id")
            ch_total = 0
            type_inserts = []
            for t_idx, tp in enumerate(ch.get("types") or []):
                type_pk_seq += 1
                tp_pk = type_pk_seq
                tp_id = tp.get("id") or f"type_{t_idx + 1}"
                tp_name = tp.get("name") or f"Type {t_idx + 1}"
                tp_total = 0

                for st_idx, st in enumerate(tp.get("sets") or []):
                    set_pk_seq += 1
                    st_qs = st.get("qs") or []
                    tp_total += len(st_qs)
                    cur.execute(
                        "INSERT INTO aptitude_sets(pk, type_pk, level_idx, level_id, level_name, idx, id, name, tier, question_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                        (
                            set_pk_seq,
                            tp_pk,
                            -1,
                            "",
                            "",
                            st_idx,
                            st.get("id") or f"set_{st_idx + 1}",
                            st.get("name") or f"Set {st_idx + 1}",
                            st.get("tier") if isinstance(st.get("tier"), int) else 1,
                            len(st_qs),
                        ),
                    )
                    for q_idx, raw_q in enumerate(st_qs):
                        _qid, q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
                        apt_q_rows.append((set_pk_seq, sub_id, q_idx, q, opts_json, ans, exp, passage, pgroup))

                for lv_idx, lv in enumerate(tp.get("levels") or []):
                    lv_id = lv.get("id") or f"level_{lv_idx + 1}"
                    lv_name = lv.get("name") or f"Level {lv_idx + 1}"
                    for st_idx, st in enumerate(lv.get("sets") or []):
                        set_pk_seq += 1
                        st_qs = st.get("qs") or []
                        tp_total += len(st_qs)
                        cur.execute(
                            "INSERT INTO aptitude_sets(pk, type_pk, level_idx, level_id, level_name, idx, id, name, tier, question_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                            (
                                set_pk_seq,
                                tp_pk,
                                lv_idx,
                                lv_id,
                                lv_name,
                                st_idx,
                                st.get("id") or f"set_{st_idx + 1}",
                                st.get("name") or f"Set {st_idx + 1}",
                                st.get("tier") if isinstance(st.get("tier"), int) else 1,
                                len(st_qs),
                            ),
                        )
                        for q_idx, raw_q in enumerate(st_qs):
                            _qid, q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
                            apt_q_rows.append((set_pk_seq, sub_id, q_idx, q, opts_json, ans, exp, passage, pgroup))

                ch_total += tp_total
                type_inserts.append((tp_pk, sub_id, ch_id, t_idx, tp_id, tp_name, tp_total))

            cur.execute(
                "INSERT INTO aptitude_chapters(subject_id, idx, id, name, emoji, question_count) VALUES (?, ?, ?, ?, ?, ?)",
                (sub_id, c_idx, ch_id, ch.get("name") or "", ch.get("emoji"), ch_total),
            )
            cur.executemany(
                "INSERT INTO aptitude_types(pk, subject_id, chapter_id, idx, id, name, question_count) VALUES (?, ?, ?, ?, ?, ?, ?)",
                type_inserts,
            )

    cur.executemany(
        "INSERT INTO aptitude_questions(set_pk, subject_id, q_idx, q, options_json, answer, explain, passage, passage_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        apt_q_rows,
    )

    # 3. One-liners
    ol = load_json("oneliners.json")
    ol_items = []
    ol_qids = set()
    ol_ch_pk = 0
    for s_idx, sub in enumerate(ol.get("subjects") or []):
        sub_id = sub.get("id")
        grad = json.dumps(sub.get("grad")) if sub.get("grad") is not None else None
        cur.execute(
            "INSERT INTO oneliner_subjects(idx, id, title, subtitle, icon, grad_json) VALUES (?, ?, ?, ?, ?, ?)",
            (s_idx, sub_id, sub.get("title") or "", sub.get("subtitle"), sub.get("icon"), grad),
        )
        for c_idx, ch in enumerate(sub.get("chapters") or []):
            ol_ch_pk += 1
            items = ch.get("items") or []
            cur.execute(
                "INSERT INTO oneliner_chapters(pk, subject_id, idx, id, title, item_count) VALUES (?, ?, ?, ?, ?, ?)",
                (ol_ch_pk, sub_id, c_idx, ch.get("id"), ch.get("title") or "", len(items)),
            )
            for item_idx, pair in enumerate(items):
                q_text, a_text, qid = norm_ol_item(pair)
                if qid in ol_qids:
                    raise SystemExit(f"Duplicate one-liner stable id: {qid}")
                ol_qids.add(qid)
                ol_items.append((qid, ol_ch_pk, item_idx, q_text, a_text))

    cur.executemany(
        "INSERT INTO oneliner_items(qid, chapter_pk, item_idx, q, a) VALUES (?, ?, ?, ?, ?)",
        ol_items,
    )

    # Legacy aliases are frozen from the exact shipped v2 database rows.
    if not os.path.isfile(BASELINE_PATH):
        raise SystemExit(f"Missing released-content baseline: {BASELINE_PATH}")
    with open(BASELINE_PATH, "r", encoding="utf-8") as f:
        baseline = json.load(f)
    alias_rows = []
    for kind, key in (("bank", "bank"), ("oneliner", "oneliner")):
        for legacy_qid, stable_id, _hash in baseline.get(key) or []:
            alias_rows.append((legacy_qid, stable_id, kind, baseline.get("contentRelease") or CONTENT_RELEASE))
    cur.executemany(
        "INSERT INTO legacy_qid_aliases(legacy_qid, stable_id, kind, content_release) VALUES (?, ?, ?, ?)",
        alias_rows,
    )
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("content_baseline_sha256", baseline["artifact"]["sha256"]))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("bank_question_count", str(len(bank_q_rows))))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("oneliner_count", str(len(ol_items))))

    # 4. PYQ
    pyq = load_json("pyq.json")
    for e_idx, ex in enumerate(pyq.get("exams") or []):
        cur.execute(
            "INSERT INTO pyq_exams(idx, id, name, emoji, category, paper_type, sets_declared) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (e_idx, ex.get("id"), ex.get("name") or "", ex.get("emoji"), ex.get("category"), ex.get("paper_type"), ex.get("sets") or 0),
        )
    for s_idx, sec in enumerate(pyq.get("sections") or []):
        sec_id = sec.get("id")
        cur.execute(
            "INSERT INTO pyq_sections(idx, id, name, emoji) VALUES (?, ?, ?, ?)",
            (s_idx, sec_id, sec.get("name") or "", sec.get("emoji")),
        )
        for t_idx, tp in enumerate(sec.get("topics") or []):
            cur.execute(
                "INSERT INTO pyq_topics(section_id, idx, id, name, exams_json, set_idx_json) VALUES (?, ?, ?, ?, ?, ?)",
                (
                    sec_id,
                    t_idx,
                    tp.get("id") or "",
                    tp.get("name") or "",
                    json.dumps(tp.get("exams") or []),
                    json.dumps(tp.get("set_idx") or []),
                ),
            )

    pyq_q_rows = []
    for set_idx, st in enumerate(pyq.get("sets") or []):
        qs = st.get("qs") or []
        cur.execute(
            "INSERT INTO pyq_sets(set_idx, file, question_count) VALUES (?, ?, ?)",
            (set_idx, st.get("file") or "", len(qs)),
        )
        for q_idx, raw_q in enumerate(qs):
            _qid, q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
            pyq_q_rows.append((set_idx, q_idx, q, opts_json, ans, exp, passage, pgroup))

    cur.executemany(
        "INSERT INTO pyq_questions(set_idx, q_idx, q, options_json, answer, explain, passage, passage_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        pyq_q_rows,
    )

    # FTS5 word indexes for search (content is read from the base tables).
    cur.executescript(
        """
        CREATE VIRTUAL TABLE oneliner_fts USING fts5(
            q, a,
            content='oneliner_items', content_rowid='id',
            tokenize='unicode61'
        );
        INSERT INTO oneliner_fts(rowid, q, a) SELECT id, q, a FROM oneliner_items;

        CREATE VIRTUAL TABLE bank_q_fts USING fts5(
            q,
            content='bank_questions', content_rowid='id',
            tokenize='unicode61'
        );
        INSERT INTO bank_q_fts(rowid, q) SELECT id, q FROM bank_questions;
        """
    )

    cur.executescript(
        """
        CREATE INDEX idx_bank_q_ch ON bank_questions(chapter_pk, q_idx);
        CREATE INDEX idx_bank_q_qid ON bank_questions(qid);
        CREATE INDEX idx_apt_q_set ON aptitude_questions(set_pk, q_idx);
        CREATE INDEX idx_apt_q_sub ON aptitude_questions(subject_id);
        CREATE INDEX idx_ol_item_ch ON oneliner_items(chapter_pk, item_idx);
        CREATE INDEX idx_ol_item_qid ON oneliner_items(qid);
        CREATE INDEX idx_pyq_q_set ON pyq_questions(set_idx, q_idx);
        ANALYZE;
        VACUUM;
        """
    )

    conn.commit()
    conn.close()

    if os.path.exists(OUT_DB):
        os.remove(OUT_DB)
    os.replace(TMP_DB, OUT_DB)

    size_mb = os.path.getsize(OUT_DB) / (1024 * 1024)
    manifest = validate_and_manifest(OUT_DB)
    tmp_manifest = MANIFEST_PATH + ".tmp"
    with open(tmp_manifest, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp_manifest, MANIFEST_PATH)
    print(
        f"Built {OUT_DB} ({size_mb:.2f} MB): "
        f"bank_q={len(bank_q_rows)}, apt_q={len(apt_q_rows)}, "
        f"oneliner_items={len(ol_items)}, pyq_q={len(pyq_q_rows)}; "
        f"sha256={manifest['sha256']}"
    )


if __name__ == "__main__":
    main()

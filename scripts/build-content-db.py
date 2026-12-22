#!/usr/bin/env python3
"""
Builds assets/data/sscmock.db from the four large offline JSON banks
(bank.json, aptitude.json, oneliners.json, pyq.json) so Metro/Hermes
does not compile 51+ MB of JSON into the JS bytecode bundle.
"""

import json
import os
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "assets", "data")
OUT_DB = os.path.join(DATA_DIR, "sscmock.db")
TMP_DB = OUT_DB + ".tmp"


def norm_q(raw):
    if not isinstance(raw, list):
        return ("", '["","","",""]', 0, "", None, None)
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
    return (q, json.dumps(opts, ensure_ascii=False), ans, exp, passage, pgroup)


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
            chapter_pk INTEGER NOT NULL,
            item_idx INTEGER NOT NULL,
            q TEXT NOT NULL,
            a TEXT NOT NULL
        );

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
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("db_version", "1"))
    cur.execute("INSERT INTO meta(key, value) VALUES (?, ?)", ("bank_meta_json", json.dumps(bank.get("meta") or {})))

    bank_q_rows = []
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
                q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
                bank_q_rows.append((bank_ch_pk, q_idx, q, opts_json, ans, exp, passage, pgroup))

    cur.executemany(
        "INSERT INTO bank_questions(chapter_pk, q_idx, q, options_json, answer, explain, passage, passage_group) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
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
                        q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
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
                            q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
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
                q_text = str(pair[0]) if isinstance(pair, list) and len(pair) > 0 else ""
                a_text = str(pair[1]) if isinstance(pair, list) and len(pair) > 1 else ""
                ol_items.append((ol_ch_pk, item_idx, q_text, a_text))

    cur.executemany(
        "INSERT INTO oneliner_items(chapter_pk, item_idx, q, a) VALUES (?, ?, ?, ?)",
        ol_items,
    )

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
            q, opts_json, ans, exp, passage, pgroup = norm_q(raw_q)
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
        CREATE INDEX idx_apt_q_set ON aptitude_questions(set_pk, q_idx);
        CREATE INDEX idx_apt_q_sub ON aptitude_questions(subject_id);
        CREATE INDEX idx_ol_item_ch ON oneliner_items(chapter_pk, item_idx);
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
    print(
        f"Built {OUT_DB} ({size_mb:.2f} MB): "
        f"bank_q={len(bank_q_rows)}, apt_q={len(apt_q_rows)}, "
        f"oneliner_items={len(ol_items)}, pyq_q={len(pyq_q_rows)}"
    )


if __name__ == "__main__":
    main()

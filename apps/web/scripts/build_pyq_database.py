#!/usr/bin/env python3
"""
Compiles 70,000+ questions from Excel workbooks in 'd:\\ncert books solution from class 6-12\\excel'
into a unified, optimized SQLite database for the Go4Guru PYQ & NCERT Solutions Dashboard.
"""
import os
import sys
import io
import json
import sqlite3
import zipfile
import re
import openpyxl

EXCEL_DIR = r"d:\ncert books solution from class 6-12\excel"
DB_DIR = r"C:\Users\KIIT0001\.gemini\antigravity\scratch\go4guru\apps\web\data"
DB_PATH = os.path.join(DB_DIR, "pyq_master.db")

os.makedirs(DB_DIR, exist_ok=True)

def sanitize_text(val):
    if val is None:
        return ""
    s = str(val).strip()
    return s

def clean_subject(subj):
    if not subj:
        return "General"
    s = str(subj).strip()
    if "Mathematics Basic" in s or "Mathematics Standard" in s:
        return "Mathematics"
    if "English Language" in s or "English Core" in s:
        return "English"
    return s

def clean_grade(grade):
    if not grade:
        return "Class 10"
    g = str(grade).strip()
    if g.isdigit():
        return f"Class {g}"
    if not g.startswith("Class "):
        return f"Class {g}"
    return g

def map_exam_track(grade_str, category=""):
    g = clean_grade(grade_str)
    if "JEE" in category or "jee" in category.lower():
        return "jee_main", "JEE Main (Engineering PYQ)"
    if "NEET" in category or "neet" in category.lower():
        return "neet_ug", "NEET UG (Medical PYQ)"
    num = g.replace("Class ", "").strip()
    if num in ["6", "7", "8", "9", "10", "11", "12"]:
        if num in ["10", "12"]:
            return f"class_{num}", f"{g} CBSE Board & NCERT"
        return f"class_{num}", f"{g} NCERT Solutions"
    return "class_10", "Class 10 CBSE Board & NCERT"

def init_database(conn):
    cur = conn.cursor()
    cur.execute("DROP TABLE IF EXISTS questions;")
    cur.execute("DROP TABLE IF EXISTS question_variants;")
    cur.execute("DROP TABLE IF EXISTS pyq_summary;")
    
    cur.execute("""
    CREATE TABLE questions (
        id TEXT PRIMARY KEY,
        exam_track TEXT NOT NULL,
        exam_track_label TEXT NOT NULL,
        category TEXT NOT NULL,
        grade TEXT NOT NULL,
        subject TEXT NOT NULL,
        subject_code TEXT,
        chapter TEXT NOT NULL,
        topic TEXT,
        question_type TEXT DEFAULT 'MCQ',
        marks INTEGER DEFAULT 1,
        difficulty TEXT DEFAULT 'MEDIUM',
        skill TEXT,
        question_text TEXT NOT NULL,
        option_a TEXT,
        option_b TEXT,
        option_c TEXT,
        option_d TEXT,
        options_json TEXT,
        correct_answer TEXT,
        detailed_solution TEXT,
        source_paper TEXT,
        exam_year TEXT,
        has_variants INTEGER DEFAULT 0,
        variant_count INTEGER DEFAULT 0,
        variants_json TEXT
    );
    """)

    cur.execute("CREATE INDEX idx_q_track ON questions(exam_track);")
    cur.execute("CREATE INDEX idx_q_subject ON questions(subject);")
    cur.execute("CREATE INDEX idx_q_chapter ON questions(chapter);")
    cur.execute("CREATE INDEX idx_q_difficulty ON questions(difficulty);")
    cur.execute("CREATE INDEX idx_q_type ON questions(question_type);")
    cur.execute("CREATE INDEX idx_q_year ON questions(exam_year);")
    cur.execute("CREATE INDEX idx_q_variants ON questions(has_variants);")

    cur.execute("""
    CREATE TABLE question_variants (
        variant_id TEXT PRIMARY KEY,
        parent_question_id TEXT NOT NULL,
        variant_number INTEGER NOT NULL,
        variation_key TEXT,
        grade TEXT,
        subject TEXT,
        chapter TEXT,
        topic TEXT,
        variant_question TEXT NOT NULL,
        variant_answer TEXT NOT NULL
    );
    """)
    cur.execute("CREATE INDEX idx_v_parent ON question_variants(parent_question_id);")

    cur.execute("""
    CREATE TABLE pyq_summary (
        track_key TEXT PRIMARY KEY,
        track_label TEXT NOT NULL,
        total_questions INTEGER NOT NULL,
        subjects_json TEXT NOT NULL,
        chapters_json TEXT NOT NULL,
        years_json TEXT NOT NULL
    );
    """)

    conn.commit()

def load_variants(conn):
    print("Loading Parent to 20 Variants Mapping...")
    fpath = os.path.join(EXCEL_DIR, "CBSE_Board_Class_10_and_12_Parent_to_20_Variants_Mapping.xlsx")
    if not os.path.exists(fpath):
        print("Variants file not found, skipping.")
        return {}

    wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
    parent_map = {}
    total_variants = 0
    cur = conn.cursor()

    for sname in ["Class 10 Parent-Variant Map", "Class 12 Parent-Variant Map", "Complete Master Map (1000)"]:
        if sname not in wb.sheetnames:
            continue
        sheet = wb[sname]
        headers = None
        for r in sheet.iter_rows(values_only=True):
            if not headers:
                headers = [str(c).strip() if c else "" for c in r]
                continue
            if not r or not r[0]:
                continue
            row_dict = dict(zip(headers, r))
            parent_id = sanitize_text(row_dict.get("Parent Question ID"))
            variant_id = sanitize_text(row_dict.get("Variant ID"))
            variant_num = int(row_dict.get("Variant #") or 0)
            variation_key = sanitize_text(row_dict.get("Parameter Variation Key"))
            grade = clean_grade(row_dict.get("Class"))
            subject = clean_subject(row_dict.get("Subject"))
            chapter = sanitize_text(row_dict.get("Chapter"))
            topic = sanitize_text(row_dict.get("Topic"))
            variant_q = sanitize_text(row_dict.get("Similar Variant Question"))
            variant_ans = sanitize_text(row_dict.get("Variant Correct Answer"))

            if not parent_id or not variant_id:
                continue

            try:
                cur.execute("""
                INSERT OR REPLACE INTO question_variants 
                (variant_id, parent_question_id, variant_number, variation_key, grade, subject, chapter, topic, variant_question, variant_answer)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (variant_id, parent_id, variant_num, variation_key, grade, subject, chapter, topic, variant_q, variant_ans))
                total_variants += 1
            except Exception as e:
                pass

            if parent_id not in parent_map:
                parent_map[parent_id] = []
            parent_map[parent_id].append({
                "variant_id": variant_id,
                "variant_number": variant_num,
                "variation_key": variation_key,
                "variant_question": variant_q,
                "variant_answer": variant_ans,
            })

    wb.close()
    conn.commit()
    print(f"Loaded {total_variants} variants across {len(parent_map)} parent questions.")
    return parent_map

def ingest_cbse_master(conn, parent_map):
    print("Ingesting CBSE PYQ Question Bank Master (10,000 questions)...")
    fpath = os.path.join(EXCEL_DIR, "CBSE_PYQ_Question_Bank_Master.xlsx")
    if not os.path.exists(fpath):
        print("CBSE Master not found, skipping.")
        return

    # Clean in-memory XML
    zin = zipfile.ZipFile(fpath, "r")
    buf = io.BytesIO()
    zout = zipfile.ZipFile(buf, "w")
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "xl/sharedStrings.xml":
            data = data.replace(b"\xef\xbf\xbf", b"").replace(b"\xef\xbf\xbe", b"")
        zout.writestr(item, data)
    zout.close()
    zin.close()
    buf.seek(0)

    wb = openpyxl.load_workbook(buf, read_only=True, data_only=True)
    sheet = wb.active
    headers = None
    cur = conn.cursor()
    count = 0

    batch = []
    for r in sheet.iter_rows(values_only=True):
        if not headers:
            headers = [str(c).strip() if c else "" for c in r]
            continue
        if not r or not r[1]:
            continue
        row_dict = dict(zip(headers, r))
        qid = sanitize_text(row_dict.get("Question ID"))
        grade = clean_grade(row_dict.get("Grade"))
        subject = clean_subject(row_dict.get("Subject"))
        subject_code = sanitize_text(row_dict.get("Subject Code"))
        chapter = sanitize_text(row_dict.get("Chapter Name")) or "General"
        topic = sanitize_text(row_dict.get("Topic Name")) or sanitize_text(row_dict.get("Subtopic Name"))
        qtype = sanitize_text(row_dict.get("Question Type")) or "MCQ"
        qtext = sanitize_text(row_dict.get("Question Text"))
        op_a = sanitize_text(row_dict.get("Option A"))
        op_b = sanitize_text(row_dict.get("Option B"))
        op_c = sanitize_text(row_dict.get("Option C"))
        op_d = sanitize_text(row_dict.get("Option D"))
        options = [o for o in [op_a, op_b, op_c, op_d] if o]
        options_json = json.dumps(options) if options else None
        ans = sanitize_text(row_dict.get("Correct Answer"))
        sol = sanitize_text(row_dict.get("Detailed Solution / Explanation"))
        marks = int(row_dict.get("Max Marks") or 1)
        skill = sanitize_text(row_dict.get("Cognitive Skill"))
        diff = sanitize_text(row_dict.get("Difficulty Level")).upper() or "MEDIUM"
        source = sanitize_text(row_dict.get("Source Document / Paper"))
        year = sanitize_text(row_dict.get("PYQ Examination Year")) or sanitize_text(row_dict.get("Academic Year"))

        track_key, track_label = map_exam_track(grade, "CBSE Board PYQ")
        variants = parent_map.get(qid, [])
        has_v = 1 if len(variants) > 0 else 0
        v_count = len(variants)
        v_json = json.dumps(variants) if variants else None

        batch.append((
            qid, track_key, track_label, "CBSE Board PYQ", grade, subject, subject_code,
            chapter, topic, qtype, marks, diff, skill, qtext,
            op_a, op_b, op_c, op_d, options_json, ans, sol, source, year,
            has_v, v_count, v_json
        ))
        count += 1
        if len(batch) >= 1000:
            cur.executemany("""
            INSERT OR REPLACE INTO questions
            (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch)
            conn.commit()
            batch = []

    if batch:
        cur.executemany("""
        INSERT OR REPLACE INTO questions
        (id, exam_track, exam_track_label, category, grade, subject, subject_code,
         chapter, topic, question_type, marks, difficulty, skill, question_text,
         option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
         has_variants, variant_count, variants_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, batch)
        conn.commit()

    wb.close()
    print(f"Ingested {count} CBSE Board PYQ questions.")

def ingest_jee_main(conn):
    print("Ingesting JEE Main Official PYQ Question Bank (10,000 questions)...")
    fpath = os.path.join(EXCEL_DIR, "JEE_Main_PYQ_Question_Bank_Master.xlsx")
    if not os.path.exists(fpath):
        print("JEE Main file not found, skipping.")
        return

    wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
    sheet = wb.active
    headers = None
    cur = conn.cursor()
    count = 0
    batch = []

    for r in sheet.iter_rows(values_only=True):
        if not headers:
            headers = [str(c).strip() if c else "" for c in r]
            continue
        if not r or not r[0]:
            continue
        row_dict = dict(zip(headers, r))
        qid = sanitize_text(row_dict.get("Question ID")) or f"jee-main-{count+1}"
        grade = "Class 12 / JEE"
        subject = clean_subject(row_dict.get("Subject"))
        chapter = sanitize_text(row_dict.get("Chapter")) or "General"
        topic = sanitize_text(row_dict.get("Topic"))
        qtype = sanitize_text(row_dict.get("Question type")) or "MCQ"
        qtext = sanitize_text(row_dict.get("Question"))
        raw_options = sanitize_text(row_dict.get("Options"))
        
        # parse options if separated by semicolon
        op_a, op_b, op_c, op_d = "", "", "", ""
        options_list = []
        if raw_options:
            parts = [p.strip() for p in raw_options.split(";") if p.strip()]
            if len(parts) >= 4:
                op_a, op_b, op_c, op_d = parts[0], parts[1], parts[2], parts[3]
                options_list = parts
            else:
                options_list = [raw_options]

        ans = sanitize_text(row_dict.get("Answer"))
        sol = sanitize_text(row_dict.get("Explanation"))
        marks = int(row_dict.get("Marks") or 4)
        skill = sanitize_text(row_dict.get("Skill"))
        diff = sanitize_text(row_dict.get("Difficulty level")).upper() or "HARD"
        year = sanitize_text(row_dict.get("Exam year")) or "2026"
        paper_set = sanitize_text(row_dict.get("Paper set"))
        source = f"JEE Main {year} ({paper_set})" if paper_set else f"JEE Main {year}"

        batch.append((
            qid, "jee_main", "JEE Main (Engineering PYQ)", "JEE Main Official PYQ", grade, subject, "JEE-MTH",
            chapter, topic, qtype, marks, diff, skill, qtext,
            op_a, op_b, op_c, op_d, json.dumps(options_list) if options_list else None, ans, sol, source, year,
            0, 0, None
        ))
        count += 1
        if len(batch) >= 1000:
            cur.executemany("""
            INSERT OR REPLACE INTO questions
            (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch)
            conn.commit()
            batch = []

    if batch:
        cur.executemany("""
        INSERT OR REPLACE INTO questions
        (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, batch)
        conn.commit()

    wb.close()
    print(f"Ingested {count} JEE Main questions.")

def ingest_neet_ug(conn):
    print("Ingesting NEET UG Official PYQ Question Bank (10,000 questions)...")
    fpath = os.path.join(EXCEL_DIR, "NEET_UG_PYQ_Question_Bank_Master.xlsx")
    if not os.path.exists(fpath):
        print("NEET UG file not found, skipping.")
        return

    wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
    sheet = wb.active
    headers = None
    cur = conn.cursor()
    count = 0
    batch = []

    for r in sheet.iter_rows(values_only=True):
        if not headers:
            headers = [str(c).strip() if c else "" for c in r]
            continue
        if not r or not r[0]:
            continue
        row_dict = dict(zip(headers, r))
        qid = sanitize_text(row_dict.get("Question ID")) or f"neet-ug-{count+1}"
        grade = "Class 12 / NEET"
        subject = clean_subject(row_dict.get("Subject"))
        chapter = sanitize_text(row_dict.get("Chapter")) or "General"
        topic = sanitize_text(row_dict.get("Topic"))
        qtype = sanitize_text(row_dict.get("Question type")) or "MCQ"
        qtext = sanitize_text(row_dict.get("Question"))
        raw_options = sanitize_text(row_dict.get("Options"))
        
        op_a, op_b, op_c, op_d = "", "", "", ""
        options_list = []
        if raw_options:
            parts = [p.strip() for p in raw_options.split(";") if p.strip()]
            if len(parts) >= 4:
                op_a, op_b, op_c, op_d = parts[0], parts[1], parts[2], parts[3]
                options_list = parts
            else:
                options_list = [raw_options]

        ans = sanitize_text(row_dict.get("Answer"))
        sol = sanitize_text(row_dict.get("Explanation"))
        marks = int(row_dict.get("Marks") or 4)
        skill = sanitize_text(row_dict.get("Skill"))
        diff = sanitize_text(row_dict.get("Difficulty level")).upper() or "HARD"
        year = sanitize_text(row_dict.get("Exam year")) or "2026"
        paper_set = sanitize_text(row_dict.get("Paper set"))
        source = f"NEET UG {year} ({paper_set})" if paper_set else f"NEET UG {year}"

        batch.append((
            qid, "neet_ug", "NEET UG (Medical PYQ)", "NEET UG Official PYQ", grade, subject, "NEET-BIO",
            chapter, topic, qtype, marks, diff, skill, qtext,
            op_a, op_b, op_c, op_d, json.dumps(options_list) if options_list else None, ans, sol, source, year,
            0, 0, None
        ))
        count += 1
        if len(batch) >= 1000:
            cur.executemany("""
            INSERT OR REPLACE INTO questions
            (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch)
            conn.commit()
            batch = []

    if batch:
        cur.executemany("""
        INSERT OR REPLACE INTO questions
        (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, batch)
        conn.commit()

    wb.close()
    print(f"Ingested {count} NEET UG questions.")

def ingest_ncert_classes(conn):
    print("Ingesting NCERT Classes 6 to 11 Question Banks...")
    # Ingest individual class files 6, 7, 8, 9, 11 (Class 10 and 12 CBSE were already ingested or can be loaded)
    cur = conn.cursor()
    total_ncert = 0

    for cnum in ["6", "7", "8", "9", "11"]:
        fname = f"NCERT_Class_{cnum}_Questions_and_Solutions.xlsx"
        fpath = os.path.join(EXCEL_DIR, fname)
        if not os.path.exists(fpath):
            continue
        print(f"Reading {fname}...")
        wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
        sheet = wb.active
        headers = None
        batch = []
        class_count = 0

        for r in sheet.iter_rows(values_only=True):
            if not headers:
                headers = [str(c).strip() if c else "" for c in r]
                continue
            if not r or not r[0]:
                continue
            row_dict = dict(zip(headers, r))
            qid = sanitize_text(row_dict.get("Question ID"))
            grade = clean_grade(row_dict.get("Grade")) or f"Class {cnum}"
            subject = clean_subject(row_dict.get("Subject"))
            subject_code = sanitize_text(row_dict.get("Subject Code"))
            chapter = sanitize_text(row_dict.get("Chapter")) or "General"
            topic = sanitize_text(row_dict.get("Topic"))
            qtype = sanitize_text(row_dict.get("Question Type")) or "Subjective / Conceptual"
            qtext = sanitize_text(row_dict.get("Question Text"))
            ans = sanitize_text(row_dict.get("Correct Answer"))
            sol = sanitize_text(row_dict.get("Step-by-Step Solution / Explanation"))
            marks = int(row_dict.get("Marks") or 2)
            skill = sanitize_text(row_dict.get("Skill (Bloom)"))
            diff = sanitize_text(row_dict.get("Difficulty")).upper() or "EASY"
            source = sanitize_text(row_dict.get("Source Title")) or f"NCERT {grade} {subject}"
            year = "NCERT Curriculum"

            track_key, track_label = map_exam_track(grade, "NCERT Solutions")

            batch.append((
                qid, track_key, track_label, "NCERT Solutions", grade, subject, subject_code,
                chapter, topic, qtype, marks, diff, skill, qtext,
                "", "", "", "", None, ans, sol, source, year,
                0, 0, None
            ))
            class_count += 1
            if len(batch) >= 1000:
                cur.executemany("""
                INSERT OR IGNORE INTO questions
                (id, exam_track, exam_track_label, category, grade, subject, subject_code,
                 chapter, topic, question_type, marks, difficulty, skill, question_text,
                 option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
                 has_variants, variant_count, variants_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, batch)
                conn.commit()
                batch = []

        if batch:
            cur.executemany("""
            INSERT OR IGNORE INTO questions
            (id, exam_track, exam_track_label, category, grade, subject, subject_code,
             chapter, topic, question_type, marks, difficulty, skill, question_text,
             option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
             has_variants, variant_count, variants_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch)
            conn.commit()

        wb.close()
        print(f"Ingested {class_count} questions from {fname}.")
        total_ncert += class_count

    print(f"Total NCERT questions ingested: {total_ncert}.")

def build_summary(conn):
    print("Building summary tables...")
    cur = conn.cursor()
    cur.execute("SELECT DISTINCT exam_track, exam_track_label FROM questions ORDER BY exam_track;")
    tracks = cur.fetchall()

    for track_key, track_label in tracks:
        cur.execute("SELECT COUNT(*) FROM questions WHERE exam_track = ?;", (track_key,))
        tot = cur.fetchone()[0]

        cur.execute("SELECT subject, COUNT(*) FROM questions WHERE exam_track = ? GROUP BY subject ORDER BY COUNT(*) DESC;", (track_key,))
        subjects = [{"name": r[0], "count": r[1]} for r in cur.fetchall()]

        cur.execute("SELECT chapter, COUNT(*) FROM questions WHERE exam_track = ? GROUP BY chapter ORDER BY COUNT(*) DESC LIMIT 50;", (track_key,))
        chapters = [{"name": r[0], "count": r[1]} for r in cur.fetchall()]

        cur.execute("SELECT exam_year, COUNT(*) FROM questions WHERE exam_track = ? AND exam_year != '' GROUP BY exam_year ORDER BY exam_year DESC;", (track_key,))
        years = [{"year": r[0], "count": r[1]} for r in cur.fetchall()]

        cur.execute("""
        INSERT OR REPLACE INTO pyq_summary (track_key, track_label, total_questions, subjects_json, chapters_json, years_json)
        VALUES (?, ?, ?, ?, ?, ?)
        """, (track_key, track_label, tot, json.dumps(subjects), json.dumps(chapters), json.dumps(years)))

    conn.commit()
    print("Summary tables compiled.")

def ingest_parent_archetypes(conn, parent_map):
    print("Ingesting 50 CBSE Parent Board Archetypes with 20 Variants each...")
    fpath = os.path.join(EXCEL_DIR, "NCERT_CBSE_Board_Class_10_and_12_Similar_Variants_Master.xlsx")
    if not os.path.exists(fpath):
        return

    wb = openpyxl.load_workbook(fpath, read_only=True, data_only=True)
    if "50 Parent Board Questions" not in wb.sheetnames:
        wb.close()
        return

    sheet = wb["50 Parent Board Questions"]
    headers = None
    cur = conn.cursor()
    count = 0

    for r in sheet.iter_rows(values_only=True):
        if not headers:
            headers = [str(c).strip() if c else "" for c in r]
            continue
        if not r or not r[0]:
            continue
        row_dict = dict(zip(headers, r))
        qid = sanitize_text(row_dict.get("Parent ID"))
        grade = clean_grade(row_dict.get("Grade"))
        subject = clean_subject(row_dict.get("Subject"))
        subject_code = sanitize_text(row_dict.get("Subject Code"))
        chapter = sanitize_text(row_dict.get("Chapter")) or "General"
        topic = sanitize_text(row_dict.get("Topic"))
        qtype = sanitize_text(row_dict.get("Question Type")) or "Short Answer"
        qtext = sanitize_text(row_dict.get("Original Board Question Text"))
        ans = sanitize_text(row_dict.get("Original Correct Answer"))
        sol = sanitize_text(row_dict.get("Marking Scheme Solution"))
        marks = int(row_dict.get("Marks") or 2)
        skill = sanitize_text(row_dict.get("Skill"))
        diff = sanitize_text(row_dict.get("Difficulty")).upper() or "MEDIUM"
        source = sanitize_text(row_dict.get("Source Title")) or f"CBSE Board Official Parent Question ({grade})"
        year = "CBSE Board Benchmark"

        track_key, track_label = map_exam_track(grade, "CBSE Board PYQ")
        variants = parent_map.get(qid, [])
        has_v = 1 if len(variants) > 0 else 0
        v_count = len(variants)
        v_json = json.dumps(variants) if variants else None

        cur.execute("""
        INSERT OR REPLACE INTO questions
        (id, exam_track, exam_track_label, category, grade, subject, subject_code,
         chapter, topic, question_type, marks, difficulty, skill, question_text,
         option_a, option_b, option_c, option_d, options_json, correct_answer, detailed_solution, source_paper, exam_year,
         has_variants, variant_count, variants_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            qid, track_key, track_label, "CBSE Board Archetype (20 Variants)", grade, subject, subject_code,
            chapter, topic, qtype, marks, diff, skill, qtext,
            "", "", "", "", None, ans, sol, source, year,
            has_v, v_count, v_json
        ))
        count += 1

    conn.commit()
    wb.close()
    print(f"Ingested {count} Parent Board Archetypes with attached variants.")

def main():
    print(f"Connecting to database at {DB_PATH}...")
    conn = sqlite3.connect(DB_PATH)
    init_database(conn)
    parent_map = load_variants(conn)
    ingest_parent_archetypes(conn, parent_map)
    ingest_cbse_master(conn, parent_map)
    ingest_jee_main(conn)
    ingest_neet_ug(conn)
    ingest_ncert_classes(conn)
    build_summary(conn)

    cur = conn.cursor()
    cur.execute("SELECT COUNT(*) FROM questions;")
    total_q = cur.fetchone()[0]
    cur.execute("SELECT COUNT(*) FROM question_variants;")
    total_v = cur.fetchone()[0]
    print(f"\n==========================================")
    print(f"PYQ DATABASE COMPILATION COMPLETE!")
    print(f"Total Questions in Database: {total_q}")
    print(f"Total Similar Variants: {total_v}")
    print(f"Database File Size: {os.path.getsize(DB_PATH) / 1024 / 1024:.2f} MB")
    print(f"==========================================")
    conn.close()

if __name__ == "__main__":
    main()

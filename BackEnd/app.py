import hmac
import os
import secrets
import sqlite3
from functools import wraps
from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "database.db")

ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "admin123")

DEFAULT_VERSES = [
    {"ref": "John 3:16", "category": "love", "text": "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life."},
    {"ref": "Philippians 4:13", "category": "strength", "text": "I can do all this through him who gives me strength."},
    {"ref": "Proverbs 3:5", "category": "faith", "text": "Trust in the LORD with all your heart and lean not on your own understanding."},
    {"ref": "Psalm 23:1", "category": "peace", "text": "The LORD is my shepherd, I lack nothing."},
    {"ref": "Joshua 1:9", "category": "strength", "text": "Be strong and courageous. Do not be afraid; do not be discouraged, for the LORD your God will be with you wherever you go."},
    {"ref": "1 Corinthians 13:13", "category": "love", "text": "And now these three remain: faith, hope and love. But the greatest of these is love."},
    {"ref": "Jeremiah 29:11", "category": "hope", "text": "For I know the plans I have for you, declares the LORD, plans to prosper you and not to harm you, plans to give you hope and a future."},
    {"ref": "Proverbs 1:7", "category": "wisdom", "text": "The fear of the LORD is the beginning of knowledge, but fools despise wisdom and instruction."},
    {"ref": "John 14:27", "category": "peace", "text": "Peace I leave with you; my peace I give you. I do not give to you as the world gives. Do not let your hearts be troubled and do not be afraid."},
    {"ref": "Hebrews 11:1", "category": "faith", "text": "Now faith is confidence in what we hope for and assurance about what we do not see."},
    {"ref": "Isaiah 40:31", "category": "hope", "text": "But those who hope in the LORD will renew their strength. They will soar on wings like eagles."},
    {"ref": "1 Corinthians 13:4", "category": "love", "text": "Love is patient, love is kind. It does not envy, it does not boast, it is not proud."},
    {"ref": "Psalm 27:1", "category": "faith", "text": "The LORD is my light and my salvation — whom shall I fear?"},
    {"ref": "James 1:5", "category": "wisdom", "text": "If any of you lacks wisdom, you should ask God, who gives generously to all without finding fault."},
    {"ref": "1 Peter 5:7", "category": "peace", "text": "Cast all your anxiety on him because he cares for you."},
    {"ref": "Ecclesiastes 3:11", "category": "hope", "text": "He has made everything beautiful in its time."},
    {"ref": "Psalm 34:18", "category": "love", "text": "The LORD is close to the brokenhearted and saves those who are crushed in spirit."},
    {"ref": "Psalm 46:1", "category": "strength", "text": "God is our refuge and strength, an ever-present help in trouble."},
    {"ref": "Proverbs 4:7", "category": "wisdom", "text": "The beginning of wisdom is this: Get wisdom. Though it cost all you have, get understanding."},
    {"ref": "Philippians 4:6", "category": "peace", "text": "Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God."},
    {"ref": "Psalm 56:3", "category": "faith", "text": "When I am afraid, I put my trust in you."},
    {"ref": "Proverbs 18:10", "category": "strength", "text": "The name of the LORD is a fortified tower; the righteous run to it and are safe."},
    {"ref": "1 Peter 4:8", "category": "love", "text": "Above all, love each other deeply, because love covers over a multitude of sins."},
    {"ref": "Romans 15:13", "category": "hope", "text": "May the God of hope fill you with all joy and peace as you trust in him."},
]


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def create_table():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS scripts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                category TEXT,
                content TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS verses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ref TEXT NOT NULL,
                category TEXT NOT NULL DEFAULT 'faith',
                text TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS admin_sessions (
                token TEXT PRIMARY KEY,
                username TEXT NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        count = conn.execute("SELECT COUNT(*) FROM verses").fetchone()[0]
        if count == 0:
            conn.executemany(
                "INSERT INTO verses (ref, category, text) VALUES (?, ?, ?)",
                [(v["ref"], v["category"], v["text"]) for v in DEFAULT_VERSES],
            )
        conn.commit()


create_table()  # runs under gunicorn too


def extract_bearer_token():
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return ""


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = extract_bearer_token()
        if not token:
            return jsonify({"error": "Admin authentication required"}), 401
        conn = get_db()
        try:
            session = conn.execute(
                "SELECT token, username FROM admin_sessions WHERE token = ?",
                (token,),
            ).fetchone()
            if not session:
                return jsonify({"error": "Invalid or expired admin session"}), 401
        finally:
            conn.close()
        return fn(*args, **kwargs)
    return wrapper


# ===== ADMIN AUTH ROUTES =====

@app.route("/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body required"}), 400

    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    valid_user = hmac.compare_digest(username, ADMIN_USERNAME)
    valid_pass = hmac.compare_digest(password, ADMIN_PASSWORD)
    if not (valid_user and valid_pass):
        return jsonify({"error": "Invalid username or password"}), 401

    token = secrets.token_urlsafe(32)
    conn = get_db()
    try:
        conn.execute(
            "INSERT INTO admin_sessions (token, username) VALUES (?, ?)",
            (token, username),
        )
        conn.commit()
    finally:
        conn.close()

    return jsonify({"token": token, "username": username}), 200


@app.route("/admin/me", methods=["GET"])
@require_admin
def admin_me():
    token = extract_bearer_token()
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT username, created_at FROM admin_sessions WHERE token = ?",
            (token,),
        ).fetchone()
        return jsonify({"username": row["username"], "created_at": row["created_at"]}), 200
    finally:
        conn.close()


@app.route("/admin/logout", methods=["POST"])
@require_admin
def admin_logout():
    token = extract_bearer_token()
    conn = get_db()
    try:
        conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
        conn.commit()
    finally:
        conn.close()
    return jsonify({"message": "Logged out"}), 200


# ===== REFLECTIONS / SCRIPTS ROUTES =====

@app.route("/scripts", methods=["GET"])
def get_scripts():
    category = request.args.get("category", "").strip()
    query = request.args.get("q", "").strip()

    sql = "SELECT id, title, category, content, created_at FROM scripts"
    conditions = []
    params = []

    if category and category.lower() != "all":
        conditions.append("LOWER(category) = LOWER(?)")
        params.append(category)

    if query:
        conditions.append("(LOWER(title) LIKE LOWER(?) OR LOWER(content) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))")
        like_q = f"%{query}%"
        params.extend([like_q, like_q, like_q])

    if conditions:
        sql += " WHERE " + " AND ".join(conditions)

    sql += " ORDER BY id DESC"

    conn = get_db()
    try:
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(row) for row in rows]), 200
    finally:
        conn.close()


@app.route("/scripts/<int:script_id>", methods=["GET"])
def get_script(script_id):
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT id, title, category, content, created_at FROM scripts WHERE id = ?",
            (script_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Script not found"}), 404
        return jsonify(dict(row)), 200
    finally:
        conn.close()


@app.route("/scripts", methods=["POST"])
def add_script():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body required"}), 400

    title = str(data.get("title", "")).strip()
    content = str(data.get("content", "")).strip()
    category = str(data.get("category", "General")).strip() or "General"

    if not title or not content:
        return jsonify({"error": "Title and content are required"}), 400

    conn = get_db()
    try:
        cur = conn.execute(
            "INSERT INTO scripts (title, category, content) VALUES (?, ?, ?)",
            (title, category, content),
        )
        conn.commit()
        row = conn.execute(
            "SELECT id, title, category, content, created_at FROM scripts WHERE id = ?",
            (cur.lastrowid,),
        ).fetchone()
        return jsonify({"message": "Script saved successfully", "id": cur.lastrowid, "script": dict(row)}), 201
    finally:
        conn.close()


@app.route("/scripts/<int:script_id>", methods=["PUT"])
def update_script(script_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body required"}), 400

    title = str(data.get("title", "")).strip()
    content = str(data.get("content", "")).strip()
    category = str(data.get("category", "General")).strip() or "General"

    if not title or not content:
        return jsonify({"error": "Title and content are required"}), 400

    conn = get_db()
    try:
        cur = conn.execute(
            "UPDATE scripts SET title = ?, category = ?, content = ? WHERE id = ?",
            (title, category, content, script_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Script not found"}), 404
        row = conn.execute(
            "SELECT id, title, category, content, created_at FROM scripts WHERE id = ?",
            (script_id,),
        ).fetchone()
        return jsonify({"message": "Script updated successfully", "script": dict(row)}), 200
    finally:
        conn.close()


@app.route("/scripts/<int:script_id>", methods=["DELETE"])
def delete_script(script_id):
    conn = get_db()
    try:
        cur = conn.execute("DELETE FROM scripts WHERE id = ?", (script_id,))
        conn.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Script not found"}), 404
        return jsonify({"message": "Script deleted successfully"}), 200
    finally:
        conn.close()


# ===== BIBLE VERSES ROUTES =====

@app.route("/verses", methods=["GET"])
def get_verses():
    category = request.args.get("category", "").strip()
    query = request.args.get("q", "").strip()

    sql = "SELECT id, ref, category, text, created_at FROM verses"
    conditions = []
    params = []

    if category and category.lower() != "all":
        conditions.append("LOWER(category) = LOWER(?)")
        params.append(category)

    if query:
        conditions.append("(LOWER(ref) LIKE LOWER(?) OR LOWER(text) LIKE LOWER(?) OR LOWER(category) LIKE LOWER(?))")
        like_q = f"%{query}%"
        params.extend([like_q, like_q, like_q])

    if conditions:
        sql += " WHERE " + " AND ".join(conditions)

    sql += " ORDER BY id DESC"

    conn = get_db()
    try:
        rows = conn.execute(sql, params).fetchall()
        return jsonify([dict(row) for row in rows]), 200
    finally:
        conn.close()


@app.route("/verses", methods=["POST"])
@require_admin
def add_verse():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body required"}), 400

    ref = str(data.get("ref", "")).strip()
    text = str(data.get("text", "")).strip()
    category = str(data.get("category", "faith")).strip().lower() or "faith"

    if not ref or not text:
        return jsonify({"error": "Verse reference and text are required"}), 400

    conn = get_db()
    try:
        cur = conn.execute(
            "INSERT INTO verses (ref, category, text) VALUES (?, ?, ?)",
            (ref, category, text),
        )
        conn.commit()
        row = conn.execute(
            "SELECT id, ref, category, text, created_at FROM verses WHERE id = ?",
            (cur.lastrowid,),
        ).fetchone()
        return jsonify({"message": "Verse uploaded successfully", "id": cur.lastrowid, "verse": dict(row)}), 201
    finally:
        conn.close()


@app.route("/verses/bulk", methods=["POST"])
@require_admin
def add_verses_bulk():
    data = request.get_json(silent=True)
    items = data.get("verses") if isinstance(data, dict) else data
    if not isinstance(items, list) or len(items) == 0:
        return jsonify({"error": "A non-empty list of verses is required"}), 400

    cleaned = []
    for item in items:
        if not isinstance(item, dict):
            continue
        ref = str(item.get("ref", "")).strip()
        text = str(item.get("text", "")).strip()
        category = str(item.get("category", "faith")).strip().lower() or "faith"
        if ref and text:
            cleaned.append((ref, category, text))

    if not cleaned:
        return jsonify({"error": "No valid verses found (each needs ref and text)"}), 400

    conn = get_db()
    try:
        inserted = []
        for row_vals in cleaned:
            cur = conn.execute(
                "INSERT INTO verses (ref, category, text) VALUES (?, ?, ?)",
                row_vals,
            )
            row = conn.execute(
                "SELECT id, ref, category, text, created_at FROM verses WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            inserted.append(dict(row))
        conn.commit()
        return jsonify({"message": f"Uploaded {len(inserted)} verse(s)", "verses": inserted}), 201
    finally:
        conn.close()


@app.route("/verses/<int:verse_id>", methods=["PUT"])
@require_admin
def update_verse(verse_id):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body required"}), 400

    ref = str(data.get("ref", "")).strip()
    text = str(data.get("text", "")).strip()
    category = str(data.get("category", "faith")).strip().lower() or "faith"

    if not ref or not text:
        return jsonify({"error": "Verse reference and text are required"}), 400

    conn = get_db()
    try:
        cur = conn.execute(
            "UPDATE verses SET ref = ?, category = ?, text = ? WHERE id = ?",
            (ref, category, text, verse_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Verse not found"}), 404
        row = conn.execute(
            "SELECT id, ref, category, text, created_at FROM verses WHERE id = ?",
            (verse_id,),
        ).fetchone()
        return jsonify({"message": "Verse updated successfully", "verse": dict(row)}), 200
    finally:
        conn.close()


@app.route("/verses/<int:verse_id>", methods=["DELETE"])
@require_admin
def delete_verse(verse_id):
    conn = get_db()
    try:
        cur = conn.execute("DELETE FROM verses WHERE id = ?", (verse_id,))
        conn.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Verse not found"}), 404
        return jsonify({"message": "Verse deleted successfully"}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1", port=port)

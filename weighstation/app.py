# -*- coding: utf-8 -*-
"""
Weigh Stations Ledger — صرفيات وإيرادات محطات الوزن
Zero-dependency Python (3.8+) WSGI app: SQLite + local uploads folder.

Run locally:   py app.py            (then open http://<this-pc-ip>:8080 from phones)
Host (WSGI):   point your WSGI server at  app:application
"""
import base64, hashlib, hmac, json, os, re, secrets, sqlite3, time, uuid
import mimetypes, threading
from urllib.parse import parse_qs

BASE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(BASE, "data")
UPLOADS = os.path.join(DATA, "uploads")
STATIC = os.path.join(BASE, "static")
DB_PATH = os.path.join(DATA, "ledger.db")
os.makedirs(UPLOADS, exist_ok=True)

TYPES = ("expense", "withdrawal", "approval", "revenue")
MAX_IMAGE = 6 * 1024 * 1024
TOKEN_TTL = 30 * 24 * 3600
_lock = threading.Lock()

# ---------------------------------------------------------------- database
def db():
    con = sqlite3.connect(DB_PATH, timeout=15)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    return con

def init_db():
    con = db()
    con.executescript("""
    CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS stations(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE, location TEXT DEFAULT '',
        active INTEGER DEFAULT 1, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS users(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        full_name TEXT DEFAULT '', pass_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin','user')),
        station_id INTEGER REFERENCES stations(id) ON DELETE SET NULL,
        active INTEGER DEFAULT 1, created_at INTEGER);
    CREATE TABLE IF NOT EXISTS entries(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL, station_id INTEGER NOT NULL REFERENCES stations(id),
        amount REAL NOT NULL, date TEXT NOT NULL,
        category TEXT DEFAULT '', party TEXT DEFAULT '', notes TEXT DEFAULT '',
        image TEXT DEFAULT '', status TEXT DEFAULT '',
        created_by INTEGER REFERENCES users(id), created_at INTEGER,
        updated_by INTEGER, updated_at INTEGER);
    CREATE INDEX IF NOT EXISTS ix_entries ON entries(station_id, type, date);
    """)
    if not con.execute("SELECT v FROM meta WHERE k='secret'").fetchone():
        con.execute("INSERT INTO meta VALUES('secret',?)", (secrets.token_hex(32),))
    con.commit()
    con.close()

def secret():
    con = db()
    s = con.execute("SELECT v FROM meta WHERE k='secret'").fetchone()["v"]
    con.close()
    return s.encode()

# ---------------------------------------------------------------- auth
def hash_pw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 200_000).hex()
    return f"{salt}${h}"

def check_pw(pw, stored):
    salt, _ = stored.split("$", 1)
    return hmac.compare_digest(hash_pw(pw, salt), stored)

def make_token(uid):
    body = base64.urlsafe_b64encode(json.dumps({"u": uid, "e": int(time.time()) + TOKEN_TTL}).encode()).decode()
    sig = hmac.new(secret(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"

def read_token(tok):
    try:
        body, sig = tok.split(".")
        if not hmac.compare_digest(sig, hmac.new(secret(), body.encode(), hashlib.sha256).hexdigest()):
            return None
        p = json.loads(base64.urlsafe_b64decode(body))
        if p["e"] < time.time():
            return None
        con = db()
        u = con.execute("SELECT * FROM users WHERE id=? AND active=1", (p["u"],)).fetchone()
        con.close()
        return dict(u) if u else None
    except Exception:
        return None

def public_user(u):
    return {k: u[k] for k in ("id", "username", "full_name", "role", "station_id", "active")}

# ---------------------------------------------------------------- http helpers
class HTTPError(Exception):
    def __init__(self, code, msg):
        self.code, self.msg = code, msg

STATUS = {200: "200 OK", 201: "201 Created", 400: "400 Bad Request", 401: "401 Unauthorized",
          403: "403 Forbidden", 404: "404 Not Found", 409: "409 Conflict", 413: "413 Payload Too Large",
          500: "500 Internal Server Error"}

def body_json(env):
    try:
        n = int(env.get("CONTENT_LENGTH") or 0)
    except ValueError:
        n = 0
    if n > MAX_IMAGE * 2:
        raise HTTPError(413, "الملف كبير جداً")
    raw = env["wsgi.input"].read(n) if n else b"{}"
    try:
        return json.loads(raw or b"{}")
    except Exception:
        raise HTTPError(400, "بيانات غير صالحة")

def need(cond, code, msg):
    if not cond:
        raise HTTPError(code, msg)

def save_image(data_url):
    """Accepts data:image/...;base64,... returns stored filename."""
    if not data_url:
        return ""
    m = re.match(r"^data:(image/(jpeg|png|webp));base64,(.+)$", data_url, re.S)
    need(m, 400, "صيغة الصورة غير مدعومة")
    raw = base64.b64decode(m.group(3))
    need(len(raw) <= MAX_IMAGE, 413, "الصورة كبيرة جداً")
    ext = {"jpeg": "jpg", "png": "png", "webp": "webp"}[m.group(2)]
    name = f"{uuid.uuid4().hex}.{ext}"
    with open(os.path.join(UPLOADS, name), "wb") as f:
        f.write(raw)
    return name

def num(v, field="المبلغ"):
    try:
        x = float(v)
    except (TypeError, ValueError):
        raise HTTPError(400, f"{field} غير صالح")
    need(x > 0, 400, f"{field} يجب أن يكون أكبر من صفر")
    return round(x, 2)

def valid_date(d):
    need(isinstance(d, str) and re.match(r"^\d{4}-\d{2}-\d{2}$", d), 400, "التاريخ غير صالح")
    return d

# ---------------------------------------------------------------- API
def api(method, path, env, user):
    q = {k: v[0] for k, v in parse_qs(env.get("QUERY_STRING", "")).items()}
    con = db()
    try:
        # ---- setup / login (no auth)
        if path == "/api/setup" and method == "GET":
            n = con.execute("SELECT COUNT(*) c FROM users WHERE role='admin'").fetchone()["c"]
            return 200, {"needs_setup": n == 0}
        if path == "/api/setup" and method == "POST":
            with _lock:
                n = con.execute("SELECT COUNT(*) c FROM users WHERE role='admin'").fetchone()["c"]
                need(n == 0, 403, "تم الإعداد مسبقاً")
                b = body_json(env)
                un, pw = (b.get("username") or "").strip(), b.get("password") or ""
                need(len(un) >= 3 and len(pw) >= 6, 400, "اسم المستخدم 3 أحرف وكلمة المرور 6 على الأقل")
                cur = con.execute("INSERT INTO users(username,full_name,pass_hash,role,created_at) VALUES(?,?,?,?,?)",
                                  (un, b.get("full_name") or "المدير", hash_pw(pw), "admin", int(time.time())))
                con.commit()
                u = dict(con.execute("SELECT * FROM users WHERE id=?", (cur.lastrowid,)).fetchone())
                return 200, {"token": make_token(u["id"]), "user": public_user(u)}
        if path == "/api/login" and method == "POST":
            b = body_json(env)
            u = con.execute("SELECT * FROM users WHERE username=? AND active=1", ((b.get("username") or "").strip(),)).fetchone()
            if not u or not check_pw(b.get("password") or "", u["pass_hash"]):
                time.sleep(0.6)
                raise HTTPError(401, "اسم المستخدم أو كلمة المرور غير صحيحة")
            return 200, {"token": make_token(u["id"]), "user": public_user(dict(u))}

        need(user, 401, "يرجى تسجيل الدخول")
        admin = user["role"] == "admin"

        if path == "/api/me":
            st = None
            if user["station_id"]:
                r = con.execute("SELECT * FROM stations WHERE id=?", (user["station_id"],)).fetchone()
                st = dict(r) if r else None
            return 200, {"user": public_user(user), "station": st}

        if path == "/api/password" and method == "POST":
            b = body_json(env)
            need(check_pw(b.get("old") or "", user["pass_hash"]), 400, "كلمة المرور الحالية غير صحيحة")
            need(len(b.get("new") or "") >= 6, 400, "كلمة المرور الجديدة 6 أحرف على الأقل")
            con.execute("UPDATE users SET pass_hash=? WHERE id=?", (hash_pw(b["new"]), user["id"]))
            con.commit()
            return 200, {"ok": True}

        # ---- stations
        if path == "/api/stations" and method == "GET":
            if admin:
                rows = con.execute("SELECT s.*, (SELECT COUNT(*) FROM users u WHERE u.station_id=s.id) users FROM stations s ORDER BY name").fetchall()
            else:
                rows = con.execute("SELECT * FROM stations WHERE id=?", (user["station_id"],)).fetchall()
            return 200, [dict(r) for r in rows]
        m = re.match(r"^/api/stations(?:/(\d+))?$", path)
        if m and method in ("POST", "PUT", "DELETE"):
            need(admin, 403, "صلاحية المدير فقط")
            sid = int(m.group(1)) if m.group(1) else None
            if method == "DELETE":
                c = con.execute("SELECT COUNT(*) c FROM entries WHERE station_id=?", (sid,)).fetchone()["c"]
                need(c == 0, 409, "لا يمكن حذف محطة تحتوي على قيود — يمكنك تعطيلها بدلاً من ذلك")
                con.execute("DELETE FROM stations WHERE id=?", (sid,))
                con.commit()
                return 200, {"ok": True}
            b = body_json(env)
            name = (b.get("name") or "").strip()
            need(re.match(r"^[A-Za-z0-9][A-Za-z0-9 .\-_/&()]{1,59}$", name), 400, "اسم المحطة يجب أن يكون بالإنكليزي")
            try:
                if method == "POST":
                    con.execute("INSERT INTO stations(name,location,active,created_at) VALUES(?,?,1,?)",
                                (name, b.get("location") or "", int(time.time())))
                else:
                    con.execute("UPDATE stations SET name=?, location=?, active=? WHERE id=?",
                                (name, b.get("location") or "", 1 if b.get("active", True) else 0, sid))
                con.commit()
            except sqlite3.IntegrityError:
                raise HTTPError(409, "اسم المحطة موجود مسبقاً")
            return 200, {"ok": True}

        # ---- users (admin only)
        if path.startswith("/api/users"):
            need(admin, 403, "صلاحية المدير فقط")
            m = re.match(r"^/api/users(?:/(\d+))?$", path)
            need(m, 404, "غير موجود")
            uid = int(m.group(1)) if m.group(1) else None
            if method == "GET":
                rows = con.execute("SELECT u.*, s.name station_name FROM users u LEFT JOIN stations s ON s.id=u.station_id ORDER BY u.role, s.name, u.username").fetchall()
                return 200, [dict(public_user(dict(r)), station_name=r["station_name"]) for r in rows]
            if method == "DELETE":
                need(uid != user["id"], 400, "لا يمكنك حذف حسابك")
                used = con.execute("SELECT COUNT(*) c FROM entries WHERE created_by=?", (uid,)).fetchone()["c"]
                if used:
                    con.execute("UPDATE users SET active=0 WHERE id=?", (uid,))
                else:
                    con.execute("DELETE FROM users WHERE id=?", (uid,))
                con.commit()
                return 200, {"ok": True, "deactivated": bool(used)}
            b = body_json(env)
            un = (b.get("username") or "").strip()
            need(re.match(r"^[A-Za-z0-9_.\-]{3,30}$", un), 400, "اسم المستخدم بالإنكليزي (3 أحرف على الأقل)")
            role = "admin" if b.get("role") == "admin" else "user"
            st = b.get("station_id") or None
            need(role == "admin" or st, 400, "اختر المحطة للمستخدم")
            try:
                if method == "POST":
                    need(len(b.get("password") or "") >= 6, 400, "كلمة المرور 6 أحرف على الأقل")
                    con.execute("INSERT INTO users(username,full_name,pass_hash,role,station_id,active,created_at) VALUES(?,?,?,?,?,1,?)",
                                (un, b.get("full_name") or "", hash_pw(b["password"]), role, st, int(time.time())))
                else:
                    if uid == user["id"]:
                        role, b["active"] = "admin", True
                    con.execute("UPDATE users SET username=?, full_name=?, role=?, station_id=?, active=? WHERE id=?",
                                (un, b.get("full_name") or "", role, st, 1 if b.get("active", True) else 0, uid))
                    if b.get("password"):
                        need(len(b["password"]) >= 6, 400, "كلمة المرور 6 أحرف على الأقل")
                        con.execute("UPDATE users SET pass_hash=? WHERE id=?", (hash_pw(b["password"]), uid))
                con.commit()
            except sqlite3.IntegrityError:
                raise HTTPError(409, "اسم المستخدم موجود مسبقاً")
            return 200, {"ok": True}

        # ---- entries
        if path == "/api/entries" and method == "GET":
            sql = ("SELECT e.*, s.name station_name, u.username created_by_name FROM entries e "
                   "JOIN stations s ON s.id=e.station_id LEFT JOIN users u ON u.id=e.created_by WHERE 1=1")
            args = []
            if not admin:
                sql += " AND e.station_id=?"; args.append(user["station_id"])
            elif q.get("station"):
                sql += " AND e.station_id=?"; args.append(int(q["station"]))
            if q.get("type") in TYPES:
                sql += " AND e.type=?"; args.append(q["type"])
            if q.get("from"):
                sql += " AND e.date>=?"; args.append(q["from"])
            if q.get("to"):
                sql += " AND e.date<=?"; args.append(q["to"])
            sql += " ORDER BY e.date DESC, e.id DESC"
            if q.get("limit"):
                sql += " LIMIT ?"; args.append(min(int(q["limit"]), 5000))
            return 200, [dict(r) for r in con.execute(sql, args).fetchall()]

        if path == "/api/entries" and method == "POST":
            b = body_json(env)
            t = b.get("type")
            need(t in TYPES, 400, "نوع القيد غير صالح")
            st = int(b.get("station_id") or 0) if admin else user["station_id"]
            need(st, 400, "حسابك غير مرتبط بمحطة")
            need(con.execute("SELECT 1 FROM stations WHERE id=? AND active=1", (st,)).fetchone(), 400, "المحطة غير فعالة")
            status = "pending" if t == "approval" else ""
            if t == "approval" and admin and b.get("status") in ("pending", "approved", "rejected"):
                status = b["status"]
            img = save_image(b.get("image"))
            cur = con.execute("INSERT INTO entries(type,station_id,amount,date,category,party,notes,image,status,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                              (t, st, num(b.get("amount")), valid_date(b.get("date")), (b.get("category") or "")[:80],
                               (b.get("party") or "")[:120], (b.get("notes") or "")[:1000], img, status, user["id"], int(time.time())))
            con.commit()
            return 201, {"id": cur.lastrowid}

        m = re.match(r"^/api/entries/(\d+)$", path)
        if m and method in ("PUT", "DELETE"):
            need(admin, 403, "التعديل والحذف من صلاحية المدير فقط")
            eid = int(m.group(1))
            old = con.execute("SELECT * FROM entries WHERE id=?", (eid,)).fetchone()
            need(old, 404, "القيد غير موجود")
            if method == "DELETE":
                con.execute("DELETE FROM entries WHERE id=?", (eid,))
                con.commit()
                if old["image"]:
                    try: os.remove(os.path.join(UPLOADS, old["image"]))
                    except OSError: pass
                return 200, {"ok": True}
            b = body_json(env)
            img = old["image"]
            if b.get("image"):
                img = save_image(b["image"])
            elif b.get("remove_image"):
                img = ""
            status = b.get("status") if b.get("status") in ("pending", "approved", "rejected") else old["status"]
            con.execute("UPDATE entries SET station_id=?, amount=?, date=?, category=?, party=?, notes=?, image=?, status=?, updated_by=?, updated_at=? WHERE id=?",
                        (int(b.get("station_id") or old["station_id"]), num(b.get("amount", old["amount"])),
                         valid_date(b.get("date", old["date"])), b.get("category", old["category"])[:80],
                         b.get("party", old["party"])[:120], b.get("notes", old["notes"])[:1000],
                         img, status, user["id"], int(time.time()), eid))
            con.commit()
            return 200, {"ok": True}

        raise HTTPError(404, "غير موجود")
    finally:
        con.close()

# ---------------------------------------------------------------- WSGI
def application(env, start):
    method, path = env["REQUEST_METHOD"], env.get("PATH_INFO", "/")
    try:
        if path.startswith("/api/"):
            auth = env.get("HTTP_AUTHORIZATION", "")
            user = read_token(auth[7:]) if auth.startswith("Bearer ") else None
            code, payload = api(method, path, env, user)
            return send_json(start, code, payload)
        if path.startswith("/files/"):
            q = parse_qs(env.get("QUERY_STRING", ""))
            user = read_token((q.get("t") or [""])[0])
            name = os.path.basename(path[7:])
            if not user:
                return send_json(start, 401, {"error": "يرجى تسجيل الدخول"})
            if user["role"] != "admin":
                con = db()
                ok = con.execute("SELECT 1 FROM entries WHERE image=? AND station_id=?", (name, user["station_id"])).fetchone()
                con.close()
                if not ok:
                    return send_json(start, 403, {"error": "غير مسموح"})
            return send_file(start, os.path.join(UPLOADS, name), private=True)
        # static
        rel = path.lstrip("/") or "index.html"
        full = os.path.normpath(os.path.join(STATIC, rel))
        if not full.startswith(STATIC) or not os.path.isfile(full):
            full = os.path.join(STATIC, "index.html")
        return send_file(start, full)
    except HTTPError as e:
        return send_json(start, e.code, {"error": e.msg})
    except Exception as e:  # pragma: no cover
        import traceback; traceback.print_exc()
        return send_json(start, 500, {"error": "خطأ في الخادم"})

def send_json(start, code, payload):
    data = json.dumps(payload, ensure_ascii=False).encode()
    start(STATUS.get(code, f"{code} X"), [("Content-Type", "application/json; charset=utf-8"),
                                          ("Content-Length", str(len(data))), ("Cache-Control", "no-store")])
    return [data]

def send_file(start, full, private=False):
    if not os.path.isfile(full):
        return send_json(start, 404, {"error": "غير موجود"})
    ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
    if ctype.startswith("text/") or ctype.endswith("javascript") or ctype.endswith("json"):
        ctype += "; charset=utf-8"
    with open(full, "rb") as f:
        data = f.read()
    cache = "private, max-age=86400" if private else "no-cache"
    start("200 OK", [("Content-Type", ctype), ("Content-Length", str(len(data))), ("Cache-Control", cache)])
    return [data]

init_db()

if __name__ == "__main__":
    import socket, sys
    from socketserver import ThreadingMixIn
    from wsgiref.simple_server import make_server, WSGIServer, WSGIRequestHandler

    class TServer(ThreadingMixIn, WSGIServer):
        daemon_threads = True

    class QuietHandler(WSGIRequestHandler):
        def log_message(self, *a):
            pass

    port = int(os.environ.get("PORT") or (sys.argv[1] if len(sys.argv) > 1 else 8080))
    try:
        ip = socket.gethostbyname(socket.gethostname())
    except Exception:
        ip = "127.0.0.1"
    print(f"Weigh Stations Ledger running:\n  http://localhost:{port}\n  http://{ip}:{port}  (phones on the same network)", flush=True)
    make_server("0.0.0.0", port, application, server_class=TServer, handler_class=QuietHandler).serve_forever()

#!/usr/bin/env python3
"""Локальная страница правок к видео.

Запуск:  python3 server.py   → http://127.0.0.1:4777
Видео кладутся в папку review/, правки пишутся в notes/<имя видео>.json,
кадры к правкам — в notes/frames/<имя видео>/<id>.jpg.
Только стандартная библиотека Python, слушает только 127.0.0.1.
"""
import json, os, re, sys, mimetypes, time, urllib.parse
import ai  # чат с Claude Code / Codex для редактора
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
REVIEW = os.path.join(ROOT, "review")
NOTES = os.path.join(ROOT, "notes")
FRAMES = os.path.join(NOTES, "frames")
STATIC = os.path.join(ROOT, "static")
PORT = int(os.environ.get("PORT", "4777"))
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm", ".mkv"}
SUB_EXT = (".vtt", ".srt")

for d in (REVIEW, NOTES, FRAMES):
    os.makedirs(d, exist_ok=True)


def safe_name(name):
    name = urllib.parse.unquote(name)
    if not name or "/" in name or "\\" in name or name.startswith("."):
        return None
    return name


def notes_path(video):
    return os.path.join(NOTES, video + ".json")


def find_subs(video):
    stem = os.path.splitext(video)[0]
    for ext in SUB_EXT:
        p = os.path.join(REVIEW, stem + ext)
        if os.path.isfile(p):
            return p
    return None


def srt_to_vtt(text):
    text = text.replace("\r\n", "\n").replace("\r", "\n").lstrip("\ufeff")
    text = re.sub(r"(\d\d:\d\d:\d\d),(\d\d\d)", r"\1.\2", text)
    return "WEBVTT\n\n" + text


def empty_notes(video):
    return {
        "video": video,
        "file": "review/" + video,
        "duration": None,
        "updated": None,
        "items": [],
    }


def read_notes(video):
    p = notes_path(video)
    if os.path.isfile(p):
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    return empty_notes(video)


# ---------- мост в редактор (папка editor/, http://127.0.0.1:7777)
EDITOR = os.environ.get("FABLECUT_URL", "http://127.0.0.1:7777")
CAT_COLOR = {"Монтаж": "blue", "Субтитры": "gold", "Эффекты": "green", "Звук": "cyan",
             "Цвет": "red", "Текст": "orange", "Другое": "purple"}


def editor_call(method, path, body=None, ctype="application/json"):
    import urllib.request
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(EDITOR + path, data=data, method=method, headers={"Content-Type": ctype})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read().decode("utf-8"))


def probe(path):
    import subprocess
    out = subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                         capture_output=True, text=True).stdout
    j = json.loads(out or "{}")
    v = next((s for s in j.get("streams", []) if s.get("codec_type") == "video"), {})
    a = next((s for s in j.get("streams", []) if s.get("codec_type") == "audio"), None)
    num, den = (v.get("r_frame_rate") or "30/1").split("/")
    fps = round(float(num) / float(den or 1), 3) if float(den or 1) else 30
    return {"duration": float(j.get("format", {}).get("duration") or 0), "width": v.get("width") or 1920,
            "height": v.get("height") or 1080, "fps": fps, "channels": (a or {}).get("channels", 0)}


TRANSLIT = dict(zip("абвгдеёжзийклмнопрстуфхцчшщъыьэюя",
    ["a","b","v","g","d","e","e","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","h","ts","ch","sh","sch","","y","","e","yu","ya"]))


def ascii_name(name):
    stem, ext = os.path.splitext(name)
    out = "".join(TRANSLIT.get(c.lower(), c) for c in stem)
    out = re.sub(r"[^A-Za-z0-9._-]+", "-", out).strip("-") or "video"
    return out + ext.lower()


def to_editor(video):
    """Создаёт в FableCut проект: ролик на V1 (+ звук на A1/A2), правки — маркерами на таймлайне."""
    import uuid
    src_path = os.path.join(REVIEW, video)
    info = probe(src_path)
    with open(src_path, "rb") as f:
        up = editor_call("POST", "/api/upload?name=" + urllib.parse.quote(ascii_name(video)), f.read(), "application/octet-stream")
    src = up["src"]
    uid = lambda p: p + uuid.uuid4().hex[:10]
    mid, lg = uid("m_"), uid("lg_")
    dur, stem = info["duration"], os.path.splitext(video)[0]
    media = {"id": mid, "name": video, "kind": "video", "src": src, "duration": dur,
             "width": info["width"], "height": info["height"], "fps": info["fps"]}
    clips = [{"id": uid("c_"), "mediaId": mid, "kind": "video", "track": "V1", "start": 0, "in": 0,
              "duration": dur, "name": stem, "props": {"volume": 0}, "linkGroup": lg}]
    for ch in range(min(max(info["channels"], 0), 2)):
        clips.append({"id": uid("c_"), "mediaId": mid, "kind": "audio", "track": "A%d" % (ch + 1), "start": 0,
                      "in": 0, "duration": dur, "name": stem,
                      "props": {"audioChannel": ch, "pan": (-1 if ch == 0 else 1) if info["channels"] > 1 else 0},
                      "linkGroup": lg})
    notes = read_notes(video)
    markers = [{"t": round(i["t"], 3),
                "label": ("✓ " if i.get("status") == "done" else "") + "%s: %s" % (i.get("category", ""), i.get("text", ""))[:80],
                "color": CAT_COLOR.get(i.get("category"), "gold")} for i in notes.get("items", [])]
    fps = info["fps"] if info["fps"] in (23.976, 24, 25, 29.97, 30, 50, 59.94, 60) else 30
    doc = {"name": stem, "width": info["width"] - info["width"] % 2, "height": info["height"] - info["height"] % 2,
           "fps": fps, "revision": 1, "panSchema": 1, "markers": sorted(markers, key=lambda m: m["t"]),
           "tracks": [{"id": t, "kind": "video"} for t in ("V3", "V2", "V1")] +
                     [{"id": t, "kind": "audio"} for t in ("A1", "A2", "A3", "A4")],
           "media": [media], "clips": clips, "reviewNotes": "video-review/notes/%s.json" % video}
    res = editor_call("POST", "/api/projects", {"action": "import", "project": doc, "name": stem + " — правки", "open": True})
    return {"ok": True, "project": res.get("id"), "url": EDITOR + "/", "markers": len(markers)}


class Handler(BaseHTTPRequestHandler):
    server_version = "VideoReview/1.0"

    def log_message(self, fmt, *args):
        if "/api/notes" in (args[0] if args else "") and "GET" in (args[0] if args else ""):
            return  # не засорять лог опросом
        sys.stderr.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % args))

    # ---------- helpers
    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, path, ctype=None, ranged=False):
        if not os.path.isfile(path):
            return self.send_error(404)
        size = os.path.getsize(path)
        ctype = ctype or mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        start, end = 0, size - 1
        rng = self.headers.get("Range") if ranged else None
        m = re.match(r"bytes=(\d*)-(\d*)", rng or "")
        if m and size:
            if m.group(1):
                start = int(m.group(1))
                if m.group(2):
                    end = min(int(m.group(2)), size - 1)
            elif m.group(2):
                start = max(0, size - int(m.group(2)))
            if start > end:
                self.send_response(416)
                self.send_header("Content-Range", "bytes */%d" % size)
                self.end_headers()
                return
            self.send_response(206)
            self.send_header("Content-Range", "bytes %d-%d/%d" % (start, end, size))
        else:
            self.send_response(200)
        length = end - start + 1
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(length))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(path, "rb") as f:
            f.seek(start)
            left = length
            try:
                while left > 0:
                    chunk = f.read(min(1 << 20, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def read_body(self, limit=20 << 20):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise ValueError("too large")
        return self.rfile.read(n)

    # ---------- routes
    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        path = url.path
        if path in ("/", "/index.html"):
            return self.send_file(os.path.join(STATIC, "index.html"))
        if path.startswith("/static/"):
            rel = os.path.normpath(urllib.parse.unquote(path[len("/static/"):]))
            if rel.startswith(".."):
                return self.send_error(403)
            return self.send_file(os.path.join(STATIC, rel))
        if path == "/api/ai/engines":
            body = json.dumps(ai.engines()).encode("utf-8")
            self.send_response(200); self.send_header("Content-Type", "application/json"); self.cors()
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        if path == "/api/videos":
            out = []
            for name in sorted(os.listdir(REVIEW), key=lambda s: s.lower()):
                p = os.path.join(REVIEW, name)
                if name.startswith(".") or not os.path.isfile(p):
                    continue
                if os.path.splitext(name)[1].lower() not in VIDEO_EXT:
                    continue
                n = read_notes(name)
                items = n.get("items", [])
                out.append({
                    "name": name,
                    "size": os.path.getsize(p),
                    "mtime": os.path.getmtime(p),
                    "subs": bool(find_subs(name)),
                    "total": len(items),
                    "open": sum(1 for i in items if i.get("status") != "done"),
                })
            return self.send_json(out)
        if path.startswith("/api/notes/"):
            video = safe_name(path[len("/api/notes/"):])
            if not video:
                return self.send_error(400)
            return self.send_json(read_notes(video))
        if path.startswith("/video/"):
            video = safe_name(path[len("/video/"):])
            if not video:
                return self.send_error(400)
            return self.send_file(os.path.join(REVIEW, video), ranged=True)
        if path.startswith("/subs/"):
            video = safe_name(path[len("/subs/"):])
            p = find_subs(video) if video else None
            if not p:
                return self.send_error(404)
            with open(p, encoding="utf-8", errors="replace") as f:
                txt = f.read()
            if p.endswith(".srt"):
                txt = srt_to_vtt(txt)
            body = txt.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/vtt; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        if path.startswith("/notes/frames/"):
            rel = os.path.normpath(urllib.parse.unquote(path[len("/notes/frames/"):]))
            if rel.startswith(".."):
                return self.send_error(403)
            return self.send_file(os.path.join(FRAMES, rel))
        self.send_error(404)

    def do_PUT(self):
        path = urllib.parse.urlparse(self.path).path
        if not path.startswith("/api/notes/"):
            return self.send_error(404)
        video = safe_name(path[len("/api/notes/"):])
        if not video:
            return self.send_error(400)
        try:
            data = json.loads(self.read_body().decode("utf-8"))
        except Exception as e:
            return self.send_json({"error": str(e)}, 400)
        data["video"] = video
        data["file"] = "review/" + video
        data["updated"] = time.strftime("%Y-%m-%dT%H:%M:%S")
        data["items"] = sorted(data.get("items", []), key=lambda i: (i.get("t") or 0))
        p = notes_path(video)
        tmp = p + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        os.replace(tmp, p)
        self.send_json({"ok": True, "updated": data["updated"]})

    # ---------- чат ИИ (вызывается со страницы редактора на :7777)
    EDITOR_ORIGINS = ("http://127.0.0.1:7777", "http://localhost:7777")

    def cors(self):
        o = self.headers.get("Origin")
        if o in self.EDITOR_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", o)
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def ai_chat(self):
        try:
            req = json.loads(self.read_body().decode("utf-8"))
        except Exception as e:
            return self.send_json({"error": str(e)}, 400)
        engine = req.get("engine") if req.get("engine") in ("claude", "codex") else "claude"
        prompt = (req.get("prompt") or "").strip()[:8000]
        if not prompt:
            return self.send_json({"error": "пустой запрос"}, 400)
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.cors()
        self.end_headers()
        def emit(ev):
            try:
                self.wfile.write((json.dumps(ev, ensure_ascii=False) + "\n").encode("utf-8")); self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass
        try:
            ai.run(engine, prompt, (req.get("session") or "").strip() or None, emit, req.get("lang") or "ru")
        except Exception as e:
            emit({"t": "error", "v": str(e)})
        emit({"t": "done"})
        self.close_connection = True

    def do_POST(self):
        url = urllib.parse.urlparse(self.path)
        if url.path == "/api/ai":
            return self.ai_chat()
        if url.path.startswith("/api/to-editor/"):
            video = safe_name(url.path[len("/api/to-editor/"):])
            if not video or not os.path.isfile(os.path.join(REVIEW, video)):
                return self.send_error(404)
            try:
                return self.send_json(to_editor(video))
            except Exception as e:
                return self.send_json({"error": str(e)}, 502)
        if not url.path.startswith("/api/frame/"):
            return self.send_error(404)
        video = safe_name(url.path[len("/api/frame/"):])
        q = urllib.parse.parse_qs(url.query)
        fid = (q.get("id") or [""])[0]
        if not video or not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", fid):
            return self.send_error(400)
        d = os.path.join(FRAMES, video)
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, fid + ".jpg"), "wb") as f:
            f.write(self.read_body())
        self.send_json({"ok": True, "frame": "notes/frames/%s/%s.jpg" % (video, fid)})

    def do_DELETE(self):
        url = urllib.parse.urlparse(self.path)
        if not url.path.startswith("/api/frame/"):
            return self.send_error(404)
        video = safe_name(url.path[len("/api/frame/"):])
        fid = (urllib.parse.parse_qs(url.query).get("id") or [""])[0]
        if not video or not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", fid):
            return self.send_error(400)
        p = os.path.join(FRAMES, video, fid + ".jpg")
        if os.path.isfile(p):
            os.remove(p)
        self.send_json({"ok": True})


if __name__ == "__main__":
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError as e:
        if e.errno in (48, 98):  # порт занят: скорее всего, страница уже запущена
            print("Сервер уже работает: http://127.0.0.1:%d — открываю в браузере." % PORT)
            if sys.platform == "darwin":
                os.system("open http://127.0.0.1:%d" % PORT)
            sys.exit(0)
        raise
    print("Правки к видео: http://127.0.0.1:%d  (папка с видео: %s)" % (PORT, REVIEW))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass

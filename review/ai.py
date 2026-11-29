"""Чат с ИИ для редактора REVIEW: запускает Claude Code или Codex в фоне и отдаёт ответ потоком.

POST /api/ai  {"engine": "claude"|"codex", "prompt": "...", "session": "<id или пусто>"}
→ поток NDJSON-событий: {"t":"text","v":...} {"t":"tool","v":...} {"t":"session","v":id}
                         {"t":"error","v":...} {"t":"done"}
Оба движка работают в папке проектов редактора (~/REVIEW-projects) и правят монтаж через MCP fablecut.
"""
import glob, json, os, shutil, subprocess

HOME = os.path.expanduser("~")
WORKDIR = os.environ.get("FABLECUT_DATA_DIR", os.path.join(HOME, "REVIEW-projects"))
NOTES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "notes")
SYSTEM = (
    "Ты — ассистент монтажа внутри видеоредактора REVIEW (это FableCut). Проект открыт в браузере "
    "и обновляется сразу. Правь монтаж только через инструменты MCP fablecut (сначала fablecut_status, "
    "при необходимости fablecut_docs). Правки к видео лежат в " + NOTES + "/*.json. "
    "Отвечай по-русски, коротко: что сделал и что проверить. Ничего не удаляй без явной просьбы."
)


SYSTEM_EN = (
    "You are the editing assistant inside the REVIEW video editor (built on FableCut). The project is open in the browser "
    "and updates live. Edit only through the fablecut MCP tools (start with fablecut_status, use fablecut_docs when needed). "
    "Video review notes live in " + NOTES + "/*.json. "
    "Reply in English, briefly: what you changed and what to check. Never delete anything unless asked."
)


def claude_bin():
    env = os.environ.get("CLAUDE_BIN")
    if env and os.path.isfile(env):
        return env
    for p in (shutil.which("claude"), os.path.join(HOME, ".local/bin/claude"), os.path.join(HOME, ".claude/local/claude"),
              "/opt/homebrew/bin/claude", "/usr/local/bin/claude"):
        if p and os.path.isfile(p):
            return p
    found = glob.glob(os.path.join(HOME, "Library/Application Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude"))
    if found:
        def ver(p):
            v = p.split("/claude-code/")[1].split("/")[0]
            return [int(x) if x.isdigit() else 0 for x in v.split(".")]
        return sorted(found, key=ver)[-1]
    return None


def codex_bin():
    for p in (shutil.which("codex"), os.path.join(HOME, ".local/bin/codex"), "/opt/homebrew/bin/codex"):
        if p and os.path.isfile(p):
            return p
    return None


def engines():
    return {"claude": bool(claude_bin()), "codex": bool(codex_bin())}


AUTH_HINTS = {
    "claude": "Claude Code не вошёл в аккаунт. Один раз выполните в Терминале: curl -fsSL https://claude.ai/install.sh | bash — потом claude и внутри /login. После входа чат заработает.",
    "codex": "Codex не может ответить: {msg}. Проверьте вход и провайдера командой codex login в Терминале.",
}
AUTH_HINTS_EN = {
    "claude": "Claude Code is not signed in. Run once in Terminal: curl -fsSL https://claude.ai/install.sh | bash — then claude and /login inside it. The chat works after that.",
    "codex": "Codex could not answer: {msg}. Check your sign-in and provider with codex login in Terminal.",
}


def _watchdog(p, limit=600):
    """Через 10 минут без завершения процесс останавливается, чтобы чат не висел вечно."""
    import threading
    t = threading.Timer(limit, lambda: p.poll() is None and p.kill())
    t.daemon = True; t.start()


LANG = {"v": "ru"}


def sys_prompt():
    return SYSTEM_EN if LANG["v"] == "en" else SYSTEM


def hint(kind):
    return (AUTH_HINTS_EN if LANG["v"] == "en" else AUTH_HINTS)[kind]


def run(engine, prompt, session, emit, lang="ru"):
    """Запускает движок и вызывает emit(dict) на каждое событие."""
    LANG["v"] = "en" if lang == "en" else "ru"
    os.makedirs(WORKDIR, exist_ok=True)
    if engine == "codex":
        return _run_codex(prompt, session, emit)
    return _run_claude(prompt, session, emit)


def _run_claude(prompt, session, emit):
    b = claude_bin()
    if not b:
        emit({"t": "error", "v": "Claude Code не найден на этом Mac."}); return
    cmd = [b, "-p", prompt, "--output-format", "stream-json", "--verbose",
           "--append-system-prompt", sys_prompt(),
           "--allowedTools", "mcp__review", "mcp__fablecut", "Read", "Glob", "Grep"]
    if session:
        cmd += ["--resume", session]
    p = subprocess.Popen(cmd, cwd=WORKDIR, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    _watchdog(p)
    got_text, tail = False, []
    for line in p.stdout:
        line = line.strip()
        if not line.startswith("{"):
            if line: tail.append(line)
            continue
        try:
            ev = json.loads(line)
        except ValueError:
            continue
        typ = ev.get("type")
        if typ == "system" and ev.get("subtype") == "init":
            emit({"t": "session", "v": ev.get("session_id")})
        elif typ == "assistant":
            for part in (ev.get("message") or {}).get("content") or []:
                if part.get("type") == "text" and part.get("text", "").strip():
                    got_text = True
                    txt = part["text"]
                    if "Failed to authenticate" in txt or "OAuth" in txt or "/login" in txt:
                        emit({"t": "error", "v": hint("claude")})
                    else:
                        emit({"t": "text", "v": txt})
                elif part.get("type") == "tool_use":
                    emit({"t": "tool", "v": _tool_name(part.get("name", ""))})
        elif typ == "result":
            if ev.get("session_id"):
                emit({"t": "session", "v": ev["session_id"]})
            if ev.get("is_error") and not got_text:
                emit({"t": "error", "v": ev.get("result") or "Claude Code вернул ошибку"})
    p.wait()
    msg = " ".join(tail)
    if not got_text:
        if "authenticate" in msg.lower() or "login" in msg.lower() or "oauth" in msg.lower():
            emit({"t": "error", "v": hint("claude").format(bin=b)})
        elif msg:
            emit({"t": "error", "v": msg[-600:]})


def _run_codex(prompt, session, emit):
    b = codex_bin()
    if not b:
        emit({"t": "error", "v": "Codex не найден на этом Mac."}); return
    full = sys_prompt() + ("\n\nTask: " if LANG["v"] == "en" else "\n\nЗадача: ") + prompt
    if session:
        cmd = [b, "exec", "resume", session, "--json", "--skip-git-repo-check", full]
    else:
        cmd = [b, "exec", "--json", "--skip-git-repo-check", "-C", WORKDIR, full]
    p = subprocess.Popen(cmd, cwd=WORKDIR, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    _watchdog(p)
    got_text, last_err = False, ""
    for line in p.stdout:
        line = line.strip()
        if not line.startswith("{"):
            continue
        try:
            ev = json.loads(line)
        except ValueError:
            continue
        typ = ev.get("type", "")
        if typ == "thread.started":
            emit({"t": "session", "v": ev.get("thread_id")})
        elif typ in ("item.completed", "item.started"):
            it = ev.get("item") or {}
            if typ == "item.completed" and it.get("type") == "agent_message" and it.get("text"):
                got_text = True
                emit({"t": "text", "v": it["text"]})
            elif typ == "item.started" and it.get("type") in ("mcp_tool_call", "command_execution"):
                emit({"t": "tool", "v": _tool_name(it.get("tool") or it.get("command") or "")})
        elif typ in ("error", "turn.failed"):
            last_err = ev.get("message") or (ev.get("error") or {}).get("message") or last_err
    p.wait()
    if not got_text and last_err:
        emit({"t": "error", "v": hint("codex").format(msg=last_err[:300])})


TOOL_RU = {
    "fablecut_status": "смотрю проект", "fablecut_get_project": "читаю таймлайн", "fablecut_patch_project": "правлю таймлайн",
    "fablecut_set_project": "перезаписываю проект", "fablecut_frame": "смотрю кадр", "fablecut_captions": "делаю субтитры",
    "fablecut_transcribe": "расшифровываю речь", "fablecut_export": "экспортирую", "fablecut_import_media": "импортирую файл",
    "fablecut_docs": "читаю справку", "fablecut_silence": "ищу паузы", "fablecut_beats": "ищу биты", "fablecut_music": "ищу музыку",
    "Read": "читаю файл", "Glob": "ищу файлы", "Grep": "ищу в файлах",
}


TOOL_EN = {
    "fablecut_status": "checking the project", "fablecut_get_project": "reading the timeline", "fablecut_patch_project": "editing the timeline",
    "fablecut_set_project": "rewriting the project", "fablecut_frame": "looking at a frame", "fablecut_captions": "making captions",
    "fablecut_transcribe": "transcribing speech", "fablecut_export": "exporting", "fablecut_import_media": "importing a file",
    "fablecut_docs": "reading the manual", "fablecut_silence": "finding pauses", "fablecut_beats": "finding beats", "fablecut_music": "finding music",
    "Read": "reading a file", "Glob": "finding files", "Grep": "searching files",
}


def _tool_name(n):
    short = n.split("__")[-1] if "__" in n else n
    return (TOOL_EN if LANG["v"] == "en" else TOOL_RU).get(short, short)

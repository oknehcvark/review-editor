#!/usr/bin/env python3
"""Тема Yango Ads для FableCut. Берёт style.css из FableCut, перекрашивает
фиолетовый акцент в лимонный Yango и пишет yango/style.css.
После `git pull` просто запустить снова: python3 yango/build-theme.py"""
import re, os
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(APP, "style.css"), encoding="utf-8").read()

REPL = [
    (r"#7b6cff", "#e1fa00"), (r"#9a8fff", "#eeff5c"), (r"#cfc8ff", "#f2ffc8"),
    (r"#4f8cff", "#e1fa00"), (r"#b9d0ff", "#f2ffc8"), (r"#3d5afe", "#e1fa00"),
    (r"rgba\(\s*123,\s*108,\s*255", "rgba(225, 250, 0"),
    (r"rgba\(\s*56,\s*189,\s*248", "rgba(225, 250, 0"), (r"#38bdf8", "#e1fa00"),
    (r"url\((['\"]?)(?!data:|https?:|/)", r"url(\1../"),  # пути относительно yango/
]
css = src
for a, b in REPL:
    css = re.sub(a, b, css, flags=re.I)
# клипы на таймлайне: без радуги, сплошной графит
css = re.sub(r"linear-gradient\(180deg, #[0-9a-f]{6}33, #[0-9a-f]{6}11\), #[0-9a-f]{6}", "#323236", css, flags=re.I)
# полосатые клипы (коррекция, null) и обводка аудио: тоже графит/нейтраль
css = re.sub(r"(repeating-linear-gradient\([^;]*?\)),\s*#(155e75|4a2430)", r"\1, #323236", css, flags=re.I)
css = re.sub(r"#ff6b6b22", "#e1fa0022", css, flags=re.I)
css = re.sub(r"#a5e07588", "#ffffff55", css, flags=re.I)
# один цвет: градиенты акцента → сплошной лимонный
css = re.sub(r"linear-gradient\([^;{}]*?var\(--accent\),\s*var\(--accent-2\)\)", "var(--accent)", css)

# белый текст на лимонном фоне не читается → тёмный
def fix_block(m):
    body = m.group(2)
    if re.search(r"background(-color)?:\s*(#e1fa00|var\(--accent\))\s*[;}]", body + ";"):
        body = re.sub(r"(?<![-\w])color:\s*#fff(fff)?\b", "color: #131b21", body)
        body = re.sub(r"border:\s*solid #fff", "border: solid #131b21", body)
    return m.group(1) + body + "}"
css = re.sub(r"([^{}]+\{)([^{}]*)\}", fix_block, css)


# ───────── светлая тема: для каждого правила с «тёмными» цветами — override под html.fc-light ─────────
def parse(c):
    c = c.strip().lower()
    if c.startswith("#"):
        h = c[1:]
        if len(h) in (3, 4): h = "".join(x * 2 for x in h)
        r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1
        return r, g, b, a
    m = re.match(r"rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)", c)
    if not m: return None
    a = m.group(4)
    a = 1 if a is None else (float(a[:-1]) / 100 if a.endswith("%") else float(a))
    return float(m.group(1)), float(m.group(2)), float(m.group(3)), a

def fmt(r, g, b, a):
    r, g, b = (max(0, min(255, round(x))) for x in (r, g, b))
    return "#%02x%02x%02x" % (r, g, b) if a >= 0.999 else "rgba(%d, %d, %d, %.3g)" % (r, g, b, a)

KEEP_SEL = re.compile(r"monitor|preview|canvas|scope|wheel|swatch|hue|meter|thumb|toast|kbd", re.I)

def to_light(col, prop):
    v = parse(col)
    if not v: return None
    r, g, b, a = v
    mx, mn = max(r, g, b), min(r, g, b)
    if prop.startswith("box-shadow") or prop.startswith("text-shadow"):
        return None
    if mx - mn < 30:                       # нейтральный серый → инверсия яркости
        L = (r + g + b) / 3
        if prop in ("color", "fill", "stroke"):
            nl = 24 if L > 200 else (60 if L > 150 else (110 if L > 100 else 255 - L))
        else:
            nl = 255 - L
            if a >= 0.999: nl = max(nl, 210) if L < 60 else nl
        return fmt(nl, nl, nl, a)
    # цветной: лимонный и светлые оттенки как текст → тёмная олива / темнее
    if prop in ("color", "fill", "stroke") and (r + g + b) / 3 > 150:
        if g > 200 and r > 180 and b < 210 and g - b > 40:  return "#5f6b00"   # лимонные оттенки
        return fmt(r * .55, g * .55, b * .55, a)
    return None

COLOR_RX = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)")
def light_overrides(css):
    out = []
    body = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    for m in re.finditer(r"([^{}@;]+)\{([^{}]*)\}", body):
        sel, decls = m.group(1).strip(), m.group(2)
        if not sel or sel.startswith(("@", "from", "to", ":root")) or re.match(r"^[\d.%,\s]+$", sel): continue
        if KEEP_SEL.search(sel): continue
        on_lemon = re.search(r"background[^;]*(#e1fa00(?![0-9a-f])|var\(--accent\))", decls, re.I)
        new = []
        for d in decls.split(";"):
            if ":" not in d: continue
            prop, val = d.split(":", 1)
            prop = prop.strip().lower()
            if prop.startswith("--") or not re.match(r"(background|color|border|outline|fill|stroke|box-shadow)", prop): continue
            if prop in ("color", "fill", "stroke") and re.search(r"var\(--accent(-2)?\)", val) and not on_lemon:
                new.append("%s:var(--accent-text)" % prop); continue
            if "var(" in val and not COLOR_RX.search(val): continue
            if on_lemon and prop in ("color", "fill", "stroke"): continue
            changed = [False]
            def rep(mm):
                t = to_light(mm.group(0), prop)
                if t: changed[0] = True; return t
                return mm.group(0)
            nv = COLOR_RX.sub(rep, val)
            if changed[0]: new.append("%s:%s" % (prop, nv.strip()))
        if new:
            sels = ",".join("html.fc-light " + x.strip() for x in sel.split(",") if x.strip())
            out.append(sels + "{" + ";".join(new) + "}")
    return "\n".join(out)

light = light_overrides(css)
extra = open(os.path.join(APP, "yango", "yango.css"), encoding="utf-8").read()
imports = "\n".join(l for l in extra.splitlines() if l.startswith("@import"))
extra = "\n".join(l for l in extra.splitlines() if not l.startswith("@import"))
# @import обязан стоять в самом начале файла
open(os.path.join(APP, "yango", "style.css"), "w", encoding="utf-8").write(imports + "\n" + css + "\n\n/* ═════ светлая тема (сгенерировано) ═════ */\n" + light + "\n\n" + extra)
print("yango/style.css готов")

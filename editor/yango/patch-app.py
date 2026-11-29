#!/usr/bin/env python3
"""Патчи REVIEW поверх app.js и index.html FableCut. Идемпотентно: можно запускать сколько угодно,
в том числе после `git pull`. Каждый патч помечен /*REVIEW:...*/.
Запуск: python3 yango/patch-app.py"""
import os, re, sys
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p_js = os.path.join(APP, "app.js")
js = open(p_js, encoding="utf-8").read()
fail = []

def patch(tag, old, new, count=1):
    global js
    if "/*REVIEW:%s*/" % tag in js:
        return
    if old not in js:
        fail.append(tag); return
    js = js.replace(old, new.replace("@@", "/*REVIEW:%s*/" % tag), count)

PIN = ["pinTLx", "pinTLy", "pinTRx", "pinTRy", "pinBRx", "pinBRy", "pinBLx", "pinBLy"]

# 1. свойства по умолчанию
patch("pin-defaults",
  "  cornerRadius: 0,                             // px, rounded corners (PiP look)\n",
  "  cornerRadius: 0,                             // px, rounded corners (PiP look)\n"
  "  @@ pinTLx: 0, pinTLy: 0, pinTRx: 0, pinTRy: 0, pinBRx: 0, pinBRy: 0, pinBLx: 0, pinBLy: 0,  // corner pin, % of picture\n")
# 2. анимируемые
patch("pin-anim",
  '"temperature", "tint", "vignette", "cornerRadius", "shake", "rgbSplit", "grain",',
  '"temperature", "tint", "vignette", "cornerRadius", "shake", "rgbSplit", "grain", @@ ' + ", ".join('"%s"' % k for k in PIN) + ",")
patch("pin-kflabel",
  '  cornerRadius: "Radius", shake: "Shake", rgbSplit: "RGB", grain: "Grain",',
  '  cornerRadius: "Radius", shake: "Shake", rgbSplit: "RGB", grain: "Grain", @@ pinTLx: "Pin TL X", pinTLy: "Pin TL Y", pinTRx: "Pin TR X", pinTRy: "Pin TR Y", pinBRx: "Pin BR X", pinBRy: "Pin BR Y", pinBLx: "Pin BL X", pinBLy: "Pin BL Y",')
# 3. отрисовка картинки клипа через corner pin
patch("pin-draw1",
  "      ctx2d.drawImage(processed, 0, 0, processed.width, processed.height, -dw / 2, -dh / 2, dw, dh);",
  "      if (!(self.YPin && YPin.draw(ctx2d, processed, 0, 0, processed.width, processed.height, dw, dh, p))) @@ ctx2d.drawImage(processed, 0, 0, processed.width, processed.height, -dw / 2, -dh / 2, dw, dh);")
patch("pin-draw2",
  "      ctx2d.drawImage(graded, 0, 0, graded.width, graded.height, -dw / 2, -dh / 2, dw, dh);",
  "      if (!(self.YPin && YPin.draw(ctx2d, graded, 0, 0, graded.width, graded.height, dw, dh, p))) @@ ctx2d.drawImage(graded, 0, 0, graded.width, graded.height, -dw / 2, -dh / 2, dw, dh);")
patch("pin-draw3",
  "      ctx2d.drawImage(src, sx, sy, cw, ch, -dw / 2, -dh / 2, dw, dh);\n    }\n    ctx2d.filter = \"none\";",
  "      if (!(self.YPin && YPin.draw(ctx2d, src, sx, sy, cw, ch, dw, dh, p))) @@ ctx2d.drawImage(src, sx, sy, cw, ch, -dw / 2, -dh / 2, dw, dh);\n    }\n    ctx2d.filter = \"none\";")
# виньетка и зерно — прямоугольник; при искажении не рисуем, чтобы не торчали углы
patch("pin-vignette",
  "    if (p.vignette > 0) {\n      const g = ctx2d.createRadialGradient(",
  "    if (p.vignette > 0 && !(self.YPin && YPin.active(p))) { @@\n      const g = ctx2d.createRadialGradient(")
# 4. ручки на мониторе
patch("pin-overlay",
  "  ctx2d.beginPath(); ctx2d.arc(hd.rotate.x, hd.rotate.y, hs * 1.1, 0, Math.PI * 2);\n  ctx2d.fillStyle = \"#ffce5c\"; ctx2d.fill(); ctx2d.stroke();",
  "  ctx2d.beginPath(); ctx2d.arc(hd.rotate.x, hd.rotate.y, hs * 1.1, 0, Math.PI * 2);\n  ctx2d.fillStyle = \"#ffce5c\"; ctx2d.fill(); ctx2d.stroke();\n  if (self.YPin) YPin.drawOverlay(ctx2d, ep, b, hs, lw); @@")
patch("pin-down",
  "    if (runtime.anchorTool) {   // Anchor tool: the anchor point follows the pointer, the picture stays put",
  "    const pinHit = self.YPin && cur.kind !== \"text\" && cur.kind !== \"shape\" && YPin.hit(propsAtPlayhead(cur), b, pt, grab); @@\n"
  "    if (pinHit) {\n      canvasDrag = { mode: \"pin\", id: cur.id, corner: pinHit };\n    } else\n"
  "    if (runtime.anchorTool) {   // Anchor tool: the anchor point follows the pointer, the picture stays put")
patch("pin-move",
  "  if (canvasDrag.mode === \"move\") {\n    const d = screenDeltaToParent(",
  "  if (canvasDrag.mode === \"pin\") { @@\n    const b = clipBounds(c, evalProps(c, state.time), W, H);\n    YPin.dragTo(c, canvasDrag.corner, toLocal(pt, b), b);\n  } else\n"
  "  if (canvasDrag.mode === \"move\") {\n    const d = screenDeltaToParent(")
# 5. раздел в инспекторе
row = lambda lbl, n: ('      ${row("%s", `<input type="number" data-k="pin%sx" step="0.5" value="${+p.pin%sx || 0}" style="max-width:58px">'
                      '<input type="number" data-k="pin%sy" step="0.5" value="${+p.pin%sy || 0}" style="max-width:58px">`, "", "pin%sx,pin%sy")}\n') % (lbl, n, n, n, n, n, n)
patch("pin-insp",
  "      ${check(\"Flip V\", \"flipV\", p.flipV)}\n    </div>`;\n  }",
  "      ${check(\"Flip V\", \"flipV\", p.flipV)}\n    </div>`;\n"
  "    @@ html += `<div class=\"insp-section pin-section\"><h3>Distort</h3>\n"
  "      <div class=\"pin-actions\"><button type=\"button\" class=\"btn tiny${self.YPin && YPin.tool.on ? \" on\" : \"\"}\" data-pin-tool onclick=\"YPin.toggle()\" title=\"Drag the four corners on the monitor (Esc — done)\">Edit corners</button>"
  "<button type=\"button\" class=\"btn tiny\" onclick=\"YPin.reset()\" title=\"Straighten all four corners\">Reset</button></div>\n"
  "      <div class=\"insp-note\">Corner shift, % of the picture: X / Y</div>\n"
  + row("Top left", "TL") + row("Top right", "TR") + row("Bottom right", "BR") + row("Bottom left", "BL") +
  "    </div>`;\n  }")

if fail:
    print("НЕ ПРИМЕНИЛИСЬ (FableCut изменился, нужно поправить патч):", ", ".join(fail)); sys.exit(1)
open(p_js, "w", encoding="utf-8").write(js)

# index.html: тема, перевод, искажение
p_html = os.path.join(APP, "index.html")
h = open(p_html, encoding="utf-8").read()
h = h.replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="yango/style.css">')
h = h.replace('<link rel="icon" href="/favicon.svg" type="image/svg+xml">', '<link rel="icon" href="/yango/favicon.svg" type="image/svg+xml">')
if "yango/i18n.js" not in h:
    h = h.replace('<script src="loudness.js"></script>', '<script src="yango/ru.js"></script>\n<script src="yango/i18n.js"></script>\n<script src="loudness.js"></script>')
if "yango/corner-pin.js" not in h:
    h = h.replace('<script src="app.js"></script>', '<script src="yango/corner-pin.js"></script>\n<script src="app.js"></script>')
# видимые следы FableCut: заголовок вкладки, логотип, иконки, язык
h = h.replace('<html lang="en">', '<html lang="ru">')
h = h.replace('<title>FableCut - Video Editor</title>', '<title>REVIEW — видеоредактор</title>')
h = h.replace('<div class="logo"><span class="logo-mark">▶</span> Fable<b>Cut</b></div>', '<div class="logo"><span class="logo-mark">▶</span> <b class="review-mark">REVIEW</b></div>')
h = h.replace('<link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png">', '<link rel="icon" href="/yango/favicon-32.png" sizes="32x32" type="image/png">\n<link rel="apple-touch-icon" href="/yango/icon-180.png">')
h = h.replace('<meta name="theme-color" content="#0e0e10">', '<meta name="theme-color" content="#f2f2f3">')
if "yango/review-ui.js" not in h:
    h = h.replace('<script src="app.js"></script>', '<script src="app.js"></script>\n<script src="yango/review-ui.js"></script>')
open(p_html, "w", encoding="utf-8").write(h)
print("патчи REVIEW применены")

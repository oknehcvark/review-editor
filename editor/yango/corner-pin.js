/* REVIEW: искажение по углам (corner pin) для FableCut.
   Картинка клипа рисуется в четырёхугольник с перспективой через WebGL (гомография),
   затем копируется на холст программы. Превью и экспорт идут через один и тот же путь.
   Свойства клипа: pinTLx pinTLy pinTRx pinTRy pinBRx pinBRy pinBLx pinBLy —
   сдвиг угла в % ширины / высоты картинки (0 = без искажения), все анимируются. */
(() => {
  const KEYS = ["pinTLx", "pinTLy", "pinTRx", "pinTRy", "pinBRx", "pinBRy", "pinBLx", "pinBLy"];
  const CORNERS = [["TL", -1, -1], ["TR", 1, -1], ["BR", 1, 1], ["BL", -1, 1]];

  let gl = null, cv = null, prog = null, tex = null, loc = {};

  function init() {
    if (gl) return true;
    cv = document.createElement("canvas");
    gl = cv.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl) return false;
    const vs = `attribute vec2 a; varying vec2 q; uniform vec4 box;
      void main(){ q = box.xy + (a * 0.5 + 0.5) * box.zw; gl_Position = vec4(a.x, -a.y, 0., 1.); }`;
    const fs = `precision highp float; varying vec2 q;
      uniform mat3 Hi; uniform sampler2D t; uniform vec4 src; uniform vec2 qs;
      void main(){
        vec3 p = Hi * vec3(q, 1.);
        vec2 uv = p.xy / p.z;
        if (uv.x < -0.002 || uv.x > 1.002 || uv.y < -0.002 || uv.y > 1.002) discard;
        float e = min(min(uv.x, 1. - uv.x) * qs.x, min(uv.y, 1. - uv.y) * qs.y);
        vec4 c = texture2D(t, src.xy + clamp(uv, 0., 1.) * src.zw);
        gl_FragColor = c * clamp(e + 0.5, 0., 1.);
      }`;
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["Hi", "t", "src", "qs", "box"]) loc[n] = gl.getUniformLocation(prog, n);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
                          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    return true;
  }

  const active = p => KEYS.some(k => +p[k]);

  /** Углы картинки в локальных координатах клипа (центр = 0,0), с учётом сдвигов. */
  function quad(p, w, h) {
    return CORNERS.map(([n, sx, sy]) => ({
      x: sx * w / 2 + (+p["pin" + n + "x"] || 0) / 100 * w,
      y: sy * h / 2 + (+p["pin" + n + "y"] || 0) / 100 * h,
    }));
  }

  // гомография единичного квадрата (0,0)(1,0)(1,1)(0,1) → четырёхугольник (Heckbert)
  function squareToQuad(P) {
    const [p0, p1, p2, p3] = P;
    const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y;
    const sx = p0.x - p1.x + p2.x - p3.x, sy = p0.y - p1.y + p2.y - p3.y;
    let g = 0, h = 0;
    if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) {
      const den = dx1 * dy2 - dx2 * dy1;
      g = (sx * dy2 - dx2 * sy) / den;
      h = (dx1 * sy - sx * dy1) / den;
    }
    return [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x,
            p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y,
            g, h, 1];
  }
  function inv3(m) {
    const [a, b, c, d, e, f, g, h, i] = m;
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
    const det = a * A + b * B + c * C;
    if (Math.abs(det) < 1e-12) return null;
    const k = 1 / det;
    return [A * k, -(b * i - c * h) * k, (b * f - c * e) * k,
            B * k, (a * i - c * g) * k, -(a * f - c * d) * k,
            C * k, -(a * h - b * g) * k, (a * e - b * d) * k];
  }
  const texSize = img => [img.videoWidth || img.displayWidth || img.naturalWidth || img.width,
                          img.videoHeight || img.displayHeight || img.naturalHeight || img.height];

  /** Нарисовать img (кадр sx,sy,sw,sh) в прямоугольник dw×dh с искажением. false — искажения нет. */
  function draw(ctx, img, sx, sy, sw, sh, dw, dh, p) {
    if (!p || !active(p) || !init()) return false;
    const Q = quad(p, dw, dh);
    const minX = Math.floor(Math.min(...Q.map(q => q.x))), maxX = Math.ceil(Math.max(...Q.map(q => q.x)));
    const minY = Math.floor(Math.min(...Q.map(q => q.y))), maxY = Math.ceil(Math.max(...Q.map(q => q.y)));
    let bw = maxX - minX, bh = maxY - minY;
    if (bw < 1 || bh < 1) return true;
    const k = Math.min(1, 4096 / Math.max(bw, bh));          // предел размера текстуры
    const W = Math.max(1, Math.round(bw * k)), H = Math.max(1, Math.round(bh * k));
    const Hi = inv3(squareToQuad(Q));
    if (!Hi) return true;
    const [iw, ih] = texSize(img);
    if (!iw || !ih) return false;
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
    catch (e) { return false; }
    // mat3 в GLSL по столбцам
    gl.uniformMatrix3fv(loc.Hi, false, new Float32Array([Hi[0], Hi[3], Hi[6], Hi[1], Hi[4], Hi[7], Hi[2], Hi[5], Hi[8]]));
    gl.uniform4f(loc.src, sx / iw, sy / ih, sw / iw, sh / ih);
    gl.uniform2f(loc.qs, Math.max(1, dw), Math.max(1, dh));
    gl.uniform4f(loc.box, minX, minY, bw, bh);
    gl.uniform1i(loc.t, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    ctx.drawImage(cv, 0, 0, W, H, minX, minY, bw, bh);
    return true;
  }

  // ── инструмент на мониторе ──
  const tool = { on: false };
  function toggle(force) {
    tool.on = force == null ? !tool.on : !!force;
    document.querySelectorAll("[data-pin-tool]").forEach(b => b.classList.toggle("on", tool.on));
    try { if (typeof requestRender === "function") requestRender(); else if (typeof drawFrame === "function") drawFrame(); } catch (e) {}
  }
  function reset() {
    const c = typeof getClip === "function" && getClip(state.selId);
    if (!c) return;
    if (typeof pushUndo === "function") pushUndo();
    for (const k of KEYS) { c.props[k] = 0; if (c.keyframes) delete c.keyframes[k]; }
    if (typeof scheduleSave === "function") scheduleSave();
    if (typeof renderInspector === "function") renderInspector();
    try { drawFrame(); } catch (e) {}
  }

  /** Экранные точки ручек для выделенного клипа (b — clipBounds). */
  function handles(p, b) {
    const cs = Math.cos(b.rot), sn = Math.sin(b.rot);
    return quad(p, b.hw * 2, b.hh * 2).map((q, i) => ({
      n: CORNERS[i][0], x: b.cx + q.x * cs - q.y * sn, y: b.cy + q.x * sn + q.y * cs,
    }));
  }
  function drawOverlay(ctx, p, b, hs, lw) {
    if (!tool.on) return;
    const H = handles(p, b);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = lw; ctx.strokeStyle = "#e1fa00"; ctx.setLineDash([]);
    ctx.beginPath(); H.forEach((h, i) => i ? ctx.lineTo(h.x, h.y) : ctx.moveTo(h.x, h.y)); ctx.closePath(); ctx.stroke();
    for (const h of H) {
      ctx.beginPath(); ctx.arc(h.x, h.y, hs * 1.25, 0, Math.PI * 2);
      ctx.fillStyle = "#e1fa00"; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = "#131313"; ctx.stroke();
    }
    ctx.restore();
  }
  function hit(p, b, pt, grab) {
    if (!tool.on) return null;
    let best = null, bd = grab * 1.4;
    for (const h of handles(p, b)) { const d = Math.hypot(pt.x - h.x, pt.y - h.y); if (d <= bd) { bd = d; best = h.n; } }
    return best;
  }
  /** Перетаскивание: локальная точка lp (относительно центра, без поворота) → сдвиг угла в %. */
  function dragTo(c, n, lp, b) {
    const [, sx, sy] = CORNERS.find(x => x[0] === n);
    const w = b.hw * 2, h = b.hh * 2;
    const vx = Math.round(((lp.x - sx * w / 2) / w) * 1000) / 10;
    const vy = Math.round(((lp.y - sy * h / 2) / h) * 1000) / 10;
    setAnimProp(c, "pin" + n + "x", Math.max(-200, Math.min(200, vx)));
    setAnimProp(c, "pin" + n + "y", Math.max(-200, Math.min(200, vy)));
  }

  window.YPin = { KEYS, active, draw, tool, toggle, reset, drawOverlay, hit, dragTo };
  document.addEventListener("keydown", e => {
    if (e.target.matches?.("input, textarea, select, [contenteditable]")) return;
    if (e.key === "Escape" && tool.on) toggle(false);
  });
})();

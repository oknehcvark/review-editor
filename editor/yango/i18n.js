/* Русский интерфейс FableCut (слой поверх, исходники FableCut не трогает).
   Словарь — yango/ru.js (window.FC_RU), собирается из yango/i18n-work/ru*.json.
   Язык по умолчанию — русский; переключается в Настройках, хранится в localStorage "fc-lang". */
(() => {
  const LANGS = [["ru", "Русский"], ["en", "English"]]; // русский всегда первый
  const lang = localStorage.getItem("fc-lang") || ((navigator.language || "ru").toLowerCase().startsWith("ru") ? "ru" : "en");   // без выбора — по языку браузера
  document.documentElement.lang = lang;
  // простой режим: лишние инструменты спрятаны, пока не включены «Все инструменты»
  const full = localStorage.getItem("fc-full-tools") === "1";
  // тема: светлая (по умолчанию) или тёмная
  const setTheme = t => {
    localStorage.setItem("fc-theme", t);
    document.documentElement.classList.toggle("fc-light", t === "light");
    const b = document.getElementById("btnTheme"); if (b) b.innerHTML = t === "light" ? MOON : SUN;
    const sel = document.getElementById("setTheme"); if (sel) sel.value = t;
  };
  const SUN = '<svg class="ico" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="3.2" fill="currentColor"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const MOON = '<svg class="ico" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z" fill="currentColor"/></svg>';
  const theme = localStorage.getItem("fc-theme") || "light";   // по умолчанию светлая, тёмная — по желанию
  document.documentElement.classList.toggle("fc-light", theme === "light");
  document.documentElement.classList.toggle("fc-simple", !full);
  window.FC_LANG = lang;

  // секция «Язык» в настройках — есть при любом языке
  function addThemeButton() {
    const set = document.getElementById("btnSettings");
    if (!set || document.getElementById("btnTheme")) return;
    const b = document.createElement("button");
    b.className = "btn ghost"; b.id = "btnTheme"; b.type = "button";
    b.setAttribute("data-no-i18n", "");
    b.title = lang === "ru" ? "Светлая или тёмная тема" : "Light or dark theme";
    b.innerHTML = theme === "light" ? MOON : SUN;
    b.onclick = () => setTheme(document.documentElement.classList.contains("fc-light") ? "dark" : "light");
    set.parentNode.insertBefore(b, set);
  }
  function addLangSetting() {
    addThemeButton();
    const dlg = document.getElementById("settingsDialog");
    if (!dlg || dlg.querySelector("#setLang")) return;
    const sec = document.createElement("div");
    sec.className = "settings-section";
    sec.setAttribute("data-no-i18n", "");
    sec.innerHTML = `<h3>${lang === "ru" ? "Язык" : "Language"}</h3>
      <label class="settings-row" style="align-items:center">
        <select id="setLang" data-native>${LANGS.map(([k, n]) => `<option value="${k}" ${k === lang ? "selected" : ""}>${n}</option>`).join("")}</select>
        <span><span class="settings-label">${lang === "ru" ? "Язык интерфейса" : "Interface language"}</span>
        <span class="settings-hint">${lang === "ru" ? "Страница перезагрузится, проект сохранится." : "The page reloads; your project is kept."}</span></span>
      </label>`;
    const ru = lang === "ru";
    const tools = document.createElement("div");
    tools.className = "settings-section";
    tools.setAttribute("data-no-i18n", "");
    tools.innerHTML = `<h3>${ru ? "Интерфейс" : "Interface"}</h3>
      <label class="settings-row" style="align-items:center">
        <select id="setTheme" data-native>
          <option value="dark" ${theme === "dark" ? "selected" : ""}>${ru ? "Тёмная" : "Dark"}</option>
          <option value="light" ${theme === "light" ? "selected" : ""}>${ru ? "Светлая" : "Light"}</option>
        </select>
        <span><span class="settings-label">${ru ? "Тема" : "Theme"}</span>
        <span class="settings-hint">${ru ? "То же переключает кнопка с солнцем или луной в верхней панели." : "The sun / moon button in the top bar does the same."}</span></span>
      </label>
      <label class="settings-row">
        <input type="checkbox" id="setFullTools" ${full ? "checked" : ""}>
        <span><span class="settings-label">${ru ? "Все инструменты" : "All tools"}</span>
        <span class="settings-hint">${ru ? "Показать раскладку, режимы монитора, прокси, микшер и профессиональные инструменты таймлайна. Выключено: простой режим." : "Show layout, monitor modes, proxies, mixer and pro timeline tools. Off: simple mode."}</span></span>
      </label>`;
    const first = dlg.querySelector(".settings-section");
    dlg.insertBefore(sec, first);
    dlg.insertBefore(tools, first);
    tools.querySelector("#setTheme").addEventListener("change", e => setTheme(e.target.value));
    tools.querySelector("#setFullTools").addEventListener("change", e => {
      localStorage.setItem("fc-full-tools", e.target.checked ? "1" : "0");
      document.documentElement.classList.toggle("fc-simple", !e.target.checked);
    });
    sec.querySelector("#setLang").addEventListener("change", e => {
      localStorage.setItem("fc-lang", e.target.value);
      location.reload();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addLangSetting);
  else addLangSetting();

  // Название: везде REVIEW вместо FableCut (на любом языке)
  const BRAND = "REVIEW";
  const brand = s => s.replace(/FableCut/g, BRAND);
  function brandLogo() {
    const logo = document.querySelector(".logo");
    if (logo && !logo.dataset.branded) {
      logo.dataset.branded = "1";
      logo.innerHTML = '<span class="logo-mark">▶</span> <b class="review-mark">' + BRAND + '</b>';
    }
  }

  const DICT = new Map(lang === "en" || !window.FC_RU ? [] :
    Object.entries(window.FC_RU).filter(([k, v]) => k !== v));
  // шаблоны с ${...} → регулярки
  const esc = s => s.replace(/[.*+?^$()|[\]\\{}]/g, "\\$&");
  const PATTERNS = [];
  for (const [k, v] of DICT) {
    if (!k.includes("${")) continue;
    const names = [];
    const re = k.split(/\$\{([^}]*)\}/).map((part, i) => {
      if (i % 2) { names.push("${" + part + "}"); return "(.*?)"; }
      return esc(part);
    }).join("");
    PATTERNS.push({ re: new RegExp("^" + re + "$"), names, v });
  }

  function tr(s) {
    if (!s || !/[A-Za-z]/.test(s)) return null;
    const t = trRaw(s);
    const b = brand(t ?? s);
    return b === s ? null : b;
  }
  function trRaw(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = m[2];
    let out = DICT.get(core);
    if (out == null) {
      for (const p of PATTERNS) {
        const r = core.match(p.re);
        if (r) { out = p.v; p.names.forEach((n, i) => { out = out.split(n).join(r[i + 1]); }); break; }
      }
    }
    return out == null ? null : m[1] + out + m[3];
  }
  window.FC_T = s => tr(s) ?? s;

  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "CANVAS", "SVG"]);
  const skip = el => !el || SKIP.has(el.nodeName) || el.isContentEditable || el.closest?.("[data-no-i18n]");
  const ATTRS = ["title", "placeholder", "aria-label", "data-tip", "data-title"];

  function doText(n) {
    if (skip(n.parentElement)) return;
    const t = tr(n.data);
    if (t != null && t !== n.data) n.data = t;
  }
  function doAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v) { const t = tr(v); if (t != null && t !== v) el.setAttribute(a, t); }
    }
    if (el.nodeName === "INPUT" && (el.type === "button" || el.type === "submit") && el.value) {
      const t = tr(el.value); if (t != null) el.value = t;
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    if (!root.closest("[data-no-i18n]")) doAttrs(root);
    if (skip(root)) return;
    const it = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = it.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else if (!n.closest("[data-no-i18n]")) doAttrs(n);  // у полей ввода переводим подсказки, но не значение
    }
  }

  const obs = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
    }
  });
  const start = () => {
    brandLogo();
    if (lang === "en") document.title = "REVIEW — Video Editor";
    walk(document.body);
    const t = tr(document.title); if (t) document.title = t;
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  // всплывающие окна браузера тоже по-русски
  for (const fn of ["alert", "confirm", "prompt"]) {
    const orig = window[fn].bind(window);
    window[fn] = (msg, ...rest) => orig(typeof msg === "string" ? window.FC_T(msg) : msg, ...rest);
  }
})();

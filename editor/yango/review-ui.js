/* REVIEW: лента разделов с иконками (как в CapCut) и вкладка «ИИ» с чатом Claude Code / Codex.
   Подключается после app.js. Исходники FableCut не трогает: пользуется его setBinTab / setSideTab. */
(() => {
  const RU = (window.FC_LANG || "ru") === "ru";
  const T = (ru, en) => (RU ? ru : en);
  const AI_URL = "http://127.0.0.1:4777/api/ai";

  const I = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    media: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5v5l4-2.5z" fill="currentColor" stroke="none"/>'),
    music: I('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'),
    sfx: I('<path d="M4 10v4h3l5 4V6L7 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>'),
    text: I('<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>'),
    stickers: I('<path d="M20 12a8 8 0 1 1-8-8h8z"/><path d="M12 4v4a4 4 0 0 0 4 4h4"/>'),
    shapes: I('<rect x="3.5" y="11" width="9" height="9" rx="1.5"/><circle cx="16" cy="8" r="4.5"/>'),
    anim: I('<path d="M4 17c3-8 6-8 8 0s5 8 8 0"/><circle cx="4" cy="17" r="1.5" fill="currentColor"/>'),
    fx: I('<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
    trans: I('<path d="M4 5l7 7-7 7zM20 5l-7 7 7 7z"/>'),
    subs: I('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 11h4M13 11h4M7 15h7M16 15h1"/>'),
    color: I('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 3.5a8.5 8.5 0 0 1 0 17" fill="currentColor" stroke="none" opacity=".35"/>'),
    edit: I('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
    ai: I('<path d="M12 3.5l1.6 4.2 4.4 1.3-4.4 1.3L12 14.5l-1.6-4.2L6 9l4.4-1.3z"/><path d="M5 15.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM18 15l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>'),
    mixer: I('<path d="M6 4v16M12 4v16M18 4v16"/><rect x="4" y="13" width="4" height="3" rx="1"/><rect x="10" y="7" width="4" height="3" rx="1"/><rect x="16" y="11" width="4" height="3" rx="1"/>'),
  };

  // разделы ленты: bin — вкладка медиатеки слева, side — вкладка справа, section — раздел «Редактора»
  const STRIP = [
    { id: "media", ru: "Медиа", en: "Media", bin: "project" },
    { id: "edit", ru: "Редактор", en: "Edit", side: "inspector", mobile: true },
    { id: "music", ru: "Музыка", en: "Music", bin: "music" },
    { id: "sfx", ru: "Звуки", en: "SFX", bin: "sfx" },
    { id: "text", ru: "Текст", en: "Text", bin: "templates" },
    { id: "stickers", ru: "Стикеры", en: "Stickers", bin: "elements" },
    { id: "shapes", ru: "Фигуры", en: "Shapes", bin: "shapes" },
    { id: "anim", ru: "Анимации", en: "Animations", bin: "svg" },
    { id: "fx", ru: "Эффекты", en: "Effects", side: "inspector", section: "Motion FX" },
    { id: "trans", ru: "Переходы", en: "Transitions", side: "inspector", section: "Transition" },
    { id: "subs", ru: "Субтитры", en: "Captions", side: "transcript" },
    { id: "color", ru: "Цвет", en: "Color", side: "color" },
    { id: "ai", ru: "ИИ", en: "AI", side: "ai" },
  ];

  function build() {
    const bin = document.querySelector(".panel.bin");
    if (!bin || document.getElementById("rvStrip")) return;
    const strip = document.createElement("nav");
    strip.id = "rvStrip"; strip.className = "rv-strip"; strip.setAttribute("data-no-i18n", "");
    strip.innerHTML = STRIP.map(s => `<button type="button" data-rv="${s.id}"${s.mobile ? ' class="rv-m-only"' : ""} title="${T(s.ru, s.en)}">${ICONS[s.id]}<span>${T(s.ru, s.en)}</span></button>`).join("");
    const wrap = document.createElement("div");
    wrap.className = "rv-strip-wrap";
    wrap.innerHTML = '<button type="button" class="rv-arrow left" aria-label="Назад">‹</button><button type="button" class="rv-arrow right" aria-label="Ещё">›</button>';
    wrap.insertBefore(strip, wrap.lastChild);
    bin.insertBefore(wrap, bin.firstChild);
    const arrows = () => {
      wrap.classList.toggle("can-left", strip.scrollLeft > 4);
      wrap.classList.toggle("can-right", strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 4);
    };
    wrap.querySelector(".left").onclick = () => strip.scrollBy({ left: -200, behavior: "smooth" });
    wrap.querySelector(".right").onclick = () => strip.scrollBy({ left: 200, behavior: "smooth" });
    strip.addEventListener("scroll", arrows); new ResizeObserver(arrows).observe(strip); arrows();
    strip.addEventListener("click", e => {
      const b = e.target.closest("[data-rv]"); if (!b) return;
      go(STRIP.find(s => s.id === b.dataset.rv));
    });
    // правая панель: иконки на вкладках + вкладка «ИИ»
    const side = document.getElementById("sideTabs");
    if (side && !side.querySelector('[data-rvside="ai"]')) {
      const iconFor = { inspector: "edit", mixer: "mixer", color: "color", transcript: "subs" };
      side.querySelectorAll("[data-side]").forEach(b => {
        if (!b.querySelector("svg")) b.insertAdjacentHTML("afterbegin", ICONS[iconFor[b.dataset.side]] || "");
        b.addEventListener("click", () => showAi(false));
      });
      const ai = document.createElement("button");
      ai.type = "button"; ai.dataset.rvside = "ai"; ai.setAttribute("data-no-i18n", "");
      ai.innerHTML = ICONS.ai + T("ИИ", "AI");
      ai.title = T("Помощник: Claude Code или Codex правят монтаж по вашей просьбе", "Assistant: Claude Code or Codex edit for you");
      ai.addEventListener("click", () => showAi(true));
      side.appendChild(ai);
      buildAiPage(side.parentNode);
    }
    syncStrip();
    layout();
  }

  // ───────── адаптив: на телефоне и планшете вертикально — монитор сверху, одна панель снизу ─────────
  const MQ = matchMedia("(max-width: 899px), (max-height: 520px) and (orientation: landscape), (max-aspect-ratio: 4/5) and (max-width: 1100px)");
  function layout() {
    const html = document.documentElement, m = MQ.matches;
    html.classList.toggle("rv-m", m);
    const wrap = document.querySelector(".rv-strip-wrap"), bin = document.querySelector(".panel.bin"), upper = document.querySelector(".upper");
    if (!wrap || !bin || !upper) return;
    let bar = document.getElementById("rvBar");
    if (!bar) { bar = document.createElement("div"); bar.id = "rvBar"; bar.className = "rv-bar"; upper.appendChild(bar); }
    if (m && wrap.parentNode !== bar) bar.appendChild(wrap);
    if (!m && wrap.parentNode !== bin) bin.insertBefore(wrap, bin.firstChild);
    window.dispatchEvent(new Event("resize"));   // монитор и таймлайн пересчитывают размеры
  }
  const showPanel = which => document.documentElement.classList.toggle("rv-side", which === "side");
  MQ.addEventListener("change", layout);
  document.addEventListener("click", e => {
    if (e.target.closest("#sideTabs [data-side], #sideTabs [data-rvside]")) showPanel("side");
  });

  function go(s) {
    if (!s) return;
    showPanel(s.bin ? "bin" : "side");
    if (s.bin && typeof setBinTab === "function") setBinTab(s.bin);
    if (s.side === "ai") showAi(true);
    else if (s.side && typeof setSideTab === "function") {
      showAi(false); setSideTab(s.side);
      if (s.section) setTimeout(() => {
        const want = (window.FC_T ? FC_T(s.section) : s.section).trim().toLowerCase();
        const h = [...document.querySelectorAll("#inspector .insp-section h3")].find(x => x.textContent.trim().toLowerCase().startsWith(want));
        if (h) { h.scrollIntoView({ block: "start", behavior: "smooth" }); h.parentNode.classList.add("rv-flash"); setTimeout(() => h.parentNode.classList.remove("rv-flash"), 1200); }
        else if (typeof toast === "function") toast(T("Выберите клип на таймлайне — раздел появится в «Редакторе»", "Select a clip first"));
      }, 60);
    }
    syncStrip(s.id);
  }
  function syncStrip(active) {
    const strip = document.getElementById("rvStrip"); if (!strip) return;
    if (!active) {
      const aiOn = document.getElementById("rvAi") && !document.getElementById("rvAi").classList.contains("hidden");
      const bt = typeof state !== "undefined" ? state.binTab : "project";
      active = (STRIP.find(s => s.bin === bt) || STRIP[0]).id;
      if (aiOn) active = "ai";
    }
    strip.querySelectorAll("[data-rv]").forEach(b => b.classList.toggle("on", b.dataset.rv === active));
  }

  // ───────── вкладка «ИИ» ─────────
  let chat = { engine: localStorage.getItem("rv-ai-engine") || "claude", session: { claude: "", codex: "" }, busy: false };
  try { Object.assign(chat.session, JSON.parse(localStorage.getItem("rv-ai-sessions") || "{}")); } catch (e) {}

  function buildAiPage(host) {
    const page = document.createElement("div");
    page.id = "rvAi"; page.className = "rv-ai hidden"; page.setAttribute("data-no-i18n", "");
    page.innerHTML = `
      <div class="rv-ai-head">
        <div class="rv-seg" id="rvEngine">
          <button type="button" data-e="claude">Claude Code</button><button type="button" data-e="codex">Codex</button>
        </div>
        <button type="button" class="btn tiny" id="rvNew" title="${T("Начать новый разговор", "New conversation")}">${T("Новый", "New")}</button>
      </div>
      <div class="rv-ai-log" id="rvLog"><div class="rv-ai-empty">${T(
        "Напишите, что поправить в монтаже. Например: «вырежи паузы», «добавь субтитры», «сделай правки из ревью». Изменения появятся на таймлайне сами.",
        "Tell the assistant what to change. Edits show up on the timeline.")}</div></div>
      <div class="rv-ai-quick" id="rvQuick">
        ${[T("Сделай правки из ревью", "Apply review notes"), T("Вырежи паузы", "Cut the pauses"), T("Добавь субтитры", "Add captions")]
          .map(q => `<button type="button" class="btn tiny">${q}</button>`).join("")}
      </div>
      <form class="rv-ai-form" id="rvForm">
        <textarea id="rvPrompt" rows="3" placeholder="${T("Что сделать? Enter — отправить, Shift+Enter — новая строка", "What to do? Enter to send")}"></textarea>
        <button type="submit" class="btn primary" id="rvSend">${T("Отправить", "Send")}</button>
      </form>`;
    host.appendChild(page);
    const seg = page.querySelector("#rvEngine");
    const paintSeg = () => seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.e === chat.engine));
    paintSeg();
    seg.addEventListener("click", e => {
      const b = e.target.closest("[data-e]"); if (!b || chat.busy) return;
      chat.engine = b.dataset.e; localStorage.setItem("rv-ai-engine", chat.engine); paintSeg();
    });
    page.querySelector("#rvNew").onclick = () => {
      if (chat.busy) return;
      chat.session[chat.engine] = ""; saveSessions();
      page.querySelector("#rvLog").innerHTML = "";
    };
    page.querySelector("#rvQuick").addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      page.querySelector("#rvPrompt").value = b.textContent; send();
    });
    const ta = page.querySelector("#rvPrompt");
    ta.addEventListener("keydown", e => {
      e.stopPropagation();   // горячие клавиши редактора не срабатывают, пока печатаете
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    page.querySelector("#rvForm").addEventListener("submit", e => { e.preventDefault(); send(); });
  }
  const saveSessions = () => localStorage.setItem("rv-ai-sessions", JSON.stringify(chat.session));

  function showAi(on) {
    const page = document.getElementById("rvAi"); if (!page) return;
    page.classList.toggle("hidden", !on);
    const side = document.getElementById("sideTabs");
    side.querySelector('[data-rvside="ai"]')?.classList.toggle("on", on);
    if (on) {
      side.querySelectorAll("[data-side]").forEach(b => b.classList.remove("on"));
      for (const id of ["inspector", "mixer", "colorPage", "transcriptPage"]) document.getElementById(id)?.classList.add("hidden");
      setTimeout(() => page.querySelector("#rvPrompt")?.focus(), 30);
    }
    syncStrip(on ? "ai" : undefined);
  }

  function bubble(cls, text) {
    const log = document.getElementById("rvLog");
    log.querySelector(".rv-ai-empty")?.remove();
    const d = document.createElement("div");
    d.className = "rv-msg " + cls; d.textContent = text;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }

  async function send() {
    const ta = document.getElementById("rvPrompt");
    const prompt = ta.value.trim();
    if (!prompt || chat.busy) return;
    ta.value = ""; chat.busy = true;
    document.getElementById("rvSend").disabled = true;
    bubble("me", prompt);
    const status = bubble("status", T("Думаю…", "Thinking…"));
    const engine = chat.engine;
    try {
      const r = await fetch(AI_URL, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ engine, prompt, session: chat.session[engine], lang: RU ? "ru" : "en" }) });
      const rd = r.body.getReader(), dec = new TextDecoder();
      let buf = "", any = false;
      for (;;) {
        const { value, done } = await rd.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.t === "session" && ev.v) { chat.session[engine] = ev.v; saveSessions(); }
          else if (ev.t === "tool") status.textContent = "⋯ " + ev.v;
          else if (ev.t === "text") { any = true; bubble("bot", ev.v); }
          else if (ev.t === "error") { any = true; bubble("err", ev.v); }
        }
      }
      status.remove();
      if (!any) bubble("err", T("Ответа нет. Попробуйте ещё раз.", "No answer."));
    } catch (e) {
      status.remove();
      bubble("err", T("Сервер чата не отвечает. Запустите start.command.", "Chat server is not running."));
    }
    chat.busy = false;
    document.getElementById("rvSend").disabled = false;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
  // медиатека переключается и своими кнопками — держим ленту в синхроне
  document.addEventListener("click", e => { if (e.target.closest("#binTabs, #binSubTabs")) setTimeout(() => syncStrip(), 0); });
})();

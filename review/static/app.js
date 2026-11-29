// Правки к видео — клиент. Данные: GET/PUT /api/notes/<видео> → notes/<видео>.json
(() => {
  const CATS = [
    { id: "montage",  name: "Монтаж",   bg: "#131b21", fg: "#fff",    mark: "#ffffff" },
    { id: "subs",     name: "Субтитры", bg: "#e1fa00", fg: "#131b21", mark: "#e1fa00" },
    { id: "fx",       name: "Эффекты",  bg: "#04f3b0", fg: "#131b21", mark: "#04f3b0" },
    { id: "sound",    name: "Звук",     bg: "#83ffda", fg: "#131b21", mark: "#83ffda" },
    { id: "color",    name: "Цвет",     bg: "#f2545b", fg: "#fff",    mark: "#f2545b" },
    { id: "text",     name: "Текст",    bg: "#f2ffc8", fg: "#131b21", mark: "#f2ffc8" },
    { id: "other",    name: "Другое",   bg: "#b6c5ce", fg: "#131b21", mark: "#b6c5ce" },
  ];
  const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
  const FPS = 30;

  const $ = id => document.getElementById(id);
  const v = $("video"), player = $("player");
  const S = {
    videos: [], cur: null, notes: null, filter: "open",
    draft: { t: 0, end: null, cat: "montage" },
    editing: null, selected: null, saving: false, dirtyLocal: false, userPause: false,
  };

  // ---------- utils
  const fmt = s => {
    if (s == null || !isFinite(s)) return "00:00.0";
    s = Math.max(0, s);
    const m = Math.floor(s / 60), sec = s - m * 60;
    const h = Math.floor(m / 60);
    const mm = String(m % 60).padStart(2, "0"), ss = sec.toFixed(1).padStart(4, "0");
    return (h ? h + ":" : "") + mm + ":" + ss;
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const enc = encodeURIComponent;
  let toastTimer;
  function toast(msg) {
    const t = $("toast");
    $("toastText").textContent = msg;
    t.classList.remove("on"); void t.offsetWidth; t.classList.add("on");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2200);
  }
  const sorted = () => (S.notes?.items || []).slice().sort((a, b) => a.t - b.t);

  // ---------- videos
  async function loadVideos() {
    const list = await fetch("/api/videos").then(r => r.json()).catch(() => []);
    const names = list.map(x => x.name).join("|");
    const changed = names !== S.videos.map(x => x.name).join("|");
    S.videos = list;
    renderTabs();
    if (!list.length) { player.classList.add("is-empty"); S.cur = null; S.notes = null; renderList(); return; }
    player.classList.remove("is-empty");
    if (changed && (!S.cur || !list.find(x => x.name === S.cur))) {
      const fromHash = decodeURIComponent(location.hash.slice(1));
      openVideo(list.find(x => x.name === fromHash) ? fromHash : list[0].name);
    }
  }
  // ---------- выбор ролика: «Ролик 2 из 6 · название · правки» + список всех роликов
  const L = (ru, en) => (window.VR_LANG === "en" ? en : ru);
  const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const openOf = x => x.name === S.cur ? (S.notes?.items || []).filter(i => i.status !== "done").length : x.open;
  const totalOf = x => x.name === S.cur ? (S.notes?.items || []).length : x.total;
  const notesLabel = x => {
    const o = openOf(x), t = totalOf(x);
    if (!t) return L("правок нет", "no notes");
    if (!o) return L("всё готово", "all done") + ` · ${t}`;
    return window.VR_LANG === "en" ? `${o} open of ${t}` : `${o} ${plural(o, "открытая", "открытые", "открытых")} из ${t}`;
  };
  function renderTabs() {
    const list = S.videos, i = list.findIndex(x => x.name === S.cur);
    const cur = list[i];
    $("picker").classList.toggle("is-hidden", !list.length);
    $("pickNum").textContent = list.length ? L(`Ролик ${i + 1} из ${list.length}`, `Video ${i + 1} of ${list.length}`) : "";
    $("pickName").textContent = cur ? cur.name.replace(/\.[^.]+$/, "") : "";
    $("pickBtn").title = cur ? cur.name : "";
    const o = cur ? openOf(cur) : 0;
    $("pickOpen").textContent = o || "";
    $("pickOpen").title = cur ? notesLabel(cur) : "";
    $("pickPrev").disabled = i <= 0; $("pickNext").disabled = i < 0 || i >= list.length - 1;
    $("pickList").innerHTML = `<div class="pick-head"><b>${L("Ролики", "Videos")}</b><span>${list.length}</span></div>` +
      list.map((x, k) => {
        const on = x.name === S.cur, oo = openOf(x);
        return `<button type="button" role="option" aria-selected="${on}" class="pick-item ${on ? "on" : ""}" data-name="${esc(x.name)}">
          <span class="pick-item__n">${k + 1}</span>
          <span class="pick-item__body"><span class="pick-item__name">${esc(x.name.replace(/\.[^.]+$/, ""))}</span>
          <span class="pick-item__meta">${esc(notesLabel(x))}${x.subs ? ` · ${L("субтитры", "subtitles")}` : ""} · ${(x.size / 1048576).toFixed(x.size > 1048576 * 100 ? 0 : 1)} ${L("МБ", "MB")}</span></span>
          ${oo ? `<span class="pick-item__badge">${oo}</span>` : `<span class="pick-item__ok">${totalOf(x) ? "✓" : ""}</span>`}
        </button>`;
      }).join("") +
      `<div class="pick-foot">${L("Новые ролики кладите в папку review — они появятся здесь сами", "Drop new videos into the review folder — they appear here on their own")}</div>`;
  }
  const pickOpen = on => {
    $("pickList").hidden = !on; $("pickBackdrop").hidden = !on;
    $("pickBtn").setAttribute("aria-expanded", on);
    $("picker").classList.toggle("open", on);
    if (on) $("pickList").querySelector(".pick-item.on")?.scrollIntoView({ block: "nearest" });
  };
  $("pickBtn").onclick = () => pickOpen($("pickList").hidden);
  $("pickBackdrop").onclick = () => pickOpen(false);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("pickList").hidden) pickOpen(false); });
  document.addEventListener("click", e => { if (!$("pickList").hidden && !e.target.closest("#picker")) pickOpen(false); });
  $("pickList").addEventListener("click", e => {
    const b = e.target.closest(".pick-item"); if (!b) return;
    pickOpen(false);
    if (b.dataset.name !== S.cur) openVideo(b.dataset.name);
  });
  const step = d => { const i = S.videos.findIndex(x => x.name === S.cur), n = S.videos[i + d]; if (n) openVideo(n.name); };
  $("pickPrev").onclick = () => step(-1);
  $("pickNext").onclick = () => step(1);

  async function openVideo(name) {
    S.cur = name; S.editing = null; S.selected = null;
    history.replaceState(null, "", "#" + enc(name));
    v.querySelectorAll("track").forEach(t => t.remove());
    v.src = "/video/" + enc(name);
    const meta = S.videos.find(x => x.name === name);
    $("ccBtn").disabled = !meta?.subs;
    $("ccBtn").classList.remove("on");
    if (meta?.subs) {
      const tr = document.createElement("track");
      tr.kind = "subtitles"; tr.label = "Субтитры"; tr.srclang = "ru"; tr.src = "/subs/" + enc(name);
      v.appendChild(tr);
      tr.track.mode = "showing"; $("ccBtn").classList.add("on");
    }
    S.notes = await fetch("/api/notes/" + enc(name)).then(r => r.json());
    $("filePath").textContent = "notes/" + name + ".json";
    $("filePath").title = $("filePath").textContent;
    setDraftTime(0);
    renderTabs(); renderList(); renderMarks();
  }

  // ---------- save / sync
  async function save(msg) {
    if (!S.cur) return;
    S.saving = true;
    $("saveState").textContent = "сохраняю…"; $("saveState").className = "save-state";
    if (v.duration) S.notes.duration = +v.duration.toFixed(2);
    try {
      const r = await fetch("/api/notes/" + enc(S.cur), {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(S.notes),
      }).then(r => r.json());
      S.notes.updated = r.updated;
      $("saveState").textContent = "сохранено " + r.updated.slice(11, 16); $("saveState").className = "save-state ok";
      if (msg) toast(msg);
    } catch (e) {
      $("saveState").textContent = "не сохранилось, сервер запущен?"; toast("Не удалось сохранить");
    }
    S.saving = false;
    renderTabs();
  }
  // правки, которые вписал Claude прямо в JSON, подтягиваются сами
  async function poll() {
    if (!S.cur || S.saving || S.editing) return;
    const n = await fetch("/api/notes/" + enc(S.cur)).then(r => r.json()).catch(() => null);
    if (n && n.updated !== S.notes?.updated && JSON.stringify(n.items) !== JSON.stringify(S.notes?.items)) {
      S.notes = n; renderList(); renderMarks(); renderTabs(); toast("Файл правок обновился");
    }
  }
  setInterval(poll, 2500);
  setInterval(loadVideos, 6000);

  // ---------- frame grab
  function grabFrame() {
    if (!v.videoWidth) return null;
    const w = Math.min(640, v.videoWidth), h = Math.round(w * v.videoHeight / v.videoWidth);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(v, 0, 0, w, h);
    return new Promise(res => c.toBlob(res, "image/jpeg", 0.82));
  }

  // ---------- composer
  const composer = $("composer"), ta = $("text");
  $("cats").innerHTML = CATS.map(c => `<button type="button" class="chip" data-cat="${c.id}"><i style="background:${c.bg};${c.id === "text" ? "box-shadow:inset 0 0 0 1px #b6c5ce" : ""}"></i>${c.name}</button>`).join("");
  function renderChips(root, cat) { root.querySelectorAll(".chip").forEach(b => b.classList.toggle("on", b.dataset.cat === cat)); }
  renderChips($("cats"), S.draft.cat);
  $("cats").addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    S.draft.cat = b.dataset.cat; renderChips($("cats"), S.draft.cat); ta.focus();
  });
  function setDraftTime(t) {
    S.draft.t = t; S.draft.end = null;
    $("stampStartT").textContent = fmt(t);
    $("stampEnd").textContent = "+ конец"; $("stampEnd").classList.remove("set");
  }
  function setDraftEnd(t) {
    if (t <= S.draft.t + 0.05) { toast("Конец должен быть позже начала"); return; }
    S.draft.end = t; $("stampEnd").textContent = "до " + fmt(t); $("stampEnd").classList.add("set");
  }
  $("stampStart").onclick = () => { setDraftTime(v.currentTime); ta.focus(); };
  $("stampEnd").onclick = () => {
    if (S.draft.end != null) { S.draft.end = null; $("stampEnd").textContent = "+ конец"; $("stampEnd").classList.remove("set"); }
    else setDraftEnd(v.currentTime);
    ta.focus();
  };
  function arm(on) { composer.classList.toggle("armed", on); composer.classList.toggle("idle", !on); }
  arm(false);

  ta.addEventListener("focus", () => {
    if (!v.paused) { v.pause(); setDraftTime(v.currentTime); }
    arm(true);
  });
  // форма гаснет только по Esc, сохранению или запуску видео
  ta.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); }
    if (e.key === "Escape") { e.preventDefault(); cancelDraft(); }
    // пока поле пустое, стрелки и ,/. двигают видео, а начало правки стоит на месте
    if (!ta.value && ["ArrowLeft", "ArrowRight", ",", ".", "б", "ю"].includes(e.key)) {
      e.preventDefault();
      const dt = { ArrowLeft: e.shiftKey ? -5 : -1, ArrowRight: e.shiftKey ? 5 : 1, ",": -1 / FPS, "б": -1 / FPS, ".": 1 / FPS, "ю": 1 / FPS }[e.key];
      v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + dt));
    }
  });
  function cancelDraft() { ta.value = ""; ta.blur(); arm(false); }
  $("cancelBtn").onclick = cancelDraft;

  composer.addEventListener("submit", async e => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text || !S.cur) { ta.focus(); return; }
    const item = {
      id: uid(), t: +S.draft.t.toFixed(2), end: S.draft.end != null ? +S.draft.end.toFixed(2) : null,
      time: fmt(S.draft.t) + (S.draft.end != null ? "–" + fmt(S.draft.end) : ""),
      category: catById[S.draft.cat].name, text, status: "open",
      frame: null, created: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19),
    };
    if (Math.abs(v.currentTime - item.t) < 0.5) {  // кадр сохраняется всегда
      const blob = await grabFrame();
      if (blob) {
        const r = await fetch(`/api/frame/${enc(S.cur)}?id=${item.id}`, { method: "POST", body: blob }).then(r => r.json()).catch(() => null);
        if (r?.ok) item.frame = r.frame;
      }
    }
    S.notes.items.push(item);
    ta.value = ""; ta.blur(); arm(false);
    $("flash").classList.remove("go"); void $("flash").offsetWidth; $("flash").classList.add("go");
    if (S.filter === "done") setFilter("open");
    S.selected = item.id; S.fresh = item.id;
    renderList(); renderMarks(); S.fresh = null;
    await save("Правка сохранена · " + item.time);
  });

  // ---------- list
  function setFilter(f) {
    S.filter = f;
    $("filter").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.f === f));
    renderList();
  }
  $("filter").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setFilter(b.dataset.f); });

  const ICON = {
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 14l-4-4 4-4M5 10h9a5 5 0 010 10h-2"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>',
  };

  function renderList() {
    const all = sorted();
    const done = all.filter(i => i.status === "done").length;
    const open = all.length - done;
    $("count").textContent = open;
    $("progress").style.width = all.length ? (done / all.length * 100) + "%" : "0";
    const shown = all.filter(i => S.filter === "all" || (S.filter === "done" ? i.status === "done" : i.status !== "done"));
    const list = $("list");
    if (!S.cur) { list.innerHTML = ""; return; }
    if (!shown.length) {
      list.innerHTML = `<li class="list__empty"><b>${S.filter === "done" ? "Пока пусто" : all.length ? "Всё готово" : "Правок нет"}</b>
        ${S.filter === "done" ? "Отмеченные правки появятся здесь" : "Поставьте видео на паузу и напишите, что поправить"}</li>`;
      return;
    }
    list.innerHTML = shown.map(i => {
      const n = all.indexOf(i) + 1;
      const c = CATS.find(c => c.name === i.category) || catById.other;
      if (S.editing === i.id) {
        return `<li class="item selected" data-id="${i.id}"><div class="item__edit">
          <div class="row"><span class="stamp" data-act="restamp" title="Перенести на текущий кадр">${fmt(i.t)}</span>
          <span class="stamp stamp_ghost ${i.end != null ? "set" : ""}" data-act="reend">${i.end != null ? "до " + fmt(i.end) : "+ конец"}</span></div>
          <div class="chips" style="margin:.5rem 0 0">${CATS.map(k => `<button type="button" class="chip ${k.name === i.category ? "on" : ""}" data-ecat="${k.name}"><i style="background:${k.bg}"></i>${k.name}</button>`).join("")}</div>
          <textarea data-edit rows="3">${esc(i.text)}</textarea>
          <div class="row"><button class="btn btn_dark" data-act="esave">Сохранить</button><button class="btn btn_ghost" data-act="ecancel">Отмена</button></div>
        </div></li>`;
      }
      return `<li class="item ${i.status === "done" ? "done" : ""} ${S.selected === i.id ? "selected" : ""} ${S.fresh === i.id ? "fresh" : ""}" data-id="${i.id}">
        <div class="item__t">${fmt(i.t)}${i.end != null ? `<small>до ${fmt(i.end)}</small>` : ""}</div>
        <div class="item__body">
          <div class="item__meta"><span class="tag" style="background:${c.bg};color:${c.fg}">${esc(i.category)}</span><span class="item__n">#${n}</span></div>
          <div class="item__text">${esc(i.text)}</div>
          ${i.reply ? `<div class="item__reply">↳ ${esc(i.reply)}</div>` : ""}
        </div>
        ${i.frame ? `<img class="item__frame" loading="lazy" src="/${i.frame.split("/").map(enc).join("/")}" alt="">` : ""}
        <div class="item__actions">
          <button class="ok" data-act="toggle" title="${i.status === "done" ? "Вернуть в открытые" : "Готово"}">${i.status === "done" ? ICON.back : ICON.ok}</button>
          <button data-act="edit" title="Изменить">${ICON.edit}</button>
          <button class="del" data-act="del" title="Удалить">${ICON.del}</button>
        </div>
      </li>`;
    }).join("");
    const ed = list.querySelector("[data-edit]");
    if (ed) { ed.focus(); ed.setSelectionRange(ed.value.length, ed.value.length); }
    highlightActive();
  }

  $("list").addEventListener("click", async e => {
    const li = e.target.closest(".item"); if (!li) return;
    const item = S.notes.items.find(i => i.id === li.dataset.id); if (!item) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    const ecat = e.target.closest("[data-ecat]")?.dataset.ecat;
    if (ecat) { li.querySelectorAll("[data-ecat]").forEach(b => b.classList.toggle("on", b.dataset.ecat === ecat)); li.dataset.cat = ecat; return; }
    if (act === "toggle") {
      item.status = item.status === "done" ? "open" : "done";
      renderList(); renderMarks(); return save(item.status === "done" ? "Отмечено как готово" : "Вернул в открытые");
    }
    if (act === "del") {
      if (!confirm(`Удалить правку ${fmt(item.t)}?\n\n${item.text}`)) return;
      S.notes.items = S.notes.items.filter(i => i !== item);
      if (item.frame) fetch(`/api/frame/${enc(S.cur)}?id=${item.id}`, { method: "DELETE" });
      renderList(); renderMarks(); return save("Правка удалена");
    }
    if (act === "edit") { S.editing = item.id; S.selected = item.id; return renderList(); }
    if (act === "ecancel") { S.editing = null; return renderList(); }
    if (act === "restamp") { li.dataset.t = v.currentTime; e.target.textContent = fmt(v.currentTime); return; }
    if (act === "reend") {
      if (e.target.classList.contains("set")) {
        li.dataset.end = "x"; e.target.textContent = "+ конец"; e.target.classList.remove("set");
      } else { li.dataset.end = v.currentTime; e.target.textContent = "до " + fmt(v.currentTime); e.target.classList.add("set"); }
      return;
    }
    if (act === "esave") {
      const text = li.querySelector("[data-edit]").value.trim();
      if (!text) return;
      item.text = text;
      if (li.dataset.cat) item.category = li.dataset.cat;
      if (li.dataset.t) item.t = +(+li.dataset.t).toFixed(2);
      if (li.dataset.end === "x") item.end = null;
      else if (li.dataset.end) item.end = +(+li.dataset.end).toFixed(2);
      if (item.end != null && item.end <= item.t) item.end = null;
      item.time = fmt(item.t) + (item.end != null ? "–" + fmt(item.end) : "");
      S.editing = null; renderList(); renderMarks(); return save("Правка изменена");
    }
    if (S.editing) return;
    // клик по пункту — перемотка к моменту
    S.selected = item.id;
    v.pause(); v.currentTime = item.t;
    renderList();
  });
  $("list").addEventListener("keydown", e => {
    if (!e.target.matches("[data-edit]")) return;
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); e.target.closest(".item").querySelector('[data-act="esave"]').click(); }
    if (e.key === "Escape") { S.editing = null; renderList(); }
  });

  let listHover = false;
  $("list").addEventListener("mouseenter", () => listHover = true);
  $("list").addEventListener("mouseleave", () => listHover = false);
  let lastActive = "";
  function highlightActive() {
    const t = v.currentTime;
    const act = new Set(sorted().filter(i => t >= i.t - 0.05 && t <= (i.end ?? i.t + 1.5)).map(i => i.id));
    let first = null;
    $("list").querySelectorAll(".item").forEach(li => {
      const on = act.has(li.dataset.id); li.classList.toggle("active", on); if (on && !first) first = li;
    });
    const key = [...act].join();
    if (key !== lastActive) { lastActive = key; if (first && !v.paused && !listHover) first.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  }

  // ---------- timeline
  const tl = $("timeline");
  function renderMarks() {
    const d = v.duration;
    if (!d || !S.notes) { $("marks").innerHTML = ""; return; }
    $("marks").innerHTML = sorted().map(i => {
      const c = CATS.find(c => c.name === i.category) || catById.other;
      const left = i.t / d * 100;
      const w = i.end != null ? Math.max(0.3, (i.end - i.t) / d * 100) : 0;
      return `<span class="mark ${i.end != null ? "range" : ""} ${i.status === "done" ? "done" : ""}" data-id="${i.id}"
        style="left:${left}%;${w ? `width:${w}%;` : "width:3px;margin-left:-1.5px;"}background:${c.mark}"></span>`;
    }).join("");
  }
  function updateTime() {
    const d = v.duration || 0, t = v.currentTime;
    $("cur").textContent = fmt(t); $("dur").textContent = fmt(d);
    const p = d ? t / d * 100 : 0;
    $("fill").style.width = p + "%"; $("head").style.left = p + "%";
    if (v.buffered.length && d) $("buf").style.width = (v.buffered.end(v.buffered.length - 1) / d * 100) + "%";
    highlightActive();
  }
  const tAt = x => { const r = tl.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)) * (v.duration || 0); };
  let drag = false;
  tl.addEventListener("pointerdown", e => {
    if (!v.duration) return;
    const m = e.target.closest(".mark");
    if (m) { const it = S.notes.items.find(i => i.id === m.dataset.id); S.selected = it.id; v.pause(); v.currentTime = it.t; renderList(); return; }
    drag = true; tl.setPointerCapture(e.pointerId); v.currentTime = tAt(e.clientX);
  });
  tl.addEventListener("pointermove", e => {
    if (drag) v.currentTime = tAt(e.clientX);
    const tip = $("tip"), r = tl.getBoundingClientRect();
    const m = e.target.closest(".mark");
    const it = m && S.notes.items.find(i => i.id === m.dataset.id);
    tip.innerHTML = it ? `<b>${fmt(it.t)}</b>${esc(it.category)}: ${esc(it.text)}` : `<b>${fmt(tAt(e.clientX))}</b>`;
    tip.style.left = Math.min(r.width - 40, Math.max(40, e.clientX - r.left)) + "px";
    tip.classList.add("on");
  });
  tl.addEventListener("pointerup", () => drag = false);
  tl.addEventListener("pointerleave", () => $("tip").classList.remove("on"));

  // ---------- player
  const togglePlay = () => { if (!v.src) return; if (v.paused) v.play(); else { S.userPause = true; v.pause(); } };
  $("playBtn").onclick = togglePlay;
  v.addEventListener("click", togglePlay);
  v.addEventListener("play", () => { player.classList.add("is-playing"); if (!ta.value.trim()) arm(false); S.selected = null; renderList(); });
  v.addEventListener("pause", () => {
    player.classList.remove("is-playing");
    if (!composer.classList.contains("armed")) setDraftTime(v.currentTime);
    if (S.userPause) { S.userPause = false; arm(true); ta.focus({ preventScroll: true }); }
  });
  // пока форма «взведена», начало не уезжает за плейхедом: можно перемотать к концу и нажать M
  v.addEventListener("seeked", () => { if (v.paused && !composer.classList.contains("armed")) setDraftTime(v.currentTime); });
  v.addEventListener("timeupdate", updateTime);
  v.addEventListener("progress", updateTime);
  v.addEventListener("loadedmetadata", () => { updateTime(); renderMarks(); });
  let raf; const loop = () => { updateTime(); raf = requestAnimationFrame(loop); };
  v.addEventListener("play", () => { cancelAnimationFrame(raf); loop(); });
  v.addEventListener("pause", () => cancelAnimationFrame(raf));

  $("speed").addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    v.playbackRate = +b.dataset.rate;
    $("speed").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  });
  $("ccBtn").onclick = () => {
    const tr = v.textTracks[0]; if (!tr) return;
    tr.mode = tr.mode === "showing" ? "hidden" : "showing";
    $("ccBtn").classList.toggle("on", tr.mode === "showing");
  };
  $("fsBtn").onclick = () => document.fullscreenElement ? document.exitFullscreen() : player.requestFullscreen();

  // ---------- keyboard
  document.addEventListener("keydown", e => {
    if (e.target.matches("textarea, input")) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const step = (dt) => { e.preventDefault(); v.pause(); v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + dt)); };
    switch (e.key) {
      case " ": case "k": case "л": e.preventDefault(); togglePlay(); break;
      case "ArrowLeft": step(e.shiftKey ? -5 : -1); break;
      case "ArrowRight": step(e.shiftKey ? 5 : 1); break;
      case ",": case "б": step(-1 / FPS); break;
      case ".": case "ю": step(1 / FPS); break;
      case "m": case "ь": e.preventDefault(); setDraftEnd(v.currentTime); arm(true); break;
      case "c": case "с": case "Enter": e.preventDefault(); v.pause(); ta.focus(); break;
      case "s": case "ы": $("ccBtn").click(); break;
      case "f": case "а": $("fsBtn").click(); break;
    }
  });

  // ---------- copy for Claude
  $("copyBtn").onclick = async () => {
    if (!S.cur) return;
    const all = sorted(), open = all.filter(i => i.status !== "done");
    if (!open.length) return toast("Открытых правок нет");
    const lines = open.map(i => `${all.indexOf(i) + 1}. [${i.time || fmt(i.t)}] ${i.category}: ${i.text}${i.frame ? `  (${window.VR_LANG === "en" ? "frame" : "кадр"}: ${i.frame})` : ""}`);
    const txt = (window.VR_LANG === "en"
      ? `Notes for the video "${S.cur}" — file notes/${S.cur}.json, ${open.length} open of ${all.length}.\n` +
        `Apply them to the edit and mark each one as "status": "done" in the JSON (you may add a "reply").\n\n`
      : `Правки к видео «${S.cur}» — файл notes/${S.cur}.json, открытых ${open.length} из ${all.length}.\n` +
        `Внеси их в монтаж и отметь каждую как "status": "done" в JSON (можно добавить "reply" с пояснением).\n\n`) + lines.join("\n");
    try { await navigator.clipboard.writeText(txt); toast(`Скопировано: ${open.length} правок`); }
    catch { prompt("Скопируйте текст:", txt); }
  };

  // ---------- в редактор (FableCut под именем REVIEW, :7777)
  $("editorBtn").onclick = async () => {
    if (!S.cur) return;
    const b = $("editorBtn"); b.disabled = true; const old = b.textContent; b.textContent = "Готовлю проект…";
    try {
      const r = await fetch("/api/to-editor/" + enc(S.cur), { method: "POST" }).then(r => r.json());
      if (r.error) throw new Error(r.error);
      toast(`Проект создан, маркеров: ${r.markers}`);
      window.open(r.url, "fablecut");
    } catch (e) {
      toast("Редактор не отвечает. Запустите start.command");
      console.error(e);
    }
    b.disabled = false; b.textContent = old;
  };

  // ---------- тема
  const SUN = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="3.2"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.4 1.4M11.6 11.6L13 13M3 13l1.4-1.4M11.6 4.4L13 3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const MOON = '<svg viewBox="0 0 16 16"><path d="M13.5 10.2A6 6 0 0 1 5.8 2.5a6 6 0 1 0 7.7 7.7z"/></svg>';
  const paintThemeBtn = () => { $("themeBtn").innerHTML = document.documentElement.classList.contains("theme-dark") ? SUN : MOON; };
  $("themeBtn").onclick = () => {
    const dark = document.documentElement.classList.toggle("theme-dark");
    localStorage.setItem("vr-theme", dark ? "dark" : "light");
    paintThemeBtn();
  };
  paintThemeBtn();

  loadVideos();
})();

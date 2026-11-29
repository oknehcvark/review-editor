/* Английский интерфейс страницы правок. Язык: localStorage "vr-lang", иначе язык браузера (ru* → русский, остальное → английский).
   Перевод — подменой текста в DOM, как в редакторе; русский — исходный. */
(() => {
  const saved = localStorage.getItem("vr-lang");
  const lang = saved || ((navigator.language || "ru").toLowerCase().startsWith("ru") ? "ru" : "en");
  window.VR_LANG = lang;
  document.documentElement.lang = lang;

  const EN = {
    "REVIEW — правки к видео": "REVIEW — video review",
    "Правки к видео": "Video review",
    "Открыть в редакторе": "Open in editor",
    "Открыть ролик в редакторе, правки встанут маркерами на таймлайн": "Open the video in the editor; notes become timeline markers",
    "Скопировать для Claude": "Copy for Claude",
    "Скопировать открытые правки текстом, чтобы вставить в чат": "Copy open notes as text to paste into a chat",
    "Светлая или тёмная тема": "Light or dark theme",
    "Сменить тему": "Toggle theme",
    "Положите видео в папку review": "Put videos into the review folder",
    "mp4, mov, webm. Субтитры рядом с тем же именем: ролик.srt или ролик.vtt": "mp4, mov, webm. Subtitles next to them with the same name: video.srt or video.vtt",
    "Пуск / пауза": "Play / pause",
    "Субтитры (S)": "Subtitles (S)",
    "Во весь экран (F)": "Fullscreen (F)",
    "Поставить начало на текущий кадр": "Set start to the current frame",
    "Отметить конец отрезка на текущем кадре (M)": "Mark the end of the range at the current frame (M)",
    "+ конец": "+ end",
    "Что поправить в этом месте? Enter — сохранить, Shift+Enter — новая строка, Esc — отмена": "What should change here? Enter — save, Shift+Enter — new line, Esc — cancel",
    "Пробел — пуск и пауза · ←/→ — на 1 с · ,/. — на кадр · M — конец отрезка": "Space — play/pause · ←/→ — 1 s · ,/. — one frame · M — range end",
    "Отмена": "Cancel",
    "Сохранить правку": "Save note",
    "Сохранить": "Save",
    "Правки": "Notes",
    "Открытые": "Open",
    "Готово": "Done",
    "Все": "All",
    "Монтаж": "Editing", "Субтитры": "Subtitles", "Эффекты": "Effects", "Звук": "Sound",
    "Цвет": "Color", "Текст": "Text", "Другое": "Other",
    "Пока пусто": "Nothing yet",
    "Всё готово": "All done",
    "Правок нет": "No notes yet",
    "Отмеченные правки появятся здесь": "Notes marked as done will show up here",
    "Поставьте видео на паузу и напишите, что поправить": "Pause the video and write what to change",
    "Перенести на текущий кадр": "Move to the current frame",
    "Вернуть в открытые": "Reopen",
    "Изменить": "Edit",
    "Удалить": "Delete",
    "сохраняю…": "saving…",
    "не сохранилось, сервер запущен?": "not saved — is the server running?",
    "Не удалось сохранить": "Could not save",
    "Файл правок обновился": "Notes file updated",
    "Конец должен быть позже начала": "The end must be after the start",
    "Отмечено как готово": "Marked as done",
    "Вернул в открытые": "Reopened",
    "Правка удалена": "Note deleted",
    "Правка изменена": "Note updated",
    "Открытых правок нет": "No open notes",
    "Готовлю проект…": "Preparing project…",
    "Редактор не отвечает. Запустите start.command": "The editor is not responding. Start it with start.command",
    "Скопируйте текст:": "Copy the text:",
    "Предыдущий ролик": "Previous video",
    "Следующий ролик": "Next video",
    "Все ролики": "All videos",
  };
  const PAT = [
    [/^Правка сохранена · (.+)$/, "Note saved · $1"],
    [/^Проект создан, маркеров: (\d+)$/, "Project created, markers: $1"],
    [/^Скопировано: (\d+) правок$/, "Copied: $1 notes"],
    [/^сохранено (.+)$/, "saved $1"],
    [/^до (.+)$/, "to $1"],
    [/^Удалить правку (.+)\?$/, "Delete note $1?"],
  ];
  const norm = s => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
  function tr(s) {
    if (lang === "ru" || !s || !/[А-Яа-яЁё]/.test(s)) return null;
    const k = norm(s);
    if (EN[k]) return EN[k];
    for (const [re, to] of PAT) if (re.test(k)) return k.replace(re, to);
    return null;
  }
  window.VR_T = s => tr(s) ?? s;
  window.VR_L = (ru, en) => (lang === "en" ? en : ru);

  const ATTRS = ["title", "placeholder", "aria-label"];
  const doEl = el => {
    for (const a of ATTRS) { const v = el.getAttribute?.(a); const t = v && tr(v); if (t) el.setAttribute(a, t); }
    // блок с вложенными тегами (пустой экран, кнопки с &nbsp;) переводим целиком по тексту
    if (el.matches?.(".player__empty h1, .player__empty p, button, .brand__sub, h2")) {
      const t = tr(el.innerHTML.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " "));
      if (t && el.children.length && !el.querySelector("svg, span, i, input")) { el.textContent = t; return true; }
    }
    return false;
  };
  function walk(root) {
    if (lang === "ru") return;
    if (root.nodeType === 3) { const t = tr(root.data); if (t) root.data = t; return; }
    if (root.nodeType !== 1 || root.closest?.(".item__text, .vtab, .pick-name, .pick-item__name, #filePath")) return;
    if (root.matches?.("textarea")) { doEl(root); return; }
    if (doEl(root)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) { if (n.closest(".item__text, .item__reply, .vtab, .pick-name, .pick-item__name, #filePath")) continue; doEl(n); continue; }
      const p = n.parentElement;
      if (!p || p.closest(".item__text, .item__reply, .vtab, .pick-name, .pick-item__name, #filePath, textarea, script, style")) continue;
      const t = tr(n.data); if (t) n.data = t;
    }
  }
  const start = () => {
    document.title = VR_T(document.title);
    walk(document.body);
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else if (m.type === "characterData") walk(m.target);
      else if (m.type === "attributes") doEl(m.target);
    })).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    // переключатель языка рядом с кнопкой темы
    const theme = document.getElementById("themeBtn");
    if (theme && !document.getElementById("langBtn")) {
      const b = document.createElement("button");
      b.id = "langBtn"; b.className = "theme-btn lang-btn"; b.type = "button";
      b.textContent = lang === "ru" ? "EN" : "RU";
      b.title = lang === "ru" ? "English interface" : "Русский интерфейс";
      b.onclick = () => { localStorage.setItem("vr-lang", lang === "ru" ? "en" : "ru"); location.reload(); };
      theme.parentNode.insertBefore(b, theme);
    }
  };
  for (const fn of ["confirm", "prompt", "alert"]) {
    const o = window[fn].bind(window);
    window[fn] = (m, ...r) => o(typeof m === "string" ? m.split("\n").map(x => VR_T(x)).join("\n") : m, ...r);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();

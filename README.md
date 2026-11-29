# REVIEW — правки к видео и монтаж в браузере

REVIEW — локальный видеоредактор с отдельной страницей правок. Смотрите ролик, ставите на паузу и пишете, что исправить. Правка ложится на таймлайн маркером, а Claude Code или Codex прямо в редакторе вносят её в монтаж. Всё работает у вас на компьютере: видео никуда не загружается.

![Редактор](assets/editor-light.png)

## Что умеет

**Страница правок** (`http://127.0.0.1:4777`)
- плеер для роликов из папки `review/review/`, субтитры `.srt` / `.vtt` рядом с роликом;
- пауза — и сразу поле для правки с таймкодом; отрезок «от и до»; категории: монтаж, субтитры, эффекты, звук, цвет, текст;
- к каждой правке сохраняется кадр;
- список правок справа, по щелчку видео перематывается к нужному месту;
- правки хранятся в обычном JSON (`review/notes/<видео>.json`), его читают и люди, и нейросети;
- кнопка «Открыть в редакторе» переносит ролик в монтаж, правки становятся маркерами.

![Страница правок](assets/review-page.png)

**Редактор** (`http://127.0.0.1:7777`)
- дорожки видео и звука, разрезка, подрезка, ключевые кадры, переходы, эффекты, маски, цветокоррекция;
- **искажение по углам**: четыре ручки на мониторе, картинка уходит в перспективу, всё анимируется;
- титры, субтитры из расшифровки речи, музыка и звуки с открытыми лицензиями;
- лента разделов с иконками: Медиа, Музыка, Звуки, Текст, Стикеры, Фигуры, Анимации, Эффекты, Переходы, Субтитры, Цвет, ИИ;
- **вкладка «ИИ»**: чат с Claude Code или Codex. Пишете «вырежи паузы» или «сделай правки из ревью», и изменения появляются на таймлайне;
- простой режим по умолчанию, профессиональные инструменты включаются в Настройках;
- светлая и тёмная тема, русский и английский интерфейс;
- экспорт в MP4 с пресетами для Reels, Shorts, TikTok и YouTube.

## Что нужно

- macOS или Linux;
- [Node.js](https://nodejs.org) 22 или новее;
- Python 3.9 или новее;
- [ffmpeg](https://ffmpeg.org) (на Mac: `brew install ffmpeg`);
- Chrome, Edge или другой браузер на Chromium: в нём работает экспорт.

## Как запустить

```bash
git clone https://github.com/oknehcvark/review-editor.git
cd review-editor
./start.command
```

На Linux вместо `start.command` запустите `./start.sh`. Откроются две вкладки: страница правок и редактор. Адреса `127.0.0.1` означают ваш собственный компьютер: у каждого, кто установил REVIEW, свой сервер, свои видео и свои проекты. Общего хостинга нет, и снаружи к вашему редактору никто не подключится. Видео для правок положите в папку `review/review/`. Проекты редактора хранятся в `~/REVIEW-projects`, другую папку можно задать переменной `FABLECUT_DATA_DIR`.

## ИИ внутри редактора

Чату нужен хотя бы один из двух движков.

**Claude Code**
```bash
curl -fsSL https://claude.ai/install.sh | bash
claude   # внутри выполните /login
claude mcp add -s user review -e FABLECUT_DATA_DIR="$HOME/REVIEW-projects" -- node "$PWD/editor/mcp-server.js"
```

**Codex**
```bash
codex login
```
Затем добавьте в `~/.codex/config.toml`, указав свой путь к папке:
```toml
[mcp_servers.review]
command = "node"
args = ["/путь/к/review-editor/editor/mcp-server.js"]
```

В чате ассистенту разрешено только править монтаж через редактор и читать файлы. Ваши файлы он не удаляет и команды в системе не запускает.

## Как устроено

```
review-editor/
├── review/          страница правок: server.py, ai.py (чат), static/
├── editor/          редактор; наши доработки лежат в editor/yango/
│   └── yango/       тема, русский язык, искажение по углам, лента иконок, чат
├── start.command    запуск на Mac
└── start.sh         запуск на Linux
```

Формат файла правок:

```json
{
  "video": "ролик.mp4",
  "items": [
    { "id": "m3x9k2ab", "t": 12.4, "end": 15.0, "time": "00:12.4–00:15.0",
      "category": "Субтитры", "text": "Опечатка в слове", "status": "open",
      "frame": "notes/frames/ролик.mp4/m3x9k2ab.jpg" }
  ]
}
```

Когда правка внесена, ассистент ставит `"status": "done"` и пишет в `"reply"`, что сделал. Страница правок подхватывает файл сама.

## Благодарности и лицензии

- Редактор основан на [FableCut](https://github.com/ronak-create/FableCut) Ронака Пармара (MIT). Его лицензия лежит в `editor/LICENSE`, а оригинальная документация для ИИ-агентов — в `editor/CLAUDE.md`.
- Шрифт [Manrope](https://github.com/googlefonts/manrope) распространяется по SIL Open Font License, текст лицензии в `review/static/fonts/OFL.txt`.
- Наш код распространяется по лицензии MIT, см. `LICENSE`.

---

## English

REVIEW is a local video review page plus a browser video editor. Pause a video, type a note, and it lands on the editor timeline as a marker. Claude Code or Codex, running in the editor's built-in chat, apply the notes to the edit. Runs fully on your machine. Requirements: Node.js 22+, Python 3.9+, ffmpeg, a Chromium-based browser. Start with `./start.command` (macOS) or `./start.sh` (Linux). The editor is built on [FableCut](https://github.com/ronak-create/FableCut) (MIT) by Ronak Parmar. The interface language is switchable in Settings.

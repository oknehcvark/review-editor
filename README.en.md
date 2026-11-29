# REVIEW — video review notes and a browser video editor

[Русский](README.md) · **English**

REVIEW is a local video editor with a separate review page. Watch a video, pause it, and type what needs to change. The note lands on the timeline as a marker, and Claude Code or Codex, right inside the editor, apply it to the edit. Everything runs on your own computer: your videos are never uploaded anywhere.

![REVIEW editor](assets/mode-simple-en.png)

## What makes REVIEW different

### 1. Distort a picture by its corners

Most editors only let you move, scale and rotate a clip. In REVIEW you can drag any of the four corners and the picture goes into perspective: a phone screen lies flat on a desk, a banner leans at an angle, a video fits into a frame in a photo. Squeeze the right edge, stretch the left one, tilt or skew the whole picture.

![Corner pin distortion](assets/distort.gif)

How: select a clip → on the right, in the editor panel, open **Distort** → **Edit corners** → drag the lime handles right on the monitor. Each corner can also be typed in as a number, and with keyframes the distortion animates, so the picture turns smoothly "in 3D". **Reset** puts everything back.

![The Distort section](assets/distort-en.png)

### 2. Simple and full modes

The editor opens in simple mode with just what you need to cut short videos: media, text, effects, transitions, captions, color, split, delete, markers, export. For pro tools (panel layout, monitor modes, proxies, mixer, ripple trimming), turn on **All tools** in Settings.

<table>
<tr><td align="center"><b>Simple mode</b> (default)</td><td align="center"><b>All tools</b></td></tr>
<tr><td><img src="assets/mode-simple-en.png" alt="Simple mode"></td><td><img src="assets/mode-full-en.png" alt="All tools"></td></tr>
</table>

### 3. Timestamped notes go straight into the edit

Watch the video on the review page, pause, and write what to fix. The note, with its frame and timestamp, appears on the timeline as a colored marker. In the **AI** tab, Claude Code or Codex pick up these notes and apply them to the edit while you watch the timeline change.

## Features

**Review page** (`http://127.0.0.1:4777`)
- a player for videos from the `review/review/` folder; `.srt` / `.vtt` subtitles next to a video are shown on top;
- pause and a note field opens with the timestamp; mark a range "from–to"; categories: editing, subtitles, effects, sound, color, text;
- a frame is saved with every note;
- the list of notes on the right; click one and the video jumps there;
- notes are plain JSON (`review/notes/<video>.json`), readable by people and AI alike;
- **Open in editor** moves the video into the editor and turns notes into markers.

![Review page](assets/review-page-en.png)

**Editor** (`http://127.0.0.1:7777`)
- video and audio tracks, split, trim, keyframes, transitions, effects, masks, color grading;
- **corner pin distortion**: four handles on the monitor, perspective, fully animatable;
- titles, captions from speech transcription, openly licensed music and sound effects;
- a CapCut-style section bar with icons: Media, Music, SFX, Text, Stickers, Shapes, Animations, Effects, Transitions, Captions, Color, AI;
- **AI tab**: a chat with Claude Code or Codex. Type "cut the pauses" or "apply the review notes" and the changes show up on the timeline;
- simple mode by default, pro tools in Settings;
- light and dark themes; English and Russian interface (picked from your browser language, switchable in Settings);
- MP4 export with presets for Reels, Shorts, TikTok and YouTube.

## Requirements

- macOS or Linux;
- [Node.js](https://nodejs.org) 22 or newer;
- Python 3.9 or newer;
- [ffmpeg](https://ffmpeg.org) (on a Mac: `brew install ffmpeg`);
- Chrome, Edge or another Chromium-based browser (export runs in it).

## Quick start

```bash
git clone https://github.com/oknehcvark/review-editor.git
cd review-editor
./start.command
```

On Linux, run `./start.sh` instead. Two tabs open: the review page and the editor. The `127.0.0.1` addresses mean your own computer: everyone who installs REVIEW runs their own server with their own videos and projects. There is no shared hosting, and nobody can reach your editor from outside. Put videos for review into `review/review/`. Editor projects are stored in `~/REVIEW-projects`; set `FABLECUT_DATA_DIR` to use another folder.

## AI inside the editor

The chat needs at least one of the two engines.

**Claude Code**
```bash
curl -fsSL https://claude.ai/install.sh | bash
claude   # then run /login inside it
claude mcp add -s user review -e FABLECUT_DATA_DIR="$HOME/REVIEW-projects" -- node "$PWD/editor/mcp-server.js"
```

**Codex**
```bash
codex login
```
Then add this to `~/.codex/config.toml` with your own path:
```toml
[mcp_servers.review]
command = "node"
args = ["/path/to/review-editor/editor/mcp-server.js"]
```

In the chat the assistant may only edit through the editor and read files. It does not delete your files or run system commands. It answers in the language of your interface.

## How it is organized

```
review-editor/
├── review/          review page: server.py, ai.py (chat), static/
├── editor/          the editor; our additions live in editor/yango/
│   └── yango/       theme, translations, corner pin, icon bar, chat
├── start.command    start on a Mac
└── start.sh         start on Linux
```

Notes file format:

```json
{
  "video": "video.mp4",
  "items": [
    { "id": "m3x9k2ab", "t": 12.4, "end": 15.0, "time": "00:12.4–00:15.0",
      "category": "Субтитры", "text": "Typo in the second line", "status": "open",
      "frame": "notes/frames/video.mp4/m3x9k2ab.jpg" }
  ]
}
```

`category` is stored in Russian (Монтаж, Субтитры, Эффекты, Звук, Цвет, Текст, Другое) and shown in your interface language. When a note is applied, the assistant sets `"status": "done"` and writes what it did into `"reply"`. The review page picks up the file on its own.

## Font

[Manrope](https://github.com/googlefonts/manrope) is licensed under the SIL Open Font License; see `review/static/fonts/OFL.txt`.

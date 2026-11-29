#!/usr/bin/env bash
# REVIEW: запускает редактор (:7777) и страницу правок (:4777), потом открывает браузер.
cd "$(dirname "$0")"
export FABLECUT_DATA_DIR="${FABLECUT_DATA_DIR:-$HOME/REVIEW-projects}"
mkdir -p "$FABLECUT_DATA_DIR"
if ! lsof -iTCP:7777 -sTCP:LISTEN >/dev/null 2>&1; then
  node editor/server.js >/tmp/review-editor.log 2>&1 &
  echo "Редактор: http://127.0.0.1:7777"
fi
(sleep 1.5; command -v open >/dev/null && open "http://127.0.0.1:4777"; command -v open >/dev/null && open "http://127.0.0.1:7777") &
python3 review/server.py

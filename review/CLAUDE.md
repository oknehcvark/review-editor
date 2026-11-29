# REVIEW — заметки для ИИ-агента

- Страница правок: `python3 review/server.py` → http://127.0.0.1:4777. Видео в `review/review/`, правки в `review/notes/<имя видео>.json`, кадры в `review/notes/frames/<видео>/<id>.jpg`.
- Правка: `t` (начало, с), `end` (конец или null), `time`, `category` (Монтаж | Субтитры | Эффекты | Звук | Цвет | Текст | Другое), `text`, `status` (open | done), `frame`, необязательный `reply`.
- Закончив правку, поставь `"status": "done"` и одной строкой напиши в `"reply"`, что сделано. Не меняй `id`, `t`, `text`.
- Монтаж правь через MCP редактора (инструменты `fablecut_*`, руководство — `editor/CLAUDE.md` или `fablecut_docs`). Начинай с `fablecut_status`.
- Искажение по углам: свойства клипа `pinTLx pinTLy pinTRx pinTRy pinBRx pinBRy pinBLx pinBLy` — сдвиг угла в % ширины и высоты картинки, анимируются ключами.

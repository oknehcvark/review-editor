#!/usr/bin/env python3
"""Типографика stop-slop-ru для словаря перевода: неразрывные пробелы, «ёлочки», тире.
Плейсхолдеры ${...} не трогает. Запуск: python3 yango/typo-dict.py (правит i18n-work/ru*.json и ru-extra.json)."""
import json, os, re, sys, glob
sys.path.insert(0, os.path.expanduser("~/.claude/skills/stop-slop-ru/scripts"))
from typograf import fix
D = os.path.dirname(os.path.abspath(__file__))
def typo(v):
    if not re.search("[А-Яа-яЁё]", v): return v
    keep = []
    v2 = re.sub(r"\$\{[^}]*\}|<[^>]+>", lambda m: (keep.append(m.group(0)), "\x01%d\x01" % (len(keep)-1))[1], v)
    v2 = fix(v2)
    return re.sub("\x01(\\d+)\x01", lambda m: keep[int(m.group(1))], v2)
n = 0
for f in sorted(glob.glob(D + "/i18n-work/ru*.json")) + [D + "/ru-extra.json"]:
    d = json.load(open(f, encoding="utf-8"))
    for k, v in d.items():
        if v != k:
            t = typo(v)
            if t != v: d[k] = t; n += 1
    json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("исправлено строк:", n)

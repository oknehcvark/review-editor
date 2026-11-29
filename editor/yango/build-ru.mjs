// Собирает yango/ru.js из yango/i18n-work/ru*.json (+ yango/ru-extra.json — ручные правки, важнее остальных)
import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const out = {};
for (const f of fs.readdirSync(dir + '/i18n-work').filter(f => /^ru\d+\.json$/.test(f)).sort())
  Object.assign(out, JSON.parse(fs.readFileSync(dir + '/i18n-work/' + f, 'utf8')));
if (fs.existsSync(dir + '/ru-extra.json')) Object.assign(out, JSON.parse(fs.readFileSync(dir + '/ru-extra.json', 'utf8')));
fs.writeFileSync(dir + '/ru.js', 'window.FC_RU=' + JSON.stringify(out) + ';\n');
console.log('ru.js:', Object.keys(out).length, 'строк');

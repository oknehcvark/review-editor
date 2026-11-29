import fs from 'fs';
const out = new Set();
const html = fs.readFileSync('index.html','utf8');
for (const m of html.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)) { const s=m[1].replace(/\s+/g,' ').trim(); if (/[A-Za-z]{2}/.test(s) && !/^[a-z]+[-_.]/.test(s)) out.add(s); }
for (const m of html.matchAll(/(?:title|placeholder|aria-label|data-tip)="([^"]*[A-Za-z][^"]*)"/g)) out.add(m[1].trim());
const files = ['app.js', ...fs.readdirSync('.').filter(f=>f.endsWith('.js') && !['server.js','mcp-server.js','cli.js','app.js'].includes(f) && !/worker|worklet|test/.test(f))];
for (const f of files) {
  const js = fs.readFileSync(f,'utf8');
  for (const m of js.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.){2,300})\1/g)) {
    const s = m[2];
    if (s.includes('${')) { if (/^[A-Z][a-z]+ /.test(s)) out.add(s); continue; }
    if (!/[A-Za-z]{2}/.test(s)) continue;
    if (/^[a-z0-9_.\-\/#:]+$/i.test(s) && !/^[A-Z][a-z]+$/.test(s)) continue; // ids, paths, css
    if (/[{};=<>]|^\.|^#|px|rgba|^\/|\\n/.test(s)) continue;
    if (/^[A-Z]/.test(s) || / [a-z]/.test(s)) out.add(s.trim());
  }
}
const arr=[...out].filter(s=>s.length<=300);
fs.writeFileSync('yango/i18n-work/strings.json', JSON.stringify(arr,null,0));
console.log(arr.length, 'strings; chars', arr.join('').length);

// tools/discover-page-ids.mjs <страница> [число_сценариев] — какие id и элементы без id расчёт страницы меняет (для api/_page-abs.js)
import fs from 'fs';
import { sanitizeState, sanitizeCity } from '../api/_page-run.js';
const page = process.argv[2];
const cities = JSON.parse(fs.readFileSync(new URL('../tests/fixtures/climat_kz.json', import.meta.url), 'utf8'));
const { bootPage } = await import(`../api/_page-${page}-core.js`);
const { runPage } = await import('../api/_page-run.js');
const ref0 = bootPage(); const def = ref0.api.collect();
const opts = {}; for (const e of ref0.document.querySelectorAll('select[id]')) opts[e.id] = [...e.querySelectorAll('option')].map((o) => (o.hasAttribute('value') ? o.getAttribute('value') : o.textContent));
let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ids = new Map(); const plain = new Map();
for (let k = 0; k < (+process.argv[3] || 150); k++) {
  const s = JSON.parse(JSON.stringify(def));
  for (const id of Object.keys(s)) {
    if (opts[id]) { if (rnd() < 0.7) s[id] = pick(opts[id]); continue; }
    if (typeof s[id] === 'boolean') { s[id] = rnd() < 0.5; continue; }
    const d = parseFloat(s[id]); if (!Number.isFinite(d)) continue;
    if (rnd() < 0.5) s[id] = String(+(d * (0.3 + rnd() * 2)).toFixed(2));
    if (rnd() < 0.05) s[id] = pick(['', '-3', 'abc']);
  }
  const city = (page.startsWith('stena')||page.startsWith('stolb')||page.startsWith('prostenok')||page.startsWith('mestn')) ? null : sanitizeCity(pick(cities));
  let o; try { o = runPage(page, sanitizeState(page, s), city, {}); } catch (e) { console.log('ошибка', e.message); continue; }
  for (const p of o.patches) { if (!p.id) { plain.set(p.r + ':' + p.p.join('.'), { r: p.r, p: p.p }); continue; } const m = ids.get(p.id) || new Set(); Object.keys(p).filter(x => x !== 'id').forEach(x => m.add(x)); ids.set(p.id, m); }
}
const fieldSet = new Set(ref0.api.ids);
console.log(JSON.stringify([...ids].filter(([id]) => !fieldSet.has(id)).map(([id]) => id)));
console.log(JSON.stringify([...plain.values()]));

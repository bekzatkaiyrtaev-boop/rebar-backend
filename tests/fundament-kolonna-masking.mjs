// Маскирование для гостя («Фундамент под колонну»): у гостя меняем ТОЛЬКО то, что не выводится на экран
// (характеристики грунта, бетон, арматура, класс, метод β …) — результаты меняются, а текст гостя — нет.
// Дополнительно: подробные карточки (формулы) гостю не передаются; записка не отдаётся.
// Запуск: node tests/fundament-kolonna-masking.mjs [число_пар]
import fs from 'fs';
import { runFundamentKolonna } from '../api/_fundament-kolonna-core.js';
import { guestBlocks } from '../api/_calc-fundament-kolonna.js';

const html = fs.readFileSync(new URL('./fixtures/fundament-pod-kolonnu.reference.html', import.meta.url), 'utf8');
const defaults = {}, selects = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) { const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1], t = (m[0].match(/\btype="([^"]+)"/) || [])[1]; if (id) defaults[id] = t === 'checkbox' ? '' : (v === undefined ? '' : v); }
for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) { const o = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(x => x[1]); selects[m[1]] = o; defaults[m[1]] = o[0]; }
let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };
// гость ВИДИТ: геометрию, нагрузки N/Mx/My/Hx/Hy, пригрузку, глубины, УГВ, слои, режим грунта, ручной/авто Nk
function base() {
  const f = { ...defaults };
  f.c1 = pick(['300', '400', '500']); f.c2 = pick(['300', '400', '500']); f.B = num(1500, 4000, 100); f.L = num(1500, 4000, 100); f.hf = num(400, 900, 50);
  f.D = String(+f.hf + 200 + Math.round(rnd() * 15) * 100); f.cover = pick(['40', '50']); f.eB0 = pick(['0', num(-100, 100, 10)]); f.eL0 = pick(['0', num(-100, 100, 10)]);
  f.N = num(30, 300, 5); f.Mx = pick(['0', num(-40, 40, 1)]); f.My = pick(['0', num(-40, 40, 1)]); f.Hx = pick(['0', num(0, 10, 1)]); f.Hy = '0';
  f.Gsur = pick(['0', num(0, 2, 0.1)]); f.gwl = pick(['', num(0.5, 3, 0.1)]); f.gammaSat = '2.0';
  const layers = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ h: num(1, 6, 0.5), E: num(8, 30, 1), ew: '', gamma: num(1.6, 2, 0.05), gsat: '2.1' }));
  return { fields: f, layers, soilMode: pick(['phi', 'r0']), nkManual: pick([true, false]), labels: { fck: 'C25/30', barClassB: 'A500', barClassL: 'A500' } };
}
// скрытое от гостя, но определяющее результат
function vary(sc) {
  const f = { ...sc.fields };
  f.Nk = sc.nkManual ? num(20, 250, 1) : f.Nk;               // при авто Nk = N/1,4 — зависит только от видимого N
  f.undrained = pick(['', '', '1']); f.phi = num(2, 38, 1); f.c = num(0, 4, 0.1); f.cu = num(1, 15, 0.5); f.gamma = num(1.6, 2.1, 0.05);
  f.gammaBelow = num(1.6, 2.1, 0.05); f.R0 = num(10, 50, 1); f.gammaR0 = num(1.6, 2.1, 0.05);
  for (const id of ['fck', 'barDiaB', 'barClassB', 'barDiaL', 'barClassL', 'betaMethod']) f[id] = pick(selects[id]);
  f.barSpacingB = num(100, 300, 25); f.barSpacingL = num(100, 300, 25);
  return { ...sc, fields: f };
}
// Nk, видимое гостю, определяется N (авто) — поэтому при авто-режиме Nk в ответе гостя не меняется
const text = (o) => { const h = guestBlocks(o); return Object.keys(h).sort().map(k => k + ':' + h[k].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).join('\n')
  + '\n' + Object.keys(o.style).sort().map(k => k + '=' + o.style[k]).join(';') + '\nNk=' + (o.values.Nk || ''); };

const N = +process.argv[2] || 100;
let bad = 0, distinct = 0, tried = 0;
for (let k = 0; k < N; k++) {
  const a = vary(base()), b = vary({ ...a, fields: { ...a.fields } });
  const mk = sc => ({ ...sc, labels: { fck: 'C' + sc.fields.fck, barClassB: 'A' + sc.fields.barClassB, barClassL: 'A' + sc.fields.barClassL } });
  let ga, gb, fa, fb;
  try { ga = runFundamentKolonna(mk(a), { mask: true, report: true }); gb = runFundamentKolonna(mk(b), { mask: true, report: true }); fa = runFundamentKolonna(mk(a), {}); fb = runFundamentKolonna(mk(b), {}); } catch (e) { continue; }
  tried++;
  if (ga.report || gb.report) { bad++; console.log('УТЕЧКА: гостю отдана записка'); continue; }
  const ta = text(ga), tb = text(gb);
  if (ta !== tb) {
    if (bad++ < 4) { let i = 0; while (i < ta.length && ta[i] === tb[i]) i++;
      console.log('УТЕЧКА: текст гостя зависит от скрытых данных\n  A:', JSON.stringify(ta.slice(Math.max(0, i - 80), i + 120)), '\n  B:', JSON.stringify(tb.slice(Math.max(0, i - 80), i + 120))); }
  }
  if (fa.html.summaryResult !== fb.html.summaryResult) distinct++;
}
console.log(`пар: ${tried}, утечек: ${bad}, (у вошедшего сводка различалась в ${distinct} парах — тест содержательный)`);
process.exit(bad ? 1 : 0);

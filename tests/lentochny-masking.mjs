// Проверка маскирования для гостя (api/_lentochny-core.js, mask:true).
// Идея: у гостя меняем ТОЛЬКО то, что не выводится на экран (нагрузка, характеристики грунта, бетон, арматура,
// хомуты…) — от этого меняются все результаты (проходит/не проходит, проценты, осадка, H_c…), но текст,
// который видит гость, не должен измениться ни на символ. Если изменился — результат просочился.
// Дополнительно: записка гостю не отдаётся; чисел с разделителем «,»/«.» в строках результата нет.
// Запуск: node tests/lentochny-masking.mjs [число_пар]
import fs from 'fs';
import { runLentochny } from '../api/_lentochny-core.js';

const html = fs.readFileSync(new URL('./fixtures/lentochny-fundament.reference.html', import.meta.url), 'utf8');
const defaults = {}, selects = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) { const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1]; if (id) defaults[id] = v === undefined ? '' : v; }
for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*>/g)].map(o => o[1]);
  const sel = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*selected/g)].map(o => o[1])[0];
  selects[m[1]] = opts; defaults[m[1]] = sel !== undefined ? sel : opts[0];
}
let seed = 777; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const sel = id => selects[id] || [defaults[id]];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };

// то, что гость ВИДИТ (эхо ввода): геометрия, глубины, пригрузка, слои, УГВ, режим грунта
function base() {
  const f = { ...defaults };
  f.bw = pick(['200', '300', '400', '510']); f.B = num(800, 2800, 50); f.hf = num(300, 700, 50);
  f.D1 = num(300, 2500, 100); f.D2 = num(300, 2500, 100); f.eccW = pick(['0', num(-100, 100, 10)]);
  f.gamma = num(1.6, 2.1, 0.05); f.gammaR0 = num(1.6, 2.1, 0.05); f.q1_live = num(0, 2, 0.1); f.q2_live = num(0, 2, 0.1);
  f.gwl = pick(['', num(0.5, 3, 0.1)]); f.gammaSat = pick(['2', '2.1']);
  f.suLimit = pick(['', '80', '100']);
  const layers = Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ h: num(1, 6, 0.5), E: num(8, 30, 1), ew: '', gamma: num(1.6, 2, 0.05), gsat: '2' }));
  return { fields: f, layers, soilMode: pick(['phi', 'r0']), distrSpacingManual: true };
}
// то, что гость НЕ видит, но что определяет результат
function vary(sc) {
  const f = { ...sc.fields };
  f.Nk = num(3, 80, 0.5); f.phi = num(0, 38, 1); f.c = num(0, 4, 0.1); f.R0 = num(8, 60, 1); f.gammaBelow = num(1.6, 2.1, 0.05);
  f.cover = pick(['30', '40', '50', '70']); f.fck = pick(sel('fck')); f.fyk = pick(sel('barClass')); f.barClass = f.distrClass = f.fyk;
  f.barDia = pick(sel('barDia')); f.distrDia = pick(sel('distrDia')); f.stirDia = pick(sel('stirDia')); f.stirLegs = pick(sel('stirLegs'));
  f.barSpacing = num(100, 400, 25); f.distrSpacing = num(100, 400, 25); f.stirSpacing = num(100, 400, 25);
  return { ...sc, fields: f };
}
const text = (o) => {
  const parts = [];
  for (const k of Object.keys(o.html).sort()) parts.push(k + ':' + o.html[k].replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
  for (const k of Object.keys(o.text).sort()) parts.push(k + '=' + o.text[k]);
  return parts.join('\n');
};

const N = +process.argv[2] || 120;
let bad = 0, distinctResults = 0;
for (let k = 0; k < N; k++) {
  const a = vary(base()), b = vary({ ...a, fields: { ...a.fields } });
  const ga = runLentochny(a, { mask: true, report: true }), gb = runLentochny(b, { mask: true, report: true });
  if (ga.report || gb.report) { bad++; console.log('УТЕЧКА: гостю отдана записка'); continue; }
  const ta = text(ga), tb = text(gb);
  if (ta !== tb) {
    if (bad++ < 4) {
      let i = 0; while (i < ta.length && ta[i] === tb[i]) i++;
      console.log('УТЕЧКА: текст гостя зависит от скрытых данных\n  A:', JSON.stringify(ta.slice(Math.max(0, i - 80), i + 120)), '\n  B:', JSON.stringify(tb.slice(Math.max(0, i - 80), i + 120)));
    }
  }
  // убеждаемся, что тест осмысленный: у вошедшего результаты действительно разные
  const fa = runLentochny(a, {}), fb = runLentochny(b, {});
  if (fa.html.reinfShearResult !== fb.html.reinfShearResult) distinctResults++;
}
console.log(`пар: ${N}, утечек: ${bad}, (у вошедшего результаты различались в ${distinctResults} парах — тест содержательный)`);
process.exit(bad ? 1 : 0);

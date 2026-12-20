// Маскирование для гостя («Монолитная колонна»): у гостя меняем ТОЛЬКО то, что не выводится на экран в виде текста
// (нагрузки, класс бетона и стали, μ) — результаты меняются, а текст/состав блоков гостя — нет.
// Дополнительно: записка и автоподбор гостю недоступны; значения полей (автоподбор) гостю не пишутся.
// Запуск: node tests/raschet-kolonny-masking.mjs [число_пар]
import fs from 'fs';
import { runKolonna } from '../api/_raschet-kolonny-core.js';

const html = fs.readFileSync(new URL('./fixtures/raschet-kolonny.reference.html', import.meta.url), 'utf8');
const defaults = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) { const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1], t = (m[0].match(/\btype="([^"]+)"/) || [])[1]; if (id) defaults[id] = t === 'checkbox' ? '' : (v === undefined ? '' : v); }
let seed = 31337; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };
// гость ВИДИТ в тексте: сечение, длину, армирование, хомуты, нахлёст (эхо в подписях строк и сводках)
function base() {
  const f = { ...defaults };
  f.colB = pick(['300', '400', '500']); f.colH = pick(['300', '400', '600']); f.colL = num(2500, 5500, 100); f.coverA = pick(['30', '40']);
  f.barDia = pick(['16', '20', '25']); f.interDia = '12'; f.nBarB = String(2 + Math.floor(rnd() * 4)); f.nBarH = String(2 + Math.floor(rnd() * 4)); f.tieDia = pick(['8', '10']);
  f.tieZoneL1 = num(400, 700, 10); f.tieZoneL3 = num(400, 700, 10); f.tieZoneS1 = num(100, 200, 10); f.tieZoneS2 = num(150, 300, 10); f.tieZoneS3 = num(100, 200, 10);
  f.lapEnabled = pick(['', '1']); f.lapZ0 = num(0, 800, 50); f.lapLen = num(400, 900, 50); f.lapStep = num(80, 150, 10);
  return f;
}
// скрытое от гостя, но определяющее результат: нагрузки, материалы, μ
function vary(f0) {
  const f = { ...f0 };
  f.NEd = num(20, 500, 5); f.M01h = num(-20, 40, 1); f.M02h = num(0, 80, 1); f.M01b = num(-20, 40, 1); f.M02b = num(0, 80, 1);
  f.concreteClass = pick(['20', '25', '30', '35', '40']); f.steelClass = pick(['400', '500']); f.colMu = pick(['0.7', '1', '1.5', '2']);
  return f;
}
const text = o => Object.keys(o.html).sort().map(k => k + ':' + o.html[k].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()).join('\n')
  + '\n' + Object.keys(o.text).sort().map(k => k + '=' + o.text[k]).join(';') + '\n' + JSON.stringify(o.className) + JSON.stringify(o.props) + JSON.stringify(o.cls);
const N = +process.argv[2] || 120;
let bad = 0, distinct = 0;
for (let k = 0; k < N; k++) {
  const f0 = base(), fa = vary(f0), fb = vary(f0);
  for (const ev of [{ type: 'load' }, { type: 'change', id: 'NEd' }, { type: 'click', id: 'autoMainBarsBtn' }, { type: 'click', id: 'autoTiesBtn' }]) {
    const ga = runKolonna({ fields: fa, event: ev }, { mask: true, report: true }), gb = runKolonna({ fields: fb, event: ev }, { mask: true, report: true });
    if (ga.report || gb.report) { bad++; console.log('УТЕЧКА: гостю отдана записка'); continue; }
    if (Object.keys(ga.values).length || Object.keys(gb.values).length) { bad++; if (bad < 4) console.log('УТЕЧКА: гостю записаны значения полей (автоподбор)', ev, Object.keys(ga.values)); continue; }
    if (ev.type === 'click' && !(ga.gate === 'autofill')) { bad++; console.log('автоподбор для гостя не заблокирован', ev); continue; }
    const ta = text(ga), tb = text(gb);
    if (ta !== tb) {
      if (bad++ < 4) { let i = 0; while (i < ta.length && ta[i] === tb[i]) i++;
        console.log('УТЕЧКА: текст гостя зависит от скрытых данных', ev, '\n  A:', JSON.stringify(ta.slice(Math.max(0, i - 80), i + 120)), '\n  B:', JSON.stringify(tb.slice(Math.max(0, i - 80), i + 120))); }
    }
  }
  const xa = runKolonna({ fields: fa, event: { type: 'load' } }, {}), xb = runKolonna({ fields: fb, event: { type: 'load' } }, {});
  if (xa.html.checkRows !== xb.html.checkRows) distinct++;
}
console.log(`наборов: ${N}, утечек: ${bad}, (у вошедшего результаты различались в ${distinct} — тест содержательный)`);
process.exit(bad ? 1 : 0);

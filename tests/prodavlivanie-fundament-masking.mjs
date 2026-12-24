// Маскирование для гостя («Продавливание фундаментной плиты»): у гостя меняем только то, что не должно влиять на его экран
// (нагрузки N/Mx/My, класс бетона, метод β, арматура хомутов и т.д.) — вывод гостя обязан остаться ПОБАЙТНО тем же,
// хотя результат для вошедшего меняется. Записка гостю не отдаётся (проверяется на уровне эндпоинта: 403).
// Запуск: node tests/prodavlivanie-fundament-masking.mjs [число_пар]
import fs from 'fs';
import { runPunching } from '../api/_prodavlivanie-fundament-core.js';

const html = fs.readFileSync(new URL('./fixtures/prodavlivanie-fundament.reference.html', import.meta.url), 'utf8');
const opts = {};
for (const m of html.matchAll(/<select\b[^>]*\bid="int-([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) opts[m[1]] = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(x => x[1]);
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, st) => { const v = lo + rnd() * (hi - lo); return String(st ? Math.round(v / st) * st : +v.toFixed(1)); };

// то, что гость видит (и может узнать сам): вкладка, размеры, капитель, режим арматуры, сетки плиты (их d и ρ в его бейдже)
function base() {
  const c1 = +num(300, 700, 50), c2 = +num(300, 700, 50), ped = rnd() < 0.4;
  const mesh = () => Array.from({ length: 1 + Math.floor(rnd() * 2) }, () => ({ diam: '12', spacing: num(100, 250, 25), d: num(120, 260, 5) }));
  return {
    prefix: pick(['int', 'edge', 'corner']),
    data: { c1: String(c1), c2: String(c2), hasPedestal: ped, pedB1: String(c1 + 400), pedB2: String(c2 + 400), pedHp: num(100, 400, 50), reinfMode: pick(['none', 'check', 'radial']), edgeOrientation: pick(opts.edgeOrientation || ['x']), towardInterior: true, u1Override: '', meshRowsX: mesh(), meshRowsY: mesh(), meshFyk: '500' },
  };
}
// скрытое от гостя, но определяющее результат
function vary(sc) {
  const d = { ...sc.data };
  d.N = num(20, 500, 5); d.soilPressure = num(5, 40, 1); d.Mx = pick(['0', num(-60, 60, 1)]); d.My = pick(['0', num(-60, 60, 1)]);
  d.fck = pick(opts.fck); d.betaMethod = pick(opts.betaMethod); d.manualBeta = num(1.0, 1.8, 0.05); d.fywk = pick(opts.fywk); d.manDia = pick(opts.manDia || ['10']);
  d.reinfRows = Array.from({ length: 1 + Math.floor(rnd() * 4) }, (_, i) => ({ offsetX: num(50, 150 + i * 120, 10), offsetY: num(50, 150 + i * 120, 10), countX: num(3, 12, 1), countY: num(3, 12, 1) }));
  return { ...sc, data: d };
}
const N = +process.argv[2] || 60;
let bad = 0, distinct = 0, tried = 0;
for (let k = 0; k < N; k++) {
  const a = vary(base());
  const b = vary({ ...a });
  let ga, gb, fa, fb;
  try { ga = runPunching({ prefix: a.prefix, data: a.data }, { mask: true, report: true }); gb = runPunching({ prefix: b.prefix, data: b.data }, { mask: true, report: true }); fa = runPunching({ prefix: a.prefix, data: a.data }, {}); fb = runPunching({ prefix: b.prefix, data: b.data }, {}); } catch (e) { continue; }
  if (fa.hidden.results || fb.hidden.results) continue;   // ошибка ввода — результата нет
  tried++;
  if (ga.report || gb.report) { bad++; console.log('УТЕЧКА: гостю отдана записка'); continue; }
  const ta = JSON.stringify(ga), tb = JSON.stringify(gb);
  if (ta !== tb) { if (bad++ < 4) { let i = 0; while (i < ta.length && ta[i] === tb[i]) i++; console.log('УТЕЧКА: вывод гостя зависит от скрытых данных\n  A:', ta.slice(Math.max(0, i - 80), i + 120), '\n  B:', tb.slice(Math.max(0, i - 80), i + 120)); } }
  if (fa.html.summaryTable !== fb.html.summaryTable) distinct++;
  // в ответе гостя нет ни одной цифры результата: числа допустимы только в бейдже d/ρl (его собственные сетки)
  const leaks = Object.entries(ga.text).filter(([id, v]) => id !== 'rhoBadge' && /\d/.test(v));
  const htmlLeaks = Object.entries(ga.html).filter(([, v]) => /\d/.test(v.replace(/<[^>]*>/g, '')));
  if (leaks.length || htmlLeaks.length) { bad++; console.log('УТЕЧКА: числа в ответе гостя', leaks, htmlLeaks.map(x => x[0])); }
}
console.log(`пар: ${tried}, утечек: ${bad}, (у вошедшего сводка различалась в ${distinct} парах — тест содержательный)`);
process.exit(bad ? 1 : 0);

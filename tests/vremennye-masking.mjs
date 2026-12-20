// Проверка: гость не получает чисел результата и табличных значений (api/_vremennye-core.js → maskLoad/maskLira).
// Запуск: node tests/vremennye-masking.mjs
import { computeLoad, computeLira, maskLoad, maskLira } from '../api/_vremennye-core.js';

const USER_KEYS = new Set(['A', 'n', 'part']);                // собственный ввод пользователя — не секрет
let bad = 0, checked = 0;
const fail = (msg, extra) => { if (bad++ < 8) console.log('УТЕЧКА:', msg, extra || ''); };

// все числа в объекте, кроме ключей собственного ввода, должны быть нулями; строки-диапазоны — без цифр
function scan(o, path) {
  if (o === null || o === undefined) return;
  if (typeof o === 'number') { if (o !== 0) fail('ненулевое число', path + '=' + o); return; }
  if (typeof o === 'string') { if (/^(Qr|QkR|qkR|size)$/.test(path.split('.').pop()) && /\d/.test(o)) fail('цифры в строке', path + '=' + o); return; }
  if (Array.isArray(o)) { o.forEach((v, i) => scan(v, path + '[' + i + ']')); return; }
  for (const [k, v] of Object.entries(o)) { if (USER_KEYS.has(k) && path.split('.').length <= 1) continue; scan(v, path ? path + '.' + k : k); }
}
const ids = ['A1','A2','A3','B1','B2','C1','C2','C3','C4','C5','D1','D2','E1','E2','F','G','H','K1','K2'];
const sub = ['A1','C3','D1'];
const leaks = ['1,5–2,5', '10–20', '40–90', '1,4', '0,2×0,2', '0,3×0,3', '100×100', '200×200', '50×50', '160 кН', 'qk = 0,4', 'Qk = 1,0', 'Qk = 1,5', '≈16 т'];
for (const id of ids.concat(['I'])) for (const s of (id === 'I' ? sub : [id])) {
  for (const inp of [{ areaA: 35, nFloors: 6, part: 0.5 }, { areaA: 5, nFloors: 1, part: 0 }, { manQ: 5, manP: 3, areaA: 10, nFloors: 3 }]) {
    const full = computeLoad({ cat: id, sub: s, ...inp });
    if (full.error) continue;
    const m = maskLoad(full); checked++;
    if (!m.masked) fail('нет флага masked', id);
    const copy = JSON.parse(JSON.stringify({ ...m, A: undefined, n: undefined, part: undefined }));
    scan(copy, '');
    // названия категорий (lbl) — часть самого определения категории в норме и показываются всем, из проверки исключены
    const text = JSON.stringify(m, (k, v) => (k === 'lbl' ? undefined : v));
    for (const l of leaks) if (text.includes(l)) fail('в ответе значение таблицы', id + ': ' + l);
    for (const key of ['qA', 'qN', 'qd', 'qk']) if (full[key] > 0 && String(full[key]).length > 3 && text.includes(String(full[key]))) fail('результат в тексте', id + ' ' + key);
  }
}
const lira = computeLira([{ id: 'A1', part: '0.5' }, { id: 'C3', part: '0' }, { id: 'F', part: '0' }]);
const ml = maskLira(lira.rows); checked += ml.length;
scan(ml.map(r => ({ q: r.q, dq: r.dq, qt: r.qt, qd: r.qd, psi: r.psi })), '');
console.log(`проверено: ${checked}, утечек: ${bad}`);
process.exit(bad ? 1 : 0);

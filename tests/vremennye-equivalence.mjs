// Сверка серверного ядра (api/_vremennye-core.js) с оригинальным кодом страницы
// vremennye-nagruzki.html: выполняем скрипт страницы в песочнице с заглушками DOM
// и сравниваем результаты по множеству сочетаний входных данных.
// Эталон — копия страницы с локальным расчётом (tests/fixtures/vremennye-nagruzki.reference.html, коммит PSDPRO 74e473d).
// Запуск: node tests/vremennye-equivalence.mjs
import fs from 'fs';
import vm from 'vm';
import { computeLoad, computeLira } from '../api/_vremennye-core.js';

const pagePath = process.argv[2] || new URL('./fixtures/vremennye-nagruzki.reference.html', import.meta.url);
const html = fs.readFileSync(pagePath, 'utf8');
// основной скрипт расчёта — тот, что начинается с комментария про «Временные нагрузки»
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const code = scripts.find(s => s.includes('Временные нагрузки на перекрытия и кровлю'));
if (!code) throw new Error('Не найден скрипт расчёта на странице');

const els = {};
const mk = (id) => els[id] || (els[id] = {
  id, value: '', style: {}, innerHTML: '', textContent: '', placeholder: '', dataset: {},
  classList: { add() {}, remove() {}, toggle() {} }, addEventListener() {}, querySelectorAll() { return []; },
});
const ctx = {
  document: { getElementById: mk, addEventListener() {}, querySelectorAll() { return []; } },
  localStorage: { getItem() { return null; }, setItem() {} },
  navigator: {}, window: {}, console, Blob: class {}, URL: {},
  // таймеры и сеть заглушены: режим сверки страницы (shadow) в тесте не должен реально ходить на сервер
  setTimeout: () => 0, clearTimeout() {}, fetch: () => Promise.reject(new Error('no network in test')), AbortController: class { constructor() { this.signal = {}; } abort() {} },
};
vm.createContext(ctx);
mk('catSel').value = 'A1'; mk('subSel').value = 'A1'; mk('partSel').value = '0';
// сравниваем именно расчёт страницы (локальный): режим server/shadow в тесте отключаем
vm.runInContext(code.replace(/const CALC_MODE = '[a-z]+'/, "const CALC_MODE = 'local'"), ctx);

const clean = o => JSON.parse(JSON.stringify(o)); // как после JSON-передачи
const ids = vm.runInContext('CATS.flatMap(g => g.items.map(c => c.id))', ctx);
// подкатегории для «эксплуатируемой кровли» — все пункты первой группы (как в списке subSel на странице)
const subs = vm.runInContext('CATS[0].items.map(c => c.id)', ctx);
const isSub = id => vm.runInContext(`CAT['${id}'].sub === true`, ctx);

let n = 0, bad = 0, skipped = 0;
const areas = ['0.1', '5', '10', '20', '50', '100', '1000', '100000'];
const floors = ['1', '2', '3', '10', '100'];
const parts = ['0', '0.5', '0.8', '1.2'];
const manQs = ['', '5', '0.01', '20'];
const manPs = ['', '3'];
for (const cat of ids) {
  const subList = isSub(cat) ? subs : [cat];
  for (const sub of subList) {
    for (const A of areas) for (const N of floors) for (const P of parts) for (const mq of manQs) for (const mp of manPs) {
      mk('catSel').value = cat; mk('subSel').value = sub; mk('areaA').value = A; mk('nFloors').value = N;
      mk('partSel').value = P; mk('manQ').value = mq; mk('manP').value = mp;
      vm.runInContext('calc()', ctx);
      const local = vm.runInContext('LAST', ctx);
      if (!local) { skipped++; continue; }           // ввод не прошёл проверку на странице
      const srv = computeLoad({ cat, sub, areaA: A, nFloors: N, part: P, manQ: mq, manP: mp });
      n++;
      const a = JSON.stringify(clean(Object.fromEntries(Object.entries(local).filter(([k]) => k !== 'rows')))),
            b = JSON.stringify(clean(Object.fromEntries(Object.entries(srv.error ? srv : srv).filter(([k]) => k !== 'rows'))));
      if (a !== b) { if (bad++ < 5) console.log('РАСХОЖДЕНИЕ', cat, sub, A, N, P, mq, mp, '\n  page:', a.slice(0, 300), '\n  srv :', b.slice(0, 300)); }
    }
  }
}
console.log(`load: сверено ${n}, расхождений ${bad}, пропущено (не прошли проверку страницы) ${skipped}`);

// сводная таблица ЛИРА
let ln = 0, lbad = 0;
const liraIds = vm.runInContext('LIRA_ITEMS.map(x => x.c.id)', ctx);
for (let k = 0; k < 300; k++) {
  const list = Array.from({ length: 1 + (k % 6) }, (_, i) => ({ id: liraIds[(k * 7 + i * 3) % liraIds.length], part: parts[(k + i) % parts.length] }));
  ctx.__list = list;
  vm.runInContext('LIRA_LIST = __list; liraCalc();', ctx);
  const local = clean(vm.runInContext('LIRA_ROWS', ctx));
  const srv = computeLira(list).rows;
  ln++;
  const same = local.length === srv.length && local.every((r, i) => {
    const s = srv[i];
    return r.id === s.id && r.hasPart === s.hasPart && r.q === s.q && r.dq === s.dq && r.qt === s.qt && r.qd === s.qd && JSON.stringify(r.psi) === JSON.stringify(s.psi);
  });
  if (!same) { if (lbad++ < 3) console.log('ЛИРА расхождение', JSON.stringify(list)); }
}
console.log(`lira: сверено ${ln}, расхождений ${lbad}`);
process.exit(bad || lbad ? 1 : 0);

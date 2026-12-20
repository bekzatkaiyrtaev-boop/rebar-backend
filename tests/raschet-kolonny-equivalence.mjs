// Сверка серверного ядра (api/_raschet-kolonny-core.js) с НАСТОЯЩИМ скриптом страницы «Расчёт монолитной колонны»
// (tests/fixtures/raschet-kolonny.reference.html): скрипт выполняется целиком в песочнице с заглушкой DOM и событий;
// на случайных наборах данных и событиях (загрузка / ввод / изменение поля с каскадом автоподбора / кнопки автоподбора)
// сравниваются все блоки результата, значения полей, служебные признаки и расчётная записка.
// Запуск: node tests/raschet-kolonny-equivalence.mjs [число_наборов]
import fs from 'fs';
import vm from 'vm';
import { runKolonna } from '../api/_raschet-kolonny-core.js';

const html = fs.readFileSync(new URL('./fixtures/raschet-kolonny.reference.html', import.meta.url), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('Константы материалов и сортамента'));
const defaults = {}, checkboxes = new Set();
for (const m of html.matchAll(/<input\b[^>]*>/g)) {
  const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1], t = (m[0].match(/\btype="([^"]+)"/) || [])[1];
  if (!id) continue;
  if (t === 'checkbox') { checkboxes.add(id); defaults[id] = /\bchecked\b/.test(m[0]) ? '1' : ''; } else defaults[id] = v === undefined ? '' : v;
}
const FIELDS = ['colB', 'colH', 'colL', 'colMu', 'concreteClass', 'steelClass', 'coverA', 'barDia', 'interDia', 'nBarB', 'nBarH', 'tieDia',
  'tieZoneL1', 'tieZoneS1', 'tieZoneS2', 'tieZoneL3', 'tieZoneS3', 'tieEndOffset', 'lapEnabled', 'lapZ0', 'lapLen', 'lapStep', 'NEd', 'M01h', 'M02h', 'M01b', 'M02b'];
// список select (colMu — возможно select): варианты значений берём из разметки, иначе из констант страницы
const selects = {};
for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  selects[m[1]] = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(o => o[1]);
  const sel = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*selected/g)].map(o => o[1])[0];
  if (selects[m[1]].length) defaults[m[1]] = sel !== undefined ? sel : selects[m[1]][0];
}

// ── заглушка DOM + события (как на сервере) ──
const els = {}, handlers = {};
class Ev { constructor(type, init) { this.type = type; this.bubbles = !!(init && init.bubbles); } }
function mk(id) {
  const e = { id, value: defaults[id] !== undefined ? defaults[id] : '', checked: defaults[id] === '1', innerHTML: '', textContent: '', className: '', disabled: false, cls: {}, style: {},
    classList: { toggle(c, on) { e.cls[c] = on === undefined ? !e.cls[c] : !!on; }, add(c) { e.cls[c] = true; }, remove(c) { e.cls[c] = false; } },
    addEventListener(type, fn) { (handlers[id + '|' + type] = handlers[id + '|' + type] || []).push(fn); },
    dispatchEvent(ev) { (handlers[id + '|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e }));
      if (ev.bubbles && id !== 'inputsCard') (handlers['inputsCard|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e })); },
    click() { this.dispatchEvent(new Ev('click')); }, appendChild() {}, removeChild() {}, querySelector() { return null; }, remove() {} };
  return e;
}
const getEl = id => els[id] || (els[id] = mk(id));
const body = { cls: {}, classList: { toggle(c, on) { body.cls[c] = !!on; }, add(c) { body.cls[c] = true; }, remove(c) { body.cls[c] = false; } }, appendChild() {}, removeChild() {} };
const doc = { getElementById: getEl, body, createElement() { return { style: {}, querySelector() { return null; }, appendChild() {} }; }, querySelectorAll() { return []; }, addEventListener() {} };
const win = { location: { search: '', href: 'https://x/raschet-kolonny.html', origin: 'https://x' }, addEventListener() {} };
const ctx = { document: doc, window: win, location: win.location, localStorage: { getItem() { return null; }, setItem() {} }, console, URLSearchParams, URL, Event: Ev,
  Date: class { toLocaleString() { return '%%DATE%%'; } }, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'),
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: {}, QRCode: undefined, Blob: class {} };
vm.createContext(ctx);
vm.runInContext(code, ctx);
vm.runInContext("cloneSvgNoId = id => '%%SVG:' + id + '%%'; generateQrDataUrl = () => '%%QR_IMG%%'; renderMath = () => {};", ctx);

// ── случайные наборы ──
let seed = 2468; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };
const consts = vm.runInContext('({C: CONCRETE.map(x=>String(x[1])), S: STEEL.map(x=>String(x[1])), B: BAR_DIAMETERS.map(String), T: TIE_DIAMETERS.map(String)})', ctx);
function scenario() {
  const f = { ...defaults };
  f.colB = pick(['300', '400', '500', '600']); f.colH = pick(['300', '400', '500', '600', '800']); f.colL = num(2500, 6000, 100);
  f.colMu = pick(selects.colMu || ['0.7', '1', '1.5', '2']); f.concreteClass = pick(consts.C); f.steelClass = pick(consts.S); f.coverA = pick(['30', '40', '50']);
  f.barDia = pick(consts.B); f.interDia = pick(consts.B); f.nBarB = String(2 + Math.floor(rnd() * 5)); f.nBarH = String(2 + Math.floor(rnd() * 5)); f.tieDia = pick(consts.T);
  f.tieZoneL1 = num(300, 900, 10); f.tieZoneL3 = num(300, 900, 10); f.tieZoneS1 = num(60, 300, 10); f.tieZoneS2 = num(100, 400, 10); f.tieZoneS3 = num(60, 300, 10);
  f.lapEnabled = pick(['', '', '1']); f.lapZ0 = num(0, 1500, 50); f.lapLen = num(300, 1200, 50); f.lapStep = num(60, 200, 10);
  f.NEd = num(20, 400, 5); f.M01h = num(-20, 40, 1); f.M02h = num(0, 60, 1); f.M01b = num(-20, 40, 1); f.M02b = num(0, 60, 1);
  const ids = FIELDS.filter(x => x !== 'lapEnabled');
  const type = pick(['load', 'input', 'change', 'change', 'click', 'click']);
  const id = type === 'click' ? pick(['autoTiesBtn', 'autoMainBarsBtn']) : pick(ids.concat(['lapEnabled']));
  return { fields: f, event: { type, id: type === 'load' ? undefined : id } };
}
const N = +process.argv[2] || 150;
let bad = 0, ok = 0, evCount = {};
const TRACK = ['errNote', 'verdict', 'detail', 'resultBox', 'checkRows', 'warnNote', 'steps', 'barsInfo', 'tieZoneInfo', 'printBtn'];
for (let k = 0; k < N; k++) {
  const sc = scenario();
  for (const id of Object.keys(els)) { const e = els[id]; e.innerHTML = ''; e.textContent = ''; e.className = ''; e.disabled = false; e.cls = {}; }
  body.cls = {};
  for (const id of FIELDS) { const e = getEl(id); if (checkboxes.has(id)) e.checked = sc.fields[id] === '1'; else e.value = sc.fields[id]; }
  vm.runInContext('suppressAutofillCascade = false; window._kolCalc = null;', ctx);
  let orig;
  try {
    const ev = sc.event;
    if (ev.type === 'load') vm.runInContext('calc()', ctx); else getEl(ev.id).dispatchEvent(new Ev(ev.type, { bubbles: ev.type !== 'click' }));
    orig = { report: vm.runInContext('buildReport()', ctx) };
  } catch (e) { orig = { error: String(e.message) }; }
  let srv;
  try { srv = runKolonna({ fields: sc.fields, event: sc.event }, { report: true }); } catch (e) { srv = { error: String(e.message) }; }
  evCount[sc.event.type] = (evCount[sc.event.type] || 0) + 1;
  if (orig.error || srv.error) { if (!!orig.error !== !!srv.error) { if (bad++ < 5) console.log('РАЗНОЕ ПОВЕДЕНИЕ', JSON.stringify({ orig: orig.error, srv: srv.error, ev: sc.event }).slice(0, 300)); } else ok++; continue; }
  const diffs = [];
  for (const id of TRACK) {
    const e = els[id] || {};
    if ((e.innerHTML || '') !== (srv.html[id] || '')) diffs.push(id + '.html');
    if ((e.textContent || '') !== (srv.text[id] || '')) diffs.push(id + '.text');
    if ((e.className || '') !== (srv.className[id] || '')) diffs.push(id + '.class');
  }
  if (!!getEl('printBtn').disabled !== !!srv.props['printBtn|disabled']) diffs.push('printBtn.disabled');
  for (const id of FIELDS) {
    const orig_v = checkboxes.has(id) ? (getEl(id).checked ? '1' : '') : String(getEl(id).value);
    const srv_v = srv.values[id] !== undefined ? srv.values[id] : sc.fields[id];
    if (orig_v !== srv_v) diffs.push('value:' + id);
  }
  if (JSON.stringify(body.cls) !== JSON.stringify(srv.cls.body || {})) diffs.push('body.cls');
  if (orig.report !== srv.report) diffs.push('report');
  if (diffs.length) {
    if (bad++ < 5) {
      console.log('РАСХОЖДЕНИЕ', diffs.slice(0, 8).join(','), JSON.stringify(sc.event), JSON.stringify(sc.fields).slice(0, 100));
      if (process.env.SHOWDIFF) for (const d of diffs.slice(0, 2)) {
        const [id, kind] = d.split(/[.:]/);
        const a = id === 'report' ? orig.report : kind === 'html' ? (els[id].innerHTML || '') : kind === 'text' ? (els[id].textContent || '') : '';
        const b = id === 'report' ? srv.report : kind === 'html' ? (srv.html[id] || '') : kind === 'text' ? (srv.text[id] || '') : '';
        let i = 0; while (i < a.length && a[i] === b[i]) i++;
        console.log('  [' + d + '] pos', i, '|orig:', JSON.stringify(a.slice(Math.max(0, i - 40), i + 100)), '|srv:', JSON.stringify(b.slice(Math.max(0, i - 40), i + 100)));
      }
    }
  } else ok++;
}
console.log(`наборов: ${N}, совпало: ${ok}, расхождений: ${bad}; события: ${JSON.stringify(evCount)}`);
process.exit(bad ? 1 : 0);

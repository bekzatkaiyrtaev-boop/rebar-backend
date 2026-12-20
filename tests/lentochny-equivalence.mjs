// Сверка серверного ядра (api/_lentochny-core.js) с НАСТОЯЩИМ скриптом страницы ленточного фундамента:
// скрипт эталона (tests/fixtures/lentochny-fundament.reference.html) выполняется целиком в песочнице
// с заглушкой DOM; на случайных наборах исходных данных сравниваются все блоки результата и записка.
// Запуск: node tests/lentochny-equivalence.mjs [число_наборов]
import fs from 'fs';
import vm from 'vm';
import { runLentochny } from '../api/_lentochny-core.js';

const html = fs.readFileSync(new URL('./fixtures/lentochny-fundament.reference.html', import.meta.url), 'utf8');
const code = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('ПЕРЕКЛЮЧАТЕЛИ РЕЖИМОВ') && s.includes('function recalcAll'));

// значения полей по умолчанию и варианты select — из разметки страницы
const defaults = {}, selects = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) {
  const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1];
  if (id) defaults[id] = v === undefined ? '' : v;
}
for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*>/g)].map(o => o[1]);
  const sel = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*selected/g)].map(o => o[1])[0];
  selects[m[1]] = opts; defaults[m[1]] = sel !== undefined ? sel : opts[0];
}

// ── заглушка DOM для скрипта страницы ──
const els = {}; let rows = [];
const mkEl = (id) => ({
  id, value: defaults[id] !== undefined ? defaults[id] : '', innerHTML: '', textContent: '', style: {}, dataset: {}, cls: {},
  classList: { add() {}, remove() {}, contains() { return false; }, toggle(c, on) { this.owner.cls[c] = !!on; } },
  addEventListener() {}, click() {}, remove() {}, closest() { return null; }, querySelectorAll() { return []; },
  appendChild(ch) { if (id === 'layersBody') rows.push(ch); },
});
const getEl = (id) => { if (!els[id]) { els[id] = mkEl(id); els[id].classList.owner = els[id]; } return els[id]; };
const doc = {
  getElementById: getEl,
  createElement() {
    const r = { _h: '', classList: { add() {}, remove() {} }, closest() { return null; }, remove() {},
      set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; },
      querySelector(sel) { const cls = sel.slice(1); const m = this._h.match(new RegExp('class="' + cls + '" value="([^"]*)"')); return { value: m ? m[1] : '', classList: { add() {}, remove() {} } }; } };
    return r;
  },
  querySelectorAll(sel) { return sel === '#layersBody tr' ? rows : []; },
  addEventListener() {},
};
const win = { location: { search: '', hash: '', href: 'https://x/lentochny-fundament.html', origin: 'https://x', pathname: '/lentochny-fundament.html' }, addEventListener() {} };
const ctx = {
  document: doc, window: win, location: win.location, localStorage: { getItem() { return null; }, setItem() {} },
  console, URLSearchParams, Math, JSON, Date: class { toLocaleString() { return '%%DATE%%'; } },
  btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'),
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: {}, QRCode: undefined, Blob: class {}, URL,
};
vm.createContext(ctx);
vm.runInContext(code, ctx);
// клиентские функции записки подменяем теми же токенами, что и на сервере
vm.runInContext("buildShareUrl = () => '%%SHARE_URL%%'; generateQrDataUrl = () => '%%QR_IMG%%'; renderMath = () => {};", ctx);

// ── генератор случайных наборов ──
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };
function scenario() {
  const f = { ...defaults };
  f.Nk = num(3, 60, 0.5); f.bw = pick(['200', '300', '400', '510', '640']); f.B = num(600, 3000, 50); f.hf = num(250, 800, 50);
  f.D1 = num(0, 3000, 100); f.D2 = num(0, 3000, 100); f.cover = pick(['30', '40', '50', '70']);
  f.eccW = pick(['0', '0', '0', num(-150, 150, 10), num(-400, 400, 10)]);
  f.phi = num(0, 40, 1); f.c = num(0, 4, 0.1); f.gamma = num(1.5, 2.2, 0.05); f.gammaBelow = pick(['', num(1.5, 2.2, 0.05)]);
  f.q1_live = num(0, 3, 0.1); f.q2_live = num(0, 3, 0.1); f.R0 = num(10, 60, 1); f.gammaR0 = num(1.5, 2.2, 0.05);
  for (const id of ['fck', 'fyk', 'barDia', 'distrDia', 'stirDia', 'stirLegs', 'barClass', 'distrClass']) if (selects[id]) f[id] = pick(selects[id]);
  f.fyk = pick(selects.fyk || [f.fyk]); f.barClass = f.distrClass = f.fyk;
  f.barSpacing = num(100, 400, 25); f.distrSpacing = num(100, 400, 25);
  f.stirSpacing = num(100, 400, 25); f.suLimit = pick(['', '80', '100', '150']);
  f.gwl = pick(['', '', num(0, 4, 0.1)]); f.gammaSat = pick(['', num(1.8, 2.3, 0.05)]);
  const nl = 1 + Math.floor(rnd() * 4);
  const layers = Array.from({ length: nl }, () => ({ h: num(0.5, 6, 0.1), E: num(5, 40, 1), ew: pick(['', '', num(3, 30, 1)]), gamma: num(1.5, 2.1, 0.05), gsat: pick(['', num(1.8, 2.3, 0.05)]) }));
  return { fields: f, layers, soilMode: pick(['phi', 'r0']), distrSpacingManual: pick([true, false]) };
}

const ids = ['loadResult', 'settleSchemeWrap', 'schemeWrap', 'settleResult', 'reinfShearResult', 'q1TotalDisplay', 'q2TotalDisplay'];
const N = +process.argv[2] || 300;
let bad = 0, ok = 0;
for (let k = 0; k < N; k++) {
  const sc = scenario();
  for (const id of Object.keys(els)) { els[id].innerHTML = ''; els[id].textContent = ''; els[id].cls = {}; }
  for (const [id, v] of Object.entries(sc.fields)) getEl(id).value = v;
  rows = sc.layers.map(L => { const r = doc.createElement('tr');
    r.innerHTML = `<input class="layer-h" value="${L.h}"><input class="layer-E" value="${L.E}"><input class="layer-ew" value="${L.ew}"><input class="layer-gamma" value="${L.gamma}"><input class="layer-gsat" value="${L.gsat}">`; return r; });
  ctx.__soil = sc.soilMode; ctx.__man = sc.distrSpacingManual;
  vm.runInContext('selectedState.soilMode = __soil; distrSpacingManual = __man;', ctx);
  let orig;
  try { vm.runInContext('recalcAll()', ctx); orig = { report: vm.runInContext('lastReportHTML', ctx) }; }
  catch (e) { orig = { error: String(e.message) }; }
  let srv;
  try { srv = runLentochny(sc, { report: true }); } catch (e) { srv = { error: String(e.message) }; }
  if (orig.error || srv.error) { if (!!orig.error !== !!srv.error) { if (bad++ < 5) console.log('РАЗНОЕ ПОВЕДЕНИЕ (исключение)', JSON.stringify({ orig: orig.error, srv: srv.error }).slice(0, 300)); } else ok++; continue; }
  const diffs = [];
  for (const id of ids) {
    const a = id.endsWith('Display') ? els[id].textContent : els[id].innerHTML;
    const b = id.endsWith('Display') ? (srv.text[id] || '') : (srv.html[id] || '');
    if (a !== b) diffs.push(id);
  }
  if (orig.report !== srv.report) diffs.push('report');
  const dsO = els.distrSpacing ? els.distrSpacing.value : '', dsS = srv.values.distrSpacing !== undefined ? srv.values.distrSpacing : sc.fields.distrSpacing;
  if (String(dsO) !== String(dsS)) diffs.push('distrSpacing');
  if (!!els.settleCard.cls.fail !== !!srv.cls['settleCard|fail']) diffs.push('settleCard.fail');
  if (diffs.length) {
    if (bad++ < 5) {
      console.log('РАСХОЖДЕНИЕ', diffs.join(','), JSON.stringify(sc.fields).slice(0, 120));
      if (process.env.SHOWDIFF) for (const id of diffs) {
        const a = id === 'report' ? orig.report : (id.endsWith('Display') ? els[id].textContent : els[id] && els[id].innerHTML) || '';
        const b = id === 'report' ? srv.report : (srv.html[id] || srv.text[id] || '');
        let i = 0; while (i < a.length && a[i] === b[i]) i++;
        console.log('  [' + id + '] pos', i, '|orig:', JSON.stringify(a.slice(Math.max(0, i - 50), i + 110)), '|srv:', JSON.stringify(b.slice(Math.max(0, i - 50), i + 110)));
      }
    }
  } else ok++;
}
console.log(`наборов: ${N}, совпало: ${ok}, расхождений: ${bad}`);
process.exit(bad ? 1 : 0);

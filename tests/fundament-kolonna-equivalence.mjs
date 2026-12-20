// Сверка серверного ядра (api/_fundament-kolonna-core.js) с НАСТОЯЩИМ скриптом страницы «Фундамент под колонну»
// (tests/fixtures/fundament-pod-kolonnu.reference.js, разметка — .reference.html): скрипт выполняется целиком в песочнице
// с заглушкой DOM; на случайных наборах данных сравниваются все блоки результата, схемы, служебные признаки и записка.
// Запуск: node tests/fundament-kolonna-equivalence.mjs [число_наборов]
import fs from 'fs';
import vm from 'vm';
import { runFundamentKolonna } from '../api/_fundament-kolonna-core.js';

const html = fs.readFileSync(new URL('./fixtures/fundament-pod-kolonnu.reference.html', import.meta.url), 'utf8');
const code = fs.readFileSync(new URL('./fixtures/fundament-pod-kolonnu.reference.js', import.meta.url), 'utf8');
const defaults = {}, selects = {}, labelsOf = {};
for (const m of html.matchAll(/<input\b[^>]*>/g)) {
  const id = (m[0].match(/\bid="([^"]+)"/) || [])[1], v = (m[0].match(/\bvalue="([^"]*)"/) || [])[1], t = (m[0].match(/\btype="([^"]+)"/) || [])[1];
  if (id) defaults[id] = t === 'checkbox' ? (/\bchecked\b/.test(m[0]) ? '1' : '') : (v === undefined ? '' : v);
}
for (const m of html.matchAll(/<select\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  const opts = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/g)];
  selects[m[1]] = opts.map(o => o[1]); labelsOf[m[1]] = Object.fromEntries(opts.map(o => [o[1], o[2].replace(/<[^>]*>/g, '').trim()]));
  const sel = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"[^>]*selected/g)].map(o => o[1])[0];
  defaults[m[1]] = sel !== undefined ? sel : opts[0][1];
}

// ── заглушка DOM ──
const els = {}; let rows = [];
const mkEl = (id) => {
  const e = { id, value: defaults[id] !== undefined ? defaults[id] : '', innerHTML: '', textContent: '', dataset: {}, cls: {}, disp: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle(c, on) { e.cls[c] = !!on; } },
    addEventListener() {}, click() {}, remove() {}, closest() { return null; }, querySelectorAll() { return []; },
    appendChild(ch) { if (id === 'layersBody') rows.push(ch); } };
  e.style = new Proxy({}, { set(t, k, v) { t[k] = v; if (k === 'display') e.disp = v; return true; }, get(t, k) { return t[k]; } });
  Object.defineProperty(e, 'checked', { get() { return e._chk === undefined ? defaults[id] === '1' : e._chk; }, set(v) { e._chk = !!v; } });
  Object.defineProperty(e, 'selectedOptions', { get() { return [{ textContent: (labelsOf[id] || {})[e.value] || '' }]; } });
  return e;
};
const getEl = (id) => els[id] || (els[id] = mkEl(id));
const doc = {
  getElementById: getEl,
  createElement() {
    return { _h: '', classList: { add() {}, remove() {} }, closest() { return null; }, remove() {}, querySelectorAll() { return []; },
      set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h; },
      querySelector(sel) { const m = this._h.match(new RegExp('class="' + sel.slice(1) + '" value="([^"]*)"')); return { value: m ? m[1] : '', classList: { add() {}, remove() {} } }; } };
  },
  querySelectorAll(sel) { return sel === '#layersBody tr' ? rows : []; },
  addEventListener() {},
};
const win = { location: { search: '', hash: '', href: 'https://x/f.html', origin: 'https://x', pathname: '/f.html' }, addEventListener() {} };
const ctx = { document: doc, window: win, location: win.location, localStorage: { getItem() { return null; }, setItem() {} }, console, URLSearchParams,
  Date: class { toLocaleString() { return '%%DATE%%'; } }, btoa: s => Buffer.from(s, 'binary').toString('base64'), atob: s => Buffer.from(s, 'base64').toString('binary'),
  setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame() {}, navigator: {}, QRCode: undefined, Blob: class {}, URL };
vm.createContext(ctx);
vm.runInContext(code, ctx);
vm.runInContext("buildShareUrl = () => '%%SHARE_URL%%'; generateQrDataUrl = () => '%%QR_IMG%%'; renderMath = () => {};", ctx);

// ── случайные наборы ──
let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, step) => { const v = lo + rnd() * (hi - lo); return String(step ? Math.round(v / step) * step : +v.toFixed(2)); };
function scenario() {
  const f = { ...defaults };
  f.c1 = pick(['300', '400', '500', '600']); f.c2 = pick(['300', '400', '500', '600']);
  f.B = num(1200, 4500, 100); f.L = num(1200, 4500, 100); f.hf = num(350, 1100, 50); f.D = String(+f.hf + 100 + Math.round(rnd() * 25) * 100); f.cover = pick(['40', '50', '70']);
  f.eB0 = pick(['0', '0', num(-200, 200, 10)]); f.eL0 = pick(['0', '0', num(-200, 200, 10)]);
  f.N = num(20, 400, 5); f.Mx = pick(['0', num(-60, 60, 1)]); f.My = pick(['0', num(-60, 60, 1)]); f.Hx = pick(['0', num(0, 15, 1)]); f.Hy = pick(['0', num(0, 15, 1)]);
  f.Gsur = pick(['0', num(0, 3, 0.1)]); f.Nk = num(15, 300, 1);
  f.undrained = pick(['', '', '1']); f.phi = num(1, 38, 1); f.c = num(0, 4, 0.1); f.cu = num(1, 15, 0.5); f.gamma = num(1.6, 2.1, 0.05);
  f.gammaBelow = num(1.6, 2.1, 0.05); f.R0 = num(10, 50, 1); f.gammaR0 = num(1.6, 2.1, 0.05); f.suLimit = pick(['', '80', '100', '150']);
  for (const id of ['fck', 'barDiaB', 'barClassB', 'barDiaL', 'barClassL', 'betaMethod']) f[id] = pick(selects[id]);
  f.barSpacingB = num(100, 300, 25); f.barSpacingL = num(100, 300, 25);
  f.gwl = pick(['', '', num(0.5, 4, 0.1)]); f.gammaSat = pick(['', num(1.8, 2.3, 0.05)]);
  const layers = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => ({ h: num(0.5, 6, 0.1), E: num(5, 40, 1), ew: pick(['', '', num(3, 30, 1)]), gamma: num(1.5, 2.1, 0.05), gsat: num(1.8, 2.3, 0.05) }));
  return { fields: f, layers, soilMode: pick(['phi', 'r0']), nkManual: pick([true, false]) };
}
const ids = ['bearingResult', 'pressureResult', 'punchingResult', 'flexResult', 'settleResult', 'settleSchemeWrap', 'summaryResult', 'pressureSchemeWrap', 'geomSchemeWrap'];
const N = +process.argv[2] || 200;
let bad = 0, ok = 0, skipped = 0;
for (let k = 0; k < N; k++) {
  const sc = scenario();
  for (const id of Object.keys(els)) { const e = els[id]; e.innerHTML = ''; e.textContent = ''; e.cls = {}; e.disp = undefined; }
  for (const [id, v] of Object.entries(sc.fields)) { const e = getEl(id); if (id === 'undrained') e._chk = v === '1'; else e.value = v; }
  rows = sc.layers.map(L => { const r = doc.createElement('tr');
    r.innerHTML = `<input class="layer-h" value="${L.h}"><input class="layer-E" value="${L.E}"><input class="layer-ew" value="${L.ew}"><input class="layer-gamma" value="${L.gamma}"><input class="layer-gsat" value="${L.gsat}">`; return r; });
  ctx.__soil = sc.soilMode; ctx.__man = sc.nkManual;
  vm.runInContext('selectedState.soilMode = __soil; nkManual = __man;', ctx);
  // страница считает на сервере только корректные данные (проверка ввода — на странице)
  if (!vm.runInContext('validateInputs()', ctx)) { skipped++; continue; }
  const nkBefore = getEl('Nk').value;
  let orig;
  try { vm.runInContext('recalcAll()', ctx); orig = { report: vm.runInContext('lastReportHTML', ctx), nkManual: vm.runInContext('nkManual', ctx), nk: getEl('Nk').value }; }
  catch (e) { orig = { error: String(e.message) }; }
  const inp = { ...sc, labels: { fck: labelsOf.fck[sc.fields.fck], barClassB: labelsOf.barClassB[sc.fields.barClassB], barClassL: labelsOf.barClassL[sc.fields.barClassL] } };
  let srv;
  try { srv = runFundamentKolonna(inp, { report: true }); } catch (e) { srv = { error: String(e.message) }; }
  if (orig.error || srv.error) { if (!!orig.error !== !!srv.error) { if (bad++ < 5) console.log('РАЗНОЕ ПОВЕДЕНИЕ (исключение)', JSON.stringify({ orig: orig.error, srv: srv.error }).slice(0, 300)); } else ok++; continue; }
  const diffs = [];
  for (const id of ids) if ((els[id] ? els[id].innerHTML : '') !== (srv.html[id] || '')) diffs.push(id);
  if (orig.report !== srv.report) diffs.push('report');
  const nkSrv = srv.values.Nk !== undefined ? srv.values.Nk : nkBefore;
  if (String(orig.nk) !== String(nkSrv)) diffs.push('Nk');
  for (const [id, key] of [['nkSection', 'nkSection|display'], ['nkAmbiguousNote', 'nkAmbiguousNote|display'], ['settleHint', 'settleHint|display']])
    if ((els[id] ? els[id].disp : undefined) !== srv.style[key]) diffs.push(key);
  if ((els.settleHint ? els.settleHint.innerHTML : '') !== (srv.html.settleHint || '')) diffs.push('settleHint.html');
  if (diffs.length) {
    if (bad++ < 5) {
      console.log('РАСХОЖДЕНИЕ', diffs.join(','), JSON.stringify(sc.fields).slice(0, 110));
      if (process.env.SHOWDIFF) for (const id of diffs) {
        const a = id === 'report' ? orig.report : (els[id] ? els[id].innerHTML : ''), b = id === 'report' ? srv.report : (srv.html[id] || '');
        let i = 0; while (i < a.length && a[i] === b[i]) i++;
        console.log('  [' + id + '] pos', i, '|orig:', JSON.stringify(a.slice(Math.max(0, i - 50), i + 110)), '|srv:', JSON.stringify(b.slice(Math.max(0, i - 50), i + 110)));
      }
    }
  } else ok++;
}
console.log(`наборов: ${N}, совпало: ${ok}, расхождений: ${bad}, пропущено (не прошли проверку ввода на странице): ${skipped}`);
process.exit(bad ? 1 : 0);

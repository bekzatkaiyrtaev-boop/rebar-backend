// Эквивалентность «Расчёт сваи»: на случайных наборах сверяем
//   (A) эталон — прежняя страница с локальным расчётом (tests/fixtures/svai.reference.html; на сервере тот же код), и
//   (B) НОВУЮ страницу (psdpro/svai-proverka-materiala.html + svai-soil-ui.js), у которой расчёт идёт запросом в настоящий обработчик.
// Сравнивается весь DOM страницы (все области результата, видимость карточек, поля) и состояние формы; записка (дата/QR — токены).
// Запуск: node tests/svai-equivalence.mjs [число_наборов]   (папка страницы — переменная SITE)
import fs from 'fs';
import { parseHTML } from 'linkedom';
import { fixSelectValue } from '../api/_dom-shim.js';
import { bootSvai } from '../api/_svai-core.js';

const SITE = process.env.SITE || 'C:/Users/user/code/psdpro';
const CRLF = String.fromCharCode(13, 10);
const readLF = (p) => fs.readFileSync(p, 'utf8').split(CRLF).join('\n');

// вход: «TEST» = вошедший (проверка токена подменена, как в tools/local-calc-server.mjs)
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { default: handler } = await import('../api/_calc-svai.js');

let inflight = 0, lastEnd = 0;
const fakeFetch = (token) => async (url, o) => {
  inflight++;
  try {
    let status = 0, body = null;
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, json(b) { body = b; }, end() {} };
    res.status = function (c) { status = c; return this; };
    await handler({ method: 'POST', headers: { origin: 'https://www.psdpro.kz', authorization: token ? 'Bearer ' + token : '', 'x-forwarded-for': '2.2.2.' + Math.floor(Math.random() * 250) }, body: JSON.parse(o.body), query: {} }, res);
    return { status: status || 200, async json() { return body; } };
  } finally { inflight--; lastEnd = Date.now(); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function settle() { await sleep(450); while (inflight > 0 || Date.now() - lastEnd < 250) await sleep(20); await sleep(30); }

// ── новая страница (клиент) в linkedom ──
function bootClient(token) {
  const html = readLF(SITE + '/svai-proverka-materiala.html');
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const js = readLF(SITE + '/svai-soil-ui.js') + '\n' + html.match(/<script>\n([\s\S]*?)<\/script>/)[1]
    + '\nreturn { applyStateObj, syncEq, calc, collectState, fillPrintArea, getReport: () => LAST_REPORT, isGuest: () => IS_GUEST };\n';
  const { window: lwin, document } = parseHTML(body);
  fixSelectValue(lwin, document);
  const location = { href: 'https://www.psdpro.kz/svai-proverka-materiala.html', search: '', hash: '' };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900,
    PSDPRO: { onAuthChange(cb) { setTimeout(cb, 5); }, getIdToken: async () => token, requireAuth() {} } };
  const noop = () => 0;
  const names = ['window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', 'AbortController', 'Blob'];
  const vals = [window, document, { getItem() { return null; }, setItem() {} }, setTimeout, clearTimeout, setInterval, clearInterval, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), { clipboard: {} }, undefined,
    fakeFetch(token), location, noop, AbortController, Blob];
  const api = new Function(...names, js)(...vals);
  return { api, document, window };
}

const norm = (document) => document.body.innerHTML
  .replace(/display: *(?=["])/g, '').replace(/;\s*"/g, '"')
  .replace(/ style=""/g, '').replace(/ class=""/g, '').replace(/ title=""/g, '').replace(/ readonly=""/g, '').replace(/ disabled=""/g, '').replace(/ selected=""/g, '')
  .replace(/<div id="(kvGrid|soilKv|latKv)" class="kv-grid" style="display:none"><\/div>/g, '').replace(/<div id="latU"><\/div>/g, '')
  .replace('<option value="">— загрузка… —</option>', '<option value="">—</option>')
  .replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '')
  .replace(/\s*\/>/g, '>')   // SVG: эталон в linkedom без закрытия, новая страница — самозакрывающиеся
  .replace(/\s+/g, ' ');
const normRep = (h) => String(h).replace(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/g, '%%DATE%%').replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '').replace(/\s*\/>/g, '>').replace(/\s+/g, ' ');

// ── случайные наборы ──
const ref0 = bootSvai(); const def = ref0.api.collect();
const opts = {}; for (const e of ref0.document.querySelectorAll('select[id]')) opts[e.id] = [...e.querySelectorAll('option')].map((o) => (o.hasAttribute('value') ? o.getAttribute('value') : o.textContent));
let seed = +process.env.SEED || 777; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const rng = (lo, hi, st) => { const v = lo + rnd() * (hi - lo); return String(st ? +(Math.round(v / st) * st).toFixed(3) : +v.toFixed(2)); };
const SOILS = ['grav', 'krup', 'sred', 'melk', 'pyl', 'supes', 'suglin', 'glina', 'torf', 'rock'];
function scenario() {
  const s = JSON.parse(JSON.stringify(def));
  s.inB = pick(['250', '300', '350', '400', '450', '500']); s.inDia = pick(['10', '12', '14', '16', '18', '20', '22', '25']); s.inC = pick(['25', '30', '35', '40', '50']);
  s.inN = rng(5, 120, 5); s.inM = pick(['0', rng(0.5, 12, 0.5)]); s.inLen = rng(5, 20, 0.5); s.inHtop = pick(['1.5', '0', '2', '-1', '-1.5']);
  for (const id of ['inConc', 'inSteel', 'inDrive', 'inGk', 'inLoess', 'inHead', 'inLatSoil', 'inExpo', 'inExpo2', 'inLiftBasis', 'inLiftHC', 'inHam', 'inEnTipSoil', 'inSetModel']) if (opts[id] && rnd() < 0.6) s[id] = pick(opts[id]);
  s.inNp = pick(['1', '2', '4', '9']); s.inH = pick(['0', '0', rng(0.5, 6, 0.5)]); s.inSpiral = pick(['4', '5', '6', '8']);
  s.inHamM4 = pick(['', '', '4', '7']); s.inHamH = s.inHamM4 ? pick(['1.5', '2', '2.5']) : ''; s.inHamM1 = s.inHamM4 ? pick(['', '30', '60']) : ''; s.inHamCap = pick(['', '3']);
  s.inLife = pick(['50', '100']); s.inA3 = pick(['', '', '250']); s.inSetP = pick(['', '40']); s.inSetN = pick(['1', '4']);
  for (const k of ['scLat', 'scDur', 'scLift', 'scDrive', 'scSet', 'scEn', 'autoArm']) s[k] = rnd() < 0.55;
  s.layers = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => {
    const soil = pick(SOILS), L = { soil, IL: pick([0.1, 0.3, 0.5, 0.7, 0.9]), t: +rng(1, 8, 0.5), adj: 'norm', neg: rnd() < 0.1 };
    if (rnd() < 0.3) L.E = pick([10, 20, 40]); if (rnd() < 0.3) L.K = pick([2000, 5000, 9000]);
    if (rnd() < 0.5) { L.cu = pick([20, 40, 80]); L.cI = pick([5, 10, 20]); L.phi = pick([18, 24, 30]); L.gam = pick([17, 18, 19]); }
    return L;
  });
  if (rnd() < 0.15) { const k = pick(['inB', 'inLen', 'inN', 'inDia', 'inC']); s[k] = pick(['', '-5', 'abc', '99999']); }
  return s;
}

const N = +process.argv[2] || 40;
if (process.env.DBG) { const sc = scenario(); const cli = bootClient("TEST"); cli.api.applyStateObj(JSON.parse(JSON.stringify(sc))); cli.api.syncEq(); const st = cli.api.collectState(); { const { runSvai: rs, sanitizeState: ss } = await import("../api/_svai-run.js"); const o = rs(ss(st), {}); console.log("patches", JSON.stringify(o.patches), JSON.stringify(Object.keys(st).filter(k => JSON.stringify(ss(st)[k]) !== JSON.stringify(st[k])))); }
console.log("autoArm sent", st.autoArm, sc.autoArm, st.inDia, sc.inDia); cli.api.calc(); await settle(); console.log("after", cli.api.collectState().inDia, cli.api.isGuest(), cli.api.getReport().length); process.exit(0); }
const tokenFull = 'TEST';
let errAuto = 0, bad = 0, reportBad = 0, withRes = 0, shown = 0, errCases = 0;
for (let k = 0; k < N; k++) {
  const sc = scenario();
  if (process.env.ONLY && +process.env.ONLY !== k) continue;
  if (process.env.ONLY) { const { runSvai: rs, sanitizeState: ss } = await import('../api/_svai-run.js'); const o = rs(ss(sc), {}); console.log(JSON.stringify(sc).slice(0, 700)); console.log('patches', JSON.stringify(o.patches)); }
  const ref = bootSvai();
  ref.api.apply(JSON.parse(JSON.stringify(sc))); ref.api.calc();
  const cli = bootClient(tokenFull);
  cli.api.applyStateObj(JSON.parse(JSON.stringify(sc))); cli.api.syncEq(); cli.api.calc();
  await settle();
  if (ref.api.hasResult()) withRes++; else errCases++;
  // ошибка ввода при включённом автоподборе: эталон успевает записать подобранные значения в поля, новая страница при ошибке расчёт не запускает — значения остаются введёнными
  if (!ref.api.hasResult() && sc.autoArm) { errAuto++; continue; }
  const a = norm(ref.document), b = norm(cli.document);
  const sa = JSON.stringify(ref.api.collect()), sb = JSON.stringify(cli.api.collectState());
  let msg = '';
  if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; msg += `DOM: эталон «${a.slice(Math.max(0, i - 60), i + 120)}»\n   новая  «${b.slice(Math.max(0, i - 60), i + 120)}»`; }
  if (sa !== sb) { const ka = JSON.parse(sa), kb = JSON.parse(sb); const d = Object.keys(ka).filter((x) => JSON.stringify(ka[x]) !== JSON.stringify(kb[x])); msg += `\n   СОСТОЯНИЕ различается: ${d.slice(0, 6).map((x) => x + ' ' + JSON.stringify(ka[x]).slice(0, 40) + '≠' + JSON.stringify(kb[x]).slice(0, 40)).join('; ')}`; }
  if (msg) { bad++; if (shown++ < 4) console.log('РАСХОЖДЕНИЕ #' + k + '\n  ' + msg); }
  if (ref.api.hasResult()) {
    const refRep = normRep(ref.api.report());
    const srvRep = normRep(cli.api.getReport());
    if (refRep.replace('%%QR_IMG%%', '') !== srvRep.replace('%%QR_IMG%%', '')) { reportBad++; if (reportBad < 3) { let i = 0; while (i < refRep.length && refRep[i] === srvRep[i]) i++; console.log('ЗАПИСКА ≠\n  эталон:', refRep.slice(Math.max(0, i - 60), i + 100), '\n  сервер:', srvRep.slice(Math.max(0, i - 60), i + 100)); } }
  }
}
console.log(`наборов: ${N} (с результатом: ${withRes}, с ошибкой ввода: ${errCases}, из них с автоподбором — не сравнивались: ${errAuto}), расхождений DOM/состояния: ${bad}, расхождений записки: ${reportBad}`);
process.exit(bad || reportBad ? 1 : 0);

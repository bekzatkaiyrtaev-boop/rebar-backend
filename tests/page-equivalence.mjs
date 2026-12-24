// Эквивалентность страниц «снег/ветер»: на случайных наборах сверяем
//   (A) эталон — прежняя страница с локальным расчётом (tests/fixtures/<имя>.reference.html; на сервере тот же код), и
//   (B) НОВУЮ страницу (psdpro/<имя>.html), у которой расчёт идёт запросом в настоящий обработчик (правки DOM применяются на странице).
// Перед целевым набором страница получает ДРУГОЙ случайный набор — так ловится «залипшее» состояние после прошлого расчёта.
// Сравнивается весь DOM страницы и состояние формы; записка (дата/QR — токены), если она есть.
// Запуск: node tests/page-equivalence.mjs <sneg-krovlya|veter-krovlya|veter-steny|veter-shchit> [число_наборов]   (папка страницы — SITE)
import fs from 'fs';
import { parseHTML } from 'linkedom';
import { fixSelectValue } from '../api/_dom-shim.js';
import { sanitizeCity } from '../api/_page-run.js';

const PAGE = process.argv[2] || 'sneg-krovlya';
const N = +process.argv[3] || 40;
const SITE = process.env.SITE || 'C:/Users/user/code/psdpro';
const CRLF = String.fromCharCode(13, 10);
const readLF = (p) => fs.readFileSync(p, 'utf8').split(CRLF).join('\n');
process.on('unhandledRejection', () => {});

const CITIES = JSON.parse(readLF(new URL('./fixtures/climat_kz.json', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')));
// что страница рисует сама при выборе города (не результат расчёта) — из сравнения исключаем
const FORM_ONLY = ['stena-kladka-sp', 'stolb-kladka-sp', 'stolb-kladka-vnecentr', 'prostenok-kladka', 'mestnoe-smyatie-sp', 'mestnaya-prochnost-kladki'].includes(PAGE);   // без города
const IGNORE = { 'sneg-krovlya': ['citySnowHint', 'citySnowRoofHint', 'calcInvite', 'ceBox', 'cityDropdown', 'caseDropdown'], 'mestnoe-smyatie-sp': ['calcInvite', 'smPlan', 'smPickName'] }[PAGE] || (FORM_ONLY ? ['calcInvite'] : ['cityWindHint', 'calcInvite', 'cityDropdown', 'windTheta']);

// вход: «TEST» = вошедший (проверка токена подменена, как в tools/local-calc-server.mjs)
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { makeHandler } = await import('../api/_calc-pages.js');
const handler = makeHandler(PAGE);
const { bootPage } = await import(`../api/_page-${PAGE}-core.js`);

let inflight = 0, lastEnd = 0;
const fakeFetch = (token) => async (url, o) => {
  if (String(url).includes('sheet-data')) return { status: 200, async json() { return { records: CITIES.map((c) => ({ ...c })) }; } };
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
async function settle() { await sleep(260); while (inflight > 0 || Date.now() - lastEnd < 240) await sleep(20); await sleep(30); }

// ── новая страница (клиент) в linkedom ──
function bootClient(token) {
  const html = readLF(`${SITE}/${PAGE}.html`);
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const main = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map((m) => m[1]).sort((a, b) => b.length - a.length)[0];
  const tailApi = 'isGuest: () => IS_GUEST, getReport: () => (typeof lastReportHTML === "string" ? lastReportHTML : ""), ids: FORM_FIELD_IDS';
  const mainJs = PAGE === 'mestnaya-prochnost-kladki' ? [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : main;   // у Еврокода записка во втором скрипте
  const js = PAGE === 'prostenok-kladka'
    ? main + '\nreturn { calc, collectFormState: collectState, applyFormState: applyState, isGuest: () => IS_GUEST, getReport: () => lastReportHTML, ids: FIELDS.concat(CHECKS) };\n'
    : PAGE === 'mestnaya-prochnost-kladki'
    ? mainJs + '\nreturn { calc, collectFormState: collectState, applyFormState: applyState, isGuest: () => IS_GUEST, getReport: () => lastReportHTML, ids: FIELDS };\n'
    : main + '\nreturn { calc, collectFormState, ' + (FORM_ONLY ? 'applyFormState, ' : 'selectCity, ') + tailApi + ' };\n';
  const { window: lwin, document } = parseHTML(body);
  fixSelectValue(lwin, document);
  const location = { href: `https://www.psdpro.kz/${PAGE}.html`, search: '', hash: '', origin: 'https://www.psdpro.kz', pathname: `/${PAGE}.html` };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900,
    PSDPRO: { onAuthChange(cb) { setTimeout(cb, 5); }, getIdToken: async () => token, requireAuth() {} } };
  const noop = () => 0;
  const timeout = (fn, ms) => (ms >= 200 ? 0 : setTimeout(fn, ms));   // таймеры схем-картинок для записки (≥250 мс) — не нужны
  const names = ['window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', 'AbortController', 'Blob', 'unescape'];
  const vals = [window, document, { getItem() { return null; }, setItem() {} }, timeout, clearTimeout, setInterval, clearInterval, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), { clipboard: {} }, undefined,
    fakeFetch(token), location, noop, AbortController, Blob, unescape];
  const api = new Function(...names, js)(...vals);
  return { api, document, window, Ev: lwin.Event };
}

const norm = (document) => {
  for (const id of IGNORE) { const e = document.getElementById(id); if (!e) continue; if (e.id === 'calcInvite' || e.id === 'ceBox') e.remove(); else { e.innerHTML = ''; e.removeAttribute('style'); } }
  for (const e of document.querySelectorAll('[id^="inSvg-"]')) e.innerHTML = '';   // схемы по вводу страница рисует сама (на сервере не нужны)
  const pb = document.getElementById('printBtn'); if (pb) pb.removeAttribute('disabled');   // linkedom не отражает свойство disabled в атрибут
  const ci = document.getElementById('cityInput'); if (ci) { ci.removeAttribute('placeholder'); ci.removeAttribute('disabled'); }   // состояние загрузки списка городов
  return document.body.innerHTML
    .replace(/display: *(?=["])/g, '').replace(/;\s*"/g, '"')
    .replace(/ style="(display: *;?)?"/g, '').replace(/ (class|title|readonly|disabled)=""/g, '')
    .replace(/ style="(?:\s*[a-z-]+\s*:\s*;?)+\s*"/g, '')   // пустые значения (style="color:")
    .replace(/ selected(=\"\")?(?=[ >])/g, '')
    .replace(/ style="([^"]*)"/g, (m, x) => ' style="' + x.replace(/\s*:\s*/g, ':').replace(/\s*;\s*/g, ';').replace(/;$/, '') + '"')
    .replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '')
    .replace(/\s*\/>/g, '>')
    .replace(/\s+/g, ' ');
};
const normRep = (h) => String(h).replace(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/g, '%%DATE%%').replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '').replace(/\s*\/>/g, '>').replace(/\s+/g, ' ');

// ── случайные наборы ──
const ref0 = bootPage(); const def = ref0.api.collect();
const opts = {}; for (const e of ref0.document.querySelectorAll('select[id]')) opts[e.id] = [...e.querySelectorAll('option')].map((o) => (o.hasAttribute('value') ? o.getAttribute('value') : o.textContent));
let seed = +process.env.SEED || 777; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
function scenario() {
  const s = JSON.parse(JSON.stringify(def));
  for (const id of Object.keys(s)) {
    if (opts[id]) { if (rnd() < (FORM_ONLY ? 0.3 : 0.6)) s[id] = pick(opts[id]); continue; }
    if (typeof s[id] === 'boolean') { s[id] = rnd() < 0.5; continue; }
    const d = parseFloat(s[id]);
    if (!Number.isFinite(d) || s[id] === '') continue;
    if (rnd() < (FORM_ONLY ? 0.3 : 0.5)) s[id] = String(+(d * (FORM_ONLY ? 0.7 + rnd() * 0.7 : 0.4 + rnd() * 1.8)).toFixed(2));
    if (rnd() < 0.03) s[id] = pick(['', '-3', 'abc', '99999']);
  }
  return { state: s, city: FORM_ONLY ? null : pick(CITIES) };
}

async function drive(cli, sc) {
  const { state, city } = sc;
  const d = cli.document;
  if (FORM_ONLY) cli.api.applyFormState(state);
  else for (const id of cli.api.ids) {
    if (!(id in state)) continue;
    const el = d.getElementById(id); if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!state[id]; else el.value = state[id];
    el.dispatchEvent(new cli.Ev('change', { bubbles: true }));
  }
  if (FORM_ONLY) cli.api.calc(); else cli.api.selectCity(city.name);
  await settle();
}

let bad = 0, reportBad = 0, withRes = 0, shown = 0;
for (let k = 0; k < N; k++) {
  const prev = scenario(), sc = scenario();
  const cli = bootClient('TEST');
  await settle();
  await drive(cli, prev);
  await drive(cli, sc);
  // сервер получает состояние формы клиента — эталон считаем по нему (у страниц зависимые списки итоговое состояние зависит от истории)
  const ref = bootPage();
  ref.api.apply(JSON.parse(JSON.stringify(FORM_ONLY ? cli.api.collectFormState() : sc.state)), FORM_ONLY ? null : sanitizeCity(sc.city)); ref.api.calc();
  const okRef = ref.api.extras().resultsOk || !!ref.api.report();
  if (okRef) withRes++;
  const a = norm(ref.document), b = norm(cli.document);
  const sa = JSON.stringify(ref.api.collect()), sb = JSON.stringify(cli.api.collectFormState());
  let msg = '';
  if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; msg += `DOM: эталон «${a.slice(Math.max(0, i - 100), i + 160)}»\n   новая  «${b.slice(Math.max(0, i - 100), i + 160)}»`; }
  if (sa !== sb) { const ka = JSON.parse(sa), kb = JSON.parse(sb); const dd = Object.keys(ka).filter((x) => JSON.stringify(ka[x]) !== JSON.stringify(kb[x])); msg += `\n   СОСТОЯНИЕ различается: ${dd.slice(0, 6).map((x) => x + ' ' + JSON.stringify(ka[x]).slice(0, 40) + '≠' + JSON.stringify(kb[x]).slice(0, 40)).join('; ')}`; }
  if (msg) { bad++; if (shown++ < 4) console.log('РАСХОЖДЕНИЕ #' + k + ' (город ' + (sc.city ? sc.city.name : '—') + ')\n  ' + msg); }
  const refRep = ref.api.report();
  if (refRep) {
    const cliRep = cli.api.getReport();
    if (normRep(refRep) !== normRep(cliRep)) { reportBad++; if (reportBad < 3) { const x = normRep(refRep), y = normRep(cliRep); let i = 0; while (i < x.length && x[i] === y[i]) i++; console.log('ЗАПИСКА ≠\n  эталон:', x.slice(Math.max(0, i - 60), i + 100), '\n  сервер:', y.slice(Math.max(0, i - 60), i + 100)); } }
  }
}
console.log(`${PAGE}: наборов ${N} (с результатом: ${withRes}), расхождений DOM/состояния: ${bad}, расхождений записки: ${reportBad}`);
process.exit(bad || reportBad ? 1 : 0);

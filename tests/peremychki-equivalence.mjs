// Эквивалентность «Перемычки»: на случайных наборах сверяем
//   (A) эталон — прежняя страница с локальным расчётом (tests/fixtures/peremychka-<имя>.reference.html; на сервере тот же код), и
//   (B) НОВУЮ страницу (psdpro/peremychka-<имя>.html), у которой расчёт идёт запросом в настоящий обработчик.
// Сравнивается весь DOM страницы (результат, отметки ✓/✗ у сортамента, поля) и состояние формы; записка (дата/QR — токены).
// Запуск: node tests/peremychki-equivalence.mjs <ugolok|2ugolka|arochnaya> [число_наборов]   (папка страницы — переменная SITE)
import fs from 'fs';
import { parseHTML } from 'linkedom';
import { fixSelectValue } from '../api/_dom-shim.js';

const PAGE = process.argv[2] || 'ugolok';
const N = +process.argv[3] || 40;
const SITE = process.env.SITE || 'C:/Users/user/code/psdpro';
const CRLF = String.fromCharCode(13, 10);
const readLF = (p) => fs.readFileSync(p, 'utf8').split(CRLF).join('\n');

// вход: «TEST» = вошедший (проверка токена подменена, как в tools/local-calc-server.mjs)
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { makeHandler } = await import('../api/_calc-peremychki.js');
const handler = makeHandler(PAGE);
const { bootPeremychka } = await import(`../api/_peremychka-${PAGE}-core.js`);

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
async function settle() { await sleep(300); while (inflight > 0 || Date.now() - lastEnd < 220) await sleep(20); await sleep(30); }

// ── новая страница (клиент) в linkedom ──
function bootClient(token) {
  const html = readLF(`${SITE}/peremychka-${PAGE}.html`);
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const js = html.match(/<script>\n([\s\S]*?)<\/script>/)[1]
    + '\nreturn { applyFormState, calc, collectFormState, getReport: () => lastReportHTML, isGuest: () => IS_GUEST, printReport };\n';
  const { window: lwin, document } = parseHTML(body);
  fixSelectValue(lwin, document);
  const location = { href: `https://www.psdpro.kz/peremychka-${PAGE}.html`, search: '', hash: '', origin: 'https://www.psdpro.kz', pathname: `/peremychka-${PAGE}.html` };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900,
    PSDPRO: { onAuthChange(cb) { setTimeout(cb, 5); }, getIdToken: async () => token, requireAuth() {} } };
  const noop = () => 0;
  const names = ['window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', 'AbortController', 'Blob', 'unescape'];
  const vals = [window, document, { getItem() { return null; }, setItem() {} }, setTimeout, clearTimeout, setInterval, clearInterval, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), { clipboard: {} }, undefined,
    fakeFetch(token), location, noop, AbortController, Blob, unescape];
  const api = new Function(...names, js)(...vals);
  return { api, document, window };
}

const norm = (document) => document.body.innerHTML
  .replace(/display: *(?=["])/g, '').replace(/;\s*"/g, '"')
  .replace(/ style=""/g, '').replace(/ class=""/g, '').replace(/ title=""/g, '').replace(/ readonly=""/g, '').replace(/ disabled=""/g, '').replace(/ selected(="")?(?=[ >])/g, '')
  .replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '')
  .replace(/\s*\/>/g, '>')
  .replace(/\s+/g, ' ');
const normRep = (h) => String(h).replace(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/g, '%%DATE%%').replace(/<\/(rect|line|circle|ellipse|polyline|polygon|stop|use)>/g, '').replace(/\s*\/>/g, '>').replace(/\s+/g, ' ');

// ── случайные наборы ──
const ref0 = bootPeremychka(); const def = ref0.api.collect();
const opts = {}; for (const e of ref0.document.querySelectorAll('select[id]')) opts[e.id] = [...e.querySelectorAll('option')].map((o) => (o.hasAttribute('value') ? o.getAttribute('value') : o.textContent));
let seed = +process.env.SEED || 777; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const num = (v, lo, hi, st) => { const x = lo + rnd() * (hi - lo); return String(st ? +(Math.round(x / st) * st).toFixed(3) : +x.toFixed(2)); };
function scenario() {
  const s = JSON.parse(JSON.stringify(def));
  for (const id of Object.keys(s)) {
    if (opts[id]) { if (rnd() < 0.6) s[id] = pick(opts[id]); continue; }
    if (typeof s[id] === 'boolean') { s[id] = rnd() < 0.5; continue; }
    const d = parseFloat(s[id]);
    if (!Number.isFinite(d) || s[id] === '') continue;
    if (rnd() < 0.3) s[id] = num(0, d * 0.7, d * 1.5, d >= 100 ? 10 : 0.05);
  }
  if ('Lpr' in s) s.Lpr = pick([num(0, 400, 4300, 50), '1000', '1500', '2400', '3200']);
  if ('twall' in s) s.twall = PAGE === 'ugolok' ? pick(['100', '120', '140', num(0, 100, 142, 10)]) : pick(['120', '250', '380', num(0, 100, 510, 10)]);
  if (rnd() < 0.1) { const ks = Object.keys(s).filter((k) => !opts[k]); const k = pick(ks); s[k] = pick(['', '-5', 'abc', '99999']); }
  return s;
}

let bad = 0, reportBad = 0, withRes = 0, shown = 0, errCases = 0;
for (let k = 0; k < N; k++) {
  const sc = scenario();
  const ref = bootPeremychka();
  ref.api.apply(JSON.parse(JSON.stringify(sc))); ref.api.calc();
  const cli = bootClient('TEST');
  cli.api.applyFormState(JSON.parse(JSON.stringify(sc))); cli.api.calc();
  await settle();
  const hasRes = !!ref.api.report();
  if (hasRes) withRes++; else errCases++;
  const a = norm(ref.document), b = norm(cli.document);
  const sa = JSON.stringify(ref.api.collect()), sb = JSON.stringify(cli.api.collectFormState());
  let msg = '';
  if (a !== b) { let i = 0; while (i < a.length && a[i] === b[i]) i++; msg += `DOM: эталон «${a.slice(Math.max(0, i - 80), i + 140)}»\n   новая  «${b.slice(Math.max(0, i - 80), i + 140)}»`; }
  if (sa !== sb) { const ka = JSON.parse(sa), kb = JSON.parse(sb); const d = Object.keys(ka).filter((x) => JSON.stringify(ka[x]) !== JSON.stringify(kb[x])); msg += `\n   СОСТОЯНИЕ различается: ${d.slice(0, 6).map((x) => x + ' ' + JSON.stringify(ka[x]).slice(0, 40) + '≠' + JSON.stringify(kb[x]).slice(0, 40)).join('; ')}`; }
  if (msg) { bad++; if (shown++ < 4) console.log('РАСХОЖДЕНИЕ #' + k + '\n  ' + msg); }
  if (hasRes) {
    const refRep = normRep(ref.api.report()), srvRep = normRep(cli.api.getReport());
    if (refRep !== srvRep) { reportBad++; if (reportBad < 3) { let i = 0; while (i < refRep.length && refRep[i] === srvRep[i]) i++; console.log('ЗАПИСКА ≠\n  эталон:', refRep.slice(Math.max(0, i - 60), i + 100), '\n  сервер:', srvRep.slice(Math.max(0, i - 60), i + 100)); } }
  }
}
console.log(`${PAGE}: наборов ${N} (с результатом: ${withRes}, с ошибкой ввода: ${errCases}), расхождений DOM/состояния: ${bad}, расхождений записки: ${reportBad}`);
process.exit(bad || reportBad ? 1 : 0);

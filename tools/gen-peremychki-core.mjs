// tools/gen-peremychki-core.mjs <имя>     (имя: ugolok | 2ugolka | arochnaya)
// Генерирует api/_peremychka-<имя>-core.js из ЭТАЛОНА страницы (tests/fixtures/peremychka-<имя>.reference.html):
// разметка и ВЕСЬ скрипт страницы выполняются на сервере в linkedom. Правки — только здесь (патчи) или в эталоне,
// затем перегенерировать:   node tools/gen-peremychki-core.mjs ugolok
import fs from 'fs';

const name = process.argv[2];
const CRLF = String.fromCharCode(13, 10);
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').split(CRLF).join('\n');
const html = read(`../tests/fixtures/peremychka-${name}.reference.html`);
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (scripts.length !== 1) throw new Error('ожидался один встроенный скрипт, найдено ' + scripts.length);
let js = scripts[0];
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
let n = 0;
function patch(from, to, count = 1) {
  const parts = js.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 80)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  js = parts.join(to); n++;
}
const NL = '\n';

if (name === 'arochnaya') {
  // инициализация: заполнение списков остаётся; слушатели, загрузка состояния и первый расчёт — на сервере не нужны
  patch(['populate();',
    "['geomCard'].forEach(id => {",
    '  const c = document.getElementById(id);',
    "  c.addEventListener('input',  () => { calc(); saveState(); });",
    "  c.addEventListener('change', () => { calc(); saveState(); });",
    '});',
    '',
    'loadState();',
    'calc();',
    ''].join(NL), 'populate();' + NL);
  // применение состояния вызывает setMatMode → calc(): расчёт при этом не запускаем (один расчёт в конце)
  patch(['function calc(){', '  const errors = [], notes = [];'].join(NL),
    ['let SRV_APPLY = false;', 'function calc(){', '  if (SRV_APPLY) return;', '  const errors = [], notes = [];'].join(NL));
  // подгонка высоты схемы — раскладка браузера, на сервере не нужна
  patch('function syncSchemeHeight(){', 'function syncSchemeHeight(){ return;');
  // записка: дату и QR подставляет страница
  patch("const dateStr = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});", "const dateStr = '%%DATE%%';");
  patch('const qr = makeQR(qrTarget.toString(), 110);', "const qr = '%%QR_IMG%%';");
  js += NL + [
    'return {',
    '  apply(state){ SRV_APPLY = true; try { applyState(state); } finally { SRV_APPLY = false; } },',
    '  calc(){ calc(); },',
    '  report(){ return buildReport(); },',
    '  ids: FIELDS,',
    '  collect: collectState,',
    '};', ''].join(NL);
} else {
  // ── уголок / два уголка ──
  // в конце страницы: ссылка ?d= / localStorage / первый расчёт — на сервере не нужны (расчёт идёт по запросу)
  patch(['if(applyShareStateFromUrl()) saveFormState();', 'else loadFormState();', 'calc();', ''].join(NL), NL);
  // применение состояния шлёт события change на каждое поле — расчёт при этом не запускаем (один расчёт в конце)
  patch("document.getElementById('inputsCard').addEventListener('input', calc);",
    ['let SRV_APPLY = false;', "document.getElementById('inputsCard').addEventListener('input', () => { if (!SRV_APPLY) calc(); });"].join(NL));
  patch("document.getElementById('inputsCard').addEventListener('change', calc);",
    "document.getElementById('inputsCard').addEventListener('change', () => { if (!SRV_APPLY) calc(); });");
  // записка: дату и QR подставляет страница
  patch("const prDate = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});", "const prDate = '%%DATE%%';");
  patch('const prQr = generateQrDataUrl(qrShareUrl);', "const prQr = '%%QR_IMG%%';");
  js += NL + [
    'return {',
    '  apply(state){ SRV_APPLY = true; try { applyFormState(state); } finally { SRV_APPLY = false; } },',
    '  calc(){ calc(); },',
    '  report(){ return lastReportHTML; },',
    '  ids: FORM_FIELD_IDS,',
    '  collect: collectFormState,',
    '};', ''].join(NL);
}

const out = `// api/_peremychka-${name}-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/peremychka-${name}.reference.html скриптом tools/gen-peremychki-core.mjs — руками не править.
// Расчёт перемычки: разметка и скрипт страницы выполняются на сервере (linkedom).
import { parseHTML } from 'linkedom';
import { fixSelectValue } from './_dom-shim.js';

const BODY_HTML = ${JSON.stringify(body)};
const PAGE_SCRIPT = ${JSON.stringify(js)};
const PAGE_URL = 'https://www.psdpro.kz/peremychka-${name}.html';

const compiled = new Function('window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', 'unescape', PAGE_SCRIPT);

// Новая страница (документ) на каждый запрос. У linkedom «window» общий между документами — странице отдаём свой простой объект.
export function bootPeremychka() {
  const { window: lwin, document } = parseHTML(BODY_HTML);
  fixSelectValue(lwin, document);
  const location = { href: PAGE_URL, search: '', hash: '', origin: 'https://www.psdpro.kz', pathname: '/peremychka-${name}.html' };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900 };
  const noop = () => 0;
  const api = compiled(window, document, { getItem() { return null; }, setItem() {} }, noop, noop, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), {}, undefined,
    () => Promise.reject(new Error('offline')), location, noop, unescape);
  return { api, document };
}
`;
fs.writeFileSync(new URL(`../api/_peremychka-${name}-core.js`, import.meta.url), out);
console.log(`сгенерировано: api/_peremychka-${name}-core.js, патчей: ${n}, размер ${(out.length / 1024).toFixed(0)} КБ`);

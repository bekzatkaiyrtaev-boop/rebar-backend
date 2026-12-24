// tools/gen-page-core.mjs <имя>
//   имя: sneg-krovlya | veter-krovlya | veter-steny | veter-shchit | stena-kladka-sp | stolb-kladka-sp | stolb-kladka-vnecentr | prostenok-kladka
// Генерирует api/_page-<имя>-core.js из ЭТАЛОНА страницы (tests/fixtures/<имя>.reference.html): разметка и ВЕСЬ скрипт страницы
// (формулы, таблицы, схемы, записка) выполняются на сервере в linkedom. Ответ — правки DOM (см. api/_page-run.js).
// Правки — только здесь (патчи) или в эталоне, затем перегенерировать:   node tools/gen-page-core.mjs sneg-krovlya
import fs from 'fs';

const name = process.argv[2];
const CRLF = String.fromCharCode(13, 10);
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').split(CRLF).join('\n');
const html = read(`../tests/fixtures/${name}.reference.html`);
const scripts = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map(m => m[1]);
const withCalc = scripts.filter((x) => x.includes('function calc(){'));
if (withCalc.length !== 1) throw new Error('ожидался один скрипт с calc(), найдено ' + withCalc.length);
// у «Местной прочности» (Еврокод) записка — во втором скрипте страницы (общая область видимости), на сервере он нужен
const JOIN_ALL = ['mestnaya-prochnost-kladki'];
let js = JOIN_ALL.includes(name) ? scripts.join('\n') : withCalc[0];
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
let n = 0;
function patch(from, to, count = 1) {
  const parts = js.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 80)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  js = parts.join(to); n++;
}
const NL = '\n';
const DATE_RU = "new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})";

// ── общее ──
// применение состояния шлёт события change на каждое поле — расчёт при этом не запускаем (один расчёт в конце)
patch('function calc(){', ['let SRV_APPLY = false;', 'function calc(){', '  if (SRV_APPLY) return;'].join(NL));

// ── что отличается у страниц ──
// kind 'city'  — снег/ветер: поля FORM_FIELD_IDS + запись города; записка — lastReportHTML (если есть)
// kind 'form'  — кладка (стена, столбы): состояние через applyFormState/collectFormState; записка — buildReport()
let reportExpr, applyCode, collectCode, idsExpr;
if (name === 'sneg-krovlya') {
  patch(['syncCaseFields();', '_savedCityName = loadFormState();', 'loadCities();', ''].join(NL), '');
} else if (name.startsWith('veter-')) {
  const i = js.indexOf('// Ссылка из QR-кода (?d=...)');
  if (i < 0) throw new Error('нет маркера хвста');
  js = js.slice(0, i) + NL; n++;
  patch("const prDate = " + DATE_RU + ";", "const prDate = '%%DATE%%';");
  patch('const prQr = generateQrDataUrl(prShareUrl);', "const prQr = '%%QR_IMG%%';");
} else if (name === 'stena-kladka-sp' || name === 'stolb-kladka-sp' || name === 'stolb-kladka-vnecentr') {
  const tail = 'if (applyShareStateFromUrl()) saveFormState(); else loadFormState();';
  const i = js.indexOf(tail);
  if (i < 0) throw new Error('нет хвоста страницы');
  js = js.slice(0, i); n++;
  patch('const dateStr = ' + DATE_RU + ';', "const dateStr = '%%DATE%%';");
  if (name === 'stena-kladka-sp') patch('const qr = generateQrDataUrl(qrUrl);', "const qr = '%%QR_IMG%%';");
  else patch('const qr = generateQrDataUrl(qrTarget.toString());', "const qr = '%%QR_IMG%%';");
} else if (name === 'prostenok-kladka') {
  patch(['loadState();', 'setLoadMode('].join(NL), 'setLoadMode(');
  patch([NL + 'syncCreepDefault();', 'calc();', ''].join(NL), NL + 'syncCreepDefault();' + NL);
  // записка собирается в doPrint(): дату, QR и ссылку подставляет страница
  patch("${new Date().toLocaleDateString('ru-RU')}", '%%DATE%%');
  patch('${makeQR(url, 110)}', '%%QR_IMG%%');
  patch('${url}</div>', '%%QR_URL%%</div>');
} else if (name === 'mestnoe-smyatie-sp') {
  patch('if (applyShareStateFromUrl()) saveFormState(); else loadFormState();' + NL, '');
  patch(['});', 'calc();', ''].join(NL), '});' + NL);
  patch("const dateStr = new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });", "const dateStr = '%%DATE%%';");
  patch('const qr = generateQrDataUrl(buildShareUrl());', "const qr = '%%QR_IMG%%';");
} else if (name === 'mestnaya-prochnost-kladki') {
  patch(['// Ссылка из QR (?d=…) приоритетнее сохранённого в браузере состояния', 'if (loadStateFromUrl()) saveState(); else loadState();', 'calc();', ''].join(NL), '');
  patch('const dateStr = ' + DATE_RU + ';', "const dateStr = '%%DATE%%';");
  patch('const qr = generateQrDataUrl(shareUrl);', "const qr = '%%QR_IMG%%';");
} else throw new Error('неизвестная страница: ' + name);

const formKind = ['stena-kladka-sp', 'stolb-kladka-sp', 'stolb-kladka-vnecentr', 'mestnoe-smyatie-sp'].includes(name);

// id элементов, в которые пишет calc() (их состояние сервер отдаёт «абсолютно», а не только разницей с исходным)
const calcStart = js.indexOf('function calc(){');
const calcEnd = (() => { const i = js.indexOf(NL + '}' + NL, calcStart); return i < 0 ? js.length : i + 3; })();
const calcBody = js.slice(calcStart, calcEnd);
const WRITE = new Set();
for (const m of calcBody.matchAll(/(?:getElementById|el)\('([A-Za-z0-9_-]+)'\)\.(?:innerHTML|textContent|className|title|value|checked|disabled|style\.[a-zA-Z]+|classList\.(?:add|remove|toggle))\s*(?:=[^=]|\()/g)) WRITE.add(m[1]);

// программный вход для сервера (внутри области видимости страницы)
if (name === 'prostenok-kladka') {
  js += NL + [
    'return {',
    '  apply(state){',
    '    SRV_APPLY = true;',
    '    try { applyState(state); } finally { SRV_APPLY = false; }',
    '  },',
    '  calc(){ calc(); },',
    "  report(){ if (!LAST) return ''; document.getElementById('printReport').innerHTML = ''; doPrint(); return document.getElementById('printReport').innerHTML; },",
    '  extras(){ return { resultsOk: !!LAST }; },',
    '  ids: FIELDS.concat(CHECKS),',
    '  collect(){ return collectState(); },',
    '};', ''].join(NL);
} else if (name === 'mestnaya-prochnost-kladki') {
  js += NL + [
    'return {',
    '  apply(state){',
    '    SRV_APPLY = true;',
    '    try { applyState(state); } finally { SRV_APPLY = false; }',
    '  },',
    '  calc(){ calc(); },',
    "  report(){ return LAST_RES ? buildReport() : ''; },",
    '  extras(){ return { resultsOk: !!LAST_RES }; },',
    '  ids: FIELDS,',
    '  collect(){ return collectState(); },',
    '};', ''].join(NL);
} else if (formKind) {
  js += NL + [
    'return {',
    '  apply(state){',
    '    SRV_APPLY = true;',
    '    try { applyFormState(state); } finally { SRV_APPLY = false; }',
    '  },',
    '  calc(){ calc(); },',
    "  report(){ return (typeof lastCalcOk !== 'undefined' && lastCalcOk) ? buildReport() : ''; },",
    "  extras(){ return { resultsOk: (typeof lastCalcOk !== 'undefined') ? !!lastCalcOk : false }; },",
    '  ids: FORM_FIELD_IDS,',
    '  collect(){ return collectFormState(); },',
    '};', ''].join(NL);
} else {
  js += NL + [
    'return {',
    '  apply(state, city){',
    '    SRV_APPLY = true;',
    '    try {',
    '      window._currentCity = city || null;',
    "      const ci = document.getElementById('cityInput'); if (ci) ci.value = city ? city.name : '';",
    '      FORM_FIELD_IDS.forEach(id => {',
    '        if (!(id in state)) return;',
    '        const el = document.getElementById(id); if (!el) return;',
    "        if (el.type === 'checkbox') el.checked = !!state[id]; else el.value = state[id];",
    "        el.dispatchEvent(new Event('change', {bubbles:true}));",
    '      });',
    '    } finally { SRV_APPLY = false; }',
    '  },',
    '  calc(){ calc(); },',
    "  report(){ return typeof lastReportHTML === 'string' ? lastReportHTML : ''; },",
    '  extras(){ return { resultsOk: !!window._resultsOk }; },',
    '  ids: FORM_FIELD_IDS,',
    '  collect(){',
    '    const s = {};',
    '    FORM_FIELD_IDS.forEach(id => { const el = document.getElementById(id); if (!el) return; s[id] = (el.type === "checkbox") ? el.checked : el.value; });',
    '    return s;',
    '  },',
    '};', ''].join(NL);
}

const out = `// api/_page-${name}-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/${name}.reference.html скриптом tools/gen-page-core.mjs — руками не править.
// Расчёт: разметка и скрипт страницы выполняются на сервере (linkedom).
import { parseHTML } from 'linkedom';
import { fixSelectValue } from './_dom-shim.js';

const BODY_HTML = ${JSON.stringify(body)};
const PAGE_SCRIPT = ${JSON.stringify(js)};
const PAGE_URL = 'https://www.psdpro.kz/${name}.html';
export const WRITE_IDS = ${JSON.stringify([...WRITE])};

const compiled = new Function('window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', 'unescape', PAGE_SCRIPT);

// Новая страница (документ) на каждый запрос. У linkedom «window» общий между документами — странице отдаём свой простой объект.
export function bootPage() {
  const { window: lwin, document } = parseHTML(BODY_HTML);
  fixSelectValue(lwin, document);
  const location = { href: PAGE_URL, search: '', hash: '', origin: 'https://www.psdpro.kz', pathname: '/${name}.html' };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900 };
  const noop = () => 0;
  const api = compiled(window, document, { getItem() { return null; }, setItem() {} }, noop, noop, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), {}, undefined,
    () => Promise.reject(new Error('offline')), location, noop, unescape);
  return { api, document, window };
}
`;
fs.writeFileSync(new URL(`../api/_page-${name}-core.js`, import.meta.url), out);
console.log(`сгенерировано: api/_page-${name}-core.js, патчей: ${n}, размер ${(out.length / 1024).toFixed(0)} КБ`);

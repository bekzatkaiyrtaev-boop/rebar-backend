// tools/gen-svai-core.mjs
// Генерирует api/_svai-core.js из ЭТАЛОНА страницы сваи (tests/fixtures/svai.reference.html + svai-soil-core.reference.js):
// разметка и ВЕСЬ скрипт страницы (вместе с таблицами грунта) выполняются на сервере в linkedom.
// Правки — только здесь (патчи) или в эталоне, затем перегенерировать:   node tools/gen-svai-core.mjs
import fs from 'fs';

const CRLF = String.fromCharCode(13, 10);
const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').split(CRLF).join('\n');
const html = read('../tests/fixtures/svai.reference.html');
const soil = read('../tests/fixtures/svai-soil-core.reference.js');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let js = scripts.find(s => s.includes('function calcAll'));
if (!js) throw new Error('не найден основной скрипт');
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
let n = 0;
function patch(from, to, count = 1) {
  const parts = js.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 80)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  js = parts.join(to); n++;
}

// ── в конце страницы: первый расчёт и загрузка каталога (сеть) — на сервере не нужны, расчёт идёт по запросу ──
patch('\nsyncEq();\ncalc();\nloadCatalog();\n', '\n');
// ── записка: дату подставляет страница, QR строится в браузере из тех же исходных данных ──
patch("const dateStr = new Date().toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });", "const dateStr = '%%DATE%%';");
patch('const qr = generateQrDataUrl(qrTarget.toString());', "const qr = '%%QR_IMG%%';");

// ── программный вход для сервера (внутри области видимости страницы) ──
js += `
return {
  apply(state){ applyStateObj(state); syncEq(); },
  calc(){ calc(); },
  report(){ return buildReport(); },
  tips(){ return { soil: TIPS.soil(), mat: TIPS.mat() }; },
  sketch(){ return typeof SKETCH_SVG === 'string' ? SKETCH_SVG : ''; },
  sketchName(){ return typeof SKETCH_NAME === 'string' ? SKETCH_NAME : 'svaya'; },
  collect: collectState,
  hasResult(){ return !!LAST; },
};
`;

const out = `// api/_svai-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/svai.reference.html скриптом tools/gen-svai-core.mjs — руками не править.
// Расчёт сваи: разметка и скрипт страницы (с таблицами грунта) выполняются на сервере (linkedom).
//   state — результат collectState() страницы; ответ — готовые «области» результата, правки полей, подсказки, чертёж и записка.
import { parseHTML } from 'linkedom';
import { fixSelectValue } from './_dom-shim.js';

const BODY_HTML = ${JSON.stringify(body)};
const PAGE_SCRIPT = ${JSON.stringify(soil + '\n' + js)};
const PAGE_URL = 'https://www.psdpro.kz/svai-proverka-materiala.html';

const compiled = new Function('window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', 'fetch', 'location', 'alert', PAGE_SCRIPT);

// Новая страница (документ) на каждый запрос. У linkedom «window» общий между документами — странице отдаём свой простой объект.
export function bootSvai() {
  const { window: lwin, document } = parseHTML(BODY_HTML);
  fixSelectValue(lwin, document);
  const location = { href: PAGE_URL, search: '', hash: '' };
  const window = { document, location, print() {}, addEventListener() {}, removeEventListener() {}, innerWidth: 1200, innerHeight: 900 };
  const noop = () => 0;
  const api = compiled(window, document, { getItem() { return null; }, setItem() {} }, noop, noop, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), {}, undefined,
    () => Promise.reject(new Error('offline')), location, noop);
  return { api, document };
}
`;
fs.writeFileSync(new URL('../api/_svai-core.js', import.meta.url), out);
console.log(`сгенерировано: api/_svai-core.js, патчей: ${n}, размер ${(out.length / 1024).toFixed(0)} КБ`);

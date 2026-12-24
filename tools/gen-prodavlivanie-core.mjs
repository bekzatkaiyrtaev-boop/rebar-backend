// tools/gen-prodavlivanie-core.mjs
// Генерирует api/_prodavlivanie-<имя>-core.js из ЭТАЛОНА страницы продавливания
// (tests/fixtures/prodavlivanie-<имя>.reference.html): разметка и ВЕСЬ скрипт страницы выполняются на сервере
// в лёгкой подмене DOM (linkedom). Расчёт, подбор и записка — код страницы дословно; клиент получает только
// значения «выходных» элементов. Правки — только здесь (патчи) или в эталоне, затем перегенерировать.
//   node tools/gen-prodavlivanie-core.mjs perekrytie
import fs from 'fs';

const NAME = process.argv[2] || 'perekrytie';
const html = fs.readFileSync(new URL(`../tests/fixtures/prodavlivanie-${NAME}.reference.html`, import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let js = scripts.find(s => s.includes('function calculatePunching'));
if (!js) throw new Error('не найден основной скрипт');
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
let n = 0;
function patch(from, to, count = 1) {
  const parts = js.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 80)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  js = parts.join(to); n++;
}
const PAGE = `prodavlivanie-${NAME}.html`;

// ── записка: дату и QR подставляет страница ──
patch("const dateStr = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});", "const dateStr = '%%DATE%%';");
patch("const qrShareUrl = prodavBuildShareUrl(prefix);", "const qrShareUrl = '';");
if (js.includes('${prodavGenerateQrDataUrl(qrShareUrl)}')) patch('${prodavGenerateQrDataUrl(qrShareUrl)}', '%%QR_IMG%%');
else patch('const qrDataUrl = generateQrDataUrl(qrShareUrl);', "const qrDataUrl = '%%QR_IMG%%';");
// ── подпись выбранного пункта списка (в linkedom нет selectedOptions) ──
patch("$('fck').selectedOptions[0].textContent", "(([...$('fck').querySelectorAll('option')].find((o) => o.value === $('fck').value) || { textContent: $('fck').value }).textContent)");
patch("$('fywk').selectedOptions[0].textContent", "(([...$('fywk').querySelectorAll('option')].find((o) => o.value === $('fywk').value) || { textContent: $('fywk').value }).textContent)");
// ── buildReport доступна снаружи ──
patch("  $('reportBtn').addEventListener('click', () => {", "  window.__prodavBuildReport = window.__prodavBuildReport || {};" + '\n' + "  window.__prodavBuildReport[prefix] = buildReport;" + '\n' + "  $('reportBtn').addEventListener('click', () => {");
// ── хвост (localStorage, QR, ссылка ?d=) на сервере не нужен ──
const cut = js.indexOf("document.addEventListener('input', prodavScheduleSave);");
if (cut < 0) throw new Error('нет маркера хвоста');
js = js.slice(0, cut) + '\nreturn { prodavApplyTabData, prodavCollectTabData };\n'; n++;

const out = `// api/_prodavlivanie-${NAME}-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/prodavlivanie-${NAME}.reference.html скриптом tools/gen-prodavlivanie-core.mjs — руками не править.
// Продавливание (${NAME}): разметка и скрипт страницы выполняются на сервере (linkedom).
//   IN   = { prefix:'int'|'edge'|'corner', data: результат prodavCollectTabData }
//   opts = { mask: true для гостя (×××, без вердиктов, сводки и записки), report: true — вернуть записку }
//   OUT  = { text:{id}, html:{id}, cls:{id}, hidden:{id}, color:{id}, report }
import { parseHTML } from 'linkedom';
import { fixSelectValue } from './_dom-shim.js';

const BODY_HTML = ${JSON.stringify(body)};
const PAGE_SCRIPT = ${JSON.stringify(js)};
const PAGE_URL = 'https://www.psdpro.kz/${PAGE}';

const TEXT_IDS = ['resBeta', 'resFormula', 'resU0', 'resVEd0', 'resVRdMax', 'resU', 'perimeterBadge', 'resVEdMax', 'resVRdc', 'resUtil',
  'resK', 'resRhol', 'resRhoMin', 'resVmin', 'resU0Int', 'resVEd0Int', 'resVRdMaxInt', 'resUInt', 'resVEdMaxInt', 'resVRdcInt', 'resUtilInt', 'rhoBadge', 'resDeltaV', 'resP', 'deltaVWarning'];
const HTML_IDS = ['reinfVerdict', 'summaryTable', 'recommendations', 'pedestalInnerVerdict'];
const CLASS_IDS = ['reinfVerdict', 'pedestalInnerVerdict'];
const HIDDEN_IDS = ['results', 'pedestalInnerSection', 'deltaVWarning'];
const COLOR_IDS = ['resRhoMin'];

export const INVITE_HTML = '<div class="hint" style="padding:6px 0;">Числа результата, вердикты, формулы и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\\'Результат расчёта\\', note:\\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\\'}); return false;">Войдите</a> — результат появится сразу.</div>';

const compiled = new Function('window', 'document', 'localStorage', 'setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Event', 'console', 'URL', 'URLSearchParams', 'btoa', 'atob', 'navigator', 'QRCode', PAGE_SCRIPT);

export function runPunching(IN, opts = {}) {
  const prefix = IN.prefix;
  if (!['int', 'edge', 'corner'].includes(prefix)) throw new Error('bad prefix');
  const { window: lwin, document } = parseHTML(BODY_HTML);
  fixSelectValue(lwin, document);
  // ВАЖНО: у linkedom «window» разделяет свойства между документами (expando-свойства страницы протекают из запроса в запрос),
  // поэтому странице отдаём свой простой объект на каждый запрос.
  const window = { document, location: { href: PAGE_URL, search: '' }, print() {} };
  const noop = () => 0;
  const api = compiled(window, document, { getItem() { return null; }, setItem() {} }, noop, noop, noop, lwin.Event, { log() {}, warn() {}, error() {} },
    URL, URLSearchParams, (s) => Buffer.from(String(s), 'binary').toString('base64'), (s) => Buffer.from(String(s), 'base64').toString('binary'), {}, undefined);
  api.prodavApplyTabData(prefix, IN.data || {});

  const g = (id) => document.getElementById(prefix + '-' + id);
  const OUT = { text: {}, html: {}, cls: {}, hidden: {}, color: {}, report: '' };
  for (const id of TEXT_IDS) { const e = g(id); if (e) OUT.text[id] = e.textContent; }
  for (const id of HTML_IDS) { const e = g(id); if (e) OUT.html[id] = e.innerHTML; }
  for (const id of CLASS_IDS) { const e = g(id); if (e) OUT.cls[id] = e.className; }
  for (const id of HIDDEN_IDS) { const e = g(id); if (e) OUT.hidden[id] = !!e.hidden; }
  for (const id of COLOR_IDS) { const e = g(id); if (e) OUT.color[id] = (e.style && e.style.color) || ''; }

  if (opts.mask) return maskOut(OUT);
  if (opts.report && !OUT.hidden.results) {
    const rep = window.__prodavBuildReport && window.__prodavBuildReport[prefix];
    OUT.report = rep ? rep() : '';
  }
  return OUT;
}

// Для гостя: числа → ×××, вердикты/сводка/рекомендации/подробный блок скрыты; видны только флаги видимости, зависящие от его ввода.
function maskOut(o) {
  const m = { text: {}, html: {}, cls: {}, hidden: { ...o.hidden }, color: {}, report: '', masked: true };
  for (const id of Object.keys(o.text)) m.text[id] = '×××';
  if ('deltaVWarning' in m.hidden) m.hidden.deltaVWarning = true;   // факт «разгрузка > N» зависит от скрытого N
  if (o.text.rhoBadge !== undefined) m.text.rhoBadge = String(o.text.rhoBadge).replace(/vRd,c = [^,]+/, 'vRd,c = ×××');
  for (const id of Object.keys(o.html)) m.html[id] = (id === 'recommendations') ? '' : INVITE_HTML;
  for (const id of Object.keys(o.cls)) m.cls[id] = 'reinf-verdict';
  for (const id of Object.keys(o.color)) m.color[id] = '';
  return m;
}
`;
fs.writeFileSync(new URL(`../api/_prodavlivanie-${NAME}-core.js`, import.meta.url), out);
console.log(`сгенерировано: api/_prodavlivanie-${NAME}-core.js, патчей: ${n}, размер ${(out.length / 1024).toFixed(0)} КБ`);

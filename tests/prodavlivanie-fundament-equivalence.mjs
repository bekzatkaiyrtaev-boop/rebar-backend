// Эквивалентность «Продавливание фундаментной плиты»: на случайных наборах сверяем
//   (A) эталон — прежняя страница с локальным расчётом (tests/fixtures/prodavlivanie-fundament.reference.html), и
//   (B) НОВАЯ страница (PSDPRO/prodavlivanie-fundament.html), у которой запросы идут в настоящий обработчик сервера.
// Сравниваются все выходные элементы (числа, вердикты, сводка, рекомендации, видимость) и записка (дата/QR — токены).
// Запуск: node tests/prodavlivanie-fundament-equivalence.mjs [число_наборов]   (путь к новой странице — переменная PAGE)
import fs from 'fs';
import { parseHTML } from 'linkedom';
import { fixSelectValue } from '../api/_dom-shim.js';

const REF = new URL('./fixtures/prodavlivanie-fundament.reference.html', import.meta.url);
const PAGE = process.env.PAGE || 'C:/Users/user/code/psdpro/prodavlivanie-fundament.html';

// вход: «TEST» = вошедший (проверка токена подменена, как в tools/local-calc-server.mjs)
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { default: handler } = await import('../api/_calc-prodavlivanie-fundament.js');

const OUT_TEXT = ['resBeta', 'resFormula', 'resU0', 'resVEd0', 'resVRdMax', 'resU', 'perimeterBadge', 'resVEdMax', 'resVRdc', 'resUtil', 'resK', 'resRhol', 'resRhoMin', 'resVmin', 'resU0Int', 'resVEd0Int', 'resVRdMaxInt', 'resUInt', 'resVEdMaxInt', 'resVRdcInt', 'resUtilInt', 'rhoBadge'];
const OUT_HTML = ['reinfVerdict', 'summaryTable', 'recommendations', 'pedestalInnerVerdict'];
const OUT_CLASS = ['reinfVerdict', 'pedestalInnerVerdict'];
const OUT_HIDDEN = ['results', 'pedestalInnerSection'];

function scriptOf(html) {
  const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('function initPanel'));
  const cut = js.indexOf("document.addEventListener('input', prodavScheduleSave);");
  if (cut < 0) throw new Error('нет маркера хвоста');
  return js.slice(0, cut) + '\nreturn { prodavApplyTabData, prodavCollectTabData };\n';
}
function boot(html, { realTimers, extra }) {
  const body = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const { window: lwin, document } = parseHTML(body);
  fixSelectValue(lwin, document);
  const window = { document, location: { href: 'https://www.psdpro.kz/prodavlivanie-fundament.html', search: '' }, print() {} };   // у linkedom window общий между документами — берём свой
  const noop = () => 0;
  let src = scriptOf(html);
  if (!realTimers) for (const id of ['fck', 'fywk']) src = src.split("$('" + id + "').selectedOptions[0].textContent").join("(([...$('" + id + "').querySelectorAll('option')].find((o) => o.value === $('" + id + "').value) || { textContent: $('" + id + "').value }).textContent)");   // в linkedom нет selectedOptions
  if (!realTimers) src = src.replace("  $('reportBtn').addEventListener('click', () => {", "  window.__prodavBuildReport = window.__prodavBuildReport || {}; window.__prodavBuildReport[prefix] = buildReport;\n  $('reportBtn').addEventListener('click', () => {");
  const g = Object.assign({ window, document, localStorage: { getItem() { return null; }, setItem() {} }, setTimeout: realTimers ? setTimeout : noop, clearTimeout: realTimers ? clearTimeout : noop,
    setInterval: realTimers ? setInterval : noop, clearInterval: realTimers ? clearInterval : noop, requestAnimationFrame: noop, Event: lwin.Event, console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams,
    btoa: s => Buffer.from(String(s), 'binary').toString('base64'), atob: s => Buffer.from(String(s), 'base64').toString('binary'), navigator: {}, QRCode: undefined, alert() {}, AbortController, fetch: undefined }, extra || {});
  const api = new Function(...Object.keys(g), src)(...Object.values(g));
  return { window, document, api };
}
function snapshot(document, prefix) {
  const g = id => document.getElementById(prefix + '-' + id);
  const s = {};
  OUT_TEXT.forEach(id => { const e = g(id); if (e) s['t:' + id] = e.textContent; });
  OUT_HTML.forEach(id => { const e = g(id); if (e) s['h:' + id] = e.innerHTML.replace(/\s+/g, ' ').trim(); });
  OUT_CLASS.forEach(id => { const e = g(id); if (e) s['c:' + id] = e.className; });
  OUT_HIDDEN.forEach(id => { const e = g(id); if (e) s['x:' + id] = !!e.hidden; });
  if (s['x:pedestalInnerSection']) for (const k of Object.keys(s)) if (/^(t:res\w*Int|h:pedestalInnerVerdict|c:pedestalInnerVerdict)$/.test(k)) s[k] = '';   // скрытый блок: остатки прошлого расчёта не видны
  const rm = g('resRhoMin'); if (rm) s['col:resRhoMin'] = (rm.style && rm.style.color) || '';
  return s;
}
const norm = h => String(h).replace(/(Проверка расчёта по QR-коду<\/h3>)[\s\S]*?(<div class="pr-foot">)/, '$1 %%QR_BLOCK%% $2').replace(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/g, '%%DATE%%').replace(/<img src="" alt="QR-код проверки расчёта">/g, '<img src="%%QR_IMG%%" alt="QR-код проверки расчёта">').replace(/\s+/g, ' ');

// ── случайные данные: варианты select берём из разметки ──
const refHtml = fs.readFileSync(REF, 'utf8');
const opts = {};
for (const m of refHtml.matchAll(/<select\b[^>]*\bid="int-([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) opts[m[1]] = [...m[2].matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(x => x[1]);
const meshDiams = [...(refHtml.match(/<template[^>]*id="int-meshRowTemplate"[\s\S]*?<\/template>/) || [''])[0].matchAll(/<option\b[^>]*value="([^"]*)"/g)].map(x => x[1]);
let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = a => a[Math.floor(rnd() * a.length)];
const num = (lo, hi, st) => { const v = lo + rnd() * (hi - lo); return String(st ? Math.round(v / st) * st : +v.toFixed(1)); };
function scenario() {
  const c1 = +num(250, 800, 50), c2 = +num(250, 800, 50), ped = rnd() < 0.35;
  const mesh = () => Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => ({ diam: pick(meshDiams.length ? meshDiams : ['12']), spacing: num(100, 300, 25), d: num(100, 300, 5) }));
  const mode = pick(opts.reinfMode || ['none', 'check', 'radial']);
  return {
    prefix: pick(['int', 'edge', 'corner']),
    data: {
      c1: String(c1), c2: String(c2), hasPedestal: ped, pedB1: String(c1 + Math.round(rnd() * 8) * 100), pedB2: String(c2 + Math.round(rnd() * 8) * 100), pedHp: num(100, 500, 50),
      N: num(20, 500, 5), soilPressure: num(5, 40, 1), Mx: pick(['0', num(-60, 60, 1)]), My: pick(['0', num(-60, 60, 1)]), fck: pick(opts.fck), betaMethod: pick(opts.betaMethod), manualBeta: num(1.0, 1.8, 0.05),
      fywk: pick(opts.fywk), reinfMode: mode, manDia: pick(opts.manDia || ['10']), u1Override: pick(['', '', '', '2500']),
      edgeOrientation: pick(opts.edgeOrientation || ['x']), towardInterior: rnd() < 0.5,
      meshRowsX: mesh(), meshRowsY: mesh(), meshFyk: pick(['400', '500']),
      reinfRows: Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => ({ offsetX: num(50, 150 + i * 120, 10), offsetY: num(50, 150 + i * 120, 10), countX: num(3, 12, 1), countY: num(3, 12, 1) })),
    },
  };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
let inflight = 0, lastEnd = 0;
const fakeFetch = async (url, o) => {
  inflight++;
  try {
    let status = 0, body = null;
    const res = { status: 200, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status_(c) { return this; }, json(b) { body = b; }, end() {} };
    res.status = function (c) { status = c; return this; };
    await handler({ method: 'POST', headers: { origin: 'https://www.psdpro.kz', authorization: o.headers.Authorization || '', 'x-forwarded-for': '1.1.1.' + Math.floor(Math.random() * 250) }, body: JSON.parse(o.body), query: {} }, res);
    return { status: status || 200, async json() { return body; } };
  } finally { inflight--; lastEnd = Date.now(); }
};
async function settle() { await sleep(650); while (inflight > 0 || Date.now() - lastEnd < 300) await sleep(20); }

const ref = boot(refHtml, { realTimers: false });
const neu = boot(fs.readFileSync(PAGE, 'utf8'), {
  realTimers: true,
  extra: { fetch: fakeFetch },
});
neu.window.PSDPRO = { onAuthChange(cb) { setTimeout(cb, 5); }, getIdToken: async () => 'TEST', requireAuth() {} };
await sleep(300);

const N = +process.argv[2] || 60;
let bad = 0, reportBad = 0, shown = 0, skipped = 0;
for (let k = 0; k < N; k++) {
  const sc = scenario();
  ref.api.prodavApplyTabData(sc.prefix, sc.data);
  neu.api.prodavApplyTabData(sc.prefix, sc.data);
  await settle();
  const a = snapshot(ref.document, sc.prefix), b = snapshot(neu.document, sc.prefix);
  if (a['x:results'] === true && b['x:results'] === true) { skipped++; continue; }
  const diff = Object.keys(a).filter(key => String(a[key]) !== String(b[key]));
  if (diff.length) { bad++; if (shown++ < 5) console.log('РАСХОЖДЕНИЕ', sc.prefix, JSON.stringify(sc.data).slice(0, 200), '\n  ', diff.slice(0, 5).map(d => `${d}: «${String(a[d]).slice(0, 80)}» ≠ «${String(b[d]).slice(0, 80)}»`).join('\n   ')); }
  // записка: сервер vs эталон
  const refRep = ref.window.__prodavBuildReport && ref.window.__prodavBuildReport[sc.prefix] ? norm(ref.window.__prodavBuildReport[sc.prefix]()) : null;
  const sres = await fakeFetch('x', { headers: { Authorization: 'Bearer TEST' }, body: JSON.stringify({ prefix: sc.prefix, data: neu.api.prodavCollectTabData(sc.prefix), report: true }) });
  const srv = (await sres.json()).report;
  if (refRep !== null && srv !== undefined && norm(srv) !== refRep) { reportBad++; if (reportBad < 3) { let i = 0; const x = norm(srv); while (i < x.length && x[i] === refRep[i]) i++; console.log('ЗАПИСКА ≠', sc.prefix, '\n  эталон:', refRep.slice(Math.max(0, i - 60), i + 100), '\n  сервер:', x.slice(Math.max(0, i - 60), i + 100)); } }
}
console.log(`наборов: ${N} (с ошибкой ввода, пропущено: ${skipped}), расхождений выходов: ${bad}, расхождений записки: ${reportBad}`);
process.exit(bad || reportBad ? 1 : 0);

// Эквивалентность серверного ядра «Перегородка» (api/_peregorodka-core.js) эталону — прежней странице с локальным расчётом
// (tests/fixtures/peregorodka.reference.html, её настоящий скрипт выполняется в linkedom). Сравниваются на случайных наборах:
// вердикт, подробности, класс блока результата, предупреждения, блокировка кнопки записки, таблица опорных точек, текст записки
// (дата/номер/картинка — токены, подставляются так же, как это делает страница).
// Запуск: node tests/peregorodka-equivalence.mjs [число_наборов]
import fs from 'fs';
import { parseHTML } from 'linkedom';
import { computeRu, computeEn } from '../api/_peregorodka-core.js';
import { fixSelectValue } from '../api/_dom-shim.js';

const N = +process.argv[2] || 500;
const CRLF = String.fromCharCode(13, 10);
const html = fs.readFileSync(new URL('./fixtures/peregorodka.reference.html', import.meta.url), 'utf8').split(CRLF).join('\n');
const scripts = [...html.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const js = scripts.find((x) => x.includes('function calcRu('));
const body = html.replace(/<script[\s\S]*?<\/script>/g, '');

const { window: lwin, document } = parseHTML(body);
fixSelectValue(lwin, document);
const store = {};
const noop = () => 0;
const win = { document, addEventListener() {}, print() {}, innerWidth: 1200 };
class FakeImage { set src(v) {} }
const api = new Function('window', 'document', 'localStorage', 'Image', 'requestAnimationFrame', 'QRious', 'console',
  js + '\nreturn { calc, calcRu, selectScheme, buildRuReport, buildEnReport, ruState, setScheme: id => { currentScheme = id; } };')(
  win, document, { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } }, FakeImage, noop, undefined, console);

const $ = (id) => document.getElementById(id);
let seed = 12345;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ri = (a, b) => Math.round(a + rnd() * (b - a));
const normDate = (s) => s.replace(/<div class="date">[\s\S]*?<\/div>/, '<div class="date">DATE</div>');
const norm = (s) => String(s).replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/<\/?tbody>/g, '').replace(/\s+/g, ' ').trim();
let bad = 0, checked = 0;
const fail = (what, a, b) => { if (bad++ < 10) console.log('РАСХОЖДЕНИЕ', what, '\n  эталон :', String(a).slice(0, 400), '\n  сервер :', String(b).slice(0, 400)); };

// ── метод 1: СП 15.13330 ──
for (let i = 0; i < N; i++) {
  const edge = rnd() < 0.15;
  const st = {
    h: String(edge ? pick([49, 50, 100, 250, 640, 641, '', 'x']) : ri(50, 640)),
    H: String(edge ? pick([999, 1000, 12000, 12001, '']) : ri(1000, 12000)),
    l: String(edge ? pick([299, 300, 60000, 60001, '']) : pick([ri(300, 8000), ri(300, 60000), ri(1000, 4000)])),
    mortar: String(pick([4, 10, 25, 50])), brick: String(pick([50, 35])),
    fixed: pick([0, 1]), reinf: pick([0, 1]), open: pick([0, 1])
  };
  $('rT').value = st.h; $('rH').value = st.H; $('rL').value = st.l; $('rMortar').value = st.mortar; $('rBrick').value = st.brick;
  api.ruState.fixed = st.fixed; api.ruState.reinf = st.reinf; api.ruState.open = st.open;
  api.calcRu();
  const out = computeRu(st, { report: true });
  checked++;
  const ref = { cls: $('rResultBox').className, verdict: $('rVerdict').textContent, detail: $('rDetail').innerHTML, dis: $('ruPrintBtn').disabled };
  const tag = JSON.stringify(st);
  if (ref.cls !== out.cls) fail('ru cls ' + tag, ref.cls, out.cls);
  if (ref.verdict !== out.verdict) fail('ru verdict ' + tag, ref.verdict, out.verdict);
  if (norm(ref.detail) !== norm(out.detail)) fail('ru detail ' + tag, ref.detail, out.detail);
  if (ref.dis !== !out.valid) fail('ru кнопка записки ' + tag, ref.dis, !out.valid);
  if (out.valid) {
    const pic = $('ruPicture').getAttribute('src') || '';
    const refRep = normDate(api.buildRuReport());
    const srvRep = normDate(out.report.split('%%DATE%%').join('').split('%%REPORT_ID%%').join('').split('%%PIC%%').join(pic));
    // у эталона в блоке даты — настоящая дата, у сервера — токены: сравниваем после выравнивания блока
    const a = norm(refRep.replace(/<img src="[^"]*"/, '<img src="PIC"')), b = norm(srvRep.replace(/<img src="[^"]*"/, '<img src="PIC"'));
    if (a !== b) fail('ru записка ' + tag, a, b);
  } else if (out.report) fail('ru записка при ошибке ввода', '', out.report);
}

// ── метод 2: Приложение F ──
const SCHEMES = ['top-only', 'f1', 'f2', 'f3'];
for (let i = 0; i < N; i++) {
  const scheme = pick(SCHEMES);
  const t = rnd() < 0.2 ? pick([0, '', 50, 99, 100, 101]) : ri(60, 400);
  const H = rnd() < 0.1 ? pick(['', 0]) : ri(800, 9000);
  // l/t около изломов графиков (30, 40, 55, 60, 120) — самые рискованные места
  const L = rnd() < 0.35 && t > 0 ? Math.round(pick([0, 10, 20, 30, 35, 40, 45, 55, 60, 90, 120, 150]) * t) : (rnd() < 0.05 ? '' : ri(500, 40000));
  const st = { t: String(t), H: String(H), L: String(L), scheme };
  api.setScheme(scheme);
  $('inT').value = st.t; $('inH').value = st.H; $('inL').value = st.L;
  api.selectScheme(scheme);                       // перерисовывает таблицу точек и вызывает calc()
  const out = computeEn(st, { report: true });
  checked++;
  const tag = JSON.stringify(st);
  const ref = { cls: $('resultBox').className, verdict: $('verdict').textContent, detail: $('detail').innerHTML, dis: $('enPrintBtn').disabled, tw: $('tWarn').textContent };
  if (ref.cls !== out.cls) fail('en cls ' + tag, ref.cls, out.cls);
  if (ref.verdict !== out.verdict) fail('en verdict ' + tag, ref.verdict, out.verdict);
  if (norm(ref.detail) !== norm(out.detail)) fail('en detail ' + tag, ref.detail, out.detail);
  if (ref.dis !== !out.valid) fail('en кнопка записки ' + tag, ref.dis, !out.valid);
  if (ref.tw !== out.tWarn) fail('en tWarn ' + tag, ref.tw, out.tWarn);
  if (norm($('pointsTable').innerHTML) !== norm(out.pointsHtml)) fail('en таблица точек ' + tag, $('pointsTable').innerHTML, out.pointsHtml);
  if (out.valid) {
    const refWarn = $('warnLine').style.display === 'block' ? $('warnLine').textContent : '';
    if (refWarn !== out.warn) fail('en warnLine ' + tag, refWarn, out.warn);
    const a = norm(normDate(api.buildEnReport()).replace(/<img src="[^"]*"/, '<img src="PIC"'));
    const b = norm(normDate(out.report.split('%%DATE%%').join('').split('%%REPORT_ID%%').join('')).replace(/<img src="[^"]*"/, '<img src="PIC"'));
    if (a !== b) fail('en записка ' + tag, a, b);
  } else if (out.report) fail('en записка при пустых данных', '', out.report);
}
console.log(`проверено наборов: ${checked}, расхождений: ${bad}`);
process.exit(bad ? 1 : 0);

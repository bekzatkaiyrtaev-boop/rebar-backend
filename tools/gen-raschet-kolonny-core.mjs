// tools/gen-raschet-kolonny-core.mjs
// Генерирует api/_raschet-kolonny-core.js из ЭТАЛОНА страницы «Расчёт монолитной колонны»
// (tests/fixtures/raschet-kolonny.reference.html): код расчёта, автоподбора армирования и записки берётся дословно
// и выполняется на сервере с подменой DOM и событий. Правки — только здесь, затем `node tools/gen-raschet-kolonny-core.mjs`.
import fs from 'fs';

const html = fs.readFileSync(new URL('../tests/fixtures/raschet-kolonny.reference.html', import.meta.url), 'utf8');
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(s => s.includes('Константы материалов и сортамента'));
if (!js) throw new Error('не найден основной скрипт');
const NL = '\n';
function between(a, b) {
  const i = js.indexOf(a); if (i < 0) throw new Error('нет маркера: ' + a);
  const j = js.indexOf(b, i + a.length); if (j < 0) throw new Error('нет маркера: ' + b);
  return js.slice(i, j);
}
let n = 0;
function patch(text, from, to, count = 1) {
  const parts = text.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 70)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  n++; return parts.join(to);
}

const consts = between('const CONCRETE = [', 'function populate(){');
const helpers = between('function fmt(v, n){', 'function renderMath(el){');
const geom = between('function buildRows(', 'function calc(){');
let calc = between('function calc(){', "document.getElementById('inputsCard').addEventListener('input', calc);");
let autoTies = between('function autofillTies(){', "document.getElementById('autoTiesBtn')");
let autoBars = between('function autofillMainBars(){', "document.getElementById('autoMainBarsBtn')");
const cascade = between("const AUTOFILL_SECTION_LOADS_IDS", '/* === Сохранение введённых данных между визитами');
let report = between('function buildReport(){', 'function fillPrintArea(){');

// ── расчёт: для гостя — только «каркас» с ×××, без вердиктов, шагов с формулами и предупреждений ──
calc = patch(calc, "<span class=\"cval ${pass?'ok':'fail'}\"><b>${val}</b></span>", "${MASK ? '<span class=\"cval\"><b>×××</b></span>' : `<span class=\"cval ${pass?'ok':'fail'}\"><b>${val}</b></span>`}");
calc = patch(calc, "box.className = 'result-box ' + (ok ? 'pass' : 'fail');", "box.className = 'result-box ' + (MASK ? '' : (ok ? 'pass' : 'fail'));");
calc = patch(calc, "document.getElementById('verdict').textContent = !feasible", "document.getElementById('verdict').textContent = MASK ? '×××' : !feasible");
calc = patch(calc, "document.getElementById('detail').innerHTML = feasible", "document.getElementById('detail').innerHTML = MASK ? INVITE_HTML : feasible");
calc = patch(calc, "document.getElementById('warnNote').innerHTML = warnLines.length ?", "document.getElementById('warnNote').innerHTML = (warnLines.length && !MASK) ?");
calc = patch(calc, "document.getElementById('steps').innerHTML = steps;", "document.getElementById('steps').innerHTML = MASK ? '' : steps;");
calc = patch(calc, "document.getElementById('printBtn').disabled = !feasible;", "document.getElementById('printBtn').disabled = MASK ? false : !feasible;");
calc = patch(calc, "if (!simplifiedOK && interaction!=null) rowsHtml +=", "if ((!simplifiedOK && interaction!=null) || MASK) rowsHtml +=");
calc = patch(calc, "window._kolCalc = r;", "kolCalc = r;");
// автоподбор армирования — только для вошедших
autoTies = patch(autoTies, "function autofillTies(){" + NL, "function autofillTies(){" + NL + "  if (MASK){ OUT.gate = 'autofill'; return; }" + NL);
autoBars = patch(autoBars, "function autofillMainBars(){" + NL, "function autofillMainBars(){" + NL + "  if (MASK){ OUT.gate = 'autofill'; return; }" + NL);

// ── записка: QR, дата, схемы-картинки подставляет страница ──
report = patch(report, "const r = window._kolCalc;", "const r = kolCalc;");
report = patch(report, "const dateStr = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});", "const dateStr = '%%DATE%%';");
report = patch(report, "const shareUrl = buildShareUrl();" + NL + "  const qrTarget = new URL('https://www.psdpro.kz/raschet-kolonny.html');" + NL + "  qrTarget.searchParams.set('d', new URL(shareUrl).searchParams.get('d') || '');" + NL + "  const qr = generateQrDataUrl(qrTarget.toString());", "const qr = '%%QR_IMG%%';");
const nSvg = (report.match(/\$\{cloneSvgNoId\('([A-Za-z]+)'\)\}/g) || []).length;
if (nSvg < 3) throw new Error('ожидались вызовы cloneSvgNoId в записке, найдено ' + nSvg);
report = report.replace(/\$\{cloneSvgNoId\('([A-Za-z]+)'\)\}/g, '%%SVG:$1%%'); n++;

const out = `// api/_raschet-kolonny-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/raschet-kolonny.reference.html скриптом tools/gen-raschet-kolonny-core.mjs — руками не править.
// Расчёт «Монолитная колонна»: код страницы (расчёт, автоподбор армирования/хомутов, записка) выполняется на сервере
// с подменой DOM и событий.
//   IN   = { fields:{id:value (чекбокс: '1'/'')}, event:{ type:'load'|'input'|'change'|'click', id } }
//   opts = { mask: true для гостя (×××, без шагов с формулами и автоподбора), report: true — вернуть записку }
//   OUT  = { html:{id}, text:{id}, values:{id}, cls:{id:{class:bool}}, className:{id}, props:{'id|prop'}, report, gate }

const INVITE_HTML = '<span style="font-size:13px;">Числа результата, формулы, автоподбор армирования и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\\'Результат расчёта\\', note:\\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\\'}); return false;">Войдите</a> — результат появится сразу.</span>';

export function runKolonna(IN, opts = {}) {
  const MASK = !!opts.mask;
  const OUT = { html: {}, text: {}, values: {}, cls: {}, className: {}, props: {}, report: '', gate: '' };
  const fields = IN.fields || {};

  // ── подмена DOM и событий ──
  class Event { constructor(type, init) { this.type = type; this.bubbles = !!(init && init.bubbles); } }
  const els = {}, handlers = {};
  const setCls = (id, c, on) => { (OUT.cls[id] = OUT.cls[id] || {})[c] = !!on; };
  function mk(id) {
    const raw = fields[id];
    const e = {
      id, _v: raw === undefined || raw === null ? '' : String(raw), _chk: raw === '1' || raw === true || raw === 1,
      get value() { return this._v; }, set value(v) { this._v = String(v); OUT.values[id] = this._v; },
      get checked() { return this._chk; }, set checked(v) { this._chk = !!v; },
      set innerHTML(v) { OUT.html[id] = String(v); }, get innerHTML() { return OUT.html[id] || ''; },
      set textContent(v) { OUT.text[id] = String(v); }, get textContent() { return OUT.text[id] || ''; },
      set className(v) { OUT.className[id] = String(v); }, get className() { return OUT.className[id] || ''; },
      set disabled(v) { OUT.props[id + '|disabled'] = !!v; },
      classList: { toggle(c, on) { setCls(id, c, on === undefined ? !(OUT.cls[id] && OUT.cls[id][c]) : on); }, add(c) { setCls(id, c, true); }, remove(c) { setCls(id, c, false); } },
      addEventListener(type, fn) { (handlers[id + '|' + type] = handlers[id + '|' + type] || []).push(fn); },
      dispatchEvent(ev) {
        (handlers[id + '|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e }));
        if (ev.bubbles && id !== 'inputsCard') (handlers['inputsCard|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e }));   // поля лежат внутри #inputsCard
      },
      style: {}, click() { this.dispatchEvent(new Event('click')); },
    };
    return e;
  }
  const getEl = id => els[id] || (els[id] = mk(id));
  const document = { getElementById: getEl, body: { classList: { toggle(c, on) { setCls('body', c, on); }, add(c) { setCls('body', c, true); }, remove(c) { setCls('body', c, false); } } } };
  let kolCalc = null;
  const renderMath = () => {};

  // ── код страницы ──
  ${consts}
  ${helpers}
  ${geom}
  ${calc}
  document.getElementById('inputsCard').addEventListener('input', calc);
  document.getElementById('inputsCard').addEventListener('change', calc);
  ${autoTies}
  document.getElementById('autoTiesBtn').addEventListener('click', autofillTies);
  ${autoBars}
  document.getElementById('autoMainBarsBtn').addEventListener('click', autofillMainBars);
  ${cascade}
  ${report}

  const ev = IN.event || { type: 'load' };
  if (ev.type === 'load') calc();
  else getEl(String(ev.id || 'inputsCard')).dispatchEvent(new Event(ev.type, { bubbles: ev.type !== 'click' }));
  if (!MASK && opts.report) OUT.report = buildReport();
  return OUT;
}
`;
fs.writeFileSync(new URL('../api/_raschet-kolonny-core.js', import.meta.url), out);
console.log('сгенерировано: api/_raschet-kolonny-core.js, патчей:', n);

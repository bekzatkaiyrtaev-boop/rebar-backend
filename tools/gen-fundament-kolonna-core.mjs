// tools/gen-fundament-kolonna-core.mjs
// Генерирует api/_fundament-kolonna-core.js из ЭТАЛОНА страницы «Фундамент под колонну»
// (tests/fixtures/fundament-pod-kolonnu.reference.js): код расчёта берётся дословно и выполняется на сервере
// с подменой DOM. Правки — только здесь, затем `node tools/gen-fundament-kolonna-core.mjs`.
import fs from 'fs';

const js = fs.readFileSync(new URL('../tests/fixtures/fundament-pod-kolonnu.reference.js', import.meta.url), 'utf8');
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
const NL = '\n';

// ── помощники ──
let helpers = between('const G = 9.81;', 'function closeHelpModal');
const ri = helpers.indexOf('function renderMath(el){'), rj = helpers.indexOf('function gaugeRowHtml');
helpers = helpers.slice(0, ri) + helpers.slice(rj);
helpers = patch(helpers, "const fmt = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';",
  "const fmtU = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';   // без маски\n  const fmt = (v,d=2) => MASK ? '×××' : fmtU(v,d);");
helpers = patch(helpers, "function gaugeRowHtml(label, pct, opts){" + NL + "  opts = opts || {};", "function gaugeRowHtml(label, pct, opts){" + NL + "  opts = opts || {};" + NL + "  if (MASK) return MASK_ROW(label);");
helpers = patch(helpers, "function badgeRowHtml(label, ok, text, note){" + NL + "  const noteHtml", "function badgeRowHtml(label, ok, text, note){" + NL + "  if (MASK) return MASK_ROW(label);" + NL + "  const noteHtml");
helpers = "const MASK_ROW = label => `<div class=\"check-row\">${label}<div class=\"gauge-row\"><span class=\"gauge-pct\">×××</span><div class=\"bar-wrap\"></div></div></div>`;\n" + helpers;

// ── схемы ──
let schemes = between('// ==================== СХЕМА ЭПЮРЫ ДАВЛЕНИЯ', '// ==================== ПЕРЕКЛЮЧАТЕЛИ РЕЖИМОВ');
schemes = patch(schemes, '${(c.val).toFixed(2)}</text>', "${MASK ? '×××' : (c.val).toFixed(2)}</text>");
schemes = patch(schemes, "const zMax = reached ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;", "const zMax = (reached && !MASK) ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;");
schemes = patch(schemes, '${fmtN(v,1)}</text>', "${MASK ? '×××' : fmtN(v,1)}</text>");
schemes = patch(schemes, "  if(reached){" + NL + "    const yH = yOf(hc);", "  if(reached && !MASK){" + NL + "    const yH = yOf(hc);");
schemes = patch(schemes, "  } else {" + NL + "    out += `<text x=\"${(xp0+xp1)/2}\" y=\"${yOf(zMax)-8}\"", "  } else if(!MASK){" + NL + "    out += `<text x=\"${(xp0+xp1)/2}\" y=\"${yOf(zMax)-8}\"");

// схема «разрез фундамента» зависит только от исходных данных (нагрузки, размеры, глубины) — числа на ней остаются видимыми гостю
{
  const i = schemes.indexOf('function drawGeomScheme('), j = schemes.indexOf('// ==================== ГРАФИК СЖИМАЕМОЙ ТОЛЩИ');
  if (i < 0 || j < 0) throw new Error('нет drawGeomScheme');
  const body = schemes.slice(i, j);
  const cnt = body.split('fmt(').length - 1;
  if (cnt < 5) throw new Error('drawGeomScheme: ожидалось много вызовов fmt(, найдено ' + cnt);
  schemes = schemes.slice(0, i) + body.split('fmt(').join('fmtU(') + schemes.slice(j);
  n++;
}
// ── продавливание (вспомогательные функции) ──
const punching = between('// ==================== ПРОДАВЛИВАНИЕ (ПОРТ', '// ==================== ВАЛИДАЦИЯ');

// ── основной расчёт ──
let recalc = between('// ==================== ОСНОВНОЙ РАСЧЁТ ====================', '// ==================== СОХРАНЕНИЕ ВВЕДЁННЫХ ДАННЫХ');
// проверка ввода — на странице: на сервер уходят только корректные данные
recalc = patch(recalc, "  if(!validateInputs()){" + NL + "    ['bearingResult','pressureResult','punchingResult','flexResult','settleResult','settleSchemeWrap','summaryResult'].forEach(id=>document.getElementById(id).innerHTML='');" + NL + "    return;" + NL + "  }" + NL, "");
// у гостя состав и подписи строк не зависят от результата
recalc = patch(recalc, "nkSectionEl.style.display = (nkManual || nkAmbiguous) ? '' : 'none';", "nkSectionEl.style.display = (nkManual || nkAmbiguous || MASK) ? '' : 'none';");
recalc = patch(recalc, "nkAmbiguousNoteEl.style.display = (!nkManual && nkAmbiguous) ? '' : 'none';", "nkAmbiguousNoteEl.style.display = (!nkManual && (nkAmbiguous || MASK)) ? '' : 'none';");
recalc = patch(recalc, "hintEl.innerHTML = ngstIncomplete ?", "hintEl.innerHTML = (ngstIncomplete && !MASK) ?");
recalc = patch(recalc, "hintEl.style.display = ngstIncomplete ? '' : 'none';", "hintEl.style.display = (ngstIncomplete && !MASK) ? '' : 'none';");
recalc = patch(recalc, "...(ngstIncomplete ? [[`Осадка: сжимаемая толща не пройдена", "...((ngstIncomplete && !MASK) ? [[`Осадка: сжимаемая толща не пройдена");
recalc = patch(recalc, "const summaryHtml = `<div class=\"card ${allOk?'':'fail'}\" id=\"summaryCard\">", "const summaryHtml = `${MASK ? INVITE_HTML : ''}<div class=\"card ${(MASK||allOk)?'':'fail'}\" id=\"summaryCard\">");
recalc = patch(recalc, "const qrShareUrl = buildShareUrl();" + NL + "  const qrImgDataUrl = generateQrDataUrl(qrShareUrl);", "const qrShareUrl = '%%SHARE_URL%%';" + NL + "  const qrImgDataUrl = '%%QR_IMG%%';");
recalc = patch(recalc, "const prDate = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});", "const prDate = '%%DATE%%';");

const out = `// api/_fundament-kolonna-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/fundament-pod-kolonnu.reference.js скриптом tools/gen-fundament-kolonna-core.mjs — руками не править.
// Расчёт «Фундамент под колонну»: код страницы выполняется на сервере с подменой DOM.
//   IN   = { fields:{id:value}, labels:{fck,barClassB,barClassL}, layers:[{h,E,gamma,gsat,ew}], soilMode, nkManual }
//   opts = { mask: true для гостя (числа «×××», без вердиктов), report: true — вернуть расчётную записку }
//   OUT  = { html:{id}, text:{id}, style:{'id|prop'}, cls:{'id|class'}, values:{id}, report }

const INVITE_HTML = '<div style="border:1px solid #f4b942;background:rgba(244,185,66,.1);border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:13px;">Числа результата, формулы и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\\'Результат расчёта\\', note:\\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\\'}); return false;">Войдите</a> — результат появится сразу, без повторного ввода.</div>';

export function runFundamentKolonna(IN, opts = {}) {
  const MASK = !!opts.mask;
  const OUT = { html: {}, text: {}, style: {}, cls: {}, values: {}, report: '' };
  const fields = IN.fields || {}, labels = IN.labels || {};
  const layers = Array.isArray(IN.layers) ? IN.layers : [];

  // ── подмена DOM ──
  const els = {};
  function el(id) {
    if (els[id]) return els[id];
    const e = {
      id, _v: fields[id] === undefined || fields[id] === null ? '' : String(fields[id]),
      get value() { return this._v; },
      set value(v) { this._v = String(v); OUT.values[id] = this._v; },
      get checked() { return this._v === '1' || this._v === 'true'; },
      get selectedOptions() { return [{ textContent: labels[id] === undefined ? '' : String(labels[id]) }]; },
      set innerHTML(v) { OUT.html[id] = String(v); }, get innerHTML() { return OUT.html[id] || ''; },
      set textContent(v) { OUT.text[id] = String(v); }, get textContent() { return OUT.text[id] || ''; },
      classList: { toggle(c, on) { OUT.cls[id + '|' + c] = !!on; }, add() {}, remove() {} },
      style: new Proxy({}, { set(t, k, v) { OUT.style[id + '|' + k] = String(v); return true; } }),
      click() {},
    };
    return (els[id] = e);
  }
  const layerRows = layers.map(L => ({
    querySelector(sel) {
      const key = ({ '.layer-h': 'h', '.layer-E': 'E', '.layer-gamma': 'gamma', '.layer-gsat': 'gsat', '.layer-ew': 'ew' })[sel];
      return { value: key && L[key] !== undefined && L[key] !== null ? String(L[key]) : '', classList: { add() {}, remove() {} } };
    },
  }));
  const document = {
    getElementById: el,
    querySelectorAll(sel) { return sel === '#layersBody tr' ? layerRows : []; },
  };
  const selectedState = { soilMode: IN.soilMode === 'r0' ? 'r0' : 'phi' };
  let nkManual = !!IN.nkManual;
  let lastReportHTML = '';
  const renderMath = () => {};

  // ── код страницы ──
  ${helpers}
  ${schemes}
  ${punching}
  ${recalc}

  recalcAll();
  if (!MASK && opts.report) OUT.report = lastReportHTML;
  return OUT;
}
`;
fs.writeFileSync(new URL('../api/_fundament-kolonna-core.js', import.meta.url), out);
console.log('сгенерировано: api/_fundament-kolonna-core.js, патчей:', n);

// tools/gen-lentochny-core.mjs
// Генерирует api/_lentochny-core.js из ЭТАЛОНА страницы (tests/fixtures/lentochny-fundament.reference.html):
// код расчёта берётся со страницы дословно и выполняется на сервере с лёгкой подменой DOM
// (поля читаются из присланных данных, записи в DOM собираются в ответ). Так серверный расчёт
// совпадает с прежним по построению, а не «переписан по смыслу».
// Для гостя (mask) числа форматируются как «×××», вердикты/шкалы скрываются, записка не отдаётся.
// Запуск: node tools/gen-lentochny-core.mjs
import fs from 'fs';

const src = fs.readFileSync(new URL('../tests/fixtures/lentochny-fundament.reference.html', import.meta.url), 'utf8');
const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const js = scripts.find(s => s.includes('ПЕРЕКЛЮЧАТЕЛИ РЕЖИМОВ') && s.includes('function recalcAll'));
if (!js) throw new Error('не найден основной скрипт страницы');

function between(a, b) {
  const i = js.indexOf(a); if (i < 0) throw new Error('нет маркера: ' + a);
  const j = js.indexOf(b, i + a.length); if (j < 0) throw new Error('нет маркера: ' + b);
  return js.slice(i, j);
}
let n = 0;
function patch(text, from, to, count = 1) {
  const parts = text.split(from);
  if (parts.length - 1 !== count) throw new Error(`патч «${from.slice(0, 60)}»: найдено ${parts.length - 1}, ожидалось ${count}`);
  n++;
  return parts.join(to);
}

// ── помощники (форматирование, шкалы) ──
let helpers = between('const G = 9.81;', '// ==================== ПРОВЕРКА ВХОДНЫХ ДАННЫХ');
// renderMath на сервере не нужен (формулы рисует страница)
helpers = helpers.slice(0, helpers.indexOf('function renderMath(el){')) + helpers.slice(helpers.indexOf('// Строка сводки с процентом'));
helpers = patch(helpers, "const fmt = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';",
  "const fmtU = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';   // без маски — для значений, производных только от ввода\n  const fmt = (v,d=2) => MASK ? '×××' : fmtU(v,d);");
helpers = patch(helpers, "const tx = (v,d=2) => isFinite(v) ? v.toFixed(d).replace('.','{,}') : '?';",
  "const tx = (v,d=2) => MASK ? '×××' : (isFinite(v) ? v.toFixed(d).replace('.','{,}') : '?');");
helpers = patch(helpers, "const verdictP = (cond, okT, failT) => `",
  "const verdictP = (cond, okT, failT) => MASK ? '' : `");
helpers = patch(helpers, "function gaugeRowHtml(label, pct, opts){\n  opts = opts || {};",
  "function gaugeRowHtml(label, pct, opts){\n  opts = opts || {};\n  if (MASK) return MASK_ROW(label);");
helpers = patch(helpers, "function badgeRowHtml(label, ok, text, note){\n  const noteHtml",
  "function badgeRowHtml(label, ok, text, note){\n  if (MASK) return MASK_ROW(label);\n  const noteHtml");
// одинаковая «скрытая» строка для шкалы и бейджа — по виду нельзя понять, что было на самом деле
helpers = "  const MASK_ROW = label => `<div class=\"check-row\">${label}<div class=\"gauge-row\"><span class=\"gauge-pct\">×××</span><div class=\"bar-wrap\"></div></div></div>`;\n" + helpers;

// ── основной расчёт ──
let recalc = between('function recalcAll(){', '// ==================== ГРАФИК СЖИМАЕМОЙ ТОЛЩИ');
recalc = patch(recalc, "document.getElementById('q1TotalDisplay').textContent = fmt(Q1/G,2);", "document.getElementById('q1TotalDisplay').textContent = fmtU(Q1/G,2);");
recalc = patch(recalc, "document.getElementById('q2TotalDisplay').textContent = fmt(Q2/G,2);", "document.getElementById('q2TotalDisplay').textContent = fmtU(Q2/G,2);");
recalc = patch(recalc, "<div class=\"card ${reinfShearOK?'':'fail'}\">\n    <div class=\"card-header\"><span class=\"title\">Выводы</span>",
  "${MASK ? INVITE_HTML : ''}<div class=\"card ${(MASK||reinfShearOK)?'':'fail'}\">\n    <div class=\"card-header\"><span class=\"title\">Выводы</span>");
// у гостя состав и подписи строк не должны зависеть от результата (иначе по ним видно «прошло / не прошло»)
recalc = patch(recalc, "  if(ngstIncomplete){\n    suOk = false;", "  if(ngstIncomplete && !MASK){\n    suOk = false;");
recalc = patch(recalc, "const flexRowHtml = warn6_1\n", "const flexRowHtml = (warn6_1 && !MASK)\n");
recalc = patch(recalc, "    hasStir ? 'Срез у грани стены — с хомутами", "    (hasStir && !MASK) ? 'Срез у грани стены — с хомутами");
recalc = patch(recalc, "const stirMinRowHtml = hasStir ?", "const stirMinRowHtml = (hasStir && !MASK) ?");
recalc = patch(recalc, "classList.toggle('fail', ngstIncomplete)", "classList.toggle('fail', ngstIncomplete && !MASK)");
recalc = patch(recalc, "settleHtml = ngstIncomplete ?", "settleHtml = (ngstIncomplete && !MASK) ?");
// клиентские вещи в записке: QR, дата — подставляет страница
recalc = patch(recalc, "const qrShareUrl = buildShareUrl();\n  const qrImgDataUrl = generateQrDataUrl(qrShareUrl);",
  "const qrShareUrl = '%%SHARE_URL%%';\n  const qrImgDataUrl = '%%QR_IMG%%';");
recalc = patch(recalc, "const prDate = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});",
  "const prDate = '%%DATE%%';");
// проверка ввода и подсветка полей остаются на странице (там же и баннер ошибок)
const vi = recalc.indexOf('  // Валидация — в самом конце');
if (vi < 0) throw new Error('нет блока валидации'); 
recalc = recalc.slice(0, vi) + '}\n';
n++;

// ── схемы ──
let svgSettle = between('function settlementSchemeSvg(prof, g){', '// ==================== СХЕМА СЕЧЕНИЯ');
svgSettle = patch(svgSettle, "const zMax = reached ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;", "const zMax = (reached && !MASK) ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;");
svgSettle = patch(svgSettle, "  if(reached){\n    const yH = yOf(hc);", "  if(reached && !MASK){\n    const yH = yOf(hc);");
svgSettle = patch(svgSettle, "  } else {\n    out += `<text x=\"${(xp0+xp1)/2}\" y=\"${yOf(zMax)-8}\"", "  } else if(!MASK){\n    out += `<text x=\"${(xp0+xp1)/2}\" y=\"${yOf(zMax)-8}\"");
svgSettle = patch(svgSettle, '${fmtN(v,1)}</text>', '${MASK ? \'×××\' : fmtN(v,1)}</text>');
svgSettle = patch(svgSettle, '= ${fmtN(hc,2)} м</tspan>', '= ${MASK ? \'×××\' : fmtN(hc,2)} м</tspan>');
let svgScheme = between('function drawScheme(B, bw, eccW, p1, p2, q1, q2, wx){', '// === Сохранение введённых данных');
svgScheme = patch(svgScheme, 'σ₁=${(p1/G).toFixed(1)}', 'σ₁=${MASK ? \'×××\' : (p1/G).toFixed(1)}');
svgScheme = patch(svgScheme, 'σ₂=${(p2/G).toFixed(1)}', 'σ₂=${MASK ? \'×××\' : (p2/G).toFixed(1)}');

const out = `// api/_lentochny-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/lentochny-fundament.reference.html скриптом tools/gen-lentochny-core.mjs —
// руками не править (правки — в генераторе, затем \`node tools/gen-lentochny-core.mjs\`).
// Расчёт «Ленточный фундамент»: код страницы выполняется на сервере с подменой DOM.
//   IN  = { fields:{id:value}, layers:[{h,E,gamma,gsat,ew}], soilMode, distrSpacingManual }
//   opts = { mask: true для гостя (числа «×××», без вердиктов, записка не отдаётся) }
//   OUT = { html:{id:'…'}, text:{id:'…'}, cls:{'id|class':bool}, values:{id:'…'}, report:'…' }

const INVITE_HTML = '<div style="border:1px solid #f4b942;background:rgba(244,185,66,.1);border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:13px;">Числа результата, формулы и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\\'Результат расчёта\\', note:\\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\\'}); return false;">Войдите</a> — результат появится сразу, без повторного ввода.</div>';

export function runLentochny(IN, opts = {}) {
  const MASK = !!opts.mask;
  const OUT = { html: {}, text: {}, cls: {}, values: {}, report: '' };
  const fields = IN.fields || {};
  const layers = Array.isArray(IN.layers) ? IN.layers : [];

  // ── подмена DOM ──
  const els = {};
  function el(id) {
    if (els[id]) return els[id];
    const e = {
      id, _v: fields[id] === undefined || fields[id] === null ? '' : String(fields[id]),
      get value() { return this._v; },
      set value(v) { this._v = String(v); OUT.values[id] = this._v; },
      set innerHTML(v) { OUT.html[id] = String(v); },
      get innerHTML() { return OUT.html[id] || ''; },
      set textContent(v) { OUT.text[id] = String(v); },
      get textContent() { return OUT.text[id] || ''; },
      classList: { toggle(c, on) { OUT.cls[id + '|' + c] = !!on; }, add() {}, remove() {} },
      style: {}, click() {},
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
  let distrSpacingManual = !!IN.distrSpacingManual;
  let lastReportHTML = '';
  const renderMath = () => {};

  // ── код страницы ──
  ${helpers}
  ${svgSettle}
  ${svgScheme}
  ${recalc}

  recalcAll();
  if (!MASK && opts.report) OUT.report = lastReportHTML;
  return OUT;
}
`;
fs.writeFileSync(new URL('../api/_lentochny-core.js', import.meta.url), out);
console.log('сгенерировано: api/_lentochny-core.js, патчей применено:', n);

// api/_svai-run.js — запуск расчёта сваи на сервере: состояние формы → готовые области результата.
import { bootSvai } from './_svai-core.js';

// «Области» результата: контейнеры, которые страница целиком перерисовывает при расчёте (innerHTML + display + class).
// Вложенные в них узлы (например, kvGrid, latBody, которые страница переносит внутрь строк сводки) отдельно не нужны.
export const REGIONS = ['summaryBox', 'summaryRows', 'pileNotes', 'matErr', 'soilErr', 'resultBox', 'soilBox', 'steps', 'fTable', 'detailStash',
  'durCard', 'liftCard', 'driveCard', 'latCard', 'chart', 'chartCap', 'slendNote', 'pileScheme', 'schemeCap', 'autoArmNote', 'hamRec', 'durStatus',
  'ebHint', 'latSoilHint'];

const ATTRS = (e) => ({
  d: (e.style && e.style.display) || '',
  c: e.getAttribute('class') || '',
  dis: !!e.disabled,
  v: /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) ? String(e.value ?? '') : null,
  k: (e.type === 'checkbox' || e.type === 'radio') ? !!e.checked : null,
  t: e.getAttribute('title') || '',
});

function snapshot(document, skip) {
  const m = {};
  for (const e of document.querySelectorAll('[id]')) {
    if (skip(e)) continue;
    m[e.id] = ATTRS(e);
  }
  return m;
}

// linkedom сериализует часть SVG-элементов без закрытия (<rect ...> без </rect>) — браузер вкладывает следующие в первый.
// Делаем их самозакрывающимися (в SVG-контексте HTML-парсер это понимает).
const SVG_VOID = /<(rect|line|circle|ellipse|polyline|polygon|stop|use|path)(?=[ \t\n/>])([^>]*?)(\/?)>/g;
export function fixSvgVoid(html) {
  return html.replace(SVG_VOID, (m, tag, attrs, slash, off) => {
    if (slash) return m;
    if (html.startsWith('</' + tag + '>', off + m.length)) return m;
    return '<' + tag + attrs + '/>';
  });
}

/** state — как у collectState() страницы (уже проверенный sanitizeState). */
export function runSvai(state, opts = {}) {
  const { api, document } = bootSvai();
  api.apply(state);
  const regionEls = REGIONS.map((id) => document.getElementById(id)).filter(Boolean);
  const inRegion = (e) => regionEls.some((r) => r === e || r.contains(e));
  // «до» берём по узлам, которые в конце лежат вне областей (перенос узлов в строки сводки не считается правкой)
  const pre = snapshot(document, () => false);
  api.calc();
  const post = snapshot(document, inRegion);

  const regions = {};
  for (const id of REGIONS) {
    const e = document.getElementById(id);
    if (e) regions[id] = { h: fixSvgVoid(e.innerHTML), d: (e.style && e.style.display) || '', c: e.getAttribute('class') || '' };
  }
  const patches = {};
  for (const id of Object.keys(post)) {
    const a = pre[id], b = post[id];
    if (!a) continue;
    const diff = {};
    for (const k of Object.keys(b)) if (String(a[k]) !== String(b[k])) diff[k] = b[k];
    if (Object.keys(diff).length) patches[id] = diff;
  }
  const out = { regions, patches, ok: api.hasResult() };
  if (out.ok) {
    out.tips = api.tips();
    out.sketch = api.sketch();
    out.sketchName = api.sketchName();
    if (opts.report) out.report = fixSvgVoid(api.report());
  }
  return out;
}

/** Состояние формы из запроса: ключи — только известные странице, значения — короткие строки/булевы, слои — ограниченный список. */
export function sanitizeState(body) {
  const { api } = bootSvai();
  const base = api.collect();      // состояние по умолчанию — перечень допустимых ключей
  const BOOL_KEYS = ['scLat', 'scDur', 'scLift', 'scDrive', 'scSet', 'scEn', 'autoArm'];
  const src = body && typeof body === 'object' ? body : {};
  const s = {};
  for (const k of Object.keys(base)) {
    if (k === 'layers') continue;
    const bv = base[k], v = src[k];
    if (v === undefined || v === null) { s[k] = BOOL_KEYS.includes(k) ? !!bv : bv; continue; }
    s[k] = (typeof bv === 'boolean' || BOOL_KEYS.includes(k)) ? (v === true || v === 'true') : String(v).slice(0, 24);
  }
  s.pmode = 'own';
  s.sec = ''; s.mark = '';
  const num = (v) => (v === '' || v === null || v === undefined ? v : (Number.isFinite(+v) ? +v : null));
  const layers = Array.isArray(src.layers) ? src.layers.slice(0, 30) : [];
  s.layers = layers.map((L) => {
    const o = { soil: String(L && L.soil || '').slice(0, 12), IL: num(L && L.IL), t: num(L && L.t), adj: String(L && L.adj || 'norm').slice(0, 12), neg: !!(L && L.neg) };
    for (const k of ['K', 'cu', 'cI', 'phi', 'gam', 'E']) if (L && k in L) o[k] = num(L[k]);
    return o;
  });
  return s;
}

// api/_peremychki-run.js — запуск расчёта перемычки на сервере: состояние формы → готовый блок результата и записка.
import { bootPeremychka as bootUgolok } from './_peremychka-ugolok-core.js';
import { bootPeremychka as boot2ugolka } from './_peremychka-2ugolka-core.js';
import { bootPeremychka as bootArochnaya } from './_peremychka-arochnaya-core.js';

const BOOT = { 'ugolok': bootUgolok, '2ugolka': boot2ugolka, 'arochnaya': bootArochnaya };
export const PAGES = Object.keys(BOOT);
// «Области» результата: контейнеры, которые расчёт целиком перерисовывает (innerHTML). ownAngleSelect — отметки ✓/✗ у сортамента.
const REGIONS = { 'ugolok': ['output', 'ownAngleSelect', 'lintelSummary'], '2ugolka': ['output', 'ownAngleSelect', 'battenInfo', 'lintelSummary'],
  'arochnaya': ['resultBox', 'checks', 'thrustNote', 'steps', 'errNote', 'supOut', 'supHint', 'schemeHint', 'spanHint'] };

// linkedom сериализует часть SVG-элементов без закрытия — делаем их самозакрывающимися (см. _svai-run.js)
const SVG_VOID = /<(rect|line|circle|ellipse|polyline|polygon|stop|use|path)(?=[ \t\n/>])([^>]*?)(\/?)>/g;
export function fixSvgVoid(html) {
  return html.replace(SVG_VOID, (m, tag, attrs, slash, off) => {
    if (slash) return m;
    if (html.startsWith('</' + tag + '>', off + m.length)) return m;
    return '<' + tag + attrs + '/>';
  });
}

/** Состояние формы из запроса: только поля страницы (FORM_FIELD_IDS), значения — короткие строки/булевы. */
export function sanitizeState(page, body) {
  const { api } = BOOT[page]();
  const base = api.collect();
  const src = body && typeof body === 'object' ? body : {};
  const s = {};
  for (const k of Object.keys(base)) {
    const v = src[k];
    if (v === undefined || v === null) { s[k] = base[k]; continue; }
    s[k] = typeof base[k] === 'boolean' ? (v === true || v === 'true') : String(v).slice(0, 80);
    if (page === 'arochnaya' && k === 'm' && s[k] !== 'gost' && s[k] !== 'direct') s[k] = base[k];
  }
  return s;
}

/** state — уже проверенный sanitizeState. Возвращает { regions:{output}, report? , ok }. */
export function runPeremychka(page, state, opts = {}) {
  const { api, document } = BOOT[page]();
  api.apply(state);
  api.calc();
  const rep = api.report();
  const regions = {};
  for (const id of REGIONS[page]) { const e = document.getElementById(id); if (e) regions[id] = { h: fixSvgVoid(e.innerHTML), c: e.getAttribute('class') || '' }; }
  const result = {
    regions,
    ok: !!rep,   // записка непустая — расчёт выполнен (при ошибке ввода она пустая)
  };
  if (opts.report && rep) result.report = fixSvgVoid(rep);
  return result;
}

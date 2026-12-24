// api/_page-run.js — запуск расчёта страницы на сервере: состояние формы + город → правки DOM («патчи»), которые страница применяет к себе.
// Страница целиком (разметка и скрипт) выполняется в linkedom; сравниваем состояние элементов с id до и после calc() и отдаём разницу.
import { ABS, PLAIN } from './_page-abs.js';
import * as sneg from './_page-sneg-krovlya-core.js';
import * as vSteny from './_page-veter-steny-core.js';
import * as vShchit from './_page-veter-shchit-core.js';
import * as vKrovlya from './_page-veter-krovlya-core.js';
import * as kStena from './_page-stena-kladka-sp-core.js';
import * as kStolb from './_page-stolb-kladka-sp-core.js';
import * as kVnecentr from './_page-stolb-kladka-vnecentr-core.js';
import * as kProstenok from './_page-prostenok-kladka-core.js';
import * as mSmyatie from './_page-mestnoe-smyatie-sp-core.js';
import * as mEuro from './_page-mestnaya-prochnost-kladki-core.js';

const MODS = { 'sneg-krovlya': sneg, 'veter-steny': vSteny, 'veter-shchit': vShchit, 'veter-krovlya': vKrovlya,
  'stena-kladka-sp': kStena, 'stolb-kladka-sp': kStolb, 'stolb-kladka-vnecentr': kVnecentr, 'prostenok-kladka': kProstenok,
  'mestnoe-smyatie-sp': mSmyatie, 'mestnaya-prochnost-kladki': mEuro };
const BOOT = Object.fromEntries(Object.entries(MODS).map(([k, m]) => [k, m.bootPage]));
export const PAGES = Object.keys(BOOT);
// skip — элементы, которые страница перерисовывает сама (схемы по вводу): серверу их отдавать не нужно;
// abs — дополнительные id, состояние которых отдаётся «абсолютно» (к тем, в которые пишет calc()); fieldClass — подсветка ошибок у полей ввода
const CFG = {
  'sneg-krovlya': { skip: /^(inSvg-|slopeA[12]$)/, abs: ['validationErrors', 'resultsCard', 'excCard', 'usedParamsCard', 'stepsCard'], fieldClass: true },
  'veter-steny': { abs: ['validationErrors'], fieldClass: true },
  'veter-shchit': { abs: ['validationErrors'], fieldClass: true },
  'veter-krovlya': { abs: ['validationErrors', 'caseNoteCard'], fieldClass: true },
  'stena-kladka-sp': { abs: ['validationBanner', 'printBtn'], fieldClass: true },
  'stolb-kladka-sp': { abs: ['validationBanner', 'printBtn'], fieldClass: true },
  'stolb-kladka-vnecentr': { abs: ['validationBanner', 'printBtn'], fieldClass: true },
  'mestnoe-smyatie-sp': { skip: /^(smPlan|smPickName)$/, abs: ['validationBanner', 'printBtn'], fieldClass: true },
  'mestnaya-prochnost-kladki': { abs: ['errNote', 'validationBanner'], fieldClass: true },
  'prostenok-kladka': { abs: ['errNote', 'resBox', 'verdict', 'detail', 'checks', 'warnNote', 'steps', 'reinfInfo'], fieldClass: true },
};

// linkedom сериализует часть SVG-элементов без закрытия — делаем их самозакрывающимися (см. _svai-run.js)
const SVG_VOID = /<(rect|line|circle|ellipse|polyline|polygon|stop|use|path)(?=[ \t\n/>])([^>]*?)(\/?)>/g;
export function fixSvgVoid(html) {
  return html.replace(SVG_VOID, (m, tag, attrs, slash, off) => {
    if (slash) return m;
    if (html.startsWith('</' + tag + '>', off + m.length)) return m;
    return '<' + tag + attrs + '/>';
  });
}

// linkedom оставляет в разметке «пустые» атрибуты (style="display:", class="", title="") — это не изменение
const cleanH = (h) => h.replace(/ style="(display: *;?)?"/g, '').replace(/ (class|title)=""/g, '')
  .replace(/ style="([^"]*)"/g, (m, x) => ' style="' + x.replace(/\s*:\s*/g, ':').replace(/;\s*$/, '') + '"');
const isField = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName);
const ATTRS = (e) => ({
  h: cleanH(e.innerHTML),
  d: (e.style && e.style.display) || '',
  c: e.getAttribute('class') || '',
  t: e.getAttribute('title') || '',
  dis: !!e.disabled,
  v: isField(e) ? String(e.value ?? '') : null,
  k: (e.type === 'checkbox' || e.type === 'radio') ? !!e.checked : null,
});
// элементы без id: только display и class (переключатели видимости рядов/блоков, которыми расчёт управляет по классам)
function snapshotPlain(document) {
  const m = new Map();
  for (const e of document.querySelectorAll('body *')) if (!e.id) m.set(e, { d: (e.style && e.style.display) || '', c: e.getAttribute('class') || '' });
  return m;
}
// путь к элементу без id: id ближайшего предка с id (или '' — body) и индексы среди элементов-детей
function pathOf(e) {
  const p = [];
  let n = e;
  while (n && !(n.id) && n.parentElement) { const par = n.parentElement; p.unshift(Array.prototype.indexOf.call(par.children, n)); n = par; }
  return { r: n && n.id ? n.id : '', p };
}
function snapshot(document) {
  const m = new Map();
  for (const e of document.querySelectorAll('[id]')) m.set(e, ATTRS(e));
  return m;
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
    s[k] = typeof base[k] === 'boolean' ? (v === true || v === 'true') : String(v).slice(0, 60);
  }
  return s;
}
/** Запись города из климатической таблицы: короткие строки без разметки. */
export function sanitizeCity(c) {
  if (!c || typeof c !== 'object') return null;
  const o = {};
  let n = 0;
  for (const k of Object.keys(c)) {
    if (++n > 120) break;
    if (!/^[a-zA-Z0-9_]{1,40}$/.test(k)) continue;
    o[k] = String(c[k] ?? '').replace(/[<>&"]/g, '').slice(0, 80);
  }
  return o.name ? o : null;
}

export function runPage(page, state, city, opts = {}) {
  const { api, document } = BOOT[page]();
  api.apply(state, city);
  const cfg = CFG[page] || {};
  const skip = cfg.skip;
  // перерисовываемое страницей само не должно попадать в сравнение (в том числе через innerHTML предков)
  const blank = () => { if (skip) for (const e of document.querySelectorAll('[id]')) if (skip.test(e.id) && !isField(e)) e.innerHTML = ''; };
  blank();
  const pre = snapshot(document);
  const plainPre = snapshotPlain(document);
  api.calc();
  blank();
  const post = snapshot(document);
  // отдаём только изменившееся. innerHTML — только у «листьев»: если внутри изменились другие элементы с id (поля формы, строки,
  // карточки), замена innerHTML предка стёрла бы введённые пользователем значения — у предка берём только его собственные свойства
  const changed = new Map();
  for (const [e, b] of post) {
    const a = pre.get(e);
    if (!a || !e.id || (skip && skip.test(e.id))) continue;
    const diff = {};
    for (const k of Object.keys(b)) if (String(a[k]) !== String(b[k])) diff[k] = b[k];
    if (Object.keys(diff).length) changed.set(e, diff);
  }
  // «абсолютные» id: состояние отдаём всегда (страница могла остаться в другом состоянии после прошлого расчёта)
  const absIds = new Set([...(MODS[page].WRITE_IDS || []), ...(cfg.abs || []), ...(ABS[page] || [])]);
  const fieldIds = new Set(cfg.fieldClass ? api.ids : []);
  const byId = new Map(); for (const e of post.keys()) if (e.id) byId.set(e.id, e);
  for (const id of absIds) { const e = byId.get(id); if (e && !changed.has(e)) changed.set(e, {}); }
  for (const id of fieldIds) { const e = byId.get(id); if (e && !changed.has(e)) changed.set(e, {}); }
  const patches = [];
  for (const [e, diff] of changed) {
    const b = post.get(e);
    if (absIds.has(e.id)) { diff.d = b.d; diff.c = b.c; diff.t = b.t; if (b.v !== null) diff.v = b.v; if (b.k !== null) diff.k = b.k; diff.h = b.h; }
    else if (fieldIds.has(e.id)) diff.c = b.c;
    if (diff.h !== undefined && e.querySelector('input,select,textarea')) delete diff.h;   // замена innerHTML стёрла бы значения полей
    if (diff.h !== undefined) {
      let inner = false;
      for (const [o] of changed) if (o !== e && e.contains(o) && (Object.keys(changed.get(o)).length || absIds.has(o.id))) { inner = true; break; }
      if (inner) delete diff.h; else diff.h = fixSvgVoid(diff.h);
    }
    if (!Object.keys(diff).length) continue;
    diff.id = e.id;
    patches.push(diff);
  }
  // элементы без id внутри заменяемых областей не трогаем (они пересоздаются вместе с областью)
  const replacedEls = patches.filter((x) => x.h !== undefined).map((x) => byId.get(x.id)).filter(Boolean);
  const plain = new Map();
  for (const [e, a] of snapshotPlain(document)) {
    const b = plainPre.get(e);
    if (!b) continue;
    const diff = {};
    if (a.d !== b.d) diff.d = a.d;
    if (a.c !== b.c) diff.c = a.c;
    if (!Object.keys(diff).length) continue;
    if (replacedEls.some((r) => r.contains(e))) continue;
    const { r, p } = pathOf(e);
    patches.push({ id: undefined, r, p, ...diff });
  }
  // элементы без id, известные как управляемые расчётом, — всегда «абсолютно»
  const seen = new Set(patches.filter((x) => !x.id).map((x) => x.r + ':' + x.p.join('.')));
  for (const { r, p } of (PLAIN[page] || [])) {
    if (seen.has(r + ':' + p.join('.'))) continue;
    let e = r ? byId.get(r) : document.body;
    for (const i of p) { if (!e) break; e = e.children[i]; }
    if (!e || replacedEls.some((x) => x.contains(e))) continue;
    patches.push({ r, p, d: (e.style && e.style.display) || '', c: e.getAttribute('class') || '' });
  }
  const out = { patches, extras: api.extras(), ok: !!api.extras().resultsOk };
  if (opts.report) { const r = api.report(); if (r) out.report = fixSvgVoid(r); }
  return out;
}

// api/calc-fundament-kolonna.js
// Серверный расчёт «Фундамент под колонну». POST JSON:
//   { fields:{id:value}, labels:{fck,barClassB,barClassL}, layers:[{h,E,gamma,gsat,ew}], soilMode:'phi'|'r0', nkManual:bool, report?:bool }
// Ответ: { html, text, style, cls, values, report?, masked, level }
//   • вошедший — все блоки (проверки, формулы, схемы); report:true добавляет расчётную записку;
//   • гость — только сводка («Выводы») без чисел и три схемы без результатов; подробные карточки с формулами
//     не передаются вовсе; записка — 403 (login_required).
// Уровни доступа — api/_access.js. Расчёт — api/_fundament-kolonna-core.js (генерируется из эталона страницы).
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { runFundamentKolonna } from './_fundament-kolonna-core.js';

const FIELD_IDS = ['c1', 'c2', 'B', 'L', 'hf', 'D', 'cover', 'eB0', 'eL0', 'N', 'Mx', 'My', 'Hx', 'Hy', 'Gsur', 'Nk', 'undrained', 'phi', 'c', 'cu',
  'gamma', 'gammaBelow', 'R0', 'gammaR0', 'suLimit', 'fck', 'barDiaB', 'barSpacingB', 'barClassB', 'barDiaL', 'barSpacingL', 'barClassL', 'betaMethod', 'gwl', 'gammaSat'];
const LABEL_IDS = ['fck', 'barClassB', 'barClassL'];
const LAYER_KEYS = ['h', 'E', 'gamma', 'gsat', 'ew'];
// что видит гость (остальные блоки — подробные проверки с формулами — ему не передаются)
const GUEST_HTML = ['summaryResult', 'pressureSchemeWrap', 'geomSchemeWrap', 'settleSchemeWrap'];
// что именно уходит гостю из результата ядра (используется и в тесте утечек)
export function guestBlocks(out) { return Object.fromEntries(GUEST_HTML.map(k => [k, out.html[k] || ''])); }
const s = v => (v === undefined || v === null ? '' : String(v).slice(0, 60));
const fin = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

function sanitize(body) {
  const fields = {};
  for (const id of FIELD_IDS) fields[id] = s(body.fields && body.fields[id]);
  const labels = {};
  for (const id of LABEL_IDS) labels[id] = s(body.labels && body.labels[id]);
  const rawLayers = Array.isArray(body.layers) ? body.layers : [];
  if (rawLayers.length > 20) return { error: 'Слишком много слоёв' };
  const layers = rawLayers.map(L => { const o = {}; for (const k of LAYER_KEYS) o[k] = s(L && L[k]); return o; });
  // защита от «бесконечных» циклов послойного суммирования
  for (const id of ['B', 'L']) { const v = fin(fields[id]); if (Number.isFinite(v) && (v < 100 || v > 50000)) return { error: 'Недопустимый размер подошвы' }; }
  for (const L of layers) { const h = fin(L.h); if (Number.isFinite(h) && (h > 200 || h < 0)) return { error: 'Недопустимая толщина слоя' }; }
  return { in: { fields, labels, layers, soilMode: body.soilMode === 'r0' ? 'r0' : 'phi', nkManual: !!body.nkManual } };
}

export default async function handler(req, res) {
  applyCors(req, res);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-app-key, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Authorization, Origin');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAllowedOrigin(req)) return res.status(403).json({ error: 'Forbidden' });
  const rl = checkRateLimit(req, { limit: 400, windowMs: 60_000 });
  if (!rl.ok) { res.setHeader('Retry-After', String(rl.retryAfter)); return res.status(429).json({ error: 'Слишком много запросов' }); }

  try {
    const { level } = await getAccess(req);
    const full = canSeeNumbers(level);
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (body.report && !full) return res.status(403).json({ error: 'login_required' });
    const sn = sanitize(body);
    if (sn.error) return res.status(400).json({ error: sn.error });
    const out = runFundamentKolonna(sn.in, { mask: !full, report: !!body.report });
    let html = out.html;
    if (!full) html = guestBlocks(out);
    const resp = { html, text: out.text, style: out.style, cls: out.cls, values: out.values, masked: !full, level };
    if (full && body.report) resp.report = out.report;
    return res.status(200).json(resp);
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

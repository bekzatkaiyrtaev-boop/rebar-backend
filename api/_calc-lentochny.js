// api/calc-lentochny.js
// Серверный расчёт «Ленточный фундамент». POST JSON:
//   { fields:{id:value}, layers:[{h,E,gamma,gsat,ew}], soilMode:'phi'|'r0', distrSpacingManual:bool, report?:bool }
// Ответ: { html:{…}, text:{…}, cls:{…}, values:{…}, report?, masked, level }
//   • вошедший пользователь — полный результат; report:true добавляет расчётную записку (с формулами);
//   • гость — те же блоки, но числа «×××», без вердиктов; записка — 403 (login_required).
// Уровни доступа — api/_access.js. Расчёт — api/_lentochny-core.js (генерируется из эталона страницы).
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { runLentochny } from './_lentochny-core.js';

// поля, которые читает расчёт (остальное из запроса отбрасывается)
const FIELD_IDS = ['Nk', 'bw', 'B', 'hf', 'D1', 'D2', 'cover', 'eccW', 'phi', 'c', 'gamma', 'gammaBelow', 'q1_live', 'q2_live', 'R0',
  'gammaR0', 'fck', 'fyk', 'barDia', 'barSpacing', 'distrDia', 'distrSpacing', 'stirDia', 'stirLegs', 'stirSpacing', 'suLimit', 'gwl', 'gammaSat'];
const LAYER_KEYS = ['h', 'E', 'gamma', 'gsat', 'ew'];
const s = v => (v === undefined || v === null ? '' : String(v).slice(0, 40));
const fin = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : NaN; };

function sanitize(body) {
  const fields = {};
  for (const id of FIELD_IDS) fields[id] = s(body.fields && body.fields[id]);
  const rawLayers = Array.isArray(body.layers) ? body.layers : [];
  if (rawLayers.length > 20) return { error: 'Слишком много слоёв' };
  const layers = rawLayers.map(L => { const o = {}; for (const k of LAYER_KEYS) o[k] = s(L && L[k]); return o; });
  // защита от «бесконечных» циклов послойного суммирования: разумные пределы размеров
  const B = fin(fields.B);
  if (Number.isFinite(B) && (B < 100 || B > 50000)) return { error: 'Недопустимая ширина подошвы' };
  for (const L of layers) { const h = fin(L.h); if (Number.isFinite(h) && (h > 200 || h < 0)) return { error: 'Недопустимая толщина слоя' }; }
  return { in: { fields, layers, soilMode: body.soilMode === 'r0' ? 'r0' : 'phi', distrSpacingManual: !!body.distrSpacingManual } };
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
    const out = runLentochny(sn.in, { mask: !full, report: !!body.report });
    const resp = { html: out.html, text: out.text, cls: out.cls, values: out.values, masked: !full, level };
    if (full && body.report) resp.report = out.report;
    return res.status(200).json(resp);
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

// api/_calc-prodavlivanie-fundament.js  (модуль; адрес /api/calc-prodavlivanie-fundament → api/calc.js через rewrites)
// Серверный расчёт «Продавливание фундаментной плиты». POST JSON:
//   { prefix:'int'|'edge'|'corner', data:{…prodavCollectTabData…}, report?:bool }
// Ответ: { text, html, cls, hidden, color, masked, level, report? }
//   • вошедший — полный результат (числа, вердикты, сводка, рекомендации); report:true добавляет расчётную записку
//     (токены %%DATE%%, %%QR_IMG%% подставляет страница);
//   • гость — числа ×××, без вердиктов/сводки/рекомендаций; записка → 403 login_required.
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { runPunching } from './_prodavlivanie-fundament-core.js';

const SIMPLE = ['c1', 'c2', 'pedB1', 'pedB2', 'pedHp', 'N', 'Mx', 'My', 'fck', 'betaMethod', 'manualBeta', 'fywk', 'reinfMode', 'manDia', 'u1Override', 'soilPressure', 'edgeOrientation'];
const BOOLS = ['hasPedestal', 'towardInterior'];
const ROW_FIELDS = ['offsetX', 'offsetY', 'countX', 'countY'];
const MESH_FIELDS = ['diam', 'spacing', 'd'];
const MAX_REINF_ROWS = 20, MAX_MESH_ROWS = 8;
const s = v => (v === undefined || v === null ? '' : String(v).slice(0, 24));

function sanitize(body) {
  const prefix = String(body.prefix || '');
  if (!['int', 'edge', 'corner'].includes(prefix)) return { error: 'Неизвестная вкладка' };
  const d = body.data && typeof body.data === 'object' ? body.data : {};
  const data = {};
  for (const id of SIMPLE) if (d[id] !== undefined) data[id] = s(d[id]);
  for (const id of BOOLS) if (d[id] !== undefined) data[id] = !!d[id];
  const mesh = (arr) => (Array.isArray(arr) ? arr.slice(0, MAX_MESH_ROWS) : []).map(r => Object.fromEntries(MESH_FIELDS.map(f => [f, s(r && r[f])])));
  data.meshRowsX = mesh(d.meshRowsX);
  data.meshRowsY = mesh(d.meshRowsY);
  data.meshFyk = d.meshFyk === null || d.meshFyk === undefined ? null : s(d.meshFyk);
  data.reinfRows = (Array.isArray(d.reinfRows) ? d.reinfRows.slice(0, MAX_REINF_ROWS) : []).map(r => Object.fromEntries(ROW_FIELDS.map(f => [f, s(r && r[f])])));
  return { in: { prefix, data } };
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
    const out = runPunching(sn.in, { mask: !full, report: !!body.report });
    const resp = { text: out.text, html: out.html, cls: out.cls, hidden: out.hidden, color: out.color, masked: !full, level };
    if (full && body.report) resp.report = out.report;
    return res.status(200).json(resp);
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

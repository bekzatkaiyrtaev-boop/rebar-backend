// api/_calc-raschet-kolonny.js  (модуль; адрес /api/calc-raschet-kolonny → api/calc.js через rewrites)
// Серверный расчёт «Монолитная колонна». POST JSON:
//   { fields:{id:value (чекбокс lapEnabled: '1'/'')}, event:{ type:'load'|'input'|'change'|'click', id }, report?:bool }
// Ответ: { html, text, values, cls, className, props, gate, report?, masked, level }
//   • вошедший — полный результат, шаги с формулами, автоподбор армирования/хомутов (values — что записать в поля);
//     report:true добавляет расчётную записку (токены %%SVG:…%%, %%QR_IMG%%, %%DATE%% подставляет страница);
//   • гость — те же блоки, но ×××, без вердиктов и шагов; автоподбор → gate:'autofill'; записка → 403 login_required.
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { runKolonna } from './_raschet-kolonny-core.js';

const FIELD_IDS = ['colB', 'colH', 'colL', 'colMu', 'concreteClass', 'steelClass', 'coverA', 'barDia', 'interDia', 'nBarB', 'nBarH', 'tieDia',
  'tieZoneL1', 'tieZoneS1', 'tieZoneS2', 'tieZoneL3', 'tieZoneS3', 'tieEndOffset', 'lapEnabled', 'lapZ0', 'lapLen', 'lapStep', 'NEd', 'M01h', 'M02h', 'M01b', 'M02b'];
const EVENT_TYPES = ['load', 'input', 'change', 'click'];
const BUTTON_IDS = ['autoTiesBtn', 'autoMainBarsBtn'];
const s = v => (v === undefined || v === null ? '' : String(v).slice(0, 30));

function sanitize(body) {
  const fields = {};
  for (const id of FIELD_IDS) fields[id] = s(body.fields && body.fields[id]);
  const ev = body.event || {};
  const type = EVENT_TYPES.includes(ev.type) ? ev.type : 'load';
  let id = String(ev.id || '');
  if (type === 'click' && !BUTTON_IDS.includes(id)) return { error: 'Неизвестная кнопка' };
  if ((type === 'input' || type === 'change') && !FIELD_IDS.includes(id)) id = '';
  return { in: { fields, event: type === 'load' || !id ? { type: 'load' } : { type, id } } };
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
    const out = runKolonna(sn.in, { mask: !full, report: !!body.report });
    const resp = { html: out.html, text: out.text, values: out.values, cls: out.cls, className: out.className, props: out.props, gate: out.gate, masked: !full, level };
    if (full && body.report) resp.report = out.report;
    return res.status(200).json(resp);
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

// api/_calc-pages.js  (модуль; адреса /api/calc-<страница> → api/calc.js через rewrites)
// Серверный расчёт страниц «снег» и «ветер». POST JSON: { state:{…поля формы…}, city:{…запись климатической таблицы…}, report?:bool }
// Вошедший: { patches:[…правки DOM…], extras, ok, report?, masked:false }.  Гость: { masked:true } — расчёт не выполняется.
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { runPage, sanitizeState, sanitizeCity } from './_page-run.js';

export function makeHandler(page) {
  return async function handler(req, res) {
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
      if (!full) return res.status(200).json({ masked: true, level });   // гость: расчёт не выполняется (страница просит войти)
      const out = runPage(page, sanitizeState(page, body.state), sanitizeCity(body.city), { report: !!body.report });
      return res.status(200).json(Object.assign({ masked: false, level }, out));
    } catch (e) {
      return res.status(500).json({ error: 'Ошибка расчёта' });
    }
  };
}

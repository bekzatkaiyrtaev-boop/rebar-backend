// api/_calc-peregorodka.js  (модуль; адрес /api/calc-peregorodka → api/calc.js через rewrites)
// Серверный расчёт «Предельная высота перегородки» (СП 15.13330.2020 и СП РК EN 1996-1-1, Прил. F).
// POST JSON: { method:'ru'|'en', state:{…}, report?:bool }
//   ru: state = { h, H, l, mortar, brick, fixed, reinf, open };  en: state = { t, H, L, scheme }
// Вошедший: { masked:false, cls, verdict, detail, ok, valid, report? (+ en: warn, tWarn, pointsHtml) }.
// Гость: { masked:true } — расчёт не выполняется, чисел, таблицы точек и записки нет (страница просит войти).
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { computeRu, computeEn } from './_peregorodka-core.js';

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
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (!canSeeNumbers(level)) return res.status(200).json({ masked: true, level });
    const method = body.method === 'en' ? 'en' : 'ru';
    const out = (method === 'en' ? computeEn : computeRu)(body.state, { report: !!body.report });
    return res.status(200).json(Object.assign({ masked: false, level, method }, out));
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

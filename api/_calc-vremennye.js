// api/calc-vremennye.js
// Серверный расчёт «Временные нагрузки» (пилот переноса ядер расчётов на сервер).
// POST { action: 'load' | 'lira', ... } → JSON.
//   load : { cat, sub, manQ, manP, areaA, nFloors, part }  → { r, masked }
//   lira : { list: [{ id, part }] }                         → { rows, masked }
// Доступ (см. _access.js): считать может любой, но гость получает результат БЕЗ чисел
// (masked: true) — числа не передаются вовсе. Вошедший пользователь — полный результат.
// Токен входа передаётся заголовком Authorization: Bearer <Firebase ID-токен>.
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { getAccess, canSeeNumbers } from './_access.js';
import { computeLoad, computeLira, maskLoad, maskLira } from './_vremennye-core.js';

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
    if (body.action === 'load') {
      const r = computeLoad(body);
      if (r.error) return res.status(400).json(r);
      return res.status(200).json({ r: full ? r : maskLoad(r), masked: !full, level });
    }
    if (body.action === 'lira') {
      const out = computeLira(body.list);
      if (out.error) return res.status(400).json(out);
      return res.status(200).json({ rows: full ? out.rows : maskLira(out.rows), masked: !full, level });
    }
    return res.status(400).json({ error: 'Неизвестное действие' });
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

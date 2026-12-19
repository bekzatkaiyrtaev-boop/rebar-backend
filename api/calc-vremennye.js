// api/calc-vremennye.js
// Серверный расчёт «Временные нагрузки» (пилот переноса ядер расчётов на сервер).
// POST { action: 'load' | 'lira', ... } → JSON с результатом.
//   load : { cat, sub, manQ, manP, areaA, nFloors, part }
//   lira : { list: [{ id, part }] }
// Доступ: проверка Origin (как в sheet-data.js) + ограничение частоты.
// Вход/подписка пока НЕ требуются — чтобы нынешние пользователи ничего не заметили.
// Когда подписка заработает — включить REQUIRE_LOGIN=1 (переменная окружения Vercel):
// тогда нужен Firebase ID-токен (заголовок Authorization: Bearer …); проверка
// подписки добавляется в checkAccess().
import { applyCors, isAllowedOrigin } from './_cors.js';
import { checkRateLimit } from './_rateLimit.js';
import { verifyFirebaseToken } from './_firebaseAuth.js';
import { computeLoad, computeLira } from './_vremennye-core.js';

async function checkAccess(req) {
  if (process.env.REQUIRE_LOGIN !== '1') return { ok: true };
  const user = await verifyFirebaseToken(req);
  if (!user) return { ok: false, status: 401, error: 'Требуется вход' };
  // TODO(подписка): здесь проверять активную подписку пользователя
  return { ok: true, user };
}

export default async function handler(req, res) {
  applyCors(req, res);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-app-key, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!isAllowedOrigin(req)) return res.status(403).json({ error: 'Forbidden' });
  const rl = checkRateLimit(req, { limit: 120, windowMs: 60_000 });
  if (!rl.ok) { res.setHeader('Retry-After', String(rl.retryAfter)); return res.status(429).json({ error: 'Слишком много запросов' }); }

  try {
    const access = await checkAccess(req);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    if (body.action === 'load') {
      const r = computeLoad(body);
      return r.error ? res.status(400).json(r) : res.status(200).json({ r });
    }
    if (body.action === 'lira') {
      const r = computeLira(body.list);
      return r.error ? res.status(400).json(r) : res.status(200).json(r);
    }
    return res.status(400).json({ error: 'Неизвестное действие' });
  } catch (e) {
    return res.status(500).json({ error: 'Ошибка расчёта' });
  }
}

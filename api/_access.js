// api/_access.js
// Уровни доступа к серверным расчётам (общие для всех калькуляторов).
//   guest      — не вошёл: числа результата скрыты (в ответе их нет), записка/шаги недоступны;
//   registered — вошёл в PSD PRO;
//   subscriber — вошёл и оплатил подписку.
// СЕЙЧАС любой вошедший приравнен к подписчику (FULL_ACCESS_LEVELS). Когда запустим платную
// подписку: определять 'subscriber' по отметке подписки пользователя (см. TODO) и убрать
// 'registered' из FULL_ACCESS_LEVELS — больше ничего менять не нужно, ни страницы, ни ядра.
import { verifyFirebaseToken } from './_firebaseAuth.js';

export const FULL_ACCESS_LEVELS = ['registered', 'subscriber'];

// Небольшой кэш проверенных токенов, чтобы не ходить в Firebase на каждый запрос расчёта
const cache = new Map();          // token -> { user, until }
const TTL_MS = 60_000;

export async function getAccess(req) {
  const header = req.headers.authorization || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) return { level: 'guest', user: null };
  const token = m[1];
  const hit = cache.get(token);
  if (hit && hit.until > Date.now()) return { level: levelFor(hit.user), user: hit.user };
  let user = null;
  try {
    // проверка не должна зависать: не ответил Firebase за 4 с — считаем гостем (расчёт всё равно выполнится)
    user = await Promise.race([verifyFirebaseToken(req), new Promise(r => setTimeout(() => r(null), 4000))]);
  } catch (e) { user = null; }
  if (!user) return { level: 'guest', user: null };            // недействительный токен = гость
  if (cache.size > 500) cache.clear();
  cache.set(token, { user, until: Date.now() + TTL_MS });
  return { level: levelFor(user), user };
}

function levelFor(user) {
  // TODO(подписка): если у пользователя активна подписка → 'subscriber', иначе 'registered'
  return 'registered';
}

export const canSeeNumbers = (level) => FULL_ACCESS_LEVELS.includes(level);

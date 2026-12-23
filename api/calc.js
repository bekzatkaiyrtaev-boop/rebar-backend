// api/calc.js
// ЕДИНАЯ серверная функция для всех расчётов (на бесплатном тарифе Vercel — не более 12 функций,
// поэтому каждый новый калькулятор — это модуль api/_calc-<имя>.js, а не отдельный файл-функция).
// Выбор расчёта: ?calc=<имя>. Прежние адреса /api/calc-<имя> работают через rewrites в vercel.json.
// Добавить калькулятор: создать api/_calc-<имя>.js (default export handler), дописать в CALCS и в vercel.json.
import vremennye from './_calc-vremennye.js';
import lentochny from './_calc-lentochny.js';
import fundamentKolonna from './_calc-fundament-kolonna.js';
import raschetKolonny from './_calc-raschet-kolonny.js';
import { applyCors } from './_cors.js';

const CALCS = {
  'vremennye': vremennye,
  'lentochny': lentochny,
  'fundament-kolonna': fundamentKolonna,
  'raschet-kolonny': raschetKolonny,
};

export default async function handler(req, res) {
  let name = req.query && req.query.calc;
  if (!name) { try { name = new URL(req.url, 'http://x').searchParams.get('calc'); } catch (e) {} }
  if (name === 'prodavlivanie-perekrytie') { try { return (await import('./_calc-prodavlivanie-perekrytie.js')).default(req, res); } catch (e) { applyCors(req, res); return res.status(500).json({ error: 'LOAD', msg: String(e && e.stack || e).slice(0, 800) }); } }
  const h = CALCS[String(name || '')];
  if (!h) { applyCors(req, res); return res.status(404).json({ error: 'Unknown calculator' }); }
  return h(req, res);
}

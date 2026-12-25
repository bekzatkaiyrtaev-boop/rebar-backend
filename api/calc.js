// api/calc.js
// ЕДИНАЯ серверная функция для всех расчётов (на бесплатном тарифе Vercel — не более 12 функций,
// поэтому каждый новый калькулятор — это модуль api/_calc-<имя>.js, а не отдельный файл-функция).
// Выбор расчёта: ?calc=<имя>. Прежние адреса /api/calc-<имя> работают через rewrites в vercel.json.
// Добавить калькулятор: создать api/_calc-<имя>.js (default export handler), дописать в CALCS и в vercel.json.
import vremennye from './_calc-vremennye.js';
import lentochny from './_calc-lentochny.js';
import fundamentKolonna from './_calc-fundament-kolonna.js';
import raschetKolonny from './_calc-raschet-kolonny.js';
import prodavPerekrytie from './_calc-prodavlivanie-perekrytie.js';
import prodavFundament from './_calc-prodavlivanie-fundament.js';
import svai from './_calc-svai.js';
import peregorodka from './_calc-peregorodka.js';
import { makeHandler as makePeremychka } from './_calc-peremychki.js';
import { makeHandler as makePage } from './_calc-pages.js';
import { applyCors } from './_cors.js';

const CALCS = {
  'vremennye': vremennye,
  'lentochny': lentochny,
  'fundament-kolonna': fundamentKolonna,
  'raschet-kolonny': raschetKolonny,
  'prodavlivanie-perekrytie': prodavPerekrytie,
  'prodavlivanie-fundament': prodavFundament,
  'svai': svai,
  'peregorodka': peregorodka,
  'peremychka-ugolok': makePeremychka('ugolok'),
  'peremychka-2ugolka': makePeremychka('2ugolka'),
  'peremychka-arochnaya': makePeremychka('arochnaya'),
  'sneg-krovlya': makePage('sneg-krovlya'),
  'veter-steny': makePage('veter-steny'),
  'veter-shchit': makePage('veter-shchit'),
  'veter-krovlya': makePage('veter-krovlya'),
  'stena-kladka-sp': makePage('stena-kladka-sp'),
  'stolb-kladka-sp': makePage('stolb-kladka-sp'),
  'stolb-kladka-vnecentr': makePage('stolb-kladka-vnecentr'),
  'prostenok-kladka': makePage('prostenok-kladka'),
  'mestnoe-smyatie-sp': makePage('mestnoe-smyatie-sp'),
  'mestnaya-prochnost-kladki': makePage('mestnaya-prochnost-kladki'),
};

export default async function handler(req, res) {
  let name = req.query && req.query.calc;
  if (!name) { try { name = new URL(req.url, 'http://x').searchParams.get('calc'); } catch (e) {} }
  const h = CALCS[String(name || '')];
  if (!h) { applyCors(req, res); return res.status(404).json({ error: 'Unknown calculator' }); }
  return h(req, res);
}

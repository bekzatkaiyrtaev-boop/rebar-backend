// Гость: расчёт не выполняется, ответ не зависит от исходных данных; записка гостю не отдаётся; чужой Origin — 403.
// Запуск: node tests/page-masking.mjs [<страница> ...]
import { makeHandler } from '../api/_calc-pages.js';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit') ? new Response('{}', { status: 400 }) : realFetch(url, opts);
let bad = 0;
const chk = (c, m) => { if (!c) { bad++; console.log('ОШИБКА:', m); } };
const city = { name: 'Астана', snow_g_kpa: '1,5', wind_speed: '30' };
for (const page of (process.argv.length > 2 ? process.argv.slice(2) : ['sneg-krovlya', 'veter-steny', 'veter-shchit', 'veter-krovlya', 'stena-kladka-sp', 'stolb-kladka-sp', 'stolb-kladka-vnecentr', 'prostenok-kladka'])) {
  const handler = makeHandler(page);
  const { bootPage } = await import(`../api/_page-${page}-core.js`);
  const def = bootPage().api.collect();
  const call = async (body, origin = 'https://www.psdpro.kz', auth = '') => {
    let status = 0, out = null;
    const res = { setHeader() {}, json(b) { out = b; }, end() {} }; res.status = function (c) { status = c; return this; };
    await handler({ method: 'POST', headers: { origin, authorization: auth, 'x-forwarded-for': '5.5.5.' + Math.floor(Math.random() * 250) }, body, query: {} }, res);
    return { status: status || 200, out };
  };
  const a = await call({ state: def, city, report: false });
  const b = await call({ state: { ...def, terrain: 'x' }, city: { ...city, snow_g_kpa: '3,5', wind_speed: '40' }, report: false });
  chk(a.status === 200 && JSON.stringify(a.out) === JSON.stringify(b.out), page + ': ответ гостя зависит от данных');
  chk(a.out.masked === true && !a.out.patches && !a.out.report && !a.out.extras, page + ': гостю отданы результаты');
  const r = await call({ state: def, city, report: true });
  chk(r.status === 200 && r.out.masked === true && !r.out.report && !r.out.patches, page + ': записка гостю: ' + r.status);
  const f = await call({ state: def, city }, 'https://evil.example');
  chk(f.status === 403, page + ': чужой Origin: ' + f.status);
  const bt = await call({ state: def, city }, 'https://www.psdpro.kz', 'Bearer wrong');
  chk(bt.out && bt.out.masked === true, page + ': неверный токен должен давать гостя');
}
console.log(bad ? 'есть утечки' : 'гость: результатов нет; записка не отдаётся; чужой Origin 403');
process.exit(bad ? 1 : 0);

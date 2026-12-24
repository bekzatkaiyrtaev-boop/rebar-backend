// Гость: расчёт не выполняется, ответ не зависит от исходных данных; записка гостю не отдаётся; чужой Origin — 403.
// Запуск: node tests/peremychki-masking.mjs [<ugolok|2ugolka|arochnaya> ...]
import { makeHandler } from '../api/_calc-peremychki.js';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit') ? new Response('{}', { status: 400 }) : realFetch(url, opts);
let bad = 0;
const chk = (c, m) => { if (!c) { bad++; console.log('ОШИБКА:', m); } };
for (const page of (process.argv.length > 2 ? process.argv.slice(2) : ['ugolok', '2ugolka'])) {
  const handler = makeHandler(page);
  const { bootPeremychka } = await import(`../api/_peremychka-${page}-core.js`);
  const def = bootPeremychka().api.collect();
  const call = async (body, origin = 'https://www.psdpro.kz', auth = '') => {
    let status = 0, out = null;
    const res = { setHeader() {}, json(b) { out = b; }, end() {} }; res.status = function (c) { status = c; return this; };
    await handler({ method: 'POST', headers: { origin, authorization: auth, 'x-forwarded-for': '4.4.4.' + Math.floor(Math.random() * 250) }, body, query: {} }, res);
    return { status: status || 200, out };
  };
  const a = await call({ state: { ...def, Lpr: '1000' }, report: false });
  const b = await call({ state: { ...def, Lpr: '2400', steel: '355' }, report: false });
  chk(a.status === 200 && JSON.stringify(a.out) === JSON.stringify(b.out), page + ': ответ гостя зависит от данных');
  chk(a.out.masked === true && !a.out.regions && !a.out.report, page + ': гостю отданы результаты');
  const r = await call({ state: def, report: true });
  chk(r.status === 200 && r.out.masked === true && !r.out.report && !r.out.regions, page + ': записка гостю: ' + r.status);
  const f = await call({ state: def }, 'https://evil.example');
  chk(f.status === 403, page + ': чужой Origin: ' + f.status);
  const bt = await call({ state: def }, 'https://www.psdpro.kz', 'Bearer wrong');
  chk(bt.out && bt.out.masked === true, page + ': неверный токен должен давать гостя');
}
console.log(bad ? 'есть утечки' : 'гость: результатов нет; записка не отдаётся; чужой Origin 403');
process.exit(bad ? 1 : 0);

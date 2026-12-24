// Гость: расчёт не выполняется, ответ не зависит от исходных данных; записка гостю — 403; чужой Origin — 403.
// Запуск: node tests/svai-masking.mjs
import { bootSvai } from '../api/_svai-core.js';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit') ? new Response('{}', { status: 400 }) : realFetch(url, opts);
const { default: handler } = await import('../api/_calc-svai.js');
const def = bootSvai().api.collect();
async function call(body, origin = 'https://www.psdpro.kz', auth = '') {
  let status = 0, out = null;
  const res = { setHeader() {}, json(b) { out = b; }, end() {} }; res.status = function (c) { status = c; return this; };
  await handler({ method: 'POST', headers: { origin, authorization: auth, 'x-forwarded-for': '3.3.3.' + Math.floor(Math.random() * 250) }, body, query: {} }, res);
  return { status: status || 200, out };
}
let bad = 0;
const chk = (c, m) => { if (!c) { bad++; console.log('ОШИБКА:', m); } };
const a = await call({ state: { ...def, inN: '10', inLen: '8' }, report: false });
const b = await call({ state: { ...def, inN: '99', inLen: '20', inB: '450' }, report: false });
chk(a.status === 200 && JSON.stringify(a.out) === JSON.stringify(b.out), 'ответ гостя зависит от данных');
chk(a.out.masked === true && !a.out.regions && !a.out.report && !a.out.tips, 'гостю отданы результаты');
const r = await call({ state: def, report: true });
chk(r.status === 200 && r.out.masked === true && !r.out.report && !r.out.regions, 'записка гостю: ' + r.status);
const f = await call({ state: def }, 'https://evil.example');
chk(f.status === 403, 'чужой Origin: ' + f.status);
const bt = await call({ state: def }, 'https://www.psdpro.kz', 'Bearer wrong');
chk(bt.out && bt.out.masked === true, 'неверный токен должен давать гостя');
console.log(bad ? 'есть утечки' : 'гость: результатов нет; записка не отдаётся; чужой Origin 403');
process.exit(bad ? 1 : 0);

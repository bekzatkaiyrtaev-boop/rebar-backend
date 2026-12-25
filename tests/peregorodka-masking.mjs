// Гость не получает результатов «Перегородки»: ответ не зависит от данных, нет чисел, таблицы точек и записки;
// чужой Origin — 403; неверный токен = гость; вошедший («TEST», как в tools/local-calc-server.mjs) получает результат.
// Запуск: node tests/peregorodka-masking.mjs
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { default: handler } = await import('../api/_calc-peregorodka.js');
let bad = 0;
const chk = (c, m) => { if (!c) { bad++; console.log('ОШИБКА:', m); } };
const call = async (body, origin = 'https://www.psdpro.kz', auth = '') => {
  let status = 0, out = null;
  const res = { setHeader() {}, json(b) { out = b; }, end() {} }; res.status = function (c) { status = c; return this; };
  await handler({ method: 'POST', headers: { origin, authorization: auth, 'x-forwarded-for': '7.7.7.' + Math.floor(Math.random() * 250) }, body, query: {} }, res);
  return { status: status || 200, out };
};
const ru1 = { method: 'ru', report: true, state: { h: 120, H: 3000, l: 4000, mortar: 50, brick: 50, fixed: 1, reinf: 0, open: 0 } };
const ru2 = { method: 'ru', report: true, state: { h: 250, H: 5000, l: 9000, mortar: 4, brick: 35, fixed: 0, reinf: 1, open: 1 } };
const en1 = { method: 'en', report: true, state: { t: 120, H: 3000, L: 4000, scheme: 'f1' } };
const en2 = { method: 'en', report: true, state: { t: 90, H: 5000, L: 9000, scheme: 'f3' } };
for (const [a, b] of [[ru1, ru2], [en1, en2]]) {
  const x = await call(a), y = await call(b);
  chk(x.status === 200 && JSON.stringify(x.out) === JSON.stringify(y.out), a.method + ': ответ гостя зависит от данных');
  chk(x.out.masked === true && Object.keys(x.out).sort().join() === 'level,masked', a.method + ': гостю отданы лишние поля: ' + Object.keys(x.out));
  const bt = await call(a, 'https://www.psdpro.kz', 'Bearer wrong');
  chk(bt.out && bt.out.masked === true, a.method + ': неверный токен должен давать гостя');
  const f = await call(a, 'https://evil.example');
  chk(f.status === 403, a.method + ': чужой Origin: ' + f.status);
  const u = await call(a, 'https://www.psdpro.kz', 'Bearer TEST');
  chk(u.out && u.out.masked === false && u.out.verdict && u.out.report && /ПРОХОДИТ|НЕ ПРОХОДИТ/.test(u.out.verdict), a.method + ': вошедший не получил результат');
}
const g = await call({ method: 'ru', state: ru1.state });
chk(g.status === 200 && g.out.masked === true, 'гость без report');
console.log(bad ? 'есть утечки' : 'гость: результатов, таблицы и записки нет; чужой Origin 403; вошедший получает результат');
process.exit(bad ? 1 : 0);

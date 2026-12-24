// tools/local-calc-server.mjs — локальный сервер для проверки серверных расчётов в браузере (без деплоя на Vercel).
// Запуск: node tools/local-calc-server.mjs   → слушает http://localhost:8766/calc-<имя> (то же, что /api/calc-<имя> на проде).
// Проверка входа подменена: токен «TEST» = вошедший пользователь, любой другой/без токена = гость (только для локальной проверки).
// Как пользоваться: открыть страницу (python -m http.server 8765 в папке psdpro), в консоли страницы подменить fetch,
// чтобы запросы к CALC_API шли на localhost:8766, и выставить window.PSDPRO.getIdToken = () => Promise.resolve('TEST').
import http from 'http';
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => String(url).includes('identitytoolkit')
  ? (JSON.parse(opts.body).idToken === 'TEST' ? new Response(JSON.stringify({ users: [{ email: 't@example.com' }] }), { status: 200 }) : new Response('{}', { status: 400 }))
  : realFetch(url, opts);
const { default: router } = await import(new URL('../api/calc.js', import.meta.url));
http.createServer((req, res) => {
  let data = ''; req.on('data', c => data += c); req.on('end', async () => {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.statusCode = 200; return res.end(); }
    if (/sheet-data/.test(req.url)) { const fs = await import('fs'); res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ records: JSON.parse(fs.readFileSync(new URL('../tests/fixtures/climat_kz.json', import.meta.url), 'utf8')) })); }   // справочник городов для проверки страниц снега и ветра
    const m = req.url.match(/\/calc-([a-z0-9-]+)/); req.query = { calc: m ? m[1] : '' }; req.body = data ? JSON.parse(data) : {};
    const r = { setHeader: (k, v) => res.setHeader(k, v), status(c) { res.statusCode = c; return this; }, json(b) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); }, end() { res.end(); } };
    await router(req, r);
  });
}).listen(8766, () => console.log('локальный сервер расчётов: http://localhost:8766/calc-<имя>'));

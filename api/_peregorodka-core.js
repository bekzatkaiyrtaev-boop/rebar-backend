// api/_peregorodka-core.js
// Ядро расчёта «Предельная высота перегородки» (СП 15.13330.2020 п.9.20–9.24 и СП РК EN 1996-1-1, Приложение F).
// Формулы, таблицы β и k, кривые Рис. F.1–F.3 и текст расчётной записки — ТОЛЬКО здесь (сервер);
// страница peregorodka.html получает готовый результат. Чистые функции, без обращений к Vercel/req/res.
// Код перенесён из страницы без изменения расчётной логики (эталон — tests/fixtures/peregorodka.reference.html);
// единственное отличие — дата и номер записки, картинка схемы и QR подставляются страницей (токены %%DATE%%, %%REPORT_ID%%, %%PIC%%).

/* ══════ Метод 2: СП РК EN 1996-1-1, Приложение F ══════ */
// Каждая кривая — массив точек [l/t, h/t], упорядоченных по возрастанию l/t.
// На вертикальных участках (скачок) намеренно оставлены обе точки — интерполяция между ними даёт консервативный переход.
const CURVES = {
  F1: { label: 'Рисунок F.1 — закрепление по 4 сторонам', points: [[0,80],[30,80],[30,70],[40,50],[120,30],[999,30]] },
  F2: { label: 'Рисунок F.2 — 3 стороны опирания, одна сторона свободна', points: [[0,70],[20,70],[60,30],[120,30],[999,30]] },
  F3: { label: 'Рисунок F.3 — 3 стороны опирания, верх свободен', points: [[0,80],[40,80],[40,60],[55,20],[120,15],[999,15]] }
};

// На вертикальных скачках берём МЕНЬШЕЕ (более консервативное) значение h/t.
function maxHtFromCurve(curveKey, lt) {
  const pts = CURVES[curveKey].points;
  if (lt <= pts[0][0]) return pts[0][1];
  if (lt >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
  const candidates = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [l1, h1] = pts[i];
    const [l2, h2] = pts[i + 1];
    if (lt >= l1 && lt <= l2) {
      if (l1 === l2) candidates.push(Math.min(h1, h2));
      else candidates.push(h1 + (h2 - h1) * ((lt - l1) / (l2 - l1)));
    }
  }
  return Math.min(...candidates);
}

const SCHEMES = [
  { id: 'top-only', title: 'Закреплена только сверху', ref: 'п.2 Прил. F — h ≤ 30t', needsLength: false },
  { id: 'f1', title: 'Закреплена сверху и по бокам', ref: 'Рис. F.1', needsLength: true, curve: 'F1' },
  { id: 'f2', title: 'Закреплена сверху и по одному боку', ref: 'Рис. F.2', needsLength: true, curve: 'F2' },
  { id: 'f3', title: 'Закреплена только по бокам', ref: 'Рис. F.3', needsLength: true, curve: 'F3' }
];

// Таблица опорных точек графика выбранной схемы (раздел «Опорные точки графиков»)
export function pointsTableHtml(schemeId) {
  const scheme = SCHEMES.find(s => s.id === schemeId) || SCHEMES[0];
  if (!scheme.needsLength) return `<tr><th>Правило</th></tr><tr><td>Закрепление только по верху: <b>h ≤ 30·t</b> независимо от l (п.2 Приложения F)</td></tr>`;
  const rows = CURVES[scheme.curve].points
    .filter((p, i, arr) => i === 0 || p[0] !== arr[i - 1][0] || p[1] !== arr[i - 1][1])
    .filter(p => p[0] < 999);
  let html = `<tr><th>l/t</th>${rows.map(p => `<th>${p[0]}</th>`).join('')}</tr>`;
  html += `<tr><td class="label">h/t</td>${rows.map(p => `<td>${p[1]}</td>`).join('')}</tr>`;
  return html;
}

/* ══════ Метод 1: СП 15.13330.2020 (РФ), п.9.20–9.24 ══════ */
// Таблица 9.3 — предельные β = H/h по марке раствора и группе кладки (индексы группы 0..3 = I..IV).
// Таблица 9.4 — поправочные коэффициенты k для стен и перегородок.
const RU_BETA = {
  50: [25, 22, null, null],
  25: [22, 20, 17, null],
  10: [20, 17, 15, 14],
  4:  [null, 15, 14, 13]
};
const RU_GROUP_LABEL = ['I', 'II', 'III', 'IV'];

// Группа кладки по табл. 9.1, строки 1–2 (сплошная кладка из кирпича или камней)
function ruMasonryGroup(brick, mortar) {
  const weakMortar = mortar < 10;
  if (brick >= 50) return weakMortar ? 1 : 0;
  return weakMortar ? 2 : 1;
}

// k по толщине для перегородок, не несущих нагрузки от перекрытий (табл. 9.4, п.1 и прим. 2)
function ruThicknessK(h_mm) {
  const cm = h_mm / 10;
  if (cm >= 25) return 1.2;
  if (cm <= 10) return 1.8;
  return 1.8 - (cm - 10) / 15 * 0.6;
}

export function validateRu(h, H, l) {
  const errors = [];
  const check = (v, min, max, label) => {
    if (!isFinite(v) || v < min || v > max) errors.push(`${label}: от ${min} до ${max} мм`);
  };
  check(h, 50, 640, 'Толщина h');
  check(H, 1000, 12000, 'Высота этажа H');
  check(l, 300, 60000, 'Свободная длина l');
  return errors;
}

/* ══════ Входные данные из запроса ══════ */
const num = (v) => parseFloat(String(v == null ? '' : v).slice(0, 24));
const flag = (v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
export function sanitizeRu(src) {
  const s = src && typeof src === 'object' ? src : {};
  const mortar = [4, 10, 25, 50].includes(parseInt(s.mortar, 10)) ? parseInt(s.mortar, 10) : 50;
  const brick = parseInt(s.brick, 10) >= 50 ? 50 : 35;
  return { h: num(s.h), H: num(s.H), l: num(s.l), mortar, brick, fixed: flag(s.fixed), reinf: flag(s.reinf), open: flag(s.open) };
}
export function sanitizeEn(src) {
  const s = src && typeof src === 'object' ? src : {};
  const scheme = SCHEMES.some(x => x.id === s.scheme) ? s.scheme : 'top-only';
  return { t: num(s.t), H: num(s.H), L: num(s.L), scheme };
}

/* ══════ Расчёт по СП 15.13330 ══════ */
export function computeRu(src, opts = {}) {
  const { h, H, l, mortar, brick } = sanitizeRu(src);
  const st = sanitizeRu(src);
  const errors = validateRu(h, H, l);
  if (errors.length) return { cls: 'result-box fail', verdict: 'Проверьте исходные данные', detail: errors.join('<br>'), ok: false, valid: false, errors };

  const group = ruMasonryGroup(brick, mortar);
  const beta0 = RU_BETA[mortar][group];

  const kT = ruThicknessK(h);
  const kOpen = st.open ? 0.9 : 1;
  const ratioLH = l / H;
  const kLen = ratioLH > 3.5 ? 0.8 : (ratioLH > 2.5 ? 0.9 : 1);
  let betaLim = beta0 * kT * kOpen * kLen;
  if (st.reinf) betaLim *= 1.2;
  if (!st.fixed) betaLim *= 0.7;

  const kParts = [`${kT.toFixed(2)} (h = ${h} мм)`];
  if (kOpen !== 1) kParts.push('0.9 (проёмы)');
  if (kLen !== 1) kParts.push(`${kLen.toFixed(1)} (l/H = ${ratioLH.toFixed(2)})`);
  let mods = '';
  if (st.reinf) mods += ' × 1.2 (армирование)';
  if (!st.fixed) mods += ' × 0.7 (не закреплена сверху)';

  const lines = [
    `β = ${beta0} (табл. 9.3, раствор ${mortar === 50 ? '50+' : mortar}, группа ${RU_GROUP_LABEL[group]} по табл. 9.1)`,
    `k = ${kParts.join(' × ')}${mods}`,
    `β<sub>пред</sub> = ${betaLim.toFixed(1)} → H<sub>пред</sub> = ${(betaLim * h / 1000).toFixed(2)} м`
  ];

  const checks = [];
  let ok;
  if (l <= betaLim * h) {
    ok = true;
    lines.push(`l = ${l} мм ≤ kβh = ${Math.round(betaLim * h)} мм — высота не ограничивается, определяется расчётом на прочность (п.9.23)`);
    checks.push({ name: '', ref: 'п.9.23', ok: true, type: 'short' });
  } else {
    const htActual = H / h;
    ok = htActual <= betaLim;
    lines.unshift(`H/h = ${htActual.toFixed(1)} <b>${ok ? '≤' : '>'}</b> β<sub>пред</sub> = ${betaLim.toFixed(1)}`);
    checks.push({ name: '', ref: 'п.9.20, 9.21', ok, type: 'ht' });
    if (l >= H && l <= 2 * H) {
      const ok912 = H + l <= 3 * betaLim * h;
      lines.push(`H + l = ${H + l} мм ${ok912 ? '≤' : '>'} 3kβh = ${Math.round(3 * betaLim * h)} мм (ф. 9.12)`);
      checks.push({ name: '', ref: 'формула 9.12', ok: ok912, type: 'f912' });
      ok = ok && ok912;
    }
    if (H > l) {
      const ltActual = l / h;
      const okNote = ltActual <= 1.2 * betaLim;
      lines.push(`l/h = ${ltActual.toFixed(1)} ${okNote ? '≤' : '>'} 1.2β =${(1.2 * betaLim).toFixed(1)} (прим. к п.9.21)`);
      checks.push({ name: '', ref: 'примечание к п.9.21', ok: okNote, type: 'lh' });
      ok = ok && okNote;
    }
  }
  const out = { cls: 'result-box ' + (ok ? 'pass' : 'fail'), verdict: ok ? 'ПРОХОДИТ' : 'НЕ ПРОХОДИТ', detail: lines.join('<br>'), ok, valid: true };
  if (opts.report) {
    out.report = buildRuReport({
      h, H, l, mortar, brick, group, beta0, kT, kOpen, kLen, ratioLH, betaLim, ok, checks,
      fixed: !!st.fixed, reinf: !!st.reinf, open: !!st.open
    });
  }
  return out;
}

/* ══════ Расчёт по СП РК EN 1996-1-1, Приложение F ══════ */
export function computeEn(src, opts = {}) {
  const { t, H, L, scheme: schemeId } = sanitizeEn(src);
  const scheme = SCHEMES.find(s => s.id === schemeId);
  const tWarn = (t && t < 100) ? '⚠ Приложение F применимо для t ≥ 100 мм' : '';
  const pointsHtml = pointsTableHtml(schemeId);

  if (!t || !H || (scheme.needsLength && !L)) {
    return { cls: 'result-box', verdict: '—', detail: 'Заполните параметры', warn: '', tWarn, ok: false, valid: false, pointsHtml };
  }

  const htActual = H / t;
  let htMax, ltActual = null;
  if (!scheme.needsLength) {
    htMax = 30;
  } else {
    ltActual = L / t;
    htMax = maxHtFromCurve(scheme.curve, ltActual);
  }
  const ok = htActual <= htMax;

  let detailHtml = `h/t = ${htActual.toFixed(1)} <b>${ok ? '≤' : '>'}</b> h/t<sub>доп</sub> = ${htMax.toFixed(1)}`;
  if (ltActual !== null) detailHtml += `<br>l/t = ${ltActual.toFixed(1)}`;

  const out = {
    cls: 'result-box ' + (ok ? 'pass' : 'fail'),
    verdict: ok ? 'ПРОХОДИТ' : 'НЕ ПРОХОДИТ',
    detail: detailHtml,
    warn: t < 100 ? 'Толщина менее 100 мм — Приложение F формально неприменимо, результат справочный.' : '',
    tWarn, ok, valid: true, pointsHtml
  };
  if (opts.report) out.report = buildEnReport({ t, H, L, scheme, htActual, htMax, ltActual, ok });
  return out;
}

/* ══════ Расчётная записка ══════ */
const fmtRu = (v, d) => v.toFixed(d).replace('.', ',');
// до maxD знаков без хвостовых нулей: 1,72 / 1,724 / 1,8
const fmtN = (v, maxD = 3) => String(parseFloat(v.toFixed(maxD))).replace('.', ',');
const sub = s => `<sub>${s}</sub>`;
const REPORT_URL = 'https://www.psdpro.kz/peregorodka.html';
const reportRow = (k, v, ref) => `<tr><td>${k}${ref ? `<span class="ref">${ref}</span>` : ''}</td><td>${v}</td></tr>`;
const reportStep = (title, ref, formula, note) => `
    <div class="pr-step">
      <div class="pr-step-title">${title}${ref ? `<span class="ref">${ref}</span>` : ''}</div>
      <div class="pr-formula">${formula}</div>
      ${note ? `<div class="pr-step-note">${note}</div>` : ''}
    </div>`;
const reportCheckRow = c => `
    <div class="check-row">
      <span class="cname">${c.name}${c.formula ? `<div class="pr-formula">${c.formula}</div>` : ''}<span class="ref">${c.ref}</span></span>
      <span class="cval ${c.ok ? 'ok' : 'fail'}">${c.ok ? 'ВЫПОЛНЕНО' : 'НЕ ВЫПОЛНЕНО'}</span>
    </div>`;
// дата и номер записки — подставляет страница (время пользователя)
function reportHead(normRef) {
  return `
    <div class="pr-head">
      <div class="pr-kicker">PSD PRO · Расчётная записка</div>
      <h1>Проверка устойчивости перегородки</h1>
      <div class="meta">
        <div class="ref">${normRef}</div>
        <div class="date">Дата формирования / № записки<br><strong>%%DATE%%</strong><br>%%REPORT_ID%%</div>
      </div>
    </div>`;
}
function reportSummary(ok, concl) {
  return `
      <div class="pr-summary ${ok ? 'ok' : 'fail'}">
        <div class="elhead">Итог проверки</div>
        <div class="verdict">${ok ? 'УСТОЙЧИВОСТЬ ОБЕСПЕЧЕНА' : 'УСТОЙЧИВОСТЬ НЕ ОБЕСПЕЧЕНА'}</div>
        <div class="pr-concl">${concl}</div>
      </div>`;
}
function reportQrSection(n) {
  return `
    <div class="pr-sec pr-verify-inline"><h2>${n}. Повторное открытие расчёта</h2>
      <div class="pr-qrrow"><div class="pr-qr"><canvas id="reportQrCanvas"></canvas></div>
      <div class="pr-qrdesc"><strong>Калькулятор PSD PRO</strong><br>Сканируйте QR-код, чтобы открыть страницу проверки устойчивости перегородки (${REPORT_URL.replace('https://', '')}).</div></div>
    </div>`;
}

function buildRuReport(r) {
  const row = reportRow;
  const yn = b => b ? 'да' : 'нет';

  const inputs = [
    row('Свободная длина перегородки <i>l</i>', `${r.l} мм`),
    row('Высота этажа <i>H</i>', `${r.H} мм`),
    row('Толщина перегородки <i>h</i>', `${r.h} мм`),
    row('Марка раствора', r.mortar === 50 ? 'М50 и выше' : `М${r.mortar}`),
    row('Марка кирпича (камня)', r.brick >= 50 ? 'М50 и выше' : 'М35 или М25'),
    row('Закрепление в верхнем сечении', yn(r.fixed)),
    row('Конструктивное армирование (μ ≥ 0,05%)', yn(r.reinf)),
    row('Проёмы в перегородке', yn(r.open))
  ].join('');

  const mortarTxt = r.mortar === 50 ? 'М50 и выше' : `М${r.mortar}`;
  const brickTxt = r.brick >= 50 ? 'М50 и выше' : 'М35 или М25';
  const hCm = r.h / 10;
  const k4 = r.reinf ? 1.2 : 1, k5 = r.fixed ? 1 : 0.7;
  const bL = fmtN(r.betaLim, 2);
  const kbh = r.betaLim * r.h;
  const bPred = `<i>β</i>${sub('пред')}`;

  let k1Formula, k1Note = '';
  if (hCm <= 10) { k1Formula = `<i>k</i>${sub(1)} = 1,8`; k1Note = `h = ${fmtN(hCm, 1)} см ≤ 10 см`; }
  else if (hCm >= 25) { k1Formula = `<i>k</i>${sub(1)} = 1,2`; k1Note = `h = ${fmtN(hCm, 1)} см ≥ 25 см`; }
  else k1Formula = `<i>k</i>${sub(1)} = 1,8 − (<i>h</i> − 10) / (25 − 10) · (1,8 − 1,2) = 1,8 − (${fmtN(hCm, 1)} − 10) / 15 · 0,6 = <b>${fmtN(r.kT)}</b>`;
  const k3Note = r.ratioLH > 3.5 ? 'l &gt; 3,5H' : (r.ratioLH > 2.5 ? '2,5H &lt; l ≤ 3,5H' : 'l ≤ 2,5H — снижение не требуется');

  const steps = [
    reportStep('Группа кладки', 'табл. 9.1, сплошная кладка',
      `кирпич ${brickTxt}, раствор ${mortarTxt} → группа <b>${RU_GROUP_LABEL[r.group]}</b>`),
    reportStep('Базовое отношение β', 'табл. 9.3',
      `раствор ${mortarTxt}, группа ${RU_GROUP_LABEL[r.group]} → <i>β</i> = <b>${r.beta0}</b>`),
    reportStep('Коэффициент по толщине перегородки', 'табл. 9.4, п.1 и прим. 2 — интерполяция', k1Formula, k1Note),
    reportStep('Коэффициент на проёмы', 'табл. 9.4',
      `<i>k</i>${sub(2)} = <b>${fmtRu(r.kOpen, 1)}</b>`, r.open ? 'перегородка с проёмами' : 'проёмов нет'),
    reportStep('Коэффициент на свободную длину', 'табл. 9.4',
      `<i>l</i> / <i>H</i> = ${r.l} / ${r.H} = ${fmtN(r.ratioLH, 2)} → <i>k</i>${sub(3)} = <b>${fmtRu(r.kLen, 1)}</b>`, k3Note),
    reportStep('Конструктивное армирование', 'п.9.23',
      `<i>k</i>${sub(4)} = <b>${fmtRu(k4, 1)}</b>`, r.reinf ? 'армирование в горизонтальных швах при μ ≥ 0,05%' : 'армирование отсутствует'),
    reportStep('Закрепление в верхнем сечении', 'п.9.24',
      `<i>k</i>${sub(5)} = <b>${fmtRu(k5, 1)}</b>`, r.fixed ? 'перегородка закреплена сверху' : 'перегородка не закреплена сверху — снижение на 30%'),
    reportStep('Предельное отношение', '',
      `${bPred} = <i>β</i> · <i>k</i>${sub(1)} · <i>k</i>${sub(2)} · <i>k</i>${sub(3)} · <i>k</i>${sub(4)} · <i>k</i>${sub(5)} = ${r.beta0} · ${fmtN(r.kT)} · ${fmtRu(r.kOpen, 1)} · ${fmtRu(r.kLen, 1)} · ${fmtRu(k4, 1)} · ${fmtRu(k5, 1)} = <b>${bL}</b>`),
    reportStep('Предельная высота перегородки', '',
      `<i>H</i>${sub('пред')} = ${bPred} · <i>h</i> = ${bL} · ${r.h} = ${Math.round(kbh)} мм ≈ <b>${fmtRu(kbh / 1000, 2)} м</b>`)
  ].join('');

  const CHECK_TEXT = {
    short: { name: 'Короткая перегородка: при l ≤ kβh высота не ограничивается и определяется расчётом на прочность',
      f: c => `<i>l</i> = ${r.l} мм ${c.ok ? '≤' : '>'} ${bPred} · <i>h</i> = ${bL} · ${r.h} = ${Math.round(kbh)} мм` },
    ht: { name: 'Отношение высоты этажа к толщине перегородки',
      f: c => `<i>H</i> / <i>h</i> = ${r.H} / ${r.h} = ${fmtN(r.H / r.h, 1)} ${c.ok ? '≤' : '>'} ${bPred} = ${bL}` },
    f912: { name: 'Дополнительная проверка при H ≤ l ≤ 2H',
      f: c => `<i>H</i> + <i>l</i> = ${r.H} + ${r.l} = ${r.H + r.l} мм ${c.ok ? '≤' : '>'} 3 · ${bPred} · <i>h</i> = 3 · ${bL} · ${r.h} = ${Math.round(3 * kbh)} мм` },
    lh: { name: 'Ограничение длины при H > l',
      f: c => `<i>l</i> / <i>h</i> = ${r.l} / ${r.h} = ${fmtN(r.l / r.h, 1)} ${c.ok ? '≤' : '>'} 1,2 · ${bPred} = 1,2 · ${bL} = ${fmtN(1.2 * r.betaLim, 2)}` }
  };
  const checkRows = r.checks.map(c => reportCheckRow({ ...c, name: CHECK_TEXT[c.type].name, formula: CHECK_TEXT[c.type].f(c) })).join('');

  const concl = r.ok
    ? `Отношение высоты перегородки к её толщине не превышает предельного по СП 15.13330.2020 (п.9.20–9.24). Устойчивость перегородки толщиной ${r.h} мм при высоте этажа ${r.H} мм и свободной длине ${r.l} мм обеспечена.`
    : `Не выполнено одно или несколько условий п.9.20–9.24 СП 15.13330.2020. Требуется увеличить толщину перегородки, уменьшить её свободную длину (промежуточные закрепления), выполнить армирование или закрепление в верхнем сечении.`;

  return `
    ${reportHead('СП 15.13330.2020 «Каменные и армокаменные конструкции», п.9.20–9.24, табл. 9.1, 9.3, 9.4')}
    <div class="pr-sec">
      <h2>1. Исходные данные</h2>
      <div class="pr-input-row">
        <table class="pr-data-table">${inputs}</table>
        <div class="pr-pic"><img src="%%PIC%%" alt=""></div>
      </div>
    </div>
    <div class="pr-sec">
      <h2>2. Расчёт предельного отношения β</h2>
      ${steps}
    </div>
    <div class="pr-sec">
      <h2>3. Проверки</h2>
      ${reportSummary(r.ok, concl)}
      <div class="pr-checklist">${checkRows}</div>
    </div>
    ${reportQrSection(4)}
    <div class="pr-foot">Проверка выполнена по п.9.20–9.24 СП 15.13330.2020 для перегородок, не несущих нагрузки от перекрытий, из кладки камней правильной формы. Ограничение отношения H/h не заменяет расчёта на прочность. Документ сформирован автоматически калькулятором PSD PRO по введённым данным.</div>`;
}

function buildEnReport(r) {
  const row = reportRow;
  const s = r.scheme;
  const thin = r.t < 100;

  const inputs = [
    row('Схема опирания', s.title, s.ref),
    s.needsLength ? row('Длина стены <i>l</i>', `${r.L} мм`) : '',
    row('Высота в свету <i>h</i>', `${r.H} мм`),
    row('Толщина стены <i>t</i>', `${r.t} мм`)
  ].join('');

  const htDop = `(<i>h</i>/<i>t</i>)<sub>доп</sub>`;
  const hM = fmtN(r.htMax, 1);
  let htDopFormula, htDopNote = '';
  if (!s.needsLength) {
    htDopFormula = `${htDop} = <b>30</b>`;
    htDopNote = 'закрепление только по верху — h ≤ 30t независимо от длины';
  } else {
    // тот же отрезок графика, что выбирает maxHtFromCurve (на скачках — меньшее значение)
    const pts = CURVES[s.curve].points, lt = r.ltActual;
    const ltS = fmtN(lt, 1);
    if (lt <= pts[0][0]) {
      htDopFormula = `при <i>l</i>/<i>t</i> = ${ltS} ≤ ${pts[0][0]}: ${htDop} = <b>${hM}</b>`;
    } else if (lt >= pts[pts.length - 1][0]) {
      htDopFormula = `${htDop} = <b>${hM}</b>`;
    } else {
      let best = null;
      for (let i = 0; i < pts.length - 1; i++) {
        const [l1, h1] = pts[i], [l2, h2] = pts[i + 1];
        if (lt < l1 || lt > l2) continue;
        const v = l1 === l2 ? Math.min(h1, h2) : h1 + (h2 - h1) * (lt - l1) / (l2 - l1);
        if (!best || v < best.v) best = { l1, h1, l2, h2, v };
      }
      if (best.l1 === best.l2 || best.h1 === best.h2) {
        htDopFormula = `${htDop} = <b>${hM}</b>`;
        if (best.l1 === best.l2) htDopNote = `l/t = ${best.l1} — вертикальный участок графика, принято меньшее значение`;
        else htDopNote = `${best.l1} ≤ l/t ≤ ${best.l2} — горизонтальный участок графика`;
      } else {
        htDopFormula = `${htDop} = <i>h</i>${sub(1)} + (<i>h</i>${sub(2)} − <i>h</i>${sub(1)}) · (<i>l</i>/<i>t</i> − <i>l</i>${sub(1)}) / (<i>l</i>${sub(2)} − <i>l</i>${sub(1)}) = ${best.h1} + (${best.h2} − ${best.h1}) · (${ltS} − ${best.l1}) / (${best.l2} − ${best.l1}) = <b>${hM}</b>`;
        htDopNote = `линейная интерполяция между точками графика (l/t; h/t) = (${best.l1}; ${best.h1}) и (${best.l2}; ${best.h2})`;
      }
    }
  }

  const steps = [
    reportStep('Фактическое отношение высоты к толщине', '',
      `<i>h</i> / <i>t</i> = ${r.H} / ${r.t} = <b>${fmtN(r.htActual, 1)}</b>`),
    s.needsLength ? reportStep('Фактическое отношение длины к толщине', '',
      `<i>l</i> / <i>t</i> = ${r.L} / ${r.t} = <b>${fmtN(r.ltActual, 1)}</b>`) : '',
    reportStep('Допустимое отношение высоты к толщине', s.needsLength ? CURVES[s.curve].label : 'п.2 Приложения F', htDopFormula, htDopNote),
    reportStep('Предельная высота перегородки', '',
      `<i>h</i>${sub('пред')} = ${htDop} · <i>t</i> = ${hM} · ${r.t} = ${Math.round(r.htMax * r.t)} мм ≈ <b>${fmtRu(r.htMax * r.t / 1000, 2)} м</b>`)
  ].join('');

  const check = {
    name: 'Отношение высоты к толщине стены',
    formula: `<i>h</i> / <i>t</i> = ${fmtN(r.htActual, 1)} ${r.ok ? '≤' : '>'} ${htDop} = ${hM}`,
    ref: s.needsLength ? `Приложение F, ${s.ref}` : 'Приложение F, п.2',
    ok: r.ok
  };

  let concl = r.ok
    ? `Отношение высоты стены к её толщине не превышает допустимого по Приложению F СП РК EN 1996-1-1. Устойчивость перегородки толщиной ${r.t} мм при высоте ${r.H} мм${s.needsLength ? ` и длине ${r.L} мм` : ''} обеспечена.`
    : `Отношение высоты стены к её толщине превышает допустимое по Приложению F СП РК EN 1996-1-1. Требуется увеличить толщину перегородки, уменьшить её высоту или длину, либо изменить схему опирания (дополнительные закрепления).`;
  if (thin) concl += ' Толщина менее 100 мм — Приложение F формально неприменимо, результат справочный.';

  return `
    ${reportHead('СП РК EN 1996-1-1:2005/2011, Приложение F (НП.3.6)')}
    <div class="pr-sec">
      <h2>1. Исходные данные</h2>
      <div class="pr-input-row">
        <table class="pr-data-table">${inputs}</table>
        <div class="pr-pic"><img src="%%PIC%%" alt=""></div>
      </div>
    </div>
    <div class="pr-sec">
      <h2>2. Расчёт допустимого отношения h/t</h2>
      ${steps}
    </div>
    <div class="pr-sec">
      <h2>3. Проверка</h2>
      ${reportSummary(r.ok, concl)}
      <div class="pr-checklist">${reportCheckRow(check)}</div>
    </div>
    ${reportQrSection(4)}
    <div class="pr-foot">Ограничение по Приложению F действует независимо от несущей способности стены и является дополнительной проверкой устойчивости — оно не заменяет расчёта кладки на прочность. Армирование, марка раствора и проёмы Приложением F не учитываются. Документ сформирован автоматически калькулятором PSD PRO по введённым данным.</div>`;
}

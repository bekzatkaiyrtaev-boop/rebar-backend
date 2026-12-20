// api/_raschet-kolonny-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/raschet-kolonny.reference.html скриптом tools/gen-raschet-kolonny-core.mjs — руками не править.
// Расчёт «Монолитная колонна»: код страницы (расчёт, автоподбор армирования/хомутов, записка) выполняется на сервере
// с подменой DOM и событий.
//   IN   = { fields:{id:value (чекбокс: '1'/'')}, event:{ type:'load'|'input'|'change'|'click', id } }
//   opts = { mask: true для гостя (×××, без шагов с формулами и автоподбора), report: true — вернуть записку }
//   OUT  = { html:{id}, text:{id}, values:{id}, cls:{id:{class:bool}}, className:{id}, props:{'id|prop'}, report, gate }

const INVITE_HTML = '<span style="font-size:13px;">Числа результата, формулы, автоподбор армирования и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\'Результат расчёта\', note:\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\'}); return false;">Войдите</a> — результат появится сразу.</span>';

export function runKolonna(IN, opts = {}) {
  const MASK = !!opts.mask;
  const OUT = { html: {}, text: {}, values: {}, cls: {}, className: {}, props: {}, report: '', gate: '' };
  const fields = IN.fields || {};

  // ── подмена DOM и событий ──
  class Event { constructor(type, init) { this.type = type; this.bubbles = !!(init && init.bubbles); } }
  const els = {}, handlers = {};
  const setCls = (id, c, on) => { (OUT.cls[id] = OUT.cls[id] || {})[c] = !!on; };
  function mk(id) {
    const raw = fields[id];
    const e = {
      id, _v: raw === undefined || raw === null ? '' : String(raw), _chk: raw === '1' || raw === true || raw === 1,
      get value() { return this._v; }, set value(v) { this._v = String(v); OUT.values[id] = this._v; },
      get checked() { return this._chk; }, set checked(v) { this._chk = !!v; },
      set innerHTML(v) { OUT.html[id] = String(v); }, get innerHTML() { return OUT.html[id] || ''; },
      set textContent(v) { OUT.text[id] = String(v); }, get textContent() { return OUT.text[id] || ''; },
      set className(v) { OUT.className[id] = String(v); }, get className() { return OUT.className[id] || ''; },
      set disabled(v) { OUT.props[id + '|disabled'] = !!v; },
      classList: { toggle(c, on) { setCls(id, c, on === undefined ? !(OUT.cls[id] && OUT.cls[id][c]) : on); }, add(c) { setCls(id, c, true); }, remove(c) { setCls(id, c, false); } },
      addEventListener(type, fn) { (handlers[id + '|' + type] = handlers[id + '|' + type] || []).push(fn); },
      dispatchEvent(ev) {
        (handlers[id + '|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e }));
        if (ev.bubbles && id !== 'inputsCard') (handlers['inputsCard|' + ev.type] || []).forEach(fn => fn({ type: ev.type, target: e }));   // поля лежат внутри #inputsCard
      },
      style: {}, click() { this.dispatchEvent(new Event('click')); },
    };
    return e;
  }
  const getEl = id => els[id] || (els[id] = mk(id));
  const document = { getElementById: getEl, body: { classList: { toggle(c, on) { setCls('body', c, on); }, add(c) { setCls('body', c, true); }, remove(c) { setCls('body', c, false); } } } };
  let kolCalc = null;
  const renderMath = () => {};

  // ── код страницы ──
  const CONCRETE = [ // [класс, fck МПа]
  ['C12/15',12],['C16/20',16],['C20/25',20],['C25/30',25],
  ['C30/37',30],['C35/45',35],['C40/50',40],['C45/55',45],['C50/60',50]
];
const STEEL = [ // [класс, fyk МПа]
  ['А400',400],['А500',500]
];
const BAR_DIAMETERS = [12,14,16,18,20,22,25,28,32];
const TIE_DIAMETERS = [6,8,10,12];
const Es = 200000;        // МПа
const GAMMA_C = 1.5, GAMMA_S = 1.15, ALPHA_CC = 0.85;   // Национальное приложение к СП РК EN 1992-1-1, п. 3.1.6(1)
const TS = 9.80665;        // 1 тс = 9,80665 кН — нагрузки вводятся в тоннах, расчёт внутри идёт в кН
const EPS_CU = 0.0035;     // предельная деформация бетона при изгибе, fck≤50
const LAMBDA_BLOCK = 0.8, ETA_BLOCK = 1.0; // упрощённый прямоугольный блок, §3.1.7(3)


  function fmt(v, n){ if(v==null||isNaN(v)) return '—'; return (Math.round(v*Math.pow(10,n))/Math.pow(10,n)).toFixed(n).replace('.', ','); }
function restraintMsg(side, rr){
  if (!rr.maxSpacingOK) return `сторона ${side}: шаг стержней ${fmt(rr.step,0)} мм > 400 мм — добавьте стержни, нужно не менее ${rr.minBars}`;
  if (!rr.minSpacingOK) return `сторона ${side}: шаг стержней ${fmt(rr.step,0)} мм < 50 мм — уберите стержни, допустимо не более ${rr.maxBars}`;
  if (rr.unrestCount>0) return `сторона ${side}: шаг ${fmt(rr.step,0)} мм в норме, доп. ${rr.unrestCount} шпильки/вложенный хомут (см. схему сечения)`;
  return `сторона ${side}: шаг ${fmt(rr.step,0)} мм, доп. закрепление не требуется`;
}
function markInvalid(id, bad){ const el = document.getElementById(id); if(el) el.classList.toggle('invalid', !!bad); }
function readNum(id, label, errors, opts){
  opts = opts || {};
  const min = opts.min !== undefined ? opts.min : -Infinity;
  const minIncl = opts.minIncl !== undefined ? opts.minIncl : true;
  const el = document.getElementById(id);
  const raw = el.value;
  if (raw === '' || raw == null){ errors.push(`«${label}» — не заполнено`); markInvalid(id,true); return null; }
  const v = parseFloat(raw);
  if (isNaN(v)){ errors.push(`«${label}» — введите число`); markInvalid(id,true); return null; }
  if (minIncl ? (v < min) : (v <= min)){
    errors.push(`«${label}» должно быть ${minIncl?'не менее':'больше'} ${min}`); markInvalid(id,true); return null;
  }
  if (opts.max !== undefined && v > opts.max){
    errors.push(`«${label}» не должно превышать ${opts.max}`); markInvalid(id,true); return null;
  }
  markInvalid(id,false);
  return v;
}

  function buildRows(nEdgeBars, nRows, depth, a, cornerArea, interArea){
  const edgeAs = 2*cornerArea + Math.max(0, nEdgeBars-2)*interArea;
  const rows = [
    { y: a,        As: edgeAs },
    { y: depth-a,  As: edgeAs }
  ];
  for (let i = 1; i <= nRows - 2; i++){
    rows.push({ y: a + (depth-2*a) * i / (nRows - 1), As: 2 * interArea });
  }
  return rows.sort((a,b)=>a.y-b.y);
}

/* ══════════════════════════════════════════════════════════════
   Несущая способность сечения MRd(NEd) — деформационная модель.
   Деформации — по плоским сечениям, пивот в крайнем сжатом волокне
   (ε=ε_cu при y=0), бисекция по глубине нейтральной оси c до
   выполнения ΣF=N. Блок напряжений бетона — упрощённый прямоугольный
   (§3.1.7(3)): глубина λ·c, ограничена глубиной сечения; площадь
   стержней внутри блока вычитается из бетона (вытеснение).
   Возвращает MRd в кН·м для заданного N (кН) при текущем армировании.
   ══════════════════════════════════════════════════════════════ */
function solveSectionCapacity(N_kN, width, depth, rows, fcd, fyd){
  const N = N_kN * 1000; // Н
  function sectionAt(c){
    const ablock = Math.min(LAMBDA_BLOCK * c, depth);
    const Fc = ETA_BLOCK * fcd * width * ablock;
    const contributors = [{ F: Fc, y: ablock / 2 }];
    const rowDetails = [];
    rows.forEach(r=>{
      const strain = c > 0 ? EPS_CU * (c - r.y) / c : -EPS_CU;
      let stress = Es * strain;
      stress = Math.max(-fyd, Math.min(fyd, stress));
      const displaced = r.y <= ablock;
      let F = stress * r.As;
      if (displaced) F -= ETA_BLOCK * fcd * r.As; // вытесненный бетон
      contributors.push({ F, y: r.y });
      rowDetails.push({ y:r.y, As:r.As, strain, stress, F, displaced });
    });
    const total = contributors.reduce((s,x)=>s+x.F,0);
    const M = contributors.reduce((s,x)=>s + x.F * (depth/2 - x.y), 0);
    return { total, M, ablock, Fc, rowDetails };
  }
  let lo = 1e-3, hi = depth * 50;
  const flo = sectionAt(lo).total - N;
  const fhi = sectionAt(hi).total - N;
  if ((flo > 0 && fhi > 0) || (flo < 0 && fhi < 0)){
    return { feasible:false, MRd:0 };
  }
  let c = (lo+hi)/2;
  for (let it = 0; it < 60; it++){
    c = (lo+hi)/2;
    const f = sectionAt(c).total - N;
    if (Math.abs(f) < 1) break;
    if (f < 0) lo = c; else hi = c;
  }
  const res = sectionAt(c);
  return { feasible:true, MRd: Math.abs(res.M) / 1e6, c, N, ablock: res.ablock, Fc: res.Fc,
           rowDetails: res.rowDetails, sumF: res.total, sumM: res.M };
}

/* ══════════════════════════════════════════════════════════════
   Диаграмма взаимодействия N–M для одного направления изгиба —
   огибающая MRd(N) по тому же solveSectionCapacity при текущем
   армировании, плюс рабочая точка (NEd, MEd) расчёта.
   ══════════════════════════════════════════════════════════════ */
function buildInteractionDiagram(width, depth, rows, fcd, fyd, Ac, As, NEdVal, MEdVal, insideOK, dimLabel){
  const NRd0 = Ac*fcd + As*fyd;   // Н, чисто сжатая несущая способность
  const NminN = -As*fyd;          // Н, чисто растянутая (все стержни текут)
  const steps_n = 24;
  const pts = [];
  for (let i=0;i<=steps_n;i++){
    const Nn = NminN + (NRd0-NminN)*i/steps_n;
    const cap = solveSectionCapacity(Nn/1000, width, depth, rows, fcd, fyd);
    if (cap.feasible) pts.push({ N: Nn/1000, M: cap.MRd });
  }
  if (pts.length < 2) return '';
  const maxM = Math.max(...pts.map(p=>p.M), MEdVal) * 1.15;
  const maxN = NRd0/1000, minN = NminN/1000;
  const W=320,H=260,padL=46,padR=14,padT=10,padB=30;
  const xs = m => padL + (m/maxM)*(W-padL-padR);
  const ys = n => padT + (1-(n-minN)/(maxN-minN))*(H-padT-padB);
  const pathD = pts.map((p,i)=>`${i===0?'M':'L'}${xs(p.M).toFixed(1)},${ys(p.N).toFixed(1)}`).join(' ');
  const wx = xs(MEdVal), wy = ys(NEdVal);
  const markerColor = insideOK ? 'var(--green)' : 'var(--red)';
  const axisY0 = ys(0);
  return `<p>Диаграмма взаимодействия N–M (направление «${dimLabel}») — несущая способность M<sub>Rd</sub>(N) при текущем армировании, с рабочей точкой расчёта (N<sub>Ed</sub>, M<sub>Ed,${dimLabel}</sub>):</p>
  <svg viewBox="0 0 ${W} ${H}" width="320" height="260" style="display:block;margin:6px auto;">
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H-padB}" stroke="var(--border)" stroke-width="1"/>
    <line x1="${padL}" y1="${(H-padB).toFixed(1)}" x2="${W-padR}" y2="${(H-padB).toFixed(1)}" stroke="var(--border)" stroke-width="1"/>
    <line x1="${padL}" y1="${axisY0.toFixed(1)}" x2="${W-padR}" y2="${axisY0.toFixed(1)}" stroke="var(--border)" stroke-dasharray="2,2" stroke-width="1"/>
    <path d="${pathD}" fill="none" stroke="var(--accent)" stroke-width="1.6"/>
    <circle cx="${wx.toFixed(1)}" cy="${wy.toFixed(1)}" r="4" fill="${markerColor}"/>
    <text x="${padL}" y="${H-8}" font-size="9" fill="var(--muted)">M, кН·м →</text>
    <text x="6" y="${padT+8}" font-size="9" fill="var(--muted)">N, кН</text>
    <text x="${Math.min(wx+6,W-90).toFixed(1)}" y="${Math.max(wy-6,padT+10).toFixed(1)}" font-size="9" fill="${markerColor}">N=${fmt(NEdVal,0)}, M=${fmt(MEdVal,1)}</text>
  </svg>`;
}

/* ══════════════════════════════════════════════════════════════
   Основной расчёт
   ══════════════════════════════════════════════════════════════ */
/* ══════════════════════════════════════════════════════════════
   Чистая функция расчёта — без обращений к DOM. Берёт все исходные
   данные одним объектом и возвращает полный результат; используется
   и обычным пересчётом (calc), и перебором вариантов армирования
   (autofillMainBars), которому нужно прогонять расчёт сотни раз без
   обновления экрана на каждой попытке.
   ══════════════════════════════════════════════════════════════ */
function evaluateColumn(p){
  const {b,h,l,mu,fck,fyk,coverA,barDia,interDia,nb,nh,tieDia,L1,s1,s2,L3,s3,
         lapEnabled,lapZ0,lapLen,lapStep,NEd,M01h,M02h,M01b,M02b} = p;

  const fcd = ALPHA_CC * fck / GAMMA_C;
  const fyd = fyk / GAMMA_S;
  const epsYd = fyd / Es;

  const Ac = b * h;
  // Угловых стержней всегда 4 (по расчёту, диаметр barDia); остальные —
  // промежуточные, конструктивные, диаметром interDia (обычно минимальным,
  // если их расставили только из-за предела шага между осями).
  const cornerArea = Math.PI/4 * barDia*barDia;
  const interArea = Math.PI/4 * interDia*interDia;
  const nBars = 2*nb + 2*nh - 4;
  const nInterBars = Math.max(0, nBars - 4);
  const As = 4*cornerArea + nInterBars*interArea;
  const rho = As / Ac;

  const rowsH = buildRows(nb, nh, h, coverA, cornerArea, interArea); // изгиб по h: крайние ряды — сторона b
  const rowsB = buildRows(nh, nb, b, coverA, cornerArea, interArea); // изгиб по b: крайние ряды — сторона h

  const isH = Math.sqrt(rowsH.reduce((s,r)=>s + r.As*(r.y-h/2)*(r.y-h/2), 0) / As);
  const isB = Math.sqrt(rowsB.reduce((s,r)=>s + r.As*(r.y-b/2)*(r.y-b/2), 0) / As);
  const dH = h/2 + isH;
  const dB = b/2 + isB;

  const iH = h / Math.sqrt(12);
  const iB = b / Math.sqrt(12);
  const l0 = mu * l;
  const lambdaH = l0 / iH;
  const lambdaB = l0 / iB;
  const ei = l0 / 400;

  const nRatio = Math.max(NEd*1000 / (Ac*fcd), 0.02); // защита от деления на ~0
  const omega = As*fyd / (Ac*fcd);
  const Acoef = 1; // phi_ef = 0
  const Bcoef = Math.sqrt(1 + 2*omega);

  function directionCheck(dimLabel, dim, M01, M02, lambda, d){
    const Msafe = Math.abs(M02) < 1e-6 ? 1e-6 : M02;
    let rm = M01 / Msafe;
    rm = Math.max(-1, Math.min(1, rm));
    const C = Math.abs(M02) < 1e-6 ? 0.7 : (1.7 - rm);
    const lambdaLim = 20 * Acoef * Bcoef * C / Math.sqrt(nRatio);
    const e0min = Math.max(dim/30, 20);
    const MminKNm = NEd * e0min / 1000;
    const M0EdFirst = Math.abs(M02) + NEd*ei/1000;

    let M2 = 0, secondOrder = false, oneOverR0=0, Kr=0, curvature=0, e2=0, M0e=0, cCurv=10;
    if (lambda > lambdaLim){
      secondOrder = true;
      oneOverR0 = epsYd / (0.45*d);
      const nu = 1 + omega, nbal = 0.4;
      Kr = Math.max(0, Math.min(1, (nu - nRatio) / (nu - nbal)));
      curvature = Kr * oneOverR0; // Kphi=1 (phi_ef=0)
      // §5.8.8.2(4): c=10 (≈π²) — общий случай (кривизна по длине переменная,
      // например при разных по модулю M01/M02). Если момент первого рода
      // постоянен по длине (rm→1, т.е. |M01|≈|M02| одного знака — однозначная
      // кривизна без изменения по длине), распределение кривизны ближе к
      // равномерному, и норма допускает принимать меньшее (более
      // консервативное) значение, вплоть до c=8.
      cCurv = rm >= 0.9 ? 8 : 10;
      e2 = curvature * l0*l0 / cCurv;
      M2 = NEd * e2 / 1000;
      M0e = 0.6*Math.abs(M02) + 0.4*Math.abs(M01);
      M0e = Math.max(M0e, 0.4*Math.abs(M02));
    }
    const MEd = Math.max(M0EdFirst, M0e + M2, MminKNm);
    return { dimLabel, dim, M01, M02, lambda, lambdaLim, rm, C, e0min, MminKNm, M0EdFirst,
             secondOrder, oneOverR0, Kr, cCurv, e2, M2, M0e, MEd, d };
  }

  const dirH = directionCheck('h', h, M01h, M02h, lambdaH, dH);
  const dirB = directionCheck('b', b, M01b, M02b, lambdaB, dB);

  const capH = solveSectionCapacity(NEd, b, h, rowsH, fcd, fyd);
  const capB = solveSectionCapacity(NEd, h, b, rowsB, fcd, fyd);

  const uH = capH.feasible ? dirH.MEd / capH.MRd : Infinity;
  const uB = capB.feasible ? dirB.MEd / capB.MRd : Infinity;

  // Критерий совместности §5.8.9 (5.38a/b) — если выполняется, достаточно
  // раздельных проверок по направлениям; иначе — взаимодействие (5.39).
  const lamRatio = lambdaH>lambdaB ? lambdaH/lambdaB : lambdaB/lambdaH;
  const eH = NEd>0 ? dirH.MEd*1000/NEd/h : 0;
  const eB = NEd>0 ? dirB.MEd*1000/NEd/b : 0;
  const eccRatio = (eH>=eB) ? (eB>0? eH/eB : Infinity) : (eH>0? eB/eH : Infinity);
  // (5.38a): λ-отношение по направлениям должно быть БЛИЗКО к 1 (≤2) — похожая
  // гибкость в обоих направлениях; (5.38b): отношение относительных
  // эксцентриситетов (ey/heq)/(ez/beq) должно быть ≤0,2 ИЛИ ≥5 — т.е. изгиб
  // явно доминирует в одном направлении. eccRatio здесь уже нормализован как
  // «больший/меньший» (всегда ≥1), поэтому условие «≤0,2 или ≥5» эквивалентно
  // просто eccRatio≥5. Раздельных проверок по направлениям достаточно только
  // когда ОБА условия выполняются; иначе — взаимодействие (5.39).
  const simplifiedOK = lamRatio <= 2 && eccRatio >= 5;

  const NRd0 = Ac*fcd + As*fyd; // чисто сжатая несущая способность, для интерполяции a
  const nForA = Math.max(0, Math.min(1, NEd*1000/NRd0));
  let aExp;
  if (nForA <= 0.1) aExp = 1.0;
  else if (nForA >= 0.7) aExp = 1.5 + (nForA-0.7)/(1.0-0.7)*(2.0-1.5);
  else aExp = 1.0 + (nForA-0.1)/(0.7-0.1)*(1.5-1.0);
  aExp = Math.min(aExp, 2.0);

  let interaction = null, biaxOK = true;
  if (!simplifiedOK && capH.feasible && capB.feasible){
    interaction = Math.pow(Math.max(uH,0),aExp) + Math.pow(Math.max(uB,0),aExp);
    biaxOK = interaction <= 1;
  }

  const feasible = capH.feasible && capB.feasible;
  const uMax = Math.max(uH, uB, interaction!=null?Math.pow(interaction,1/aExp):0);
  const strengthOK = feasible && uH<=1 && uB<=1 && biaxOK;

  // ── Детализация §9.5 ──
  const AsMin = Math.max(0.10*NEd*1000/fyd, 0.002*Ac);
  const AsMax = 0.04*Ac;
  // §9.5.2(3): предел 0,04Ac действует вне нахлёстов; в зоне нахлёста допускается
  // больше (если доказано, что бетон не повреждается и прочность достаточна),
  // но не более 0,08Ac. Фактическое удвоение площади стержней в зоне нахлёста
  // этот калькулятор не моделирует (nb/nh считаются постоянными по всей длине) —
  // значение ниже только справочное, для самостоятельной проверки пользователем.
  const AsMaxLap = 0.08*Ac;
  const asMinOK = As >= AsMin;
  const asMaxOK = As <= AsMax;
  // §9.5.2(1): рекомендуемое значение Ø_min по EN 1992-1-1 — 8 мм, но оно прямо
  // отдано на усмотрение национального приложения; для колонн в РК принято 12 мм.
  // Требование — для ЛЮБОГО продольного стержня, включая промежуточные.
  const barDiaMax = Math.max(barDia, interDia), barDiaMin = Math.min(barDia, interDia);
  const barDiaOK = barDiaMin >= 12;
  // Справочная рекомендация (не норма СП РК EN, не блокирует проверку):
  // при меньшей стороне сечения ≥250мм диаметр продольной арматуры
  // рекомендуется принимать не менее 16мм.
  const barDiaRecMin = Math.min(b,h) >= 250 ? 16 : 12;
  const barDiaRecOK = barDiaMin >= barDiaRecMin;
  // §9.5.3(1): диаметр хомута — по наибольшему диаметру продольного стержня.
  const tieDiaMin = Math.max(6, barDiaMax/4);
  const tieDiaOK = tieDia >= tieDiaMin;
  // §9.5.3(3): шаг хомутов — по наименьшему диаметру продольного стержня.
  const tieStepMax = Math.min(20*barDiaMin, Math.min(b,h), 400);
  const tieStepMaxReduced = 0.6 * tieStepMax; // §9.5.3(4)(i) — зоны у балки/плиты
  const minZoneLen = Math.max(b,h); // §9.5.3(4)(i): длина зоны сокращённого шага — не менее большего размера сечения
  const L2 = l - L1 - L3;
  const s1OK = s1 <= tieStepMaxReduced;
  const s2OK = s2 <= tieStepMax;
  const s3OK = s3 <= tieStepMaxReduced;
  const L1lenOK = L1 >= minZoneLen;
  const L3lenOK = L3 >= minZoneLen;
  const needsLapReduced = barDiaMax > 14; // §9.5.3(4)(ii) — по наибольшему диаметру
  const lapMaxStep = needsLapReduced ? tieStepMaxReduced : tieStepMax;
  const lapTiesCount = lapEnabled ? Math.floor(lapLen/lapStep) + 1 : 0;
  const lapStepOK = !lapEnabled || lapStep <= lapMaxStep;
  const lapCountOK = !lapEnabled || !needsLapReduced || lapTiesCount >= 3;
  const lapOK = lapStepOK && lapCountOK;

  // ── Закрепление промежуточных стержней хомутом, §9.5.3(6), + шаг между
  //    осями продольных стержней ──
  // Простой периметральный хомут закрепляет напрямую только 4 угловых стержня.
  // Любой промежуточный стержень должен быть не далее 150 мм от закреплённого —
  // здесь это угловой стержень. Пока шаг между стержнями не превышает предела
  // (см. ниже), клаузу всегда можно выполнить добавлением шпилек/вложенного
  // хомута (в пределе — к каждому стержню), поэтому число нужных шпилек — не
  // причина провала проверки, а подсказка для конструирования (конкретную
  // схему выбирает инженер).
  // Шаг между осями соседних продольных стержней — в СП РК EN 1992-1-1 для
  // колонн числового предела нет (в отличие от п.9.5.3(6) о хомутах, который
  // не про сам шаг). По указанию пользователя приняты значения из советских
  // справочников проектировщика: 50…400 мм между осями.
  const MIN_BAR_SPACING = 50, MAX_BAR_SPACING = 400;
  function restraintCheck(dim, n){
    const span = dim - 2*coverA;
    const step = n >= 2 ? span/(n-1) : span;
    const maxSpacingOK = step <= MAX_BAR_SPACING;
    const minSpacingOK = step >= MIN_BAR_SPACING;
    const spacingOK = maxSpacingOK && minSpacingOK;
    const minBars = Math.max(2, Math.ceil(span/MAX_BAR_SPACING) + 1);
    const maxBars = Math.max(2, Math.floor(span/MIN_BAR_SPACING) + 1);
    if (n <= 2) return { ok: spacingOK, spacingOK, maxSpacingOK, minSpacingOK, maxDist: step, unrestCount: 0, span, step, minBars, maxBars };
    let maxDist = 0, unrestCount = 0;
    for (let i=1;i<=n-2;i++){
      const d = Math.min(i*step, (n-1-i)*step);
      if (d>150) unrestCount++;
      maxDist = Math.max(maxDist, d);
    }
    return { ok: spacingOK, spacingOK, maxSpacingOK, minSpacingOK, maxDist, unrestCount, span, step, minBars, maxBars };
  }
  const restrB = restraintCheck(b, nb);
  const restrH = restraintCheck(h, nh);
  const restraintOK = restrB.ok && restrH.ok;

  const detailingOK = asMinOK && asMaxOK && barDiaOK && tieDiaOK && s1OK && s2OK && s3OK &&
    L1lenOK && L3lenOK && lapOK && restraintOK && L2 >= 0;

  const ok = feasible && strengthOK && detailingOK;

  return { b,h,l,mu,fck,fyk,coverA,barDia,interDia,nb,nh,tieDia,L1,s1,s2,L3,s3,
    lapEnabled,lapZ0,lapLen,lapStep,NEd,M01h,M02h,M01b,M02b,
    fcd,fyd,epsYd,Ac,cornerArea,interArea,nBars,nInterBars,As,rho,rowsH,rowsB,isH,isB,dH,dB,iH,iB,l0,
    lambdaH,lambdaB,ei,nRatio,omega,Acoef,Bcoef,dirH,dirB,capH,capB,uH,uB,
    lamRatio,eH,eB,eccRatio,simplifiedOK,NRd0,nForA,aExp,interaction,biaxOK,
    feasible,uMax,strengthOK,AsMin,AsMax,AsMaxLap,asMinOK,asMaxOK,barDiaOK,barDiaRecMin,barDiaRecOK,tieDiaMin,
    tieDiaOK,tieStepMax,tieStepMaxReduced,minZoneLen,L2,s1OK,s2OK,s3OK,
    L1lenOK,L3lenOK,needsLapReduced,lapMaxStep,lapTiesCount,lapStepOK,
    lapCountOK,lapOK,restrB,restrH,restraintOK,detailingOK,ok };
}


  function calc(){
  const errors = [];

  const b = readNum('colB','Ширина сечения b', errors, { min:200, max:1000 });
  const h = readNum('colH','Высота сечения h', errors, { min:200, max:1000 });
  const l = readNum('colL','Геометрическая длина l', errors, { min:300 });

  if (b != null && h != null){
    const sideRatio = Math.max(b,h) / Math.min(b,h);
    if (sideRatio > 4){
      errors.push(`Отношение сторон сечения ${fmt(sideRatio,1)} превышает 4 — по §9.5.1(1) это уже не колонна, а стена/пилон (§9.6), раздел §9.5 и этот расчёт для таких пропорций не применяются`);
    }
  }
  const mu = parseFloat(document.getElementById('colMu').value);
  const fck = parseFloat(document.getElementById('concreteClass').value);
  const fyk = parseFloat(document.getElementById('steelClass').value);
  const coverA = readNum('coverA','Защитный слой a', errors, { min:15 });
  const barDia = parseFloat(document.getElementById('barDia').value);
  const interDia = parseFloat(document.getElementById('interDia').value);
  const nb = readNum('nBarB','Стержней по стороне b', errors, { min:2 });
  const nh = readNum('nBarH','Стержней по стороне h', errors, { min:2 });
  const tieDia = parseFloat(document.getElementById('tieDia').value);
  const L1 = readNum('tieZoneL1','Длина нижней зоны хомутов L1', errors, { min:0 });
  const s1 = readNum('tieZoneS1','Шаг хомутов в нижней зоне s1', errors, { min:30 });
  const s2 = readNum('tieZoneS2','Шаг хомутов в средней зоне s2', errors, { min:30 });
  const L3 = readNum('tieZoneL3','Длина верхней зоны хомутов L3', errors, { min:0 });
  const s3 = readNum('tieZoneS3','Шаг хомутов в верхней зоне s3', errors, { min:30 });
  const lapEnabled = document.getElementById('lapEnabled').checked;
  document.body.classList.toggle('lap-on', lapEnabled);
  let lapZ0=0, lapLen=0, lapStep=0;
  if (lapEnabled){
    lapZ0 = readNum('lapZ0','Начало зоны нахлёста z0', errors, { min:0 });
    lapLen = readNum('lapLen','Длина зоны нахлёста', errors, { min:10 });
    lapStep = readNum('lapStep','Шаг хомутов в зоне нахлёста', errors, { min:30 });
  }
  // Поля ввода — в тоннах/тонна-метрах, весь расчёт ниже — в кН/кН·м (как в формулах норм).
  const NEd_ts = readNum('NEd','Продольная сила N_Ed', errors, { min:0 });
  const M01h_ts = readNum('M01h','M01,h', errors, { min:-1e9 });
  const M02h_ts = readNum('M02h','M02,h', errors, { min:-1e9 });
  const M01b_ts = readNum('M01b','M01,b', errors, { min:-1e9 });
  const M02b_ts = readNum('M02b','M02,b', errors, { min:-1e9 });
  const NEd = NEd_ts!=null ? NEd_ts*TS : null;
  const M01h = M01h_ts!=null ? M01h_ts*TS : null;
  const M02h = M02h_ts!=null ? M02h_ts*TS : null;
  const M01b = M01b_ts!=null ? M01b_ts*TS : null;
  const M02b = M02b_ts!=null ? M02b_ts*TS : null;

  if (l != null && L1 != null && L3 != null && (L1 + L3) > l){
    errors.push(`Сумма длин нижней и верхней зон хомутов (${L1+L3} мм) превышает длину колонны l = ${l} мм`);
  }
  if (lapEnabled && l != null && lapZ0 != null && lapLen != null && (lapZ0 + lapLen) > l){
    errors.push(`Зона нахлёста (от ${lapZ0} до ${lapZ0+lapLen} мм) выходит за пределы длины колонны l = ${l} мм`);
  }

  const errNoteEl = document.getElementById('errNote');
  if (errors.length){
    errNoteEl.innerHTML = `<div class="err-note"><b>Проверьте исходные данные:</b><br>${errors.join('<br>')}</div>`;
    document.getElementById('verdict').textContent = '—';
    document.getElementById('detail').textContent = 'Исправьте отмеченные поля';
    document.getElementById('resultBox').className = 'result-box';
    document.getElementById('checkRows').innerHTML = '';
    document.getElementById('warnNote').innerHTML = '';
    document.getElementById('steps').innerHTML = '';
    document.getElementById('printBtn').disabled = true;
    return;
  }
  errNoteEl.innerHTML = '';

  const r = evaluateColumn({b,h,l,mu,fck,fyk,coverA,barDia,interDia,nb,nh,tieDia,
    L1,s1,s2,L3,s3,lapEnabled,lapZ0,lapLen,lapStep,NEd,M01h,M02h,M01b,M02b});
  const { fcd,fyd,epsYd,Ac,nBars,nInterBars,As,rho,rowsH,rowsB,iH,iB,l0,lambdaH,lambdaB,ei,nRatio,omega,
    Acoef,Bcoef,dirH,dirB,capH,capB,uH,uB,lamRatio,eccRatio,simplifiedOK,nForA,aExp,
    interaction,biaxOK,feasible,uMax,AsMin,AsMax,AsMaxLap,asMinOK,asMaxOK,barDiaOK,barDiaRecMin,barDiaRecOK,tieDiaMin,
    tieDiaOK,tieStepMax,tieStepMaxReduced,minZoneLen,L2,s1OK,s2OK,s3OK,L1lenOK,L3lenOK,
    needsLapReduced,lapMaxStep,lapTiesCount,lapStepOK,lapCountOK,lapOK,restrB,restrH,
    restraintOK,ok } = r;

  document.getElementById('barsInfo').innerHTML = nInterBars>0
    ? `Всего стержней: ${nBars} — 4Ø${barDia} (угловые) + ${nInterBars}Ø${interDia} (промежуточные) · A<sub>s</sub> = ${fmt(As,0)} мм² (ρ = ${fmt(rho*100,2)} %)`
    : `Всего стержней: ${nBars} — 4Ø${barDia} (угловые) · A<sub>s</sub> = ${fmt(As,0)} мм² (ρ = ${fmt(rho*100,2)} %)`;
  document.getElementById('tieZoneInfo').innerHTML =
    `Средняя зона: длина ${fmt(L2,0)} мм (остаток). По §9.5.3(4)(i) длина нижней и верхней зоны должна быть не менее max(b,h) = ${fmt(minZoneLen,0)} мм.`;

  const box = document.getElementById('resultBox');
  box.className = 'result-box ' + (MASK ? '' : (ok ? 'pass' : 'fail'));
  document.getElementById('verdict').textContent = MASK ? '×××' : !feasible
    ? 'СЕЧЕНИЕ НЕ ВОСПРИНИМАЕТ ЗАДАННУЮ N_Ed'
    : (ok ? 'НЕСУЩАЯ СПОСОБНОСТЬ ДОСТАТОЧНА' : 'НЕСУЩАЯ СПОСОБНОСТЬ НЕДОСТАТОЧНА / ЕСТЬ ЗАМЕЧАНИЯ ПО ДЕТАЛИЗАЦИИ');
  document.getElementById('detail').innerHTML = MASK ? INVITE_HTML : feasible
    ? `Коэффициент использования по сечению: <b>${fmt(uMax*100,0)} %</b>`
    : `N<sub>Ed</sub> = ${fmt(NEd,0)} кН выходит за пределы несущей способности сечения при текущем армировании`;

  function row(name, val, pass){
    return `<div class="check-row"><span class="cname">${name}</span>${MASK ? '<span class="cval"><b>×××</b></span>' : `<span class="cval ${pass?'ok':'fail'}"><b>${val}</b></span>`}</div>`;
  }
  let rowsHtml = '';
  rowsHtml += row('Гибкость λ<sub>h</sub> / λ<sub>lim,h</sub>', `${fmt(lambdaH,1)} / ${fmt(dirH.lambdaLim,1)} ${dirH.secondOrder?'(учтён момент 2-го рода)':'(2-й род не требуется)'}`, lambdaH<=dirH.lambdaLim || true);
  rowsHtml += row('Гибкость λ<sub>b</sub> / λ<sub>lim,b</sub>', `${fmt(lambdaB,1)} / ${fmt(dirB.lambdaLim,1)} ${dirB.secondOrder?'(учтён момент 2-го рода)':'(2-й род не требуется)'}`, lambdaB<=dirB.lambdaLim || true);
  rowsHtml += row('M<sub>Ed,h</sub> / M<sub>Rd,h</sub>', feasible?`${fmt(dirH.MEd,1)} / ${fmt(capH.MRd,1)} кН·м (${fmt(uH*100,0)}%)`:'сечение не воспринимает N_Ed', uH<=1);
  rowsHtml += row('M<sub>Ed,b</sub> / M<sub>Rd,b</sub>', feasible?`${fmt(dirB.MEd,1)} / ${fmt(capB.MRd,1)} кН·м (${fmt(uB*100,0)}%)`:'сечение не воспринимает N_Ed', uB<=1);
  rowsHtml += row('Критерий совместности (5.38a/b)', simplifiedOK ? 'выполняется — раздельных проверок достаточно' : `не выполняется — требуется взаимодействие (5.39), a=${fmt(aExp,2)}`, true);
  if ((!simplifiedOK && interaction!=null) || MASK) rowsHtml += row('Взаимодействие (5.39)', `${fmt(interaction,3)} ${biaxOK?'≤':'>'} 1`, biaxOK);
  rowsHtml += row('A<sub>s</sub> факт. / A<sub>s,min</sub>…A<sub>s,max</sub>', `${fmt(As,0)} / ${fmt(AsMin,0)}…${fmt(AsMax,0)} мм²`, asMinOK && asMaxOK);
  if (lapEnabled) rowsHtml += row('A<sub>s,max</sub> в зоне нахлёста (§9.5.2(3))', `справочно: до 0,08·A<sub>c</sub> = ${fmt(AsMaxLap,0)} мм² при доказанной прочности — удвоение площади стержней в нахлёсте этим расчётом не считается, проверьте отдельно`, true);
  rowsHtml += row('Диаметр продольных стержней', `угловые Ø${barDia}, промежуточные Ø${interDia} — оба ${barDiaOK?'≥':'<'} 12 мм`, barDiaOK);
  rowsHtml += row('Рекомендация по Ø (справочная)', barDiaRecMin>12
    ? `меньшая сторона ≥250 мм — рекомендуется Ø≥16 мм; фактически min(Ø)=${Math.min(barDia,interDia)} мм ${barDiaRecOK?'— соответствует':'— меньше рекомендованного'}`
    : 'меньшая сторона <250 мм — рекомендация по Ø≥16 мм не применяется', true);
  rowsHtml += row('Диаметр хомутов', `Ø${tieDia} ${tieDiaOK?'≥':'<'} ${fmt(tieDiaMin,0)} мм (max(6; Ø/4))`, tieDiaOK);
  rowsHtml += row(`Шаг хомутов, нижняя зона (L₁=${fmt(L1,0)})`, `s₁=${fmt(s1,0)} ${s1OK?'≤':'>'} ${fmt(tieStepMaxReduced,0)} мм (0,6·s<sub>max</sub>, §9.5.3(4и))`, s1OK);
  rowsHtml += row('Длина нижней зоны', `L₁=${fmt(L1,0)} ${L1lenOK?'≥':'<'} ${fmt(minZoneLen,0)} мм (max(b,h), §9.5.3(4и))`, L1lenOK);
  rowsHtml += row(`Шаг хомутов, средняя зона (L₂=${fmt(L2,0)})`, `s₂=${fmt(s2,0)} ${s2OK?'≤':'>'} ${fmt(tieStepMax,0)} мм`, s2OK && L2>=0);
  rowsHtml += row(`Шаг хомутов, верхняя зона (L₃=${fmt(L3,0)})`, `s₃=${fmt(s3,0)} ${s3OK?'≤':'>'} ${fmt(tieStepMaxReduced,0)} мм (0,6·s<sub>max</sub>)`, s3OK);
  rowsHtml += row('Длина верхней зоны', `L₃=${fmt(L3,0)} ${L3lenOK?'≥':'<'} ${fmt(minZoneLen,0)} мм (max(b,h))`, L3lenOK);
  if (lapEnabled) rowsHtml += row(`Хомуты в зоне нахлёста (${fmt(lapZ0,0)}…${fmt(lapZ0+lapLen,0)} мм)`, `s=${fmt(lapStep,0)} ${lapStepOK?'≤':'>'} ${fmt(lapMaxStep,0)} мм${needsLapReduced?`, ${lapTiesCount} хомута ${lapCountOK?'≥':'<'} 3`:''}`, lapOK);
  rowsHtml += row('Шаг стержней (50…400 мм) и закрепление (§9.5.3(6))', [restraintMsg('b',restrB), restraintMsg('h',restrH)].join('; '), restraintOK);
  document.getElementById('checkRows').innerHTML = rowsHtml;

  const warnLines = [];
  if (!feasible) warnLines.push('Заданная продольная сила превышает несущую способность сечения по сжатию при данном армировании даже без учёта изгиба — увеличьте сечение, класс бетона или армирование.');
  if (nRatio <= 0.02) warnLines.push('Продольная сила близка к нулю — критерий гибкости (5.8.3.1) рассчитан с ограничением n не менее 0,02; для почти чисто изгибаемых элементов метод номинальной кривизны не предназначен.');
  if (L2 < 0) warnLines.push('Длина средней зоны получилась отрицательной — нижняя и верхняя зоны хомутов в сумме длиннее колонны.');
  document.getElementById('warnNote').innerHTML = (warnLines.length && !MASK) ? `<div class="warn-note">${warnLines.join('<br>')}</div>` : '';

  // ── Промежуточные шаги (KaTeX) ──
  function dirSteps(dir){
    const dimOther = dir.dimLabel==='h' ? 'b' : 'h';
    let s = `<h4>Направление «${dir.dimLabel}»</h4>`;
    s += `<p>Радиус инерции сечения и гибкость:</p>`;
    s += `$$i_{${dir.dimLabel}} = \\frac{${dir.dimLabel}}{\\sqrt{12}} = ${fmt(dir.dimLabel==='h'?iH:iB,1)}\\text{ мм}, \\quad \\lambda_{${dir.dimLabel}} = \\frac{l_0}{i_{${dir.dimLabel}}} = \\frac{${fmt(l0,0)}}{${fmt(dir.dimLabel==='h'?iH:iB,1)}} = ${fmt(dir.lambda,1)}$$`;
    s += `<p>Предельная гибкость (5.13N): A=${fmt(Acoef,2)}, B=${fmt(Bcoef,3)}, r<sub>m</sub>=${fmt(dir.rm,2)}, C=1,7−r<sub>m</sub>=${fmt(dir.C,2)}, n=${fmt(nRatio,3)}:</p>`;
    s += `$$\\lambda_{lim} = \\frac{20\\cdot A\\cdot B\\cdot C}{\\sqrt{n}} = \\frac{20\\times ${fmt(Acoef,2)}\\times ${fmt(Bcoef,3)}\\times ${fmt(dir.C,2)}}{\\sqrt{${fmt(nRatio,3)}}} = ${fmt(dir.lambdaLim,1)}$$`;
    if (dir.secondOrder){
      s += `<p>λ &gt; λ<sub>lim</sub> — эффекты второго рода учитываются методом номинальной кривизны (5.8.8):</p>`;
      s += `$$\\frac{1}{r_0} = \\frac{\\varepsilon_{yd}}{0{,}45\\cdot d} = \\frac{${fmt(epsYd,5)}}{0{,}45\\times ${fmt(dir.d,0)}} = ${fmt(dir.oneOverR0*1000,5)}\\times10^{-3}\\text{ мм}^{-1}$$`;
      s += `$$K_r = \\frac{n_u-n}{n_u-n_{bal}} = ${fmt(dir.Kr,3)}\\ (\\le 1), \\quad K_\\varphi=1\\ (\\varphi_{ef}=0)$$`;
      s += `<p>Коэффициент распределения кривизны (5.8.8.2(4)): c=${dir.cCurv} ${dir.cCurv===8?`(момент первого рода практически постоянен по длине, r_m=${fmt(dir.rm,2)}→1 — принято пониженное, более консервативное значение)`:`(общий случай, r_m=${fmt(dir.rm,2)})`}:</p>`;
      s += `$$e_2 = K_r\\cdot\\frac{1}{r_0}\\cdot\\frac{l_0^2}{c} = ${fmt(dir.e2,1)}\\text{ мм}, \\quad M_2 = N_{Ed}\\cdot e_2 = ${fmt(dir.M2,2)}\\text{ кН}{\\cdot}\\text{м}$$`;
      s += `$$M_{0e} = 0{,}6M_{02}+0{,}4M_{01} = ${fmt(dir.M0e,2)}\\text{ кН}{\\cdot}\\text{м}\\ (\\ge 0{,}4M_{02})$$`;
    } else {
      s += `<p>λ ≤ λ<sub>lim</sub> — эффекты второго рода не учитываются.</p>`;
    }
    s += `<p>Минимальный эксцентриситет (6.1(4)): e<sub>0,min</sub>=max(${dir.dimLabel}/30; 20) = ${fmt(dir.e0min,1)} мм → M<sub>min</sub>=${fmt(dir.MminKNm,2)} кН·м.</p>`;
    s += `$$M_{Ed,${dir.dimLabel}} = \\max\\big(|M_{02}|+N_{Ed}e_i;\\ M_{0e}+M_2;\\ M_{min}\\big) = ${fmt(dir.MEd,2)}\\text{ кН}{\\cdot}\\text{м}$$`;
    return s;
  }

  let steps = `<h4>Материалы и геометрия</h4>`;
  steps += `$$f_{cd} = \\frac{\\alpha_{cc}f_{ck}}{\\gamma_C} = \\frac{0{,}85\\times ${fck}}{1{,}5} = ${fmt(fcd,2)}\\text{ МПа}, \\quad f_{yd} = \\frac{f_{yk}}{\\gamma_S} = \\frac{${fyk}}{1{,}15} = ${fmt(fyd,2)}\\text{ МПа}$$`;
  steps += `$$A_c = b\\times h = ${fmt(b,0)}\\times ${fmt(h,0)} = ${fmt(Ac,0)}\\text{ мм}^2$$`;
  steps += `<p>Угловые стержни (4 шт., по расчёту) + промежуточные (${nInterBars} шт., конструктивно, минимальным допустимым диаметром, если не нужны по прочности):</p>`;
  steps += `$$A_s = 4\\times\\frac{\\pi}{4}\\varnothing_{\\text{угл}}^2 + ${nInterBars}\\times\\frac{\\pi}{4}\\varnothing_{\\text{пром}}^2 = 4\\times\\frac{\\pi}{4}\\times${barDia}^2 + ${nInterBars}\\times\\frac{\\pi}{4}\\times${interDia}^2 = ${fmt(As,0)}\\text{ мм}^2\\ (\\omega=${fmt(omega,3)})$$`;
  steps += `<p>Расчётная длина и геометрическое несовершенство:</p>`;
  steps += `$$l_0 = \\mu\\cdot l = ${fmt(mu,2)}\\times ${fmt(l,0)} = ${fmt(l0,0)}\\text{ мм}, \\quad e_i = \\frac{l_0}{400} = ${fmt(ei,1)}\\text{ мм}$$`;
  steps += dirSteps(dirH);
  steps += dirSteps(dirB);
  function capacitySteps(cap, dimLabel, blockWidth, fullDepth){
    if (!cap.feasible) return `<p>Направление «${dimLabel}»: сечение не воспринимает N<sub>Ed</sub> при текущем армировании — решение не существует.</p>`;
    const rows = cap.rowDetails.map(rd => `<tr>
      <td>${fmt(rd.y,0)}</td><td>${fmt(rd.As,0)}</td><td>${fmt(rd.strain*1000,2)}</td>
      <td>${fmt(rd.stress,1)}</td><td>${fmt(rd.F/1000,1)}</td><td>${rd.displaced?'да':'нет'}</td>
    </tr>`).join('');
    return `
      <p>Направление «${dimLabel}»: пивот деформаций — крайнее сжатое волокно (ε<sub>cu</sub>=3,5‰), бисекция по глубине нейтральной оси c до ΣF=N<sub>Ed</sub>:</p>
      $$c = ${fmt(cap.c,1)}\\text{ мм}, \\quad a=\\lambda c = 0{,}8\\times ${fmt(cap.c,1)} = ${fmt(cap.ablock,1)}\\text{ мм}, \\quad F_c=\\eta f_{cd}\\cdot ${fmt(blockWidth,0)}\\times a = ${fmt(cap.Fc/1000,1)}\\text{ кН}$$
      <table class="cap-breakdown-table">
        <tr><th>y от сжатой грани, мм</th><th>A<sub>s</sub>, мм²</th><th>ε<sub>s</sub>, ‰</th><th>σ<sub>s</sub>, МПа</th><th>F, кН</th><th>внутри блока a</th></tr>
        ${rows}
      </table>
      <p>Проверка равновесия продольных усилий (бисекция сходится к ΣF≈N<sub>Ed</sub>): ΣF = F<sub>c</sub> + ΣF<sub>s</sub> = ${fmt(cap.sumF/1000,2)} кН, N<sub>Ed</sub> = ${fmt(cap.N/1000,2)} кН. Момент относительно оси, проходящей через середину сечения (${fmt(fullDepth,0)}/2):</p>
      $$M_{Rd,${dimLabel}} = \\Big|\\textstyle\\sum F_i\\cdot\\big(\\tfrac{${fmt(fullDepth,0)}}{2}-y_i\\big)\\Big| = ${fmt(cap.MRd,2)}\\text{ кН}{\\cdot}\\text{м}$$`;
  }
  steps += `<h4>Несущая способность сечения (деформационная модель)</h4>`;
  steps += capacitySteps(capH, 'h', b, h);
  steps += capacitySteps(capB, 'b', h, b);
  steps += `<h4>Диаграммы взаимодействия N–M</h4>`;
  steps += buildInteractionDiagram(b, h, rowsH, fcd, fyd, Ac, As, NEd, dirH.MEd, uH<=1, 'h');
  steps += buildInteractionDiagram(h, b, rowsB, fcd, fyd, Ac, As, NEd, dirB.MEd, uB<=1, 'b');
  if (!simplifiedOK){
    steps += `<h4>Двухосный изгиб (5.8.9)</h4>`;
    steps += `<p>Критерий (5.38a/b) не выполняется (λ<sub>h</sub>/λ<sub>b</sub>=${fmt(lamRatio,2)} ${lamRatio<=2?'≤':'&gt;'} 2 и/или отношение эксцентриситетов=${fmt(eccRatio,2)} ${eccRatio>=5?'≥':'&lt;'} 5) — требуется проверка взаимодействия (5.39), экспонента a (по N<sub>Ed</sub>/N<sub>Rd0</sub>=${fmt(nForA,3)}) = ${fmt(aExp,2)}:</p>`;
    steps += `$$\\left(\\frac{M_{Ed,b}}{M_{Rd,b}}\\right)^a+\\left(\\frac{M_{Ed,h}}{M_{Rd,h}}\\right)^a = ${fmt(interaction,3)} \\ ${biaxOK?'\\le':'>'}\\ 1$$`;
  }
  steps += `<h4>Поперечная арматура по зонам высоты (§9.5.3)</h4>`;
  steps += `<p>Максимальный шаг хомутов в обычной зоне и у балки/плиты (×0,6 по п.(4и)):</p>`;
  steps += `$$s_{max} = \\min(20\\varnothing_l;\\ \\min(b,h);\\ 400) = ${fmt(tieStepMax,0)}\\text{ мм}, \\quad 0{,}6\\cdot s_{max} = ${fmt(tieStepMaxReduced,0)}\\text{ мм}$$`;
  steps += `<p>Нижняя зона L<sub>1</sub>=${fmt(L1,0)} мм (треб. ≥max(b,h)=${fmt(minZoneLen,0)} мм): s<sub>1</sub>=${fmt(s1,0)} мм ${s1OK?'≤':'>'} ${fmt(tieStepMaxReduced,0)} мм. Средняя зона L<sub>2</sub>=${fmt(L2,0)} мм: s<sub>2</sub>=${fmt(s2,0)} мм ${s2OK?'≤':'>'} ${fmt(tieStepMax,0)} мм. Верхняя зона L<sub>3</sub>=${fmt(L3,0)} мм (треб. ≥max(b,h)): s<sub>3</sub>=${fmt(s3,0)} мм ${s3OK?'≤':'>'} ${fmt(tieStepMaxReduced,0)} мм.</p>`;
  if (lapEnabled){
    steps += `<p>Зона нахлёста продольной арматуры (${fmt(lapZ0,0)}…${fmt(lapZ0+lapLen,0)} мм), наибольший Ø=${Math.max(barDia,interDia)} мм ${needsLapReduced?'&gt; 14 мм — требуется шаг ≤0,6·s_max и не менее 3 хомутов на длине нахлёста (п.(4ii))':'≤ 14 мм — принудительное сокращение шага не требуется'}:</p>`;
    steps += `$$s_{lap} = ${fmt(lapStep,0)}\\text{ мм} \\ ${lapStepOK?'\\le':'>'} \\ ${fmt(lapMaxStep,0)}\\text{ мм}, \\quad n_{tie} = ${lapTiesCount}${needsLapReduced?(lapCountOK?'\\ge 3':'< 3'):''}$$`;
    steps += `<p>Площадь продольной арматуры (§9.5.2(3)): вне нахлёста — не более 0,04·A<sub>c</sub> = ${fmt(AsMax,0)} мм²; в самой зоне нахлёста, где стержни временно удваиваются, допускается больше при доказанной прочности бетона — не более 0,08·A<sub>c</sub> = ${fmt(AsMaxLap,0)} мм². Этот расчёт не моделирует удвоение площади в нахлёсте (n<sub>b</sub>/n<sub>h</sub> приняты постоянными по всей длине) — фактическую площадь в зоне нахлёста нужно проверить отдельно.</p>`;
  }
  steps += `<p>Шаг между осями продольных стержней — числового предела в СП РК EN 1992-1-1 для колонн нет, принят по справочникам проектировщика: 50…400 мм. Закрепление (§9.5.3(6)) — простой периметральный хомут закрепляет напрямую только угловые стержни, остальные при необходимости закрепляются шпилькой или вложенным хомутом (показаны на схеме сечения) — норме не важно, сколько их, важно, что шаг достаточен, чтобы их можно было расставить:</p>`;
  steps += `<p>${restraintMsg('b',restrB)}. ${restraintMsg('h',restrH)}. При большом числе стержней на стороне практичнее не шпильки, а составной хомут из двух и более вложенных контуров, перекрывающих все промежуточные стержни. Форма закрепления на схеме сечения (прямая шпилька или замкнутый дополнительный хомут ромбом при ровно одном незакреплённом стержне на каждой грани) — тоже конструктивная практика проектирования по аналогии со справочниками, не прямое требование СП РК EN 1992-1-1.</p>`;
  document.getElementById('steps').innerHTML = MASK ? '' : steps;
  renderMath(document.getElementById('steps'));

  document.getElementById('printBtn').disabled = MASK ? false : !feasible;

  kolCalc = r;
}


  document.getElementById('inputsCard').addEventListener('input', calc);
  document.getElementById('inputsCard').addEventListener('change', calc);
  function autofillTies(){
  if (MASK){ OUT.gate = 'autofill'; return; }
  const b = parseFloat(document.getElementById('colB').value);
  const h = parseFloat(document.getElementById('colH').value);
  const barDia = parseFloat(document.getElementById('barDia').value);
  const interDia = parseFloat(document.getElementById('interDia').value);
  if (![b,h,barDia,interDia].every(v=>Number.isFinite(v)&&v>0)) return;

  // §9.5.3(1): диаметр хомута — по наибольшему диаметру продольного стержня.
  // §9.5.3(3): шаг хомутов — по наименьшему диаметру продольного стержня.
  const tieDiaMin = Math.max(6, Math.max(barDia,interDia)/4);
  const tieDia = TIE_DIAMETERS.find(d=>d>=tieDiaMin) || TIE_DIAMETERS[TIE_DIAMETERS.length-1];
  const tieStepMax = Math.min(20*Math.min(barDia,interDia), Math.min(b,h), 400);
  const tieStepMaxReduced = 0.6 * tieStepMax;
  const minZoneLen = Math.max(b,h);

  const s1 = Math.max(30, Math.floor(tieStepMaxReduced/10)*10);
  const s2 = Math.max(30, Math.floor(tieStepMax/10)*10);
  const L1 = Math.ceil(minZoneLen/10)*10;

  document.getElementById('tieDia').value = tieDia;
  document.getElementById('tieZoneS1').value = s1;
  document.getElementById('tieZoneS2').value = s2;
  document.getElementById('tieZoneS3').value = s1;
  document.getElementById('tieZoneL1').value = L1;
  document.getElementById('tieZoneL3').value = L1;

  ['tieDia','tieZoneS1','tieZoneS2','tieZoneS3','tieZoneL1','tieZoneL3'].forEach(id=>{
    document.getElementById(id).dispatchEvent(new Event('change', {bubbles:true}));
  });
}

  document.getElementById('autoTiesBtn').addEventListener('click', autofillTies);
  function autofillMainBars(){
  if (MASK){ OUT.gate = 'autofill'; return; }
  const interDiaConstructive = BAR_DIAMETERS[0];
  const base = {
    b: parseFloat(document.getElementById('colB').value),
    h: parseFloat(document.getElementById('colH').value),
    l: parseFloat(document.getElementById('colL').value),
    mu: parseFloat(document.getElementById('colMu').value),
    fck: parseFloat(document.getElementById('concreteClass').value),
    fyk: parseFloat(document.getElementById('steelClass').value),
    coverA: parseFloat(document.getElementById('coverA').value),
    tieDia: parseFloat(document.getElementById('tieDia').value),
    L1: parseFloat(document.getElementById('tieZoneL1').value),
    s1: parseFloat(document.getElementById('tieZoneS1').value),
    s2: parseFloat(document.getElementById('tieZoneS2').value),
    L3: parseFloat(document.getElementById('tieZoneL3').value),
    s3: parseFloat(document.getElementById('tieZoneS3').value),
    lapEnabled: document.getElementById('lapEnabled').checked,
    lapZ0: parseFloat(document.getElementById('lapZ0').value) || 0,
    lapLen: parseFloat(document.getElementById('lapLen').value) || 0,
    lapStep: parseFloat(document.getElementById('lapStep').value) || 0,
    // Поля — в тоннах/тонна-метрах, evaluateColumn ждёт кН/кН·м.
    NEd: parseFloat(document.getElementById('NEd').value) * TS,
    M01h: parseFloat(document.getElementById('M01h').value) * TS,
    M02h: parseFloat(document.getElementById('M02h').value) * TS,
    M01b: parseFloat(document.getElementById('M01b').value) * TS,
    M02b: parseFloat(document.getElementById('M02b').value) * TS
  };
  if (!['b','h','l','NEd'].every(k=>Number.isFinite(base[k])&&base[k]>0)){
    document.getElementById('warnNote').innerHTML =
      '<div class="warn-note">Заполните сечение, длину и нагрузки перед автоподбором армирования.</div>';
    return;
  }

  let best = null;
  for (const barDia of BAR_DIAMETERS){
    for (let nb = 2; nb <= 10; nb++){
      for (let nh = 2; nh <= 10; nh++){
        const r = evaluateColumn({ ...base, barDia, interDia: interDiaConstructive, nb, nh });
        const passes = r.feasible && r.strengthOK && r.asMinOK && r.asMaxOK &&
          r.barDiaOK && r.restraintOK;
        if (passes && (!best || r.As < best.As)){
          best = { barDia, nb, nh, As: r.As };
        }
      }
    }
  }

  if (!best){
    document.getElementById('warnNote').innerHTML =
      '<div class="warn-note">Не удалось подобрать продольное армирование в пределах Ø12…32 и 2…10 стержней на сторону при текущих N_Ed/M — увеличьте сечение или класс бетона.</div>';
    return;
  }

  document.getElementById('barDia').value = best.barDia;
  document.getElementById('interDia').value = interDiaConstructive;
  document.getElementById('nBarB').value = best.nb;
  document.getElementById('nBarH').value = best.nh;
  ['barDia','interDia','nBarB','nBarH'].forEach(id=>{
    document.getElementById(id).dispatchEvent(new Event('change', {bubbles:true}));
  });
}

  document.getElementById('autoMainBarsBtn').addEventListener('click', autofillMainBars);
  const AUTOFILL_SECTION_LOADS_IDS = new Set(['colB','colH','colL','colMu','concreteClass','NEd','M01h','M02h','M01b','M02b']);
const AUTOFILL_REINFORCEMENT_IDS = new Set(['steelClass','coverA','barDia','interDia','nBarB','nBarH']);
// При программном восстановлении состояния (localStorage/файл/QR) applyAppState
// проставляет все поля подряд и рассылает change-события — без этого флага
// восстановление NEd/M01h/.../M02b (идут в FORM_FIELD_IDS позже армирования)
// заново запускало бы автоподбор и затирало уже восстановленные Ø/шаг хомутов.
let suppressAutofillCascade = false;
document.getElementById('inputsCard').addEventListener('change', event => {
  if (suppressAutofillCascade) return;
  const id = event.target.id;
  if (AUTOFILL_SECTION_LOADS_IDS.has(id)) autofillMainBars();
  else if (AUTOFILL_REINFORCEMENT_IDS.has(id)) autofillTies();
});


  function buildReport(){
  const r = kolCalc;
  if (!r) return '';
  const dateStr = '%%DATE%%';
  const tbl = list => `<table class="pr-data-table">${list.map(([k,v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;

  const rowsGeom = [
    ['Сечение b×h, мм', `${fmt(r.b,0)}×${fmt(r.h,0)}`],
    ['Геометрическая длина l, мм', fmt(r.l,0)],
    ['Коэффициент приведения μ', fmt(r.mu,2)],
    ['Класс бетона', `f<sub>ck</sub> = ${r.fck} МПа`],
    ['Класс арматуры', `f<sub>yk</sub> = ${r.fyk} МПа`],
    ['Защитный слой до оси арматуры a, мм', fmt(r.coverA,0)]
  ];
  const rowsReinf = [
    ['Диаметр угловых / промежуточных стержней, мм', `Ø${r.barDia} / Ø${r.interDia}`],
    ['Стержней по стороне b / h', `${r.nb} / ${r.nh}`],
    ['Всего стержней / A<sub>s</sub>, мм²', `${r.nBars} (4 угл. + ${r.nInterBars} пром.) / ${fmt(r.As,0)} (ρ=${fmt(r.rho*100,2)}%)`],
    ['Хомуты Ø, мм', `Ø${r.tieDia}`],
    ['Нижняя зона: длина / шаг, мм', `${fmt(r.L1,0)} / ${fmt(r.s1,0)}`],
    ['Средняя зона: длина / шаг, мм', `${fmt(r.L2,0)} / ${fmt(r.s2,0)}`],
    ['Верхняя зона: длина / шаг, мм', `${fmt(r.L3,0)} / ${fmt(r.s3,0)}`]
  ];
  if (r.lapEnabled) rowsReinf.push(['Зона нахлёста: от…до / шаг, мм', `${fmt(r.lapZ0,0)}…${fmt(r.lapZ0+r.lapLen,0)} / ${fmt(r.lapStep,0)}`]);
  const rowsLoad = [
    ['N<sub>Ed</sub>, кН', fmt(r.NEd,0)],
    ['M<sub>01,h</sub> / M<sub>02,h</sub>, кН·м', `${fmt(r.M01h,1)} / ${fmt(r.M02h,1)}`],
    ['M<sub>01,b</sub> / M<sub>02,b</sub>, кН·м', `${fmt(r.M01b,1)} / ${fmt(r.M02b,1)}`]
  ];
  const qr = '%%QR_IMG%%';
  const qrBlock = qr
    ? `<div class="pr-qrrow"><div class="pr-qr"><img src="${qr}" alt="QR-код проверки расчёта"></div>
        <div class="pr-qrdesc"><strong>Повторное открытие расчёта</strong><br>Сканируйте QR-код: калькулятор PSD PRO откроется с сохранёнными исходными данными.</div></div>`
    : '';

  // ── Итоговая сводка (баннер + плитки использования + мини-таблица) — в конце записки, как результаты расчёта ──
  const tile = (label, pass, num, sub) => `<div class="pr-tile ${pass?'ok':'bad'}"><div class="lbl">${label}</div><div class="num">${num}</div><div class="sub">${sub}</div></div>`;
  const interactionTile = r.interaction!=null
    ? tile('Совместное действие моментов (5.39)', r.biaxOK, `${fmt(r.interaction,2)} / 1,00`, r.biaxOK?'условие выполняется':'условие не выполняется')
    : tile('Критерий совместности (5.38)', true, 'не требуется', 'раздельных проверок достаточно');
  const summaryTiles = `<div class="pr-tiles">
    ${tile('Использование по h', r.uH<=1, fmt(r.uH*100,1)+'%', `M_Ed,h/M_Rd,h`)}
    ${tile('Использование по b', r.uB<=1, fmt(r.uB*100,1)+'%', `M_Ed,b/M_Rd,b`)}
    ${interactionTile}
  </div>`;
  const miniTable = [
    ['Проверка гибкости', (r.dirH.secondOrder||r.dirB.secondOrder) ? 'эффекты II рода учтены (5.8.8)' : 'не требуется (λ ≤ λ_lim)'],
    ['Продольная арматура', `${fmt(r.As,0)} мм² (${r.As>=r.AsMin?'≥':'<'} A_s,min=${fmt(r.AsMin,0)} мм²)`],
    ['Поперечная арматура', `Ø${r.tieDia} / ${fmt(r.s1,0)}–${fmt(r.s2,0)} мм`],
    ['Детализация §9.5', r.detailingOK ? 'выполняется' : 'требует проверки']
  ];
  const summaryBlock = `
    <div class="pr-summary ${r.ok?'pass':'fail'}">
      <div class="elhead"><span>Колонна ${fmt(r.b,0)}×${fmt(r.h,0)} мм</span></div>
      <div class="verdict">${document.getElementById('verdict').textContent}</div>
      ${summaryTiles}
      <table class="pr-mini-table">${miniTable.map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
      <div class="pr-concl">${r.ok
        ? 'Заключение: несущая способность и детализация колонны по приведённым данным соответствуют требованиям СП РК EN 1992-1-1.'
        : (r.strengthOK ? 'Заключение: по несущей способности сечение проходит проверку, однако имеются замечания по детализации армирования — их необходимо устранить.' : 'Заключение: несущая способность недостаточна; требуется уточнение расчётной модели или подбор сечения и армирования.')}</div>
    </div>`;

  return `
    <div class="pr-head">
      <div class="pr-kicker">PSD PRO · Расчётная записка</div>
      <h1>Расчёт монолитной колонны</h1>
      <div class="meta">
        <div class="ref">СП РК EN 1992-1-1:2004/2011, §5.2, §5.8, §6.1, §9.5<br>γ<sub>C</sub>=1,5; γ<sub>S</sub>=1,15; α<sub>cc</sub>=0,85</div>
        <div class="date">Дата формирования<br><strong>${dateStr}</strong></div>
      </div>
    </div>
    <div class="pr-status ${r.ok?'pass':'fail'}">
      <span class="pr-status-label">Результат</span>
      <strong>${document.getElementById('verdict').textContent}</strong>
      <span class="pr-status-detail">Подробная проверка<br>в разделе 6</span>
    </div>
    <div class="pr-sec"><h2>1. Геометрия и материалы</h2>${tbl(rowsGeom)}</div>
    <div class="pr-sec"><h2>2. Армирование</h2>${tbl(rowsReinf)}</div>
    <div class="pr-sec"><h2>3. Расчётные усилия</h2>${tbl(rowsLoad)}</div>
    <div class="pr-sec pr-diagrams">
      <h2>4. Расчётная схема</h2>
      <div class="pr-diagram-row">
        <div class="pr-diagram"><div class="cap">Объёмный вид</div>%%SVG:columnIso%%</div>
        <div class="pr-diagram"><div class="cap">Сечение</div>%%SVG:columnSection%%</div>
        <div class="pr-diagram pr-diagram-wide"><div class="cap">Расстановка хомутов по высоте</div>%%SVG:columnElevation%%</div>
      </div>
    </div>
    <div class="pr-sec"><h2>5. Ход расчёта</h2><div class="steps">${document.getElementById('steps').innerHTML}</div></div>
    <div class="pr-sec">
      <h2>6. Результаты расчёта</h2>
      ${summaryBlock}
      <div class="pr-checklist">${document.getElementById('checkRows').innerHTML}</div>
    </div>
    <div class="pr-sec pr-verify-inline"><h2>7. Проверка расчёта по QR-коду</h2>${qrBlock}</div>
    <div class="pr-foot"><strong>Область применения:</strong> несейсмический расчёт прямоугольного/квадратного сечения.
      Круглые сечения и сейсмическая детализация не рассматриваются. Документ сформирован автоматически
      калькулятором PSD PRO; при расчёте принято φ<sub>ef</sub> = 0 (ползучесть не учтена), коэффициент μ одинаков для обоих направлений. Результат подлежит проверке инженером.</div>`;
}


  const ev = IN.event || { type: 'load' };
  if (ev.type === 'load') calc();
  else getEl(String(ev.id || 'inputsCard')).dispatchEvent(new Event(ev.type, { bubbles: ev.type !== 'click' }));
  if (!MASK && opts.report) OUT.report = buildReport();
  return OUT;
}

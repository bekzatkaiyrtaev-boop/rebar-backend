// api/_lentochny-core.js
// АВТОГЕНЕРИРУЕТСЯ из tests/fixtures/lentochny-fundament.reference.html скриптом tools/gen-lentochny-core.mjs —
// руками не править (правки — в генераторе, затем `node tools/gen-lentochny-core.mjs`).
// Расчёт «Ленточный фундамент»: код страницы выполняется на сервере с подменой DOM.
//   IN  = { fields:{id:value}, layers:[{h,E,gamma,gsat,ew}], soilMode, distrSpacingManual }
//   opts = { mask: true для гостя (числа «×××», без вердиктов, записка не отдаётся) }
//   OUT = { html:{id:'…'}, text:{id:'…'}, cls:{'id|class':bool}, values:{id:'…'}, report:'…' }

const INVITE_HTML = '<div style="border:1px solid #f4b942;background:rgba(244,185,66,.1);border-radius:8px;padding:10px 14px;margin:0 0 12px;font-size:13px;">Числа результата, формулы и расчётная записка скрыты. <a href="#" onclick="window.PSDPRO && PSDPRO.requireAuth({title:\'Результат расчёта\', note:\'Войдите, чтобы увидеть числа результата, формулы и расчётную записку.\'}); return false;">Войдите</a> — результат появится сразу, без повторного ввода.</div>';

export function runLentochny(IN, opts = {}) {
  const MASK = !!opts.mask;
  const OUT = { html: {}, text: {}, cls: {}, values: {}, report: '' };
  const fields = IN.fields || {};
  const layers = Array.isArray(IN.layers) ? IN.layers : [];

  // ── подмена DOM ──
  const els = {};
  function el(id) {
    if (els[id]) return els[id];
    const e = {
      id, _v: fields[id] === undefined || fields[id] === null ? '' : String(fields[id]),
      get value() { return this._v; },
      set value(v) { this._v = String(v); OUT.values[id] = this._v; },
      set innerHTML(v) { OUT.html[id] = String(v); },
      get innerHTML() { return OUT.html[id] || ''; },
      set textContent(v) { OUT.text[id] = String(v); },
      get textContent() { return OUT.text[id] || ''; },
      classList: { toggle(c, on) { OUT.cls[id + '|' + c] = !!on; }, add() {}, remove() {} },
      style: {}, click() {},
    };
    return (els[id] = e);
  }
  const layerRows = layers.map(L => ({
    querySelector(sel) {
      const key = ({ '.layer-h': 'h', '.layer-E': 'E', '.layer-gamma': 'gamma', '.layer-gsat': 'gsat', '.layer-ew': 'ew' })[sel];
      return { value: key && L[key] !== undefined && L[key] !== null ? String(L[key]) : '', classList: { add() {}, remove() {} } };
    },
  }));
  const document = {
    getElementById: el,
    querySelectorAll(sel) { return sel === '#layersBody tr' ? layerRows : []; },
  };
  const selectedState = { soilMode: IN.soilMode === 'r0' ? 'r0' : 'phi' };
  let distrSpacingManual = !!IN.distrSpacingManual;
  let lastReportHTML = '';
  const renderMath = () => {};

  // ── код страницы ──
    const MASK_ROW = label => `<div class="check-row">${label}<div class="gauge-row"><span class="gauge-pct">×××</span><div class="bar-wrap"></div></div></div>`;
const G = 9.81; // перевод тс → кН (1 тс = 9,81 кН) — используется и в recalcAll, и в drawScheme
const rad = deg => deg*Math.PI/180;
const fmtU = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';   // без маски — для значений, производных только от ввода
  const fmt = (v,d=2) => MASK ? '×××' : fmtU(v,d);
const tx = (v,d=2) => MASK ? '×××' : (isFinite(v) ? v.toFixed(d).replace('.','{,}') : '?');
const DS = s => s.split('@@').map(x => `$$${x}$$`).join('');
const verdictP = (cond, okT, failT) => MASK ? '' : `<p><b class="${cond?'v-ok':'v-fail'}">${cond?'✓ ':'✗ '}${cond?okT:failT}</b></p>`;
// Строка сводки с процентом использования и шкалой (ok/warn/bad — 3 уровня)
function gaugeRowHtml(label, pct, opts){
  opts = opts || {};
  if (MASK) return MASK_ROW(label);
  const cls = opts.colorClass || (pct>100?'bad':(pct>90?'warn':'ok'));
  const color = cls==='bad' ? '#ef4444' : cls==='warn' ? 'var(--warn)' : 'var(--green)';
  const barPct = Math.min(Math.max(pct,0),100);
  const note = opts.note ? `<div class="note">${opts.note}</div>` : '';
  return `<div class="check-row">${label}${note}
    <div class="gauge-row">
      <span class="gauge-pct" style="color:${color}">${pct.toFixed(0)}%</span>
      <div class="bar-wrap"><div class="bar" style="width:${barPct}%;background:${color}"></div></div>
    </div>
  </div>`;
}
// Строка сводки прошёл/не прошёл — без числового значения (бейдж)
function badgeRowHtml(label, ok, text, note){
  if (MASK) return MASK_ROW(label);
  const noteHtml = note ? `<div class="note">${note}</div>` : '';
  return `<div class="check-row badge-row"><span>${label}${noteHtml}</span><span class="badge ${ok?'ok':'fail'}">${text}</span></div>`;
}


  function settlementSchemeSvg(prof, g){
  if(!prof || !prof.layBounds.length) return '';
  const { pts, layBounds, hc, totalDepth } = prof;
  const reached = hc !== null;
  const zMax = (reached && !MASK) ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;
  const W = 470, top = 74, plotH = 300, bottom = 62;
  const H = top + plotH + bottom;
  const sz = plotH / zMax;                       // px на метр глубины
  const yOf = z => top + z*sz;
  const xs0 = 30, xs1 = 205;                     // разрез грунта
  const xp0 = 255, xp1 = 455;                    // график напряжений
  const sigMax = Math.max(...pts.map(p=>Math.max(p.zp, p.zg02)), 0.001) * 1.08;
  const xOfSig = v => xp0 + (v/sigMax)*(xp1-xp0);
  const fills = ['#c8a165','#8aa3b5','#a7b58a','#b58a8a','#9a8ab5','#8ab5ab'];
  const fmtN = (v,d=1) => isFinite(v) ? v.toFixed(d).replace('.',',') : '—';

  let out = `<svg viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--sans);max-width:${W}px;display:block;margin:0 auto;">`;

  // --- слои грунта ---
  layBounds.forEach((L,i)=>{
    if(L.z0 >= zMax) return;
    const y0 = yOf(L.z0), y1 = yOf(Math.min(L.z1, zMax));
    const cut = L.z1 > zMax;
    out += `<rect x="${xs0}" y="${y0}" width="${xs1-xs0}" height="${y1-y0}" fill="${fills[i%fills.length]}" fill-opacity="0.38" stroke="#64748b" stroke-width="1"/>`;
    out += `<line x1="${xs1}" y1="${y1}" x2="${xp1}" y2="${y1}" stroke="#64748b" stroke-width="0.6" stroke-dasharray="2,4"/>`;
    if(y1-y0 > 26){
      out += `<text x="${(xs0+xs1)/2}" y="${(y0+y1)/2-3}" fill="#64748b" font-size="11" text-anchor="middle">слой ${i+1}: h = ${fmtN(L.h)} м${cut?' (частично)':''}</text>`;
      out += `<text x="${(xs0+xs1)/2}" y="${(y0+y1)/2+11}" fill="#64748b" font-size="10.5" text-anchor="middle">E = ${fmtN(L.E,0)} МПа, γ = ${fmtN(L.gamma,2)} т/м³</text>`;
    } else if(y1-y0 > 12){
      out += `<text x="${(xs0+xs1)/2}" y="${(y0+y1)/2+4}" fill="#64748b" font-size="10" text-anchor="middle">${i+1}: h=${fmtN(L.h)} м, E=${fmtN(L.E,0)}</text>`;
    }
    out += `<text x="${xs0-4}" y="${y1+3}" fill="#64748b" font-size="9.5" text-anchor="end">${fmtN(Math.min(L.z1,zMax),2)}</text>`;
  });
  out += `<text x="${xs0-4}" y="${top+3}" fill="#64748b" font-size="9.5" text-anchor="end">0</text>`;
  out += `<text x="${xs0-4}" y="${top-8}" fill="#64748b" font-size="9.5" text-anchor="end">z, м</text>`;

  // --- уровень грунтовых вод ---
  if(isFinite(g.zw)){
    if(g.zw > 0 && g.zw < zMax){
      const yw = yOf(g.zw);
      out += `<line x1="${xs0-8}" y1="${yw}" x2="${xp1+6}" y2="${yw}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="3,3"/>`;
      out += `<text x="${xs0+4}" y="${yw-4}" fill="#2563eb" font-size="10.5" font-weight="600">УГВ: z = ${fmtN(g.zw,2)} м</text>`;
    }
  }

  // --- фундамент над границей z=0 ---
  let sf = sz; if(g.Bm*sf > xs1-xs0-30) sf = (xs1-xs0-30)/g.Bm;
  const fw = g.Bm*sf, fh = Math.max(10, g.hfm*sf), fx = (xs0+xs1)/2 - fw/2;
  const cw = Math.min(fw*0.9, Math.max(14, g.c1m*sf)), cx = (xs0+xs1)/2 - cw/2;
  const groundY = Math.min(top-4, Math.max(top-6-Math.min(g.Dm*sf, 52), 10));
  const fyTop = top - fh;
  // УГВ выше подошвы: линия между уровнем земли и подошвой (схематично, пропорционально глубине)
  if(isFinite(g.gwl) && g.zw <= 0 && g.Dm > 0){
    const yW = groundY + Math.min(1, g.gwl/g.Dm)*(top-groundY);
    out += `<line x1="${xs0-8}" y1="${yW}" x2="${xs1+8}" y2="${yW}" stroke="#2563eb" stroke-width="1.6" stroke-dasharray="6,3"/>`;
    out += `<path d="M${xs1-22},${yW-9} L${xs1-10},${yW-9} L${xs1-16},${yW} Z" fill="none" stroke="#2563eb" stroke-width="1.3"/>`;
    out += `<text x="${xs0-4}" y="${yW-4}" fill="#2563eb" font-size="10.5" font-weight="600">УГВ = ${fmtN(g.gwl,2)} м</text>`;
  }
  out += `<rect x="${cx}" y="${Math.min(groundY,fyTop)-14}" width="${cw}" height="${fyTop-Math.min(groundY,fyTop)+14}" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>`;
  out += `<rect x="${fx}" y="${fyTop}" width="${fw}" height="${fh}" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>`;
  out += `<line x1="${xs0}" y1="${groundY}" x2="${fx-4}" y2="${groundY}" stroke="#64748b" stroke-width="1.2"/><line x1="${fx+fw+4}" y1="${groundY}" x2="${xs1}" y2="${groundY}" stroke="#64748b" stroke-width="1.2"/>`;
  out += `<text x="${xs0}" y="${groundY-4}" fill="#64748b" font-size="9.5">уровень земли, D = ${fmtN(g.Dm,2)} м</text>`;
  out += `<text x="${fx+fw+5}" y="${top-fh/2+3}" fill="#64748b" font-size="9.5">B = ${fmtN(g.Bm,2)} м</text>`;

  // --- график напряжений ---
  out += `<line x1="${xp0}" y1="${top}" x2="${xp0}" y2="${yOf(zMax)}" stroke="#64748b" stroke-width="1"/>`;
  out += `<line x1="${xp0}" y1="${top}" x2="${xp1}" y2="${top}" stroke="#64748b" stroke-width="1"/>`;
  out += `<text x="${(xp0+xp1)/2}" y="${top-22}" fill="#64748b" font-size="10.5" text-anchor="middle">напряжения, тс/м²</text>`;
  [0, 0.5, 1].forEach(f=>{
    const v = sigMax/1.08*f, x = xOfSig(v);
    out += `<line x1="${x}" y1="${top-3}" x2="${x}" y2="${top}" stroke="#64748b" stroke-width="1"/><text x="${x}" y="${top-6}" fill="#64748b" font-size="9.5" text-anchor="middle">${MASK ? '×××' : fmtN(v,1)}</text>`;
  });
  const poly = key => pts.map(p=>`${xOfSig(p[key]).toFixed(1)},${yOf(Math.min(p.z,zMax)).toFixed(1)}`).join(' ');
  out += `<polyline points="${poly('zp')}" fill="none" stroke="#3b82f6" stroke-width="2"/>`;
  out += `<polyline points="${poly('zg02')}" fill="none" stroke="#f4b942" stroke-width="2" stroke-dasharray="6,3"/>`;
  // легенда
  const ly = top + plotH + 16;
  out += `<line x1="${xp0}" y1="${ly}" x2="${xp0+22}" y2="${ly}" stroke="#3b82f6" stroke-width="2"/><text x="${xp0+27}" y="${ly+3}" fill="#64748b" font-size="10.5">σ<tspan font-size="8" dy="2">zp</tspan><tspan dy="-2"> — доп. давление</tspan></text>`;
  out += `<line x1="${xp0}" y1="${ly+16}" x2="${xp0+22}" y2="${ly+16}" stroke="#f4b942" stroke-width="2" stroke-dasharray="6,3"/><text x="${xp0+27}" y="${ly+19}" fill="#64748b" font-size="10.5">0,2·σ<tspan font-size="8" dy="2">zg</tspan><tspan dy="-2"> — 20 % бытового</tspan></text>`;

  // --- линия нижней границы сжимаемой толщи ---
  if(reached && !MASK){
    const yH = yOf(hc);
    const a = pts.find((p,i)=>i>0 && p.z>=hc) || pts[pts.length-1];
    const xC = xOfSig(a.zp);
    out += `<line x1="${xs0-8}" y1="${yH}" x2="${xp1+6}" y2="${yH}" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="7,3"/>`;
    out += `<circle cx="${xC}" cy="${yH}" r="4" fill="none" stroke="#ef4444" stroke-width="1.8"/>`;
    out += `<text x="${xp1}" y="${yH-6}" fill="#ef4444" font-size="12" font-weight="600" text-anchor="end">H<tspan font-size="9" dy="2">c</tspan><tspan dy="-2"> = ${MASK ? '×××' : fmtN(hc,2)} м</tspan></text>`;
    out += `<text x="${xp0}" y="${ly+35}" fill="#ef4444" font-size="10.5">H<tspan font-size="8" dy="2">c</tspan><tspan dy="-2"> — граница сжимаемой толщи</tspan></text>`;
  } else if(!MASK){
    out += `<text x="${(xp0+xp1)/2}" y="${yOf(zMax)-8}" fill="#ef4444" font-size="11.5" font-weight="600" text-anchor="middle">сжимаемая толща не пройдена — добавьте слои${prof.need && prof.need.extra ? ' ещё ≈ ' + fmtN(prof.need.extra,1) + ' м' : ''}</text>`;
  }
  out += `</svg>`;
  return out;
}


  function drawScheme(B, bw, eccW, p1, p2, q1, q2, wx){
  q1 = q1||0; q2 = q2||0; wx = wx||{};
  const padTop = 26; // место сверху под стрелки/подпись пригрузки Q1/Q2
  const w=380, h=210+padTop;
  const scale = 260/B;
  const x0 = w/2 - (B*scale)/2;
  const yFooting = 40+padTop;
  const footH = 22;
  const barHmax = 50;
  const pMax = Math.max(p1, p2, 1);
  const h1 = barHmax*Math.max(p1,0)/pMax, h2 = barHmax*Math.max(p2,0)/pMax;
  const xWallC = w/2 + eccW*scale; // центр стены со смещением
  const wallXL = xWallC - bw*scale/2, wallXR = xWallC + bw*scale/2; // грани стены
  const groundY = yFooting-30; // условный уровень поверхности грунта (верх стены на схеме)

  // Стрелки пригрузки Q1 (слева от стены) / Q2 (справа от стены) на консолях подошвы
  function ledgeArrows(xa, xb, q, label, anchor){
    const width = xb-xa;
    if(width < 12) return ''; // консоль слишком узкая для отображения
    const n = Math.max(1, Math.min(4, Math.round(width/26)));
    let arrows = '';
    if(q > 0.5){
      for(let i=0;i<n;i++){
        const xi = xa + (i+0.5)*width/n;
        arrows += `<line x1="${xi}" y1="${groundY-16}" x2="${xi}" y2="${groundY-1}" stroke="#f4b942" stroke-width="1.3"/>
        <path d="M${xi-3},${groundY-6} L${xi},${groundY-1} L${xi+3},${groundY-6}" fill="none" stroke="#f4b942" stroke-width="1.3"/>`;
      }
    }
    const labelX = anchor==='start' ? xa+2 : anchor==='end' ? xb-2 : (xa+xb)/2;
    return `${arrows}
    <line x1="${xa}" y1="${groundY}" x2="${xb}" y2="${groundY}" stroke="#f4b942" stroke-width="1"/>
    <text x="${labelX}" y="${groundY-19}" fill="#f4b942" font-size="10" text-anchor="${anchor}">${label}=${(q/G).toFixed(1)}</text>`;
  }

  // уровень грунтовых вод: линия между уровнем земли и подошвой (схематично) либо ниже подошвы
  let waterLine = '';
  if(wx.hasGwl){
    const yBase = yFooting+footH;
    const above = wx.hwAbs > 0;
    const yW = above ? yBase - Math.min(1, wx.hwAbs/Math.max(wx.D1,0.01))*(yBase-groundY) : yBase + 16;
    const lab = above ? `УГВ = ${wx.gwl.toFixed(2)} м` : `УГВ на ${(wx.gwl-wx.D1).toFixed(2)} м ниже подошвы`;
    waterLine = `<line x1="${x0-8}" y1="${yW}" x2="${x0+B*scale+8}" y2="${yW}" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="6,3"/>
      <path d="M${x0+B*scale+12},${yW-8} L${x0+B*scale+24},${yW-8} L${x0+B*scale+18},${yW+1} Z" fill="none" stroke="#2563eb" stroke-width="1.3"/>
      <text x="${x0-4}" y="${yW-4}" fill="#2563eb" font-size="10">${lab}</text>`;
  }
  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--sans);">
    <rect class="scheme-bg" width="${w}" height="${h}" fill="#ffffff" rx="8"/>
    <!-- оси координат: X вдоль B (вправо), Z вниз -->
    <g stroke="#475569" stroke-width="1.3" fill="#475569" font-size="12" font-weight="600">
      <line x1="8" y1="14" x2="38" y2="14"/><path d="M38,10.5 L45,14 L38,17.5 Z" stroke="none"/>
      <text x="48" y="18" stroke="none">X (вдоль B)</text>
      <line x1="8" y1="14" x2="8" y2="40"/><path d="M4.5,40 L8,47 L11.5,40 Z" stroke="none"/>
      <text x="14" y="46" stroke="none">Z</text>
    </g>
    <!-- ось подошвы (для наглядности смещения) -->
    <line x1="${w/2}" y1="${groundY}" x2="${w/2}" y2="${yFooting+footH+barHmax+30}" stroke="#64748b" stroke-width="1" stroke-dasharray="2,3"/>
    ${waterLine}
    <!-- пригрузка сбоку Q1 / Q2 -->
    ${ledgeArrows(x0, wallXL, q1, 'Q₁', 'start')}
    ${ledgeArrows(wallXR, x0+B*scale, q2, 'Q₂', 'end')}
    <!-- фундамент -->
    <rect class="scheme-elem" x="${x0}" y="${yFooting}" width="${B*scale}" height="${footH}" fill="#1e293b" stroke="#3b82f6"/>
    <!-- стена (со смещением eccW) -->
    <rect class="scheme-elem" x="${wallXL}" y="${groundY}" width="${bw*scale}" height="30" fill="#1e293b" stroke="#3b82f6"/>
    <!-- эпюра давления (трапеция при смещении) -->
    <polygon points="${x0},${yFooting+footH} ${x0+B*scale},${yFooting+footH} ${x0+B*scale},${yFooting+footH+h2} ${x0},${yFooting+footH+h1}" fill="rgba(192,54,44,0.15)" stroke="#c0362c"/>
    ${Array.from({length:7},(_,i)=>{const t=i/6; const xi=x0+t*(B*scale); const hi=h1+t*(h2-h1); return `<line x1="${xi}" y1="${yFooting+footH}" x2="${xi}" y2="${yFooting+footH+hi}" stroke="#c0362c" stroke-width="1"/>`;}).join('')}
    <text x="${x0+8}" y="${yFooting+footH+h1+14}" fill="#c0362c" font-size="10" text-anchor="start">σ₁=${MASK ? '×××' : (p1/G).toFixed(1)}</text>
    <text x="${x0+B*scale-8}" y="${yFooting+footH+h2+14}" fill="#c0362c" font-size="10" text-anchor="end">σ₂=${MASK ? '×××' : (p2/G).toFixed(1)}</text>
    <!-- размер B -->
    <line x1="${x0}" y1="${yFooting+footH+barHmax+34}" x2="${x0+B*scale}" y2="${yFooting+footH+barHmax+34}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0}" y1="${yFooting+footH+barHmax+30}" x2="${x0}" y2="${yFooting+footH+barHmax+38}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0+B*scale}" y1="${yFooting+footH+barHmax+30}" x2="${x0+B*scale}" y2="${yFooting+footH+barHmax+38}" stroke="#64748b" stroke-width="1"/>
    <text x="${x0+B*scale/2}" y="${yFooting+footH+barHmax+48}" fill="#64748b" font-size="11" text-anchor="middle">B = ${B.toFixed(2)} м${Math.abs(eccW)>0.001? `, e = ${eccW.toFixed(2)} м`:''}</text>
  </svg>`;
  document.getElementById('schemeWrap').innerHTML = svg;
}


  function recalcAll(){
  const Nk_t = parseFloat(document.getElementById('Nk').value); // тс/м, как введено пользователем
  const Nk = Nk_t*G; // кН/м, для расчёта (внутренне в СИ)
  const bw = parseFloat(document.getElementById('bw').value)/1000;
  const B = parseFloat(document.getElementById('B').value)/1000; // мм → м
  const hf = parseFloat(document.getElementById('hf').value)/1000;
  const D1 = parseFloat(document.getElementById('D1').value)/1000; // мм → м
  const D2 = parseFloat(document.getElementById('D2').value)/1000; // мм → м
  const D = (D1+D2)/2; // средняя глубина заложения — для формул, где нужно одно значение (осадка)

  // ---------- Грунтовые воды ----------
  const GWK = 9.81; // кН/м³ — вес воды
  const gwlRaw = parseFloat(document.getElementById('gwl').value);
  const hasGwl = isFinite(gwlRaw) && gwlRaw >= 0;
  const gSatKN = (parseFloat(document.getElementById('gammaSat').value) || 2.0)*G; // кН/м³
  const hwAbs = hasGwl ? Math.min(Math.max(D1 - gwlRaw, 0), Math.max(D1,D2)) : 0; // м — высота воды над подошвой
  const zwBase = hasGwl ? gwlRaw - D1 : Infinity;      // м — УГВ ниже подошвы (+) / выше подошвы (−)
  const hWetOf = Di => hasGwl ? Math.min(Di, hwAbs) : 0; // слой грунта над подошвой ниже УГВ, м
  const uw = GWK*hwAbs;                                   // кПа — давление воды на уровне подошвы
  const Uwall = uw*bw;                                    // кН/м — подпор, не компенсированный весом грунта на консолях (c1+c2+bw=B)
  const cover = parseFloat(document.getElementById('cover').value)/1000;
  const eccW = (parseFloat(document.getElementById('eccW').value) || 0)/1000; // мм → м, смещение оси стены от оси подошвы
  const fck = parseFloat(document.getElementById('fck').value);
  const fyk = parseFloat(document.getElementById('fyk').value);

  const gammaC = 1.5, gammaS = 1.15;
  const alphaCc = 0.85; // Национальное приложение к СП РК EN 1992-1-1, п. 3.1.6(1)
  const fcd = alphaCc*fck/gammaC;
  const fyd = fyk/gammaS;
  const fctm = 0.3*Math.pow(fck,2/3); // СП РК EN 1992-1-1 табл. 3.1, для fck ≤ 50

  // ---------- Два сочетания DA1 (Проектный подход 1) ----------
  const N1 = 1.35*Nk; // используется для армирования/среза
  const N2 = 1.0*Nk;  // используется для несущей способности грунта

  // ---------- Геометрия при возможном смещении стены (e) ----------
  const kernLimit = B/6;
  const eccWarn = Math.abs(eccW) > kernLimit + 1e-9; // равнодействующая вне ядра сечения
  const Bp = Math.max(0.05, B - 2*Math.abs(eccW)); // эффективная ширина B' = B-2e (НТП РК 07-01.4-2012)
  const xWallL = eccW - bw/2, xWallR = eccW + bw/2; // грани стены, координата от оси подошвы, м
  const c1 = B/2 + eccW - bw/2; // вылет консоли, сторона 1 (левая)
  const c2 = B/2 - eccW - bw/2; // вылет консоли, сторона 2 (правая)

  // ---------- Пригрузка сбоку Q1/Q2 на консолях подошвы — общая для эпюры давления и расчёта грунта ----------
  // Q = вес грунта над консолью (γ·D по своей стороне) + полезная (временная) нагрузка, заданная пользователем
  const soilMode = selectedState.soilMode;
  const Gf = 25*B*hf; // собственный вес фундамента, кН/м (принято γ=25 кН/м³ для ж/б)
  const gammaForQ = soilMode==='phi'
    ? parseFloat(document.getElementById('gamma').value)*G
    : parseFloat(document.getElementById('gammaR0').value)*G;
  const q1Live = (parseFloat(document.getElementById('q1_live').value)||0)*G; // тс/м² → кПа
  const q2Live = (parseFloat(document.getElementById('q2_live').value)||0)*G;
  const hWet1 = hWetOf(D1), hWet2 = hWetOf(D2);
  const Q1 = gammaForQ*(D1-hWet1) + (gSatKN-GWK)*hWet1 + q1Live; // кПа — пригрузка (эффективная, с взвешиванием ниже УГВ) + полезная нагрузка
  const Q2 = gammaForQ*(D2-hWet2) + (gSatKN-GWK)*hWet2 + q2Live;
  document.getElementById('q1TotalDisplay').textContent = fmtU(Q1/G,2);
  document.getElementById('q2TotalDisplay').textContent = fmtU(Q2/G,2);
  const Qmin = Math.min(Q1, Q2); // менее выгодная сторона — для несущей способности грунта
  const qSideDesc = `Q₁=${fmt(Q1/G)} / Q₂=${fmt(Q2/G)} тс/м²`;

  // ---------- Эпюра давления под подошвой (Сочетание 1, N1) — с учётом Q1/Q2 на консолях ----------
  // Валовая эпюра уравновешивает нагрузку стены + собств. вес фундамента + пригрузку на консолях;
  // расчётное (чистое) давление для изгиба/среза консоли = валовое минус собств. вес консоли и минус
  // пригрузка непосредственно над ней (эти нагрузки передаются в грунт локально, момента в консоли не создают)
  const x1c = (-B/2 + xWallL)/2; // центр тяжести площади консоли 1 относительно оси подошвы, м
  const x2c = (xWallR + B/2)/2;  // центр тяжести площади консоли 2
  const Q1_total = Q1*c1, Q2_total = Q2*c2; // кН/м — пригрузка на консолях (Сочетание 1)
  const V1_total = N1 + Gf + Q1_total + Q2_total - Uwall;
  const M1_total = N1*eccW + Q1_total*x1c + Q2_total*x2c; // момент относительно оси подошвы
  const sigma_gross = V1_total/B;
  const selfWeightP = 25*hf; // кПа — собственный вес фундамента на 1 м² плана
  const pGross = x => sigma_gross + 12*M1_total*x/(B*B*B); // валовая эпюра давления грунта под подошвой
  const pAt = x => x <= eccW ? pGross(x) - selfWeightP - Q1 : pGross(x) - selfWeightP - Q2; // чистое давление
  const p_edge1 = pAt(-B/2), p_edge2 = pAt(B/2); // давление у краёв подошвы (чистое, для армирования)
  const p_wallL = pAt(xWallL), p_wallR = pAt(xWallR); // давление у граней стены
  const p_edge1_gross = pGross(-B/2), p_edge2_gross = pGross(B/2); // валовое (реальное контактное) давление у краёв — для эпюры на схеме

  document.getElementById('loadResult').innerHTML = eccWarn
    ? `<div class="card fail"><div class="verdict fail">⚠ |e| = ${fmt(Math.abs(eccW))} м &gt; B/6 = ${fmt(kernLimit)} м — равнодействующая выходит за пределы ядра сечения, линейная эпюра давления некорректна (возможен отрыв части подошвы). Уменьшите e или увеличьте B.</div></div>`
    : '';

  // Расчётные сочетания (DA1) и материалы — не показываются отдельными карточками на экране,
  // полная выкладка приводится только в расчётной записке (см. lastReportHTML ниже)
  const qLineTex = (n, Di, hW, live, Qv) => (hasGwl && hW>0)
    ? `Q_${n} = \\gamma(D_${n}-h_{w${n}}) + (\\gamma_{sat}-\\gamma_w)\\,h_{w${n}} + q_{${n},вр} = ${tx(gammaForQ)}\\cdot ${tx(Di-hW)} + (${tx(gSatKN)}-${tx(GWK)})\\cdot ${tx(hW)} + ${tx(live)} = ${tx(Qv)}\\text{ кПа}`
    : `Q_${n} = \\gamma D_${n} + q_{${n},вр} = ${tx(gammaForQ)}\\cdot ${tx(Di)} + ${tx(live)} = ${tx(Qv)}\\text{ кПа}`;
  const waterNoteHtml = hasGwl ? `<p class="note">Учтены грунтовые воды: УГВ на глубине ${fmt(gwlRaw,2)} м от уровня земли со стороны 1 — ${zwBase>0 ? fmt(zwBase,2)+' м ниже подошвы' : fmt(-zwBase,2)+' м выше подошвы'}. Вес водонасыщенного грунта γ<sub>sat</sub> = ${fmt(gSatKN/G,2)} т/м³, вес воды γ<sub>w</sub> = 9,81 кН/м³. Грунт ниже воды принимается взвешенным (γ<sub>sat</sub> − γ<sub>w</sub>)${hwAbs>0 ? `; давление воды на уровне подошвы u<sub>w</sub> = γ<sub>w</sub>·h<sub>w</sub> = ${fmt(uw)} кПа (h<sub>w</sub> = ${fmt(hwAbs,2)} м), не компенсированный подпор под стеной U<sub>w</sub> = u<sub>w</sub>·b<sub>w</sub> = ${fmt(Uwall)} кН/м` : ''}.</p>` : '';
  const combosReportHtml = `<p>Применены два сочетания коэффициентов надёжности по Проектному подходу 1 (DA1, НТП РК 07-01.4-2012, Прил. А/Б): сочетание 1 ($\\gamma_G = 1{,}35$) — для расчёта конструкции фундамента (армирование, срез); сочетание 2 ($\\gamma_G = 1{,}0$, грунт ослаблен коэффициентами $\\gamma_{\\varphi'} = \\gamma_{c'} = 1{,}25$) — для проверки несущей способности основания.</p>
    ${DS(`N_k = ${tx(Nk_t)}\\text{ тс/м} = ${tx(Nk)}\\text{ кН/м}@@N_1 = 1{,}35\\,N_k = 1{,}35\\cdot ${tx(Nk)} = ${tx(N1)}\\text{ кН/м}@@N_2 = 1{,}0\\,N_k = ${tx(N2)}\\text{ кН/м}`)}
    <p><b>Пригрузка сбоку на консолях подошвы</b> — вес грунта обратной засыпки по своей стороне и полезная нагрузка (на каждой стороне — своя глубина $D$):</p>
    ${DS(qLineTex(1, D1, hWet1, q1Live, Q1) + '@@' + qLineTex(2, D2, hWet2, q2Live, Q2))}
    ${waterNoteHtml}
    <p><b>Геометрия.</b> Собственный вес фундамента (γ = 25 кН/м³) и вылеты консолей по обе стороны стены:</p>
    ${DS(`G_f = 25\\,B\\,h_f = 25\\cdot ${tx(B)}\\cdot ${tx(hf,3)} = ${tx(Gf)}\\text{ кН/м}`)}
    ${DS(`c_1 = \\frac{B}{2}+e-\\frac{b_w}{2} = \\frac{${tx(B)}}{2}+${tx(eccW,3)}-\\frac{${tx(bw,3)}}{2} = ${tx(c1,3)}\\text{ м}@@c_2 = \\frac{B}{2}-e-\\frac{b_w}{2} = \\frac{${tx(B)}}{2}-${tx(eccW,3)}-\\frac{${tx(bw,3)}}{2} = ${tx(c2,3)}\\text{ м}`)}
    ${DS(`B' = B-2|e| = ${tx(B)}-2\\cdot ${tx(Math.abs(eccW),3)} = ${tx(Bp)}\\text{ м}`)}
    ${eccWarn? `<p><b style="color:#c0392b;">⚠ |e| = ${fmt(Math.abs(eccW))} м &gt; B/6 = ${fmt(kernLimit)} м — равнодействующая выходит за пределы ядра сечения, линейная эпюра давления некорректна (возможен отрыв части подошвы). Уменьшите e или увеличьте B.</b></p>` : ''}`;

  const materialsReportHtml = `${DS(`f_{cd} = \\frac{\\alpha_{cc}f_{ck}}{\\gamma_c} = \\frac{${tx(alphaCc,2)}\\cdot ${tx(fck,0)}}{${tx(gammaC,1)}} = ${tx(fcd,2)}\\text{ МПа}@@f_{ctm} = 0{,}30\\,f_{ck}^{2/3} = 0{,}30\\cdot ${tx(fck,0)}^{2/3} = ${tx(fctm,2)}\\text{ МПа}@@f_{yd} = \\frac{f_{yk}}{\\gamma_s} = \\frac{${tx(fyk,0)}}{${tx(gammaS,2)}} = ${tx(fyd,1)}\\text{ МПа}`)}
    <p class="ref-note">α<sub>cc</sub> — Национальное приложение к СП РК EN 1992-1-1, п. 3.1.6(1); γ<sub>c</sub> = ${fmt(gammaC,1)}, γ<sub>s</sub> = ${fmt(gammaS,2)}.</p>`;

  // ---------- Несущая способность грунта (Сочетание 2, γR = 1,0) ----------
  let Rd, sigma_design, bearingOK, bearingReportHtml, soilDesc;

  if(soilMode==='phi'){
    const phi = parseFloat(document.getElementById('phi').value);
    const c = parseFloat(document.getElementById('c').value)*G; // тс/м² → кПа
    const gamma = parseFloat(document.getElementById('gamma').value)*G; // т/м³ → кН/м³
    const gammaBelow = (parseFloat(document.getElementById('gammaBelow').value)||parseFloat(document.getElementById('gamma').value))*G;
    const q = Qmin; // менее выгодная сторона — определяет несущую способность

    // Сочетание 2: γφ'=γc'=1,25 (группа M2, Табл. А.4 НТП РК)
    const gammaPhi=1.25, gammaCc=1.25;
    const phiD = Math.atan(Math.tan(rad(phi))/gammaPhi); // расчётный tanφ'
    const cD = c/gammaCc;

    // Коэффициенты несущей способности (НТП РК 07-01.4-2012, ф. 6.9)
    const Nq = Math.exp(Math.PI*Math.tan(phiD)) * Math.pow(Math.tan(Math.PI/4+phiD/2),2);
    const Nc = phi>0.01 ? (Nq-1)/Math.tan(phiD) : 5.14;
    const Ngamma = 2*(Nq-1)*Math.tan(phiD);
    // Форм-факторы для ленточного фундамента (L→∞): sq=sc=sγ=1, наклона нагрузки нет (H=0)

    const Vtotal = N2 + Gf + Q1*c1 + Q2*c2 - Uwall; // полная вертикальная нагрузка на уровне подошвы (вес фундамента + пригрузка на консолях − подпор воды)

    // вес грунта под подошвой в пределах B': выше УГВ — γ', ниже УГВ — γ_sat − γ_w
    const dW = hasGwl ? Math.min(Math.max(zwBase,0), Bp) : Bp;
    const gammaBelowEff = (gammaBelow*dW + (gSatKN-GWK)*(Bp-dW))/Bp;
    const R_ult = cD*Nc + q*Nq + 0.5*gammaBelowEff*Bp*Ngamma; // B' вместо B — эффективная ширина
    const gammaR = 1.0; // γR = 1,0 для группы R1 (DA1, НТП РК Табл. А.5)
    Rd = R_ult / gammaR;
    sigma_design = Vtotal/Bp;
    bearingOK = sigma_design <= Rd;
    soilDesc = `φ'=${fmt(phi,1)}° c'=${fmt(c/G)} тс/м² γ=${fmt(gamma/G)} т/м³`;

    const tanPhi = Math.tan(rad(phi)), tanPhiD = Math.tan(phiD);
    const t1 = cD*Nc, t2 = q*Nq, t3 = 0.5*gammaBelowEff*Bp*Ngamma;
    const uwTag = hwAbs>0 ? ' - U_w' : '', uwNum = hwAbs>0 ? ` - ${tx(Uwall)}` : '';
    bearingReportHtml = `
      <p>Основание проверено по несущей способности методом Бринч-Хансена (НТП РК 07-01.4-2012, ф. 6.9) при расчётном сочетании 2 (DA1): нагрузка $N_2 = 1{,}0N_k$, грунт ослаблен $\\gamma_{\\varphi'} = \\gamma_{c'} = 1{,}25$. Для ленточного фундамента ($L \\to \\infty$) коэффициенты формы равны 1, наклона нагрузки нет.</p>
      ${DS(`\\frac{R}{A} = c'_d\\,N_c + q\\,N_q + 0{,}5\\,\\gamma'\\,B'\\,N_\\gamma`)}
      <p><b>Шаг 1. Вертикальная нагрузка на уровне подошвы</b> (вес фундамента, пригрузка на консолях${hwAbs>0 ? ', подпор воды' : ''}) и эффективная ширина подошвы $B' = ${tx(Bp)}$ м:</p>
      ${DS(`V = N_2 + G_f + Q_1c_1 + Q_2c_2${uwTag} = ${tx(N2)} + ${tx(Gf)} + ${tx(Q1)}\\cdot ${tx(c1,3)} + ${tx(Q2)}\\cdot ${tx(c2,3)}${uwNum} = ${tx(Vtotal)}\\text{ кН/м}`)}
      <p><b>Шаг 2. Расчётные характеристики грунта</b> (сочетание 2):</p>
      ${DS(`\\tan\\varphi'_d = \\frac{\\tan\\varphi'}{\\gamma_{\\varphi'}} = \\frac{\\tan ${tx(phi,1)}^\\circ}{1{,}25} = \\frac{${tx(tanPhi,4)}}{1{,}25} = ${tx(tanPhiD,4)}\\;\\;\\Rightarrow\\;\\;\\varphi'_d = ${tx(phiD*180/Math.PI,1)}^\\circ@@c'_d = \\frac{c'}{\\gamma_{c'}} = \\frac{${tx(c)}}{1{,}25} = ${tx(cD)}\\text{ кПа}`)}
      <p><b>Шаг 3. Коэффициенты несущей способности:</b></p>
      ${DS(`N_q = e^{\\pi\\tan\\varphi'_d}\\tan^2\\!\\left(45^\\circ+\\frac{\\varphi'_d}{2}\\right) = e^{\\pi\\cdot ${tx(tanPhiD,4)}}\\cdot\\tan^2(${tx(45+phiD*90/Math.PI,1)}^\\circ) = ${tx(Math.exp(Math.PI*tanPhiD),3)}\\cdot ${tx(Math.pow(Math.tan(Math.PI/4+phiD/2),2),3)} = ${tx(Nq,3)}`)}
      ${DS(`N_c = \\frac{N_q-1}{\\tan\\varphi'_d} = \\frac{${tx(Nq,3)}-1}{${tx(tanPhiD,4)}} = ${tx(Nc,3)}@@N_\\gamma = 2\\,(N_q-1)\\tan\\varphi'_d = 2\\cdot(${tx(Nq,3)}-1)\\cdot ${tx(tanPhiD,4)} = ${tx(Ngamma,3)}`)}
      <p><b>Шаг 4. Пригрузка и вес грунта под подошвой.</b> В расчёт принимается менее выгодная сторона:</p>
      ${DS(`q = \\min(Q_1;\\,Q_2) = \\min(${tx(Q1)};\\,${tx(Q2)}) = ${tx(q)}\\text{ кПа}`)}
      ${hasGwl ? DS(`\\gamma' = \\frac{\\gamma'_0\\,d_w + (\\gamma_{sat}-\\gamma_w)(B'-d_w)}{B'} = \\frac{${tx(gammaBelow)}\\cdot ${tx(dW)} + (${tx(gSatKN)}-${tx(GWK)})\\cdot(${tx(Bp)}-${tx(dW)})}{${tx(Bp)}} = ${tx(gammaBelowEff)}\\text{ кН/м}^{3}`) + `<p>Вес грунта под подошвой в пределах глубины $B'$ принят с учётом воды: выше УГВ — введённое $\\gamma'_0$, ниже УГВ — взвешенный.</p>` : DS(`\\gamma' = ${tx(gammaBelow)}\\text{ кН/м}^{3}`)}
      <p><b>Шаг 5. Предельное сопротивление</b> — три слагаемых:</p>
      ${DS(`c'_dN_c = ${tx(cD)}\\cdot ${tx(Nc,3)} = ${tx(t1)}\\text{ кПа}`)}
      ${DS(`qN_q = ${tx(q)}\\cdot ${tx(Nq,3)} = ${tx(t2)}\\text{ кПа}`)}
      ${DS(`0{,}5\\gamma'B'N_\\gamma = 0{,}5\\cdot ${tx(gammaBelowEff)}\\cdot ${tx(Bp)}\\cdot ${tx(Ngamma,3)} = ${tx(t3)}\\text{ кПа}`)}
      ${DS(`R_{ult} = ${tx(t1)} + ${tx(t2)} + ${tx(t3)} = ${tx(R_ult)}\\text{ кПа} = ${tx(R_ult/G)}\\text{ тс/м}^{2}`)}
      ${DS(`R_d = \\frac{R_{ult}}{\\gamma_R} = \\frac{${tx(R_ult)}}{1{,}0} = ${tx(Rd)}\\text{ кПа}\\;\\;(\\gamma_R = 1{,}0,\\text{ группа R1})`)}
      <p><b>Шаг 6. Расчётное давление и проверка.</b></p>
      ${DS(`\\sigma = \\frac{V}{B'} = \\frac{${tx(Vtotal)}}{${tx(Bp)}} = ${tx(sigma_design)}\\text{ кПа} = ${tx(sigma_design/G)}\\text{ тс/м}^{2}`)}
      ${DS(`\\sigma = ${tx(sigma_design)}\\;${bearingOK?'\\le':'>'}\\;R_d = ${tx(Rd)}\\text{ кПа}@@\\frac{\\sigma}{R_d} = ${tx(sigma_design/Rd*100,0)}\\%`)}
      ${verdictP(bearingOK, 'Условие $\\sigma \\le R_d$ выполняется — несущая способность основания обеспечена.', 'Условие $\\sigma \\le R_d$ не выполняется — требуется увеличить ширину подошвы B.')}`;
  } else {
    const R0 = parseFloat(document.getElementById('R0').value)*G; // тс/м² → кПа
    const gammaR0 = parseFloat(document.getElementById('gammaR0').value)*G; // т/м³ → кН/м³
    const Vtotal = N2 + Gf + Q1*c1 + Q2*c2 - Uwall;
    // Упрощённая корректировка табличного R0 на глубину и ширину (аналог ф. 5.7 СП 22.13330 / СН РК);
    // глубинный член γII·(D-d0) заменён на (q-γII·d0) — так же, как в режиме φ'/c'/γ, позволяет
    // задать пригрузку сбоку вручную при подвале (уменьшить) или насыпи (увеличить) с одной стороны
    const k1=0.125, k2=0.25, b0=1, d0=2;
    const R = R0*(1 + k1*(Bp-b0)/b0) + k2*(Qmin - gammaR0*d0);
    Rd = R;
    sigma_design = Vtotal/Bp;
    bearingOK = sigma_design <= Rd;
    soilDesc = `R0=${fmt(R0/G,1)} тс/м² γ<sub>II</sub>=${fmt(gammaR0/G)} т/м³`;

    const uwTag0 = hwAbs>0 ? ' - U_w' : '', uwNum0 = hwAbs>0 ? ` - ${tx(Uwall)}` : '';
    bearingReportHtml = `
      <p>Расчётное сопротивление грунта основания принято по табличному значению $R_0$ и скорректировано на глубину заложения (с учётом пригрузки сбоку по менее выгодной стороне) и ширину подошвы (аналог ф. 5.7 СП 22.13330 / НТП РК 07-01.4-2012):</p>
      ${DS(`R = R_0\\left(1 + k_1\\,\\frac{B'-b_0}{b_0}\\right) + k_2\\,(q-\\gamma_{II}\\,d_0)`)}
      <p><b>Шаг 1. Вертикальная нагрузка и эффективная ширина</b> ($B' = ${tx(Bp)}$ м):</p>
      ${DS(`V = N_2 + G_f + Q_1c_1 + Q_2c_2${uwTag0} = ${tx(N2)} + ${tx(Gf)} + ${tx(Q1)}\\cdot ${tx(c1,3)} + ${tx(Q2)}\\cdot ${tx(c2,3)}${uwNum0} = ${tx(Vtotal)}\\text{ кН/м}`)}
      <p><b>Шаг 2. Расчётное сопротивление.</b> $q = \\min(Q_1;Q_2) = ${tx(Qmin)}$ кПа:</p>
      ${DS(`R = ${tx(R0)}\\left(1+${tx(k1,3)}\\cdot\\frac{${tx(Bp)}-${tx(b0,0)}}{${tx(b0,0)}}\\right) + ${tx(k2,2)}\\,(${tx(Qmin)}-${tx(gammaR0)}\\cdot ${tx(d0,0)}) = ${tx(R)}\\text{ кПа} = ${tx(R/G)}\\text{ тс/м}^{2}`)}
      <p><b>Шаг 3. Расчётное давление и проверка.</b></p>
      ${DS(`\\sigma = \\frac{V}{B'} = \\frac{${tx(Vtotal)}}{${tx(Bp)}} = ${tx(sigma_design)}\\text{ кПа}\\;${bearingOK?'\\le':'>'}\\;R = ${tx(Rd)}\\text{ кПа}@@\\frac{\\sigma}{R} = ${tx(sigma_design/Rd*100,0)}\\%`)}
      ${verdictP(bearingOK, 'Условие $\\sigma \\le R$ выполняется.', 'Условие $\\sigma \\le R$ не выполняется — требуется увеличить ширину подошвы B.')}`;
  }
  const bearingLabel = soilMode==='phi' ? 'R<sub>d</sub>' : 'R';
  const bearingRowHtml = gaugeRowHtml(`Несущая способность основания (σ/${bearingLabel})`, sigma_design/Rd*100);

  drawScheme(B, bw, eccW, p_edge1_gross, p_edge2_gross, Q1, Q2, {hasGwl, hwAbs, zwBase, gwl: gwlRaw, D1});

  // ---------- Осадка (по характеристической Nk) ----------
  // Давление, вызывающее осадку — не валовое N/B, а «нетто»: валовая нагрузка на подошву
  // (стена + собств. вес фундамента + пригрузка на консолях, все — характеристические)
  // минус природное (бытовое) давление грунта на глубине D, существовавшее до отрывки котлована —
  // это оно уже уплотнило грунт ниже подошвы, доп. осадку вызывает только избыток сверх него
  // (НТП РК 07-01.4-2012)
  const Vk_total = Nk + Gf + Q1*c1 + Q2*c2 - Uwall;
  // бытовое давление на уровне подошвы — эффективное: γ выше УГВ, (γsat − γw) ниже УГВ (по средней глубине D)
  const hWetAvg = hWetOf(D);
  const sigmaZg0 = gammaForQ*(D-hWetAvg) + (gSatKN-GWK)*hWetAvg; // кПа
  const p0_settle = Vk_total/B - sigmaZg0;
  let settleHtml, settleReportHtml, sSettleFinal, ngstIncomplete = false, settleProfile = null, settleSubs = [], settleDetailRows = '', ngstWarnMsg = '', settleNeed = null;
  {
    const rows = document.querySelectorAll('#layersBody tr');
    const p0 = p0_settle; // нетто-давление на уровне подошвы (см. выше)
    let z=0, s_total=0, detailRowsReport='';
    let sigmaZg = sigmaZg0; // эффективное бытовое давление на уровне подошвы, кПа
    let ngstReached = false;
    let lastPLayer = 0, lastSigmaZgMid = 0, lastZ = 0; // для предупреждения, если слоёв не хватило до НГСТ
    const maxSub = 0.4*B; // НТП РК 07-01.4-2012 — макс. толщина элементарного слоя для точности суммирования
    const pts = [{z:0, zp:p0, zg02:0.2*sigmaZg0}], layBounds = [], subs = [];
    let hc = null, zCum = 0, lastGammaEff = gammaForQ;
    rows.forEach(r=>{
      const h = parseFloat(r.querySelector('.layer-h').value);
      const E = parseFloat(r.querySelector('.layer-E').value);
      const gammaDry = (parseFloat(r.querySelector('.layer-gamma').value)||1.8)*G;
      const gSatLayer = (parseFloat(r.querySelector('.layer-gsat').value) || (gammaDry/G+0.2))*G;
      const EwRaw = parseFloat(r.querySelector('.layer-ew').value);
      const Ewet = (EwRaw > 0) ? EwRaw : E;
      layBounds.push({z0:zCum, z1:zCum+h, h, E, gamma:gammaDry/G, gsat:gSatLayer/G});
      const zl0 = zCum; zCum += h;
      if(ngstReached){
        detailRowsReport += `<tr style="color:#888;"><td>Слой h=${fmt(h,1)} м — ниже НГСТ, не учтён</td><td>—</td></tr>`;
        z += h; sigmaZg += gammaDry*h;
        return;
      }
      // Слой делится ровно по уровню грунтовых вод (часть выше воды и часть ниже), затем на подслои ≤0,4·B
      const zLayerStart = z;
      const segs = [];
      if(hasGwl && zwBase > zl0+1e-9 && zwBase < zl0+h-1e-9){
        segs.push({len: zwBase-zl0, wet:false}, {len: zl0+h-zwBase, wet:true});
      } else {
        segs.push({len: h, wet: hasGwl && zwBase <= zl0+1e-9});
      }
      let sLayerSum = 0, countedH = 0, nSub = 0;
      layerLoop:
      for(const sg of segs){
        const n = Math.max(1, Math.ceil(sg.len/maxSub)), subH = sg.len/n, Eseg = sg.wet ? Ewet : E;
        const gammaLayer = sg.wet ? (gSatLayer-GWK) : gammaDry;
        lastGammaEff = gammaLayer;
        for(let i=0;i<n;i++){
          nSub++;
          const subZmid = z + subH/2;
          const subSigmaZgMid = sigmaZg + gammaLayer*subH/2;
          const alpha = 1/(1+ (subZmid/B)); // коэфф. затухания давления по глубине (метод угла жёсткости 2:1 для полосы)
          const p_layer = p0*alpha; // доп. давление от нагрузки (σzp) в середине подслоя
          lastPLayer = p_layer; lastSigmaZgMid = subSigmaZgMid;
          pts.push({z:subZmid, zp:p_layer, zg02:0.2*subSigmaZgMid});
          const rec = {layer:layBounds.length, z0:z, z1:z+subH, h:subH, zMid:subZmid, alpha, szp:p_layer, szg:subSigmaZgMid, lim:0.2*subSigmaZgMid, E:Eseg, wet:sg.wet, ds:0, ngst:false};
          subs.push(rec);
          if(p_layer <= 0.2*subSigmaZgMid){
            const pa = pts[pts.length-2], pb = pts[pts.length-1];
            const d0 = pa.zp-pa.zg02, d1 = pb.zp-pb.zg02;
            hc = d0<=0 ? 0 : pa.z + (d0/(d0-d1))*(pb.z-pa.z);
            rec.ngst = true;
            ngstReached = true;
            sigmaZg += gammaLayer*subH; z += subH; lastZ = z;
            break layerLoop;
          }
          rec.ds = 0.8*p_layer*subH/Eseg; // мм (β=0.8 — НТП РК 07-01.4-2012, компрессионная модель)
          sLayerSum += rec.ds;
          countedH += subH;
          sigmaZg += gammaLayer*subH; z += subH; lastZ = z;
        }
      }
      s_total += sLayerSum;
      const subNote = nSub>1 ? `, ÷${nSub} подслоёв` : '';
      const eTxt = (segs.length===2 && Ewet!==E) ? `${fmt(E,0)} / ${fmt(Ewet,0)} (выше / ниже УГВ)` : (segs.length===1 && segs[0].wet ? fmt(Ewet,0) : fmt(E,0));
      const gwlNote = segs.length===2 ? ', УГВ внутри слоя' : '';
      if(ngstReached && countedH < h-1e-9){
        const rangeLabel = `Слой h=${fmt(h,1)} м${subNote}${gwlNote} — учтено ${fmt(zLayerStart,2)}–${fmt(zLayerStart+countedH,2)} м, ниже НГСТ`;
        detailRowsReport += `<tr><td>${rangeLabel}</td><td>Δs=${fmt(sLayerSum,2)} мм</td></tr>`;
      } else {
        const rowLabel = `Слой h=${fmt(h,1)} м, E=${eTxt} МПа${subNote}${gwlNote} (${fmt(zLayerStart,2)}–${fmt(z,2)} м от подошвы)`;
        detailRowsReport += `<tr><td>${rowLabel}</td><td>Δs=${fmt(sLayerSum,2)} мм</td></tr>`;
      }
    });
    sSettleFinal = s_total;
    ngstIncomplete = !ngstReached && rows.length>0; // заданных слоёв не хватило, чтобы дойти до НГСТ
    // если слоёв не хватило — оценка, на сколько метров глубже добавить слои (вес грунта — как у последнего слоя)
    let need = null;
    if(!ngstReached && rows.length>0 && p0>0){
      const zEnd = zCum;
      // моделируем добавление слоя подслоями той же толщины (0,4·B): ищем первый подслой, где σzp ≤ 0,2σzg
      for(let i=0; i<2000; i++){
        const zMid = zEnd + (i+0.5)*maxSub;
        if(p0/(1+zMid/B) <= 0.2*(sigmaZg + lastGammaEff*(i+0.5)*maxSub)){ need = {extra: Math.ceil((i+1)*maxSub*10)/10, zEst: zEnd+(i+1)*maxSub}; break; }
      }
    }
    settleProfile = {pts, layBounds, hc, totalDepth:zCum, need};
    settleNeed = need;
    settleSubs = subs;
    settleDetailRows = detailRowsReport;
    ngstWarnMsg = `⚠ НГСТ не достигнута в пределах заданных слоёв (на глубине ${fmt(lastZ,2)} м σzp=${fmt(lastPLayer/G,2)} тс/м² всё ещё &gt; 0,2·σzg=${fmt(0.2*lastSigmaZgMid/G,2)} тс/м²) — суммарная осадка ниже занижена. Добавьте ещё слоёв на бо́льшую глубину${need ? ` — по оценке ещё ≈ ${fmt(need.extra,1)} м (граница сжимаемой толщи ≈ на ${fmt(need.zEst,1)} м от подошвы, вес грунта как у последнего слоя)` : ''}.`;
    settleHtml = (ngstIncomplete && !MASK) ? `<div class="verdict fail">${ngstWarnMsg}</div>` : '';

    const fc = (v,d) => fmt(v,d).replace('.',',');
    let cumS = 0;
    const subTrs = subs.map((x,i)=>{
      cumS += x.ds;
      return `<tr${x.ngst?' style="color:#a12b25;font-weight:700;"':''}><td>${i+1}</td><td>${x.layer}${x.wet?' (ниже УГВ)':''}</td><td>${fc(x.z0,2)}–${fc(x.z1,2)}</td><td>${fc(x.h,2)}</td><td>${fc(x.zMid,2)}</td><td>${fc(x.alpha,3)}</td><td>${fc(x.szp/G,2)}</td><td>${fc(x.szg/G,2)}</td><td>${fc(x.lim/G,2)}</td><td>${fc(x.E,0)}</td><td>${x.ngst?'НГСТ':fc(x.ds,2)}</td><td>${x.ngst?'—':fc(cumS,2)}</td></tr>`;
    }).join('');
    const f0 = subs[0];
    const exampleHtml = f0 ? `<p>Пример для подслоя 1 ($z_1 = ${fc(f0.zMid,2)}$ м от подошвы):</p>
      ${DS(`\\alpha_1 = \\frac{1}{1+z_1/B} = \\frac{1}{1+${tx(f0.zMid)}/${tx(B)}} = ${tx(f0.alpha,3)}@@\\sigma_{zp,1} = \\alpha_1 p_0 = ${tx(f0.alpha,3)}\\cdot ${tx(p0)} = ${tx(f0.szp)}\\text{ кПа} = ${tx(f0.szp/1000,4)}\\text{ МПа}`)}
      ${DS(`\\Delta s_1 = 0{,}8\\,\\frac{\\sigma_{zp,1}\\,h_1}{E_1} = 0{,}8\\cdot\\frac{${tx(f0.szp/1000,4)}\\cdot ${tx(f0.h*1000,0)}}{${tx(f0.E,0)}} = ${tx(f0.ds,2)}\\text{ мм}`)}` : '';
    settleReportHtml = `
      <p>Осадка вычислена послойным (компрессионным) методом с накоплением природного давления и остановкой на нижней границе сжимаемой толщи (НГСТ), НТП РК 07-01.4-2012 (β = 0,8).</p>
      <p><b>Шаг 1. Нетто-давление на уровне подошвы.</b> Осадку вызывает не полное давление, а его избыток над природным давлением грунта, существовавшим до отрывки котлована (с учётом воды, если она есть):</p>
      ${DS(`V_k = N_k + G_f + Q_1c_1 + Q_2c_2${hasGwl && hwAbs>0 ? ' - U_w' : ''} = ${tx(Vk_total)}\\text{ кН/м}`)}
      ${DS(hasGwl && hWetAvg>0
        ? `\\sigma_{zg,0} = \\gamma(D-h_w)+(\\gamma_{sat}-\\gamma_w)h_w = ${tx(gammaForQ)}\\cdot ${tx(D-hWetAvg)} + (${tx(gSatKN)}-${tx(GWK)})\\cdot ${tx(hWetAvg)} = ${tx(sigmaZg0)}\\text{ кПа}`
        : `\\sigma_{zg,0} = \\gamma D = ${tx(gammaForQ)}\\cdot ${tx(D)} = ${tx(sigmaZg0)}\\text{ кПа}`)}
      ${DS(`p_0 = \\frac{V_k}{B} - \\sigma_{zg,0} = \\frac{${tx(Vk_total)}}{${tx(B)}} - ${tx(sigmaZg0)} = ${tx(p0)}\\text{ кПа} = ${tx(p0/G)}\\text{ тс/м}^{2}`)}
      <p><b>Шаг 2. Послойное суммирование.</b> Каждый слой делится на подслои по границам слоёв, по уровню грунтовых вод и не толще $0{,}4B = ${fmt(maxSub,2)}$ м. В середине подслоя определяются коэффициент затухания для полосы, дополнительное давление $\\sigma_{zp}$ и эффективное бытовое давление $\\sigma_{zg}$ (нарастает на $\\gamma h$, ниже УГВ — с взвешенным весом грунта). Суммирование прекращается, когда $\\sigma_{zp} \\le 0{,}2\\sigma_{zg}$:</p>
      ${DS(`\\alpha_i = \\frac{1}{1+z_i/B},\\quad \\sigma_{zp,i} = \\alpha_i\\,p_0,\\quad \\Delta s_i = 0{,}8\\,\\frac{\\sigma_{zp,i}\\,h_i}{E_i}`)}
      <table class="summary-table sub-table"><tr><th>№</th><th>Слой</th><th>z от–до, м</th><th>h<sub>i</sub>, м</th><th>z<sub>i</sub>, м</th><th>α</th><th>σ<sub>zp</sub>, тс/м²</th><th>σ<sub>zg</sub>, тс/м²</th><th>0,2σ<sub>zg</sub></th><th>E, МПа</th><th>Δs<sub>i</sub>, мм</th><th>Σs, мм</th></tr>${subTrs}</table>
      ${exampleHtml}
      <table class="summary-table">
        <tr><th>Слой</th><th>Приращение осадки</th></tr>
        ${detailRowsReport}
      </table>
      ${ngstReached? `<p>Достигнута нижняя граница сжимаемой толщи (НГСТ) — более глубокие слои (серым выше) в сумму осадки не включены: σzp ≤ 0,2·σzg (НТП РК 07-01.4-2012).</p>` : ''}
      ${ngstIncomplete? `<p><b style="color:#c0392b;">${ngstWarnMsg}</b></p>` : ''}
      ${DS(`s = \\sum \\Delta s_i = ${tx(s_total)}\\text{ мм}`)}`;
  }
  // график сжимаемой толщи (давления — в тс/м²)
  if(settleProfile){
    const profTf = {pts: settleProfile.pts.map(p=>({z:p.z, zp:p.zp/G, zg02:p.zg02/G})), layBounds: settleProfile.layBounds, hc: settleProfile.hc, totalDepth: settleProfile.totalDepth};
    document.getElementById('settleSchemeWrap').innerHTML = settlementSchemeSvg(profTf, {Bm:B, hfm:hf, Dm:D1, c1m:bw, zw:zwBase, gwl: hasGwl ? gwlRaw : Infinity});
  }
  const suVal = parseFloat(document.getElementById('suLimit').value);
  let suOk = true, settleRowHtml = '';
  if(ngstIncomplete && !MASK){
    suOk = false;
    settleRowHtml = badgeRowHtml(`Осадка: сжимаемая толща не пройдена${settleNeed ? ' — добавьте слои ещё ≈ ' + fmt(settleNeed.extra,1) + ' м' : ' (добавьте слои до НГСТ)'}`, false, '✗ не выполняется');
    settleReportHtml += `<p><b class="v-fail">✗ Сжимаемая толща не пройдена — осадка занижена, добавьте слои грунта на большую глубину.</b></p>`;
  } else if(!isNaN(suVal) && suVal>0){
    suOk = sSettleFinal <= suVal;
    settleRowHtml = gaugeRowHtml(`Осадка (${fmt(sSettleFinal)} мм из допустимых ${fmt(suVal,0)} мм)`, sSettleFinal/suVal*100);
    settleReportHtml += `<p><b class="${suOk?'v-ok':'v-fail'}">${suOk
      ? `✓ Осадка в пределах предельно допустимой (s = ${fmt(sSettleFinal)} мм ≤ S<sub>u</sub> = ${fmt(suVal,0)} мм)`
      : `✗ Осадка превышает предельно допустимую (s = ${fmt(sSettleFinal)} мм &gt; S<sub>u</sub> = ${fmt(suVal,0)} мм)`}</b></p>`;
  }
  document.getElementById('settleCard').classList.toggle('fail', ngstIncomplete && !MASK);
  document.getElementById('settleResult').innerHTML = settleHtml;
  renderMath(document.getElementById('settleResult'));

  // ---------- Армирование подошвы на изгиб (Сочетание 1, N1) ----------
  const d = hf - cover - 0.008; // рабочая высота (минус защитный слой и половина диаметра ~ Ø16)
  // Момент у каждой грани стены — трапециевидная эпюра давления (с учётом смещения e):
  // M = (c²/6)·(p_near + 2·p_far), p_near — у грани стены, p_far — у края подошвы
  const Med1 = (c1*c1/6)*(p_wallL + 2*p_edge1); // сторона 1
  const Med2 = (c2*c2/6)*(p_wallR + 2*p_edge2); // сторона 2
  const Med = Math.max(Med1, Med2); // расчётная арматура — по более нагруженной стороне
  const flexSide = Med1>=Med2 ? 1 : 2;

  const MedSI = Med; // кН·м на 1 м.п.
  // Прямой расчёт по СП РК EN 1992-1-1 §6.1 (упрощённый прямоугольный блок, без сжатой арматуры)
  const b_=1.0; // м, расчёт на 1 п.м.
  const MEd_MNm = Med/1000; // МН·м на 1 м
  const mu = MEd_MNm/(b_*d*d*fcd); // безразмерный момент (fcd в МПа=МН/м²)
  let As, z_lever, warn6_1='';
  if(mu>0.295){
    warn6_1 = '⚠ μ &gt; 0,295 (x/d &gt; 0,45) — требуется увеличить h<sub>f</sub> либо сжатая арматура (СП РК EN 1992-1-1 §5.6/§6.1)';
    As = 0;
  } else {
    const omegaF = 1-Math.sqrt(1-2*mu); // относительная высота сжатой зоны λξ (прямоугольный блок, λ=0,8, η=1)
    const zx = d*(1-omegaF/2);
    z_lever = Math.min(zx, 0.95*d);
    As = MEd_MNm/(z_lever*fyd) *1e6; // мм²/м (fyd в МПа=Н/мм², MEd в Н·м)
  }
  // As,min (СП РК EN 1992-1-1 §9.3.1.1 / §9.2.1.1)
  const As_min1 = 0.26*(fctm/fyk)*b_*1000*d*1000; // мм²/м
  const As_min2 = 0.0013*b_*1000*d*1000;
  const As_min = Math.max(As_min1, As_min2);
  const As_req = Math.max(As, As_min);

  // Фактически заданное армирование подошвы
  const barDia = parseFloat(document.getElementById('barDia').value);
  const barSpacing = parseFloat(document.getElementById('barSpacing').value);
  const As_prov = (Math.PI/4*barDia*barDia)*(1000/barSpacing); // мм²/м
  const flexOK = warn6_1==='' && As_prov >= As_req;

  // Распределительная арматура (перпендикулярно рабочей, вдоль стены) — не менее 20% от рабочей, СП РК EN 1992-1-1 §9.3.1.1(2)
  const distrDiaEl = document.getElementById('distrDia');
  const distrSpacingEl = document.getElementById('distrSpacing');
  const distrDia = parseFloat(distrDiaEl.value);
  const As_distrMin = 0.2*As_prov; // мм²/м
  const distrSpacingLimit = Math.floor(Math.min(3.5*hf*1000, 400)/50)*50; // мм, §9.3.1.1(3)
  let distrSpacing = parseFloat(distrSpacingEl.value);
  if(!distrSpacingManual || isNaN(distrSpacing)){
    distrSpacing = Math.max(50, Math.min(Math.floor(((Math.PI/4*distrDia*distrDia)*1000/As_distrMin)/50)*50, distrSpacingLimit));
    distrSpacingEl.value = distrSpacing;
    distrSpacingManual = false;
  }
  const As_distrProv = (Math.PI/4*distrDia*distrDia)*(1000/distrSpacing); // мм²/м
  const distrOK = As_distrProv >= As_distrMin;

  const flexRowHtml = (warn6_1 && !MASK)
    ? badgeRowHtml('Армирование подошвы на изгиб', false, 'НЕ ДОСТАТОЧНО', warn6_1.replace(/^⚠\s*/, ''))
    : gaugeRowHtml('Армирование подошвы на изгиб (A<sub>s,факт</sub>/A<sub>s,треб</sub>)', As_req/As_prov*100);
  const distrRowHtml = gaugeRowHtml('Поперечная арматура нижней сетки (≥20% от рабочей)', As_distrMin/As_distrProv*100);
  const uwF = hwAbs>0 ? ' - U_w' : '', uwFn = hwAbs>0 ? ` - ${tx(Uwall)}` : '';
  const flexReportHtml = `
    <p><b>Шаг 1. Эпюра давления под подошвой</b> (сочетание 1, $N_1$). Нагрузка на уровне подошвы и её момент относительно оси подошвы ($x_1$, $x_2$ — центры тяжести консолей, отсчитываются от оси подошвы):</p>
    ${DS(`V_1 = N_1 + G_f + Q_1c_1 + Q_2c_2${uwF} = ${tx(N1)} + ${tx(Gf)} + ${tx(Q1_total)} + ${tx(Q2_total)}${uwFn} = ${tx(V1_total)}\\text{ кН/м}`)}
    ${DS(`x_1 = \\frac{-B/2+x_{wL}}{2} = ${tx(x1c,3)}\\text{ м}@@x_2 = \\frac{x_{wR}+B/2}{2} = ${tx(x2c,3)}\\text{ м}`)}
    ${DS(`M_1 = N_1 e + Q_1c_1x_1 + Q_2c_2x_2 = ${tx(N1)}\\cdot ${tx(eccW,3)} + ${tx(Q1_total)}\\cdot(${tx(x1c,3)}) + ${tx(Q2_total)}\\cdot(${tx(x2c,3)}) = ${tx(M1_total)}\\text{ кН}{\\cdot}\\text{м/м}`)}
    ${DS(`\\sigma = \\frac{V_1}{B} = \\frac{${tx(V1_total)}}{${tx(B)}} = ${tx(sigma_gross)}\\text{ кПа}@@p(x) = \\sigma + \\frac{12\\,M_1\\,x}{B^3}`)}
    <p>Чистое давление для изгиба и среза консоли — давление грунта за вычетом собственного веса консоли и пригрузки над ней ($p_{чист} = p(x) - 25h_f - Q_i$), у края подошвы и у граней стены:</p>
    ${DS(`p_{кр,1} = p(-B/2) - 25h_f - Q_1 = ${tx(p_edge1_gross)} - ${tx(selfWeightP)} - ${tx(Q1)} = ${tx(p_edge1)}\\text{ кПа}@@p_{кр,2} = p(B/2) - 25h_f - Q_2 = ${tx(p_edge2_gross)} - ${tx(selfWeightP)} - ${tx(Q2)} = ${tx(p_edge2)}\\text{ кПа}`)}
    ${DS(`p_{гр,1} = p(x_{wL}) - 25h_f - Q_1 = ${tx(pGross(xWallL))} - ${tx(selfWeightP)} - ${tx(Q1)} = ${tx(p_wallL)}\\text{ кПа}@@p_{гр,2} = p(x_{wR}) - 25h_f - Q_2 = ${tx(pGross(xWallR))} - ${tx(selfWeightP)} - ${tx(Q2)} = ${tx(p_wallR)}\\text{ кПа}`)}
    <p><b>Шаг 2. Изгиб консоли у грани стены</b> — момент от трапециевидной эпюры чистого давления на 1 м длины стены (расчётная арматура — по более нагруженной стороне):</p>
    ${DS(`M_{Ed,1} = \\frac{c_1^2}{6}(p_{гр,1}+2p_{кр,1}) = \\frac{${tx(c1,3)}^2}{6}(${tx(p_wallL)}+2\\cdot ${tx(p_edge1)}) = ${tx(Med1)}\\text{ кН}{\\cdot}\\text{м/м}`)}
    ${DS(`M_{Ed,2} = \\frac{c_2^2}{6}(p_{гр,2}+2p_{кр,2}) = \\frac{${tx(c2,3)}^2}{6}(${tx(p_wallR)}+2\\cdot ${tx(p_edge2)}) = ${tx(Med2)}\\text{ кН}{\\cdot}\\text{м/м}`)}
    ${DS(`M_{Ed} = \\max(M_{Ed,1};\\,M_{Ed,2}) = ${tx(MedSI)}\\text{ кН}{\\cdot}\\text{м/м}\\;\\;(\\text{сторона }${flexSide})`)}
    <p><b>Шаг 3. Подбор арматуры</b> (СП РК EN 1992-1-1 §6.1, упрощённый прямоугольный блок). Рабочая высота и относительный момент:</p>
    ${DS(`d = h_f - a_1 - 0{,}008 = ${tx(hf,3)} - ${tx(cover,3)} - 0{,}008 = ${tx(d,3)}\\text{ м}`)}
    ${DS(`\\mu = \\frac{M_{Ed}}{b\\,d^2 f_{cd}} = \\frac{${tx(MedSI/1000,5)}}{1{,}0\\cdot ${tx(d,3)}^2\\cdot ${tx(fcd,2)}} = ${tx(mu,4)}\\;${mu<=0.295?'\\le':'>'}\\;0{,}295`)}
    ${warn6_1
      ? `<p><b class="v-fail">${warn6_1}</b></p>`
      : `${DS(`\\omega = 1-\\sqrt{1-2\\mu} = ${tx(1-Math.sqrt(1-2*mu),4)}@@z = d\\left(1-\\frac{\\omega}{2}\\right) \\le 0{,}95d = ${tx(z_lever,3)}\\text{ м}`)}
         ${DS(`A_{s,calc} = \\frac{M_{Ed}}{z\\,f_{yd}} = \\frac{${tx(MedSI/1000,5)}\\cdot 10^{6}}{${tx(z_lever,3)}\\cdot ${tx(fyd,1)}} = ${tx(As,0)}\\text{ мм}^{2}\\text{/м}`)}`}
    ${DS(`A_{s,min} = \\max\\left(0{,}26\\,\\frac{f_{ctm}}{f_{yk}};\\;0{,}0013\\right) b\\,d = \\max\\left(0{,}26\\cdot\\frac{${tx(fctm,2)}}{${tx(fyk,0)}};\\;0{,}0013\\right)\\cdot 1000\\cdot ${tx(d*1000,0)} = ${tx(As_min,0)}\\text{ мм}^{2}\\text{/м}`)}
    ${DS(`A_{s,req} = \\max(${tx(As,0)};\\;${tx(As_min,0)}) = ${tx(As_req,0)}\\text{ мм}^{2}\\text{/м}`)}
    ${DS(`A_{s,пр} = \\frac{\\pi\\varnothing^2}{4}\\cdot\\frac{1000}{s} = \\frac{\\pi\\cdot ${tx(barDia,0)}^2}{4}\\cdot\\frac{1000}{${tx(barSpacing,0)}} = ${tx(As_prov,0)}\\text{ мм}^{2}\\text{/м}\\;${As_prov>=As_req?'\\ge':'<'}\\;A_{s,req}@@\\frac{A_{s,req}}{A_{s,пр}} = ${tx(As_req/As_prov*100,0)}\\%`)}
    ${warn6_1 ? '' : verdictP(flexOK, 'Заданной арматуры достаточно ($A_{s,пр} \\ge A_{s,req}$).', `Заданной арматуры недостаточно — уменьшите шаг или увеличьте Ø (нужно ≥ ${fmt(As_req)} мм²/м).`)}
    <p><b>Шаг 4. Поперечная (распределительная) арматура нижней сетки</b> — не менее 20 % от рабочей (СП РК EN 1992-1-1 §9.3.1.1(2)):</p>
    ${DS(`A_{s,distr,min} = 0{,}2\\,A_{s,пр} = 0{,}2\\cdot ${tx(As_prov,0)} = ${tx(As_distrMin,0)}\\text{ мм}^{2}\\text{/м}`)}
    ${DS(`A_{s,distr} = \\frac{\\pi\\cdot ${tx(distrDia,0)}^2}{4}\\cdot\\frac{1000}{${tx(distrSpacing,0)}} = ${tx(As_distrProv,0)}\\text{ мм}^{2}\\text{/м}\\;${distrOK?'\\ge':'<'}\\;A_{s,distr,min}`)}
    ${verdictP(distrOK, 'Поперечной арматуры нижней сетки достаточно.', 'Поперечной арматуры нижней сетки недостаточно — уменьшите шаг или увеличьте Ø.')}`;

  // ---------- Срез (у грани стены, на расстоянии d) ----------
  // Сечение на расстоянии d от грани стены; поперечная сила = площадь трапеции давления до края подошвы
  const cShear1 = Math.max(c1-d, 0);
  const p_sec1 = pAt(xWallL - Math.min(d,c1));
  const VEd1 = cShear1>0 ? cShear1*(p_sec1+p_edge1)/2 : 0;
  const cShear2 = Math.max(c2-d, 0);
  const p_sec2 = pAt(xWallR + Math.min(d,c2));
  const VEd2 = cShear2>0 ? cShear2*(p_sec2+p_edge2)/2 : 0;
  const VEd = Math.max(VEd1, VEd2); // расчёт — по более нагруженной стороне
  const shearSide = VEd1>=VEd2 ? 1 : 2;
  const c_shear = shearSide===1 ? cShear1 : cShear2;
  const rho_l = Math.min(As_req/(b_*1000*d*1000), 0.02);
  const k_shear = Math.min(1+Math.sqrt(200/(d*1000)), 2.0);
  const CRdc = 0.18/1.5;
  const vmin = 0.035*Math.pow(k_shear,1.5)*Math.sqrt(fck);
  const VRdc_MPa = Math.max(CRdc*k_shear*Math.pow(100*rho_l*fck,1/3), vmin);
  const VRdc = VRdc_MPa*b_*1000*d*1000/1000; // кН/м (МПа·мм·мм /1000 = кН на м.п.)
  const shearOK = VEd <= VRdc;
  const stirDia = parseFloat(document.getElementById('stirDia').value);

  let shearReinfReportHtml = '';
  let shearFinalOK = shearOK;
  let shearGoverningVRd = VRdc;
  let stirMinOk = true;
  const hasStir = !shearOK && stirDia > 0;
  if(hasStir){
    // Хомуты у грани стены — ферменная модель, СП РК EN 1992-1-1 §6.2.3
    const stirLegs = parseFloat(document.getElementById('stirLegs').value);
    const stirSpacing = parseFloat(document.getElementById('stirSpacing').value);
    const Asw = stirLegs*(Math.PI/4*stirDia*stirDia); // мм², площадь хомутов в одном ряду
    const Asw_s = Asw/stirSpacing; // мм²/мм
    const z = 0.9*d; // м, плечо внутренней пары (стандартное упрощение)
    const cotTheta = 2.5; // принят пологий угол наклона наклонных трещин (min по §6.2.3(2))
    const fywd = fyk/gammaS;

    // Несущая способность по арматуре (форм. 6.8): (Asw/s)[мм²/мм]·z[мм]·fywd[Н/мм²]·cotθ = Н, /1000 = кН
    const VRds_kNm = (Asw_s*(z*1000)*fywd*cotTheta)/1000;

    // Предельное сопротивление по бетонной наклонной полосе (форм. 6.9), αcw=1, tanθ=1/cotθ
    const nu1 = 0.6*(1-fck/250);
    const tanTheta = 1/cotTheta;
    const VRdmax_MPa = (1*(z)*nu1*fcd)/(cotTheta+tanTheta); // МН/м (z в м, fcd в МН/м²=МПа)
    const VRdmax = VRdmax_MPa*1000; // кН/м

    // Минимальное армирование (§9.2.2(5))
    const rhow_min = 0.08*Math.sqrt(fck)/fyk;
    const Asw_s_min = rhow_min*b_*1000; // мм²/мм (b_=1м=1000мм, sinα=1)
    stirMinOk = Asw_s >= Asw_s_min;

    const stirOk = VEd <= VRds_kNm && VEd <= VRdmax && stirMinOk;
    shearFinalOK = stirOk;
    shearGoverningVRd = Math.min(VRds_kNm, VRdmax);

    shearReinfReportHtml = `
    <p><b>Хомуты у грани стены</b> рассчитаны по ферменной модели (СП РК EN 1992-1-1 §6.2.3, принято $\\cot\\theta = 2{,}5$ — наиболее пологий угол). Заданная раскладка: Ø${fmt(stirDia,0)}, ${fmt(stirLegs,0)} ветви(ей) на 1 п.м, шаг ${fmt(stirSpacing,0)} мм.</p>
    ${DS(`\\frac{A_{sw}}{s} = \\frac{n\\cdot\\pi\\varnothing^2/4}{s} = \\frac{${tx(stirLegs,0)}\\cdot\\pi\\cdot ${tx(stirDia,0)}^2/4}{${tx(stirSpacing,0)}} = ${tx(Asw_s,3)}\\text{ мм}^{2}\\text{/мм}@@z = 0{,}9\\,d = ${tx(z,3)}\\text{ м},\\quad f_{ywd} = \\frac{f_{yk}}{\\gamma_s} = ${tx(fywd,1)}\\text{ МПа}`)}
    ${DS(`V_{Rd,s} = \\frac{A_{sw}}{s}\\,z\\,f_{ywd}\\cot\\theta = ${tx(Asw_s,3)}\\cdot ${tx(z*1000,0)}\\cdot ${tx(fywd,1)}\\cdot 2{,}5\\,/\\,1000 = ${tx(VRds_kNm)}\\text{ кН/м}`)}
    ${DS(`\\nu_1 = 0{,}6\\left(1-\\frac{f_{ck}}{250}\\right) = ${tx(nu1,3)}@@V_{Rd,max} = \\frac{\\alpha_{cw}\\,z\\,\\nu_1 f_{cd}}{\\cot\\theta+\\tan\\theta} = \\frac{1{,}0\\cdot ${tx(z,3)}\\cdot ${tx(nu1,3)}\\cdot ${tx(fcd,2)}}{2{,}5+0{,}4}\\cdot 1000 = ${tx(VRdmax)}\\text{ кН/м}`)}
    ${DS(`\\rho_{w,min} = \\frac{0{,}08\\sqrt{f_{ck}}}{f_{yk}} = ${tx(rhow_min,5)}@@\\left(\\frac{A_{sw}}{s}\\right)_{min} = \\rho_{w,min}\\,b = ${tx(Asw_s_min,3)}\\text{ мм}^{2}\\text{/мм}\\;\\;\\Rightarrow\\;\\;${tx(Asw_s,3)}\\;${stirMinOk?'\\ge':'<'}\\;${tx(Asw_s_min,3)}`)}
    ${DS(`V_{Ed} = ${tx(VEd)}\\;${VEd<=Math.min(VRds_kNm,VRdmax)?'\\le':'>'}\\;\\min(V_{Rd,s};V_{Rd,max}) = ${tx(Math.min(VRds_kNm,VRdmax))}\\text{ кН/м}`)}
    ${verdictP(stirOk, 'Заданных хомутов достаточно.', 'Заданных хомутов недостаточно — уменьшите шаг, увеличьте Ø или число ветвей.')}
    <p>Хомуту нужна точка анкеровки с обеих сторон: снизу он цепляется за рабочую арматуру нижней сетки, сверху в подошве нет верхней сетки по расчёту, поэтому предусмотрен конструктивный анкерующий стержень (минимального диаметра, не по расчёту).</p>`;
  }

  const shearPct = hasStir ? (VEd/shearGoverningVRd*100) : (VEd/VRdc*100);
  const shearRowHtml = gaugeRowHtml(
    (hasStir && !MASK) ? 'Срез у грани стены — с хомутами (V<sub>Ed</sub>/V<sub>Rd</sub>)' : 'Срез у грани стены (V<sub>Ed</sub>/V<sub>Rd,c</sub>)',
    shearPct,
    (!hasStir && !shearOK) ? {note:'требуются хомуты — задайте Ø хомута в рамке «Армирование»'} : {}
  );
  const stirMinRowHtml = (hasStir && !MASK) ? badgeRowHtml('Минимальное армирование хомутов (§9.2.2(5))', stirMinOk, stirMinOk?'ДОСТАТОЧНО':'НЕ ДОСТАТОЧНО') : '';

  const reinfShearOK = bearingOK && suOk && flexOK && distrOK && shearFinalOK;
  document.getElementById('reinfShearResult').innerHTML = `${MASK ? INVITE_HTML : ''}<div class="card ${(MASK||reinfShearOK)?'':'fail'}">
    <div class="card-header"><span class="title">Выводы</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="export-btn secondary" onclick="openHelpModal()">📖 Справка</button>
        <button class="export-btn secondary" onclick="window.PSDPRO.openSaveCalcModal(exportDataFile)">💾 Сохранить</button>
        <button class="export-btn secondary" onclick="document.getElementById('importFileInput').click()">📂 Загрузить</button>
        <button class="export-btn" onclick="printReport()">🖨️ Расчётная записка</button>
      </div>
    </div>
    <div class="checks">
      ${bearingRowHtml}
      ${settleRowHtml}
      ${flexRowHtml}
      ${distrRowHtml}
      ${shearRowHtml}
      ${stirMinRowHtml}
    </div>
    <div style="height:12px;"></div>
  </div>`;
  renderMath(document.getElementById('reinfShearResult'));

  const shearReportHtml = `
    <p>Расчётное сечение — на расстоянии $d$ от грани стены (СП РК EN 1992-1-1, §6.2.2); поперечная сила — равнодействующая чистого давления между сечением и краем подошвы (трапеция).</p>
    ${DS(`c_{s,1} = c_1 - d = ${tx(c1,3)} - ${tx(d,3)} = ${tx(cShear1,3)}\\text{ м}@@c_{s,2} = c_2 - d = ${tx(c2,3)} - ${tx(d,3)} = ${tx(cShear2,3)}\\text{ м}`)}
    ${DS(`V_{Ed,1} = c_{s,1}\\cdot\\frac{p_{сеч,1}+p_{кр,1}}{2} = ${tx(cShear1,3)}\\cdot\\frac{${tx(p_sec1)}+${tx(p_edge1)}}{2} = ${tx(VEd1)}\\text{ кН/м}`)}
    ${DS(`V_{Ed,2} = c_{s,2}\\cdot\\frac{p_{сеч,2}+p_{кр,2}}{2} = ${tx(cShear2,3)}\\cdot\\frac{${tx(p_sec2)}+${tx(p_edge2)}}{2} = ${tx(VEd2)}\\text{ кН/м}`)}
    ${DS(`V_{Ed} = \\max(V_{Ed,1};\\,V_{Ed,2}) = ${tx(VEd)}\\text{ кН/м}\\;\\;(\\text{сторона }${shearSide})`)}
    <p><b>Сопротивление бетона без поперечной арматуры</b> (формулы 6.2.a/6.2.b; $C_{Rd,c} = 0{,}18/\\gamma_c = 0{,}12$):</p>
    ${DS(`\\rho_l = \\min\\left(\\frac{A_{s,req}}{b\\,d};\\;0{,}02\\right) = \\min\\left(\\frac{${tx(As_req,0)}}{1000\\cdot ${tx(d*1000,0)}};\\;0{,}02\\right) = ${tx(rho_l,5)}`)}
    ${DS(`k = \\min\\left(1+\\sqrt{\\frac{200}{d}};\\;2{,}0\\right) = \\min\\left(1+\\sqrt{\\frac{200}{${tx(d*1000,0)}}};\\;2{,}0\\right) = ${tx(k_shear,3)}`)}
    ${DS(`v_{min} = 0{,}035\\,k^{3/2}\\sqrt{f_{ck}} = 0{,}035\\cdot ${tx(k_shear,3)}^{3/2}\\cdot\\sqrt{${tx(fck,0)}} = ${tx(vmin,3)}\\text{ МПа}`)}
    ${DS(`C_{Rd,c}\\,k\\,(100\\rho_lf_{ck})^{1/3} = 0{,}12\\cdot ${tx(k_shear,3)}\\cdot(100\\cdot ${tx(rho_l,5)}\\cdot ${tx(fck,0)})^{1/3} = ${tx(CRdc*k_shear*Math.pow(100*rho_l*fck,1/3),3)}\\text{ МПа}`)}
    ${DS(`v_{Rd,c} = \\max(${tx(CRdc*k_shear*Math.pow(100*rho_l*fck,1/3),3)};\\;${tx(vmin,3)}) = ${tx(VRdc_MPa,3)}\\text{ МПа}`)}
    ${DS(`V_{Rd,c} = v_{Rd,c}\\,b\\,d = ${tx(VRdc_MPa,3)}\\cdot 1000\\cdot ${tx(d*1000,0)}\\,/\\,1000 = ${tx(VRdc)}\\text{ кН/м}`)}
    ${DS(`V_{Ed} = ${tx(VEd)}\\;${shearOK?'\\le':'>'}\\;V_{Rd,c} = ${tx(VRdc)}\\text{ кН/м}@@\\frac{V_{Ed}}{V_{Rd,c}} = ${tx(VEd/VRdc*100,0)}\\%`)}
    ${verdictP(shearOK, 'Хомуты по расчёту не требуются ($V_{Ed} \\le V_{Rd,c}$).', '$V_{Ed} > V_{Rd,c}$ — по расчёту требуются хомуты.')}
    ${shearReinfReportHtml}
    <p>Продавливание (§6.4) для непрерывного ленточного фундамента под стеной не проверяется — актуально только в местах опирания колонн на ленту (локальные утолщения).</p>`;

  // ---------- Расчётная записка (печатный отчёт) ----------
  const allOK = bearingOK && flexOK && shearFinalOK && suOk;
  const inputsReportHtml = `<table class="summary-table">
      <tr><th>Параметр</th><th>Значение</th></tr>
      <tr><td>N — нормативная нагрузка</td><td>${fmt(Nk_t)} тс/м</td></tr>
      <tr><td>b<sub>w</sub> — толщина стены</td><td>${fmt(bw*1000,0)} мм</td></tr>
      <tr><td>B — ширина подошвы</td><td>${fmt(B*1000,0)} мм</td></tr>
      <tr><td>h<sub>f</sub> — высота плитной части (подошвы)</td><td>${fmt(hf*1000,0)} мм</td></tr>
      <tr><td>D<sub>1</sub> / D<sub>2</sub> — глубина заложения (сторона 1/2)</td><td>${fmt(D1*1000,0)} / ${fmt(D2*1000,0)} мм</td></tr>
      <tr><td>a<sub>1</sub> — защитный слой арматуры</td><td>${fmt(cover*1000,0)} мм</td></tr>
      <tr><td>e — смещение оси стены от оси подошвы</td><td>${fmt(eccW*1000,0)} мм</td></tr>
      <tr><td>Полезная (временная) нагрузка, сторона 1/2</td><td>${fmt(q1Live/G)} / ${fmt(q2Live/G)} тс/м²</td></tr>
      <tr><td>Пригрузка сбоку Q₁/Q₂ (грунт+временная)</td><td>${qSideDesc}</td></tr>
      <tr><td>Грунт основания</td><td>${soilDesc}</td></tr>
      ${hasGwl ? `<tr><td>УГВ от уровня земли (сторона 1) / γ<sub>sat</sub></td><td>${fmt(gwlRaw,2)} м (${zwBase>0 ? fmt(zwBase,2)+' м ниже подошвы' : fmt(-zwBase,2)+' м выше подошвы'}) / ${fmt(gSatKN/G,2)} т/м³</td></tr>` : ''}
      <tr><td>Рабочая арматура нижней сетки</td><td>Ø${fmt(barDia,0)} шаг ${fmt(barSpacing,0)} мм, A${fmt(fyk,0)}</td></tr>
      <tr><td>Поперечная арматура нижней сетки</td><td>Ø${fmt(distrDia,0)} шаг ${fmt(distrSpacing,0)} мм, A${fmt(fyk,0)}</td></tr>
      <tr><td>Вертикальная арматура (хомуты)</td><td>${stirDia > 0 ? `Ø${fmt(stirDia,0)} шаг ${fmt(parseFloat(document.getElementById('stirSpacing').value),0)} мм` : 'не заданы (по расчёту не требуются)'}</td></tr>
    </table>`;
  const bearingPctReport = sigma_design/Rd*100;
  const settlePctReport = ngstIncomplete ? 100 : ((!isNaN(suVal) && suVal>0) ? sSettleFinal/suVal*100 : null);
  const flexPctReport = As_req/As_prov*100;
  const distrPctReport = As_distrMin/As_distrProv*100;
  const shearPctReport = hasStir ? VEd/shearGoverningVRd*100 : VEd/VRdc*100;
  const summaryRows = [
    ['Несущая способность основания', bearingPctReport, bearingOK],
    ...(settlePctReport!==null ? [['Осадка', settlePctReport, suOk]] : []),
    ['Армирование подошвы на изгиб', flexPctReport, flexOK],
    ['Поперечная арматура нижней сетки', distrPctReport, distrOK],
    ['Срез у грани стены', shearPctReport, shearFinalOK],
  ];
  const summaryReportHtml = `
    <div class="pr-summary ${allOK?'pass':'fail'}">
      <div class="elhead">Ленточный фундамент · ширина подошвы B = ${fmt(B*1000,0)} мм</div>
      <div class="verdict">${allOK ? 'Все проверки выполняются' : 'Не все проверки выполняются — см. разделы выше'}</div>
      <div class="pr-tiles five">
        ${summaryRows.map(([name,pct,ok])=>`<div class="pr-tile ${ok?'ok':'bad'}"><div class="lbl">${name}</div><div class="num">${pct.toFixed(0)}%</div><div class="sub">${ok?'выполняется':'НЕ выполняется'}</div></div>`).join('')}
      </div>
    </div>`;
  const qrShareUrl = '%%SHARE_URL%%';
  const qrImgDataUrl = '%%QR_IMG%%';
  const prDate = '%%DATE%%';
  const prQrBlock = qrImgDataUrl
    ? `<div class="pr-qrrow"><div class="pr-qr"><img src="${qrImgDataUrl}" alt="QR-код проверки расчёта"></div>
        <div class="pr-qrdesc"><strong>Повторное открытие расчёта</strong><br>Сканируйте QR-код: калькулятор PSD PRO откроется с теми же исходными данными для сверки результата.</div></div>`
    : `<p>Открыть калькулятор с этими исходными данными: <a href="${qrShareUrl}">${qrShareUrl}</a></p>`;
  // --- Заключение и допущения ---
  const adviceLen = name => {
    if(name.includes('Несущая')) return 'увеличьте ширину подошвы B или глубину заложения, уточните характеристики грунта';
    if(name.includes('Осадка')) return 'увеличьте ширину подошвы, уточните модули деформации и добавьте слои до нижней границы сжимаемой толщи';
    if(name.includes('Армирование')) return 'уменьшите шаг или увеличьте диаметр рабочей арматуры, при необходимости увеличьте h<sub>f</sub>';
    if(name.includes('Поперечная')) return 'уменьшите шаг или увеличьте диаметр поперечной арматуры нижней сетки';
    if(name.includes('Срез')) return 'задайте хомуты у грани стены (Ø, число ветвей, шаг) либо увеличьте высоту плитной части h<sub>f</sub>';
    return 'проверьте исходные данные';
  };
  const conclusionHtml = `<div class="steps">
    <p>${allOK ? '<b class="v-ok">✓ По результатам расчёта все проверки выполняются</b> — принятые ширина подошвы, высота плитной части и армирование удовлетворяют требованиям НТП РК 07-01.4-2012 и СП РК EN 1992-1-1 для заданных нагрузок и характеристик грунта.' : '<b class="v-fail">✗ Часть проверок не выполняется</b> — принятые решения требуют корректировки (рекомендации приведены ниже по каждой проверке).'}</p>
    <ul>${summaryRows.map(([name,pct,ok])=>`<li>${name}: использование ${fmt(pct,0)} % — <b class="${ok?'v-ok':'v-fail'}">${ok?'выполняется':'не выполняется'}</b>${ok ? '' : `. Рекомендация: ${adviceLen(name)}.`}</li>`).join('')}</ul>
  </div>`;
  lastReportHTML = `
    <div class="pr-head">
      <div class="pr-kicker">PSD PRO · Расчётная записка</div>
      <h1>Расчёт ленточного фундамента</h1>
      <div class="meta">
        <div class="ref">НТП РК 07-01.4-2012 — несущая способность основания, осадка;<br>СП РК EN 1992-1-1 — армирование подошвы, срез у грани стены</div>
        <div class="date">Дата формирования<br><strong>${prDate}</strong></div>
      </div>
    </div>
    <div class="pr-sec"><h2>1. Исходные данные</h2>${inputsReportHtml}</div>
    <div class="pr-sec"><h2>2. Нагрузки и расчётные сочетания</h2><div class="steps">${combosReportHtml}</div></div>
    <div class="pr-sec"><h2>3. Материалы</h2><div class="steps">${materialsReportHtml}</div></div>
    <div class="pr-sec pr-diagrams"><h2>4. Расчётная схема и эпюра давления</h2>
      <div class="pr-diagram"><img src="Картинки/Ленточный-фундамент.png" alt="Расчётная схема ленточного фундамента">${document.getElementById('schemeWrap').innerHTML}</div>
    </div>
    <div class="pr-sec"><h2>5. Несущая способность основания</h2><div class="steps">${bearingReportHtml}</div></div>
    <div class="pr-sec"><h2>6. Осадка</h2><div class="steps">${settleReportHtml}</div></div>
    <div class="pr-sec"><h2>7. Эпюра давления и армирование подошвы (изгиб)</h2><div class="steps">${flexReportHtml}</div></div>
    <div class="pr-sec"><h2>8. Срез у грани стены</h2><div class="steps">${shearReportHtml}</div></div>
    <div class="pr-sec"><h2>9. Результаты расчёта</h2>${summaryReportHtml}</div>
    <div class="pr-sec"><h2>10. Заключение</h2>${conclusionHtml}</div>
    <div class="pr-sec pr-verify-inline"><h2>11. Проверка расчёта по QR-коду</h2>${prQrBlock}</div>
    <div class="pr-foot"><strong>Область применения:</strong> ленточный фундамент мелкого заложения под стену — несущая способность и осадка основания,
      армирование подошвы и срез у грани стены. Документ сформирован автоматически калькулятором PSD PRO (www.psdpro.kz); результат подлежит проверке инженером.</div>
  `;

}


  recalcAll();
  if (!MASK && opts.report) OUT.report = lastReportHTML;
  return OUT;
}

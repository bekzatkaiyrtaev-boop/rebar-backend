// ==================== УТИЛИТЫ ====================
const G = 9.81; // тс → кН
const fmt = (v,d=2) => isFinite(v) ? v.toFixed(d) : '—';
const clamp = (x,lo,hi) => Math.max(lo, Math.min(hi, x));
function renderMath(el){
  if (window.renderMathInElement){
    renderMathInElement(el, { delimiters: [
      {left:"$$", right:"$$", display:true},
      {left:"$", right:"$", display:false}
    ], throwOnError:false });
  }
}
function gaugeRowHtml(label, pct, opts){
  opts = opts || {};
  const cls = opts.colorClass || (pct>100?'bad':(pct>90?'warn':'ok'));
  const color = cls==='bad' ? '#ef4444' : cls==='warn' ? 'var(--warn)' : 'var(--green)';
  const barPct = Math.min(Math.max(pct,0),100);
  const note = opts.note ? `<div class="note">${opts.note}</div>` : '';
  return `<div class="check-row">${label}${note}
    <div class="gauge-row"><span class="gauge-pct" style="color:${color}">${pct.toFixed(0)}%</span>
    <div class="bar-wrap"><div class="bar" style="width:${barPct}%;background:${color}"></div></div></div></div>`;
}
function badgeRowHtml(label, ok, text, note){
  const noteHtml = note ? `<div class="note">${note}</div>` : '';
  return `<div class="check-row badge-row"><span>${label}${noteHtml}</span><span class="badge ${ok?'ok':'fail'}">${text}</span></div>`;
}
function closeHelpModal(){ document.getElementById('helpModal').style.display = 'none'; }

// ==================== СХЕМА ЭПЮРЫ ДАВЛЕНИЯ ПОД ПОДОШВОЙ (план, 4 угла) ====================
function drawPressureScheme(Bm, Lm, c1mm, c2mm, eB, eL, pTR, pTL, pBR, pBL, eB0, eL0){
  const w=300, h=280;
  const padSide=46, padTop=26, padBottom=44;
  const availW = w-2*padSide, availH = h-padTop-padBottom;
  const scale = Math.min(availW/Bm, availH/Lm);
  const rectW = Bm*scale, rectH = Lm*scale;
  const x0 = w/2 - rectW/2, y0 = padTop + (availH-rectH)/2;
  const cx = x0+rectW/2, cy = y0+rectH/2;
  const colW = (c1mm/1000)*scale, colH = (c2mm/1000)*scale;
  const colCx = cx + (eB0||0)*scale, colCy = cy - (eL0||0)*scale; // центр колонны со смещением от центра подошвы

  const corners = [
    {x:x0+rectW, y:y0,        val:pTR, ax:'start', ay:'-6'},
    {x:x0,       y:y0,        val:pTL, ax:'end',   ay:'-6'},
    {x:x0+rectW, y:y0+rectH,  val:pBR, ax:'start', ay:'14'},
    {x:x0,       y:y0+rectH,  val:pBL, ax:'end',   ay:'14'}
  ];
  const cMax = corners.reduce((a,b)=>b.val>a.val?b:a);
  const cMin = corners.reduce((a,b)=>b.val<a.val?b:a);

  const rx = cx + eB*scale, ry = cy - eL*scale; // точка приложения равнодействующей

  const cornerLabels = corners.map(c=>{
    const uplift = c.val < 0;
    const color = uplift ? '#f4b942' : '#c0362c';
    const dx = c.ax==='start' ? 6 : -6;
    return `<text x="${c.x+dx}" y="${c.y+parseFloat(c.ay)}" fill="${color}" font-size="11" text-anchor="${c.ax}">${uplift?'⚠ ':''}${(c.val).toFixed(2)}</text>`;
  }).join('');

  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--sans);">
    <defs>
      <linearGradient id="pgGrad" x1="${cMin.x}" y1="${cMin.y}" x2="${cMax.x}" y2="${cMax.y}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#3a5578"/>
      </linearGradient>
    </defs>
    <!-- оси симметрии подошвы -->
    <line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y0+rectH}" stroke="#64748b" stroke-width="1" stroke-dasharray="2,3"/>
    <line x1="${x0}" y1="${cy}" x2="${x0+rectW}" y2="${cy}" stroke="#64748b" stroke-width="1" stroke-dasharray="2,3"/>
    <!-- оси координат: X вдоль B (вправо), Y вдоль L (вверх) -->
    <g stroke="#475569" stroke-width="1.3" fill="#475569" font-size="12" font-weight="600">
      <line x1="${x0+rectW+4}" y1="${cy}" x2="${x0+rectW+30}" y2="${cy}"/>
      <path d="M${x0+rectW+30},${cy-3.5} L${x0+rectW+37},${cy} L${x0+rectW+30},${cy+3.5} Z" stroke="none"/>
      <text x="${x0+rectW+8}" y="${cy-6}" stroke="none">X</text>
      <line x1="${cx}" y1="${y0-3}" x2="${cx}" y2="${y0-17}"/>
      <path d="M${cx-3.5},${y0-17} L${cx},${y0-24} L${cx+3.5},${y0-17} Z" stroke="none"/>
      <text x="${cx+7}" y="${y0-12}" stroke="none">Y</text>
    </g>
    <!-- подошва в плане, залита градиентом давления -->
    <rect x="${x0}" y="${y0}" width="${rectW}" height="${rectH}" fill="url(#pgGrad)" fill-opacity="0.5" stroke="#3b82f6" stroke-width="1.5"/>
    <!-- колонна в плане -->
    <rect x="${colCx-colW/2}" y="${colCy-colH/2}" width="${colW}" height="${colH}" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <!-- точка приложения равнодействующей -->
    <line x1="${rx-5}" y1="${ry}" x2="${rx+5}" y2="${ry}" stroke="#7dd3a8" stroke-width="1.5"/>
    <line x1="${rx}" y1="${ry-5}" x2="${rx}" y2="${ry+5}" stroke="#7dd3a8" stroke-width="1.5"/>
    ${cornerLabels}
    <!-- размеры колонны c1 (под колонной) и c2 (справа) -->
    <g stroke="#0f172a" fill="#0f172a" stroke-width="1" font-size="9.5">
      <line x1="${colCx-colW/2}" y1="${colCy+colH/2+7}" x2="${colCx+colW/2}" y2="${colCy+colH/2+7}"/>
      <line x1="${colCx-colW/2}" y1="${colCy+colH/2+4}" x2="${colCx-colW/2}" y2="${colCy+colH/2+10}"/>
      <line x1="${colCx+colW/2}" y1="${colCy+colH/2+4}" x2="${colCx+colW/2}" y2="${colCy+colH/2+10}"/>
      <text x="${colCx}" y="${colCy+colH/2+19}" text-anchor="middle" stroke="none">c₁ = ${c1mm.toFixed(0)}</text>
      <line x1="${colCx+colW/2+7}" y1="${colCy-colH/2}" x2="${colCx+colW/2+7}" y2="${colCy+colH/2}"/>
      <line x1="${colCx+colW/2+4}" y1="${colCy-colH/2}" x2="${colCx+colW/2+10}" y2="${colCy-colH/2}"/>
      <line x1="${colCx+colW/2+4}" y1="${colCy+colH/2}" x2="${colCx+colW/2+10}" y2="${colCy+colH/2}"/>
      <text x="${colCx+colW/2+13}" y="${colCy+3}" stroke="none">c₂ = ${c2mm.toFixed(0)}</text>
    </g>
    <!-- размер B -->
    <line x1="${x0}" y1="${y0+rectH+16}" x2="${x0+rectW}" y2="${y0+rectH+16}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0}" y1="${y0+rectH+12}" x2="${x0}" y2="${y0+rectH+20}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0+rectW}" y1="${y0+rectH+12}" x2="${x0+rectW}" y2="${y0+rectH+20}" stroke="#64748b" stroke-width="1"/>
    <text x="${cx}" y="${y0+rectH+30}" fill="#64748b" font-size="11" text-anchor="middle">B = ${Bm.toFixed(2)} м</text>
    <!-- размер L -->
    <line x1="${x0-14}" y1="${y0}" x2="${x0-14}" y2="${y0+rectH}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0-18}" y1="${y0}" x2="${x0-10}" y2="${y0}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0-18}" y1="${y0+rectH}" x2="${x0-10}" y2="${y0+rectH}" stroke="#64748b" stroke-width="1"/>
    <text x="${x0-24}" y="${cy}" fill="#64748b" font-size="11" text-anchor="middle" transform="rotate(-90 ${x0-24} ${cy})">L = ${Lm.toFixed(2)} м</text>
    ${(Math.abs(eB0||0)>0.0005 || Math.abs(eL0||0)>0.0005) ? `<text x="${cx}" y="${y0+rectH+42}" fill="#64748b" font-size="10" text-anchor="middle">e_B = ${((eB0||0)*1000).toFixed(0)} мм, e_L = ${((eL0||0)*1000).toFixed(0)} мм</text>` : ''}
  </svg>`;
  document.getElementById('pressureSchemeWrap').innerHTML = svg;
}

// ==================== СХЕМА РАЗРЕЗА ФУНДАМЕНТА (колонна, глубина, пригруз) ====================
function drawGeomScheme(c1mm, c2mm, Bmm, Lmm, hfmm, Dmm, covermm, N, Hx, Gsur, eB0mm, Mx, gwlM){
  const w=300, h=290;
  const Bm = Bmm/1000, c1m = c1mm/1000;
  const shoulderArea = (Bmm/1000)*(Lmm/1000) - (c1mm/1000)*(c2mm/1000); // м² — площадь уступов подошвы (за пределами колонны)
  const qSur = shoulderArea>0.01 ? Gsur/shoulderArea : 0; // тс/м² — эквивалентная равномерно распределённая интенсивность пригруза
  const scale = 210/Bm;
  const footW = Bm*scale, colW = c1m*scale;
  const footH = 24, colH = 66;
  const x0 = w/2 - footW/2;
  const colCx = w/2 + ((eB0mm||0)/1000)*scale; // центр колонны со смещением от центра подошвы
  const xColL = colCx - colW/2, xColR = colCx + colW/2;
  const yFooting = 168, yColTop = yFooting - colH, groundY = yFooting - 26;

  function soilHatch(xa, xb, y){
    const n = Math.max(1, Math.round((xb-xa)/16));
    let out='';
    for(let i=0;i<n;i++){
      const xi = xa + (i+0.5)*(xb-xa)/n;
      out += `<line x1="${xi+7}" y1="${y}" x2="${xi-3}" y2="${y+10}" stroke="#64748b" stroke-width="1"/>`;
    }
    return out;
  }
  function surchargeArrows(xa, xb, y){
    if(xb-xa < 10) return '';
    const n = Math.max(1, Math.min(4, Math.round((xb-xa)/26)));
    let out = `<line x1="${xa}" y1="${y-14}" x2="${xb}" y2="${y-14}" stroke="#f4b942" stroke-width="1"/>`;
    for(let i=0;i<n;i++){
      const xi = xa + (i+0.5)*(xb-xa)/n;
      out += `<line x1="${xi}" y1="${y-14}" x2="${xi}" y2="${y-2}" stroke="#f4b942" stroke-width="1.2"/>
      <path d="M${xi-3},${y-7} L${xi},${y-2} L${xi+3},${y-7}" fill="none" stroke="#f4b942" stroke-width="1.2"/>`;
    }
    return out;
  }

  // момент M_x (в плоскости разреза, вдоль B): дуга над колонной со стрелкой на конце;
  // M_x > 0 — по часовой стрелке (слева направо, смещает равнодействующую в +X), M_x < 0 — наоборот
  function momentArc(cx0, yTop, a, M){
    if(!(Math.abs(M) > 0.05)) return '';
    const dir = M > 0 ? 1 : -1, ye = yTop - 5, rv = 27;
    const xs = cx0 - dir*a, xe = cx0 + dir*a;          // начало и конец дуги
    const head = `M${xe},${yTop-0.5} L${xe-4},${ye-4} L${xe+4},${ye-4} Z`;
    return `<path d="M${xs},${ye} A${a},${rv} 0 0 ${dir>0?1:0} ${xe},${ye}" fill="none" stroke="#c0362c" stroke-width="2"/>
      <path d="${head}" fill="#c0362c"/>
      <text x="${cx0-a-6}" y="${ye-rv+8}" fill="#c0362c" font-size="11" font-style="italic" text-anchor="end">Mx=${fmt(M,1)} тс·м</text>`;
  }

  let waterLine = '';
  if(isFinite(gwlM)){
    const yBase = yFooting+footH, dm = Dmm/1000;
    const yW = gwlM<=dm ? groundY + (gwlM/dm)*(yBase-groundY) : yBase + 52;
    const lab = gwlM<=dm ? `УГВ = ${fmt(gwlM,2)} м от поверхности` : `УГВ = ${fmt(gwlM,2)} м (ниже подошвы)`;
    waterLine = `<line x1="${x0-6}" y1="${yW}" x2="${x0+footW+6}" y2="${yW}" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="6,3"/>
      <path d="M${x0+footW+10},${yW-8} L${x0+footW+22},${yW-8} L${x0+footW+16},${yW+1} Z" fill="none" stroke="#2563eb" stroke-width="1.3"/>
      <text x="${x0+2}" y="${yW+11}" fill="#2563eb" font-size="10">${lab}</text>`;
  }
  const hasGsur = Gsur>0.05;
  const svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--sans);">
    <!-- оси координат: X вдоль B (вправо), Z вниз -->
    <g stroke="#475569" stroke-width="1.3" fill="#475569" font-size="12" font-weight="600">
      <line x1="10" y1="16" x2="40" y2="16"/>
      <path d="M40,12.5 L47,16 L40,19.5 Z" stroke="none"/>
      <text x="50" y="20" stroke="none">X (вдоль B)</text>
      <line x1="10" y1="16" x2="10" y2="44"/>
      <path d="M6.5,44 L10,51 L13.5,44 Z" stroke="none"/>
      <text x="16" y="50" stroke="none">Z</text>
    </g>
    <!-- N -->
    <line x1="${colCx}" y1="${yColTop-38}" x2="${colCx}" y2="${yColTop-4}" stroke="#c0362c" stroke-width="2"/>
    <path d="M${colCx-5},${yColTop-12} L${colCx},${yColTop-3} L${colCx+5},${yColTop-12}" fill="none" stroke="#c0362c" stroke-width="2"/>
    <text x="${colCx+(Math.abs(Mx)>0.05?30:8)}" y="${yColTop-22}" fill="#c0362c" font-size="12" font-style="italic">N=${fmt(N,1)} тс</text>
    ${Math.abs(Hx)>0.05 ? `
    <line x1="${colCx+58}" y1="${yColTop-34}" x2="${colCx+84}" y2="${yColTop-34}" stroke="#c0362c" stroke-width="1.6"/>
    <path d="M${colCx+76},${yColTop-39} L${colCx+85},${yColTop-34} L${colCx+76},${yColTop-29}" fill="none" stroke="#c0362c" stroke-width="1.6"/>
    <text x="${colCx+58}" y="${yColTop-40}" fill="#c0362c" font-size="10" font-style="italic">Hx=${fmt(Hx,1)} тс</text>` : ''}
    ${momentArc(colCx, yColTop, Math.min(22, colW/2-3), Mx)}
    <!-- колонна -->
    <rect x="${xColL}" y="${yColTop}" width="${colW}" height="${colH}" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <text x="${colCx}" y="${yColTop-46}" fill="#64748b" font-size="10" text-anchor="middle">c1=${fmt(c1mm,0)}</text>
    <!-- грунт + пригруз на уступах -->
    ${soilHatch(x0, xColL, groundY)}
    ${soilHatch(xColR, x0+footW, groundY)}
    <line x1="${x0}" y1="${groundY}" x2="${xColL}" y2="${groundY}" stroke="#64748b" stroke-width="1.4"/>
    <line x1="${xColR}" y1="${groundY}" x2="${x0+footW}" y2="${groundY}" stroke="#64748b" stroke-width="1.4"/>
    ${hasGsur ? surchargeArrows(x0, xColL, groundY) + surchargeArrows(xColR, x0+footW, groundY) : ''}
    ${hasGsur ? `<text x="${w/2}" y="${groundY-18}" fill="#f4b942" font-size="10" text-anchor="middle">q=${fmt(qSur,2)} тс/м²</text>` : ''}
    ${waterLine}
    <!-- подошва -->
    <rect x="${x0}" y="${yFooting}" width="${footW}" height="${footH}" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <!-- арматура понизу + защитный слой a -->
    <line x1="${x0+8}" y1="${yFooting+footH-6}" x2="${x0+footW-8}" y2="${yFooting+footH-6}" stroke="#c0362c" stroke-width="1.6"/>
    <line x1="${x0+footW+4}" y1="${yFooting+footH-6}" x2="${x0+footW+4}" y2="${yFooting+footH}" stroke="#64748b" stroke-width="1"/>
    <text x="${x0+footW+8}" y="${yFooting+footH-1}" fill="#64748b" font-size="10">a=${fmt(covermm,0)}</text>
    <!-- D (глубина заложения) -->
    <line x1="${x0-22}" y1="${groundY}" x2="${x0-14}" y2="${groundY}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0-22}" y1="${yFooting+footH}" x2="${x0-14}" y2="${yFooting+footH}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0-18}" y1="${groundY}" x2="${x0-18}" y2="${yFooting+footH}" stroke="#64748b" stroke-width="1"/>
    <text x="${x0-24}" y="${(groundY+yFooting+footH)/2}" fill="#64748b" font-size="10" text-anchor="middle" transform="rotate(-90 ${x0-24} ${(groundY+yFooting+footH)/2})">D=${fmt(Dmm,0)}</text>
    <!-- hf -->
    <line x1="${x0+footW+22}" y1="${yFooting}" x2="${x0+footW+30}" y2="${yFooting}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0+footW+22}" y1="${yFooting+footH}" x2="${x0+footW+30}" y2="${yFooting+footH}" stroke="#64748b" stroke-width="1"/>
    <line x1="${x0+footW+26}" y1="${yFooting}" x2="${x0+footW+26}" y2="${yFooting+footH}" stroke="#64748b" stroke-width="1"/>
    <text x="${x0+footW+33}" y="${yFooting+footH/2+3}" fill="#64748b" font-size="10">hf=${fmt(hfmm,0)}</text>
    <!-- B -->
    <line x1="${x0}" y1="${yFooting+footH+16}" x2="${x0+footW}" y2="${yFooting+footH+16}" stroke="#64748b" stroke-width="1"/>
    <text x="${w/2}" y="${yFooting+footH+30}" fill="#64748b" font-size="11" text-anchor="middle">B = ${Bm.toFixed(2)} м</text>
  </svg>`;
  document.getElementById('geomSchemeWrap').innerHTML = svg;
}

// ==================== ГРАФИК СЖИМАЕМОЙ ТОЛЩИ (разрез: фундамент, слои, σzp и 0,2σzg) ====================
function settlementSchemeSvg(prof, g){
  if(!prof || !prof.layBounds.length) return '';
  const { pts, layBounds, hc, totalDepth } = prof;
  const reached = hc !== null;
  const zMax = reached ? Math.min(totalDepth, hc*1.25+0.3) : totalDepth;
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
    out += `<line x1="${x}" y1="${top-3}" x2="${x}" y2="${top}" stroke="#64748b" stroke-width="1"/><text x="${x}" y="${top-6}" fill="#64748b" font-size="9.5" text-anchor="middle">${fmtN(v,1)}</text>`;
  });
  const poly = key => pts.map(p=>`${xOfSig(p[key]).toFixed(1)},${yOf(Math.min(p.z,zMax)).toFixed(1)}`).join(' ');
  out += `<polyline points="${poly('zp')}" fill="none" stroke="#3b82f6" stroke-width="2"/>`;
  out += `<polyline points="${poly('zg02')}" fill="none" stroke="#f4b942" stroke-width="2" stroke-dasharray="6,3"/>`;
  // легенда
  const ly = top + plotH + 16;
  out += `<line x1="${xp0}" y1="${ly}" x2="${xp0+22}" y2="${ly}" stroke="#3b82f6" stroke-width="2"/><text x="${xp0+27}" y="${ly+3}" fill="#64748b" font-size="10.5">σ<tspan font-size="8" dy="2">zp</tspan><tspan dy="-2"> — доп. давление</tspan></text>`;
  out += `<line x1="${xp0}" y1="${ly+16}" x2="${xp0+22}" y2="${ly+16}" stroke="#f4b942" stroke-width="2" stroke-dasharray="6,3"/><text x="${xp0+27}" y="${ly+19}" fill="#64748b" font-size="10.5">0,2·σ<tspan font-size="8" dy="2">zg</tspan><tspan dy="-2"> — 20 % бытового</tspan></text>`;

  // --- линия нижней границы сжимаемой толщи ---
  if(reached){
    const yH = yOf(hc);
    const a = pts.find((p,i)=>i>0 && p.z>=hc) || pts[pts.length-1];
    const xC = xOfSig(a.zp);
    out += `<line x1="${xs0-8}" y1="${yH}" x2="${xp1+6}" y2="${yH}" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="7,3"/>`;
    out += `<circle cx="${xC}" cy="${yH}" r="4" fill="none" stroke="#ef4444" stroke-width="1.8"/>`;
    out += `<text x="${xp1}" y="${yH-6}" fill="#ef4444" font-size="12" font-weight="600" text-anchor="end">H<tspan font-size="9" dy="2">c</tspan><tspan dy="-2"> = ${fmtN(hc,2)} м</tspan></text>`;
    out += `<text x="${xp0}" y="${ly+35}" fill="#ef4444" font-size="10.5">H<tspan font-size="8" dy="2">c</tspan><tspan dy="-2"> — граница сжимаемой толщи</tspan></text>`;
  } else {
    out += `<text x="${(xp0+xp1)/2}" y="${yOf(zMax)-8}" fill="#ef4444" font-size="11.5" font-weight="600" text-anchor="middle">сжимаемая толща не пройдена — добавьте слои${prof.need && prof.need.extra ? ' ещё ≈ ' + fmtN(prof.need.extra,1) + ' м' : ''}</text>`;
  }
  out += `</svg>`;
  return out;
}

// ==================== ПЕРЕКЛЮЧАТЕЛИ РЕЖИМОВ ====================
const selectedState = { soilMode:'phi' };
// N_k — по умолчанию авторасчёт N/1,2 (см. тултип у поля); ручной ввод отключает автопересчёт
let nkManual = false;
document.getElementById('Nk').addEventListener('input', ()=>{ nkManual = true; });
document.querySelectorAll('[data-soilmode]').forEach(t=>{
  t.addEventListener('click', ()=>{
    document.querySelectorAll('[data-soilmode]').forEach(x=>x.classList.remove('active'));
    t.classList.add('active');
    selectedState.soilMode = t.dataset.soilmode;
    document.getElementById('soil-phi').classList.toggle('active', selectedState.soilMode==='phi');
    document.getElementById('soil-r0').classList.toggle('active', selectedState.soilMode==='r0');
    saveFormState(); recalcAll();
  });
});
document.getElementById('undrained').addEventListener('change', e=>{
  document.getElementById('drainedFields').style.display = e.target.checked ? 'none' : '';
  document.getElementById('undrainedFields').style.display = e.target.checked ? '' : 'none';
  saveFormState(); recalcAll();
});

// ==================== ТАБЛИЦА СЛОЁВ ГРУНТА ====================
function addLayerRow(h=1.0, E=15, gamma=1.8, gsat, Ew){
  if(!(gsat>0)) gsat = Math.round((gamma+0.2)*100)/100;
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><input type="number" class="layer-h" value="${h}" step="0.1"></td>
                   <td><input type="number" class="layer-E" value="${E}" step="1"></td>
                   <td><input type="number" class="layer-ew" value="${isFinite(Ew) && Ew>0 ? Ew : ''}" step="1" placeholder="= E"></td>
                   <td><input type="number" class="layer-gamma" value="${gamma}" step="0.05"></td>
                   <td><input type="number" class="layer-gsat" value="${gsat}" step="0.05"></td>
                   <td><button type="button" class="icon-btn" title="Удалить слой" onclick="this.closest('tr').remove();saveFormState();recalcAll();">✕</button></td>`;
  document.getElementById('layersBody').appendChild(tr);
  tr.querySelectorAll('input').forEach(inp=>{
    inp.addEventListener('input', ()=>{ saveFormState(); recalcAll(); });
  });
}
document.getElementById('addLayerBtn').addEventListener('click', ()=>{ addLayerRow(); saveFormState(); recalcAll(); });

// ==================== ПРОДАВЛИВАНИЕ (ПОРТ ИЗ prodavlivanie-fundament.html) ====================
function rhoFromRebar(diameter_mm, spacing_mm, d_mm){
  const asPerBar = Math.PI*diameter_mm*diameter_mm/4;
  const asPerMeter = asPerBar*(1000/spacing_mm);
  return asPerMeter/(1000*d_mm);
}
const TABLE_6_1 = [{ratio:0.5,k:0.45},{ratio:1.0,k:0.60},{ratio:2.0,k:0.70},{ratio:3.0,k:0.80}];
function getK(ratioRaw){
  const ratio = clamp(ratioRaw,0.5,3.0);
  for(let i=0;i<TABLE_6_1.length-1;i++){
    const a=TABLE_6_1[i], b=TABLE_6_1[i+1];
    if(ratio>=a.ratio && ratio<=b.ratio){
      const t=(ratio-a.ratio)/(b.ratio-a.ratio);
      return { k: a.k+t*(b.k-a.k) };
    }
  }
  return { k:0.80 };
}
function perimeterAndArea(c1,c2,r){
  const u = 2*(c1+c2)+2*Math.PI*r;
  const A = c1*c2+2*r*(c1+c2)+Math.PI*r*r;
  return { u, A };
}
function getW1(c1,c2,d){
  return (c1*c1)/2 + c1*c2 + 4*c2*d + 16*d*d + 2*Math.PI*d*c1;
}
function getBeta(c1,c2,d,u1,ex,ey,method){
  // рис. 6.21N (Национальное приложение РК): внутренняя колонна — β = 1,15 без учёта момента
  if(method==='figure') return { beta:1.15, formula:'рис. 6.21N', mode:'figure' };
  if(ex===0 && ey===0) return { beta:1.0, formula:'1,0 (M=0)', mode:'none' };
  const W1 = getW1(c1,c2,d);
  if(ex!==0 && ey!==0){
    const by = c2+4*d, bz = c1+4*d;
    const beta = 1+1.8*Math.sqrt(Math.pow(ey/bz,2)+Math.pow(ex/by,2));
    return { beta, formula:'6.43', mode:'both', by, bz };
  }
  const kTab = getK(c1/c2).k;
  const e = ex!==0 ? ex : ey;
  const beta = 1+kTab*(Math.abs(e)*u1)/W1;
  return { beta, formula:'6.39', mode:'one', kTab, W1, e };
}
function getVRdc(fck, d_mm, rhol){
  const CRdc = 0.18/1.5;
  const k = Math.min(1+Math.sqrt(200/d_mm), 2.0);
  const rho = Math.min(rhol, 0.02);
  const vmin = 0.035*Math.pow(k,1.5)*Math.sqrt(fck);
  const vRdc = Math.max(CRdc*k*Math.pow(100*rho*fck,1/3), vmin);
  return { vRdc, k, vmin };
}
function getFctm(fck){ return 0.30*Math.pow(fck,2/3); }
function getRhoMin(fck, fyk){
  const fctm = getFctm(fck);
  return { rhoMin: Math.max(0.26*fctm/fyk, 0.0013), fctm };
}
const ACC = 0.85;   // α_cc — Национальное приложение к СП РК EN 1992-1-1, п. 3.1.6(1)
function getVRdMax(fck){
  const v = 0.6*(1-fck/250);
  const fcd = ACC*fck/1.5;
  return 0.5*v*fcd;
}
function calculatePunching(input){
  const { c1,c2,p,d,fck,N,Mx,My,rholx,rholy,fykPlate,footingAreaMm2,betaMethod } = input;
  const ex = N!==0 ? My/N : 0;
  const ey = N!==0 ? Mx/N : 0;
  const rhol = Math.sqrt(rholx*rholy);
  const { vRdc, k:kShear, vmin } = getVRdc(fck,d,rhol);
  const vRdMax = getVRdMax(fck);
  const { rhoMin } = getRhoMin(fck, fykPlate);
  const rhoMinOk = rhol >= rhoMin;
  const u0 = 2*(c1+c2);
  const { u:u1, A:aCritRaw } = perimeterAndArea(c1,c2,2*d);
  // Периметр u1 (2d от грани колонны) у компактных/жёстких подошв может
  // геометрически выходить за реальные размеры подошвы — тогда площадь,
  // с которой вычитается отпор грунта, не может быть больше самой подошвы
  // (грунт физически не давит за её пределами).
  const perimeterBeyondEdge = aCritRaw > footingAreaMm2;
  const aCrit = Math.min(aCritRaw, footingAreaMm2);
  const betaRes = getBeta(c1,c2,d,u1, ex*1000, ey*1000, input.betaMethod);
  const deltaVCrit = p*(aCrit/1e6);
  const netN = Math.max(N-deltaVCrit, 0);
  const vEdCrit = (betaRes.beta*netN*1000)/(u1*d);
  const vEd0 = (betaRes.beta*N*1000)/(u0*d);
  // Для фундаментов критический периметр может лежать ближе 2d от грани колонны (§6.4.4(2)): на каждом периметре
  // на расстоянии a ≤ 2d усилие уменьшается на отпор грунта внутри него, а сопротивление увеличивается в 2d/a раз.
  const perimAt = a => {
    const u = u0 + 2*Math.PI*a;
    const A = c1*c2 + 2*a*(c1+c2) + Math.PI*a*a;
    const Ared = Math.min(A, footingAreaMm2);
    const V = Math.max(N - p*(Ared/1e6), 0);
    const vEd = (betaRes.beta*V*1000)/(u*d);
    const vRd = vRdc*(2*d/a);
    return { a, t:a/d, u, A, Ared, V, vEd, vRd, util: vEd/vRd };
  };
  let scanGov = perimAt(0.05*d);
  for(let t=0.05; t<=2.0001; t+=0.05){ const r = perimAt(t*d); if(r.util > scanGov.util) scanGov = r; }
  const scanRows = [0.25, 0.5, 1.0, 1.5, 2.0].map(t => perimAt(t*d));
  return { betaRes, vRdc, vRdMax, u0, u1, vEdCrit, vEd0, rhol, rhoMin, rhoMinOk, perimeterBeyondEdge,
    ex, ey, kShear, vmin, aCritRaw, aCrit, deltaVCrit, netN, p, d, N, fctm: getFctm(fck), scanGov, scanRows, scanUtil: scanGov.util };
}

// ==================== ВАЛИДАЦИЯ ====================
const VALIDATABLE_IDS = ['c1','c2','B','L','hf','D','cover','eB0','eL0','N','Mx','My','Hx','Hy','Nk','phi','c','cu','gamma','gammaBelow','R0','gammaR0','barSpacingB','barSpacingL','suLimit','gwl','gammaSat'];
function validateInputs(){
  const errors = [];
  VALIDATABLE_IDS.forEach(id=>{ const el=document.getElementById(id); if(el) el.classList.remove('field-invalid'); });
  // Ячейки таблицы слоёв грунта — не в VALIDATABLE_IDS (у них нет id, только
  // класс на каждую строку), сбрасываем подсветку отдельно, иначе однажды
  // помеченное невалидным поле (пустое/0) остаётся красным даже после того,
  // как в него ввели корректное значение.
  document.querySelectorAll('#layersBody .layer-h, #layersBody .layer-E, #layersBody .layer-gamma, #layersBody .layer-gsat')
    .forEach(el=>el.classList.remove('field-invalid'));
  function fail(id,msg){ errors.push(msg); const el=document.getElementById(id); if(el) el.classList.add('field-invalid'); }
  function check(id,test,msg){
    const el=document.getElementById(id); if(!el) return NaN;
    const v=parseFloat(el.value);
    if(isNaN(v)||!test(v)) fail(id,msg);
    return v;
  }
  const c1v = check('c1', v=>v>0, 'c₁ должен быть больше 0');
  const c2v = check('c2', v=>v>0, 'c₂ должен быть больше 0');
  const Bv = check('B', v=>v>0, 'B должна быть больше 0');
  const Lv = check('L', v=>v>0, 'L должна быть больше 0');
  const hfv = check('hf', v=>v>0, 'h_f должна быть больше 0');
  const Dv = check('D', v=>v>=0, 'D не может быть отрицательной');
  const coverv = check('cover', v=>v>0, 'a должен быть больше 0');
  check('N', v=>v>0, 'N должно быть больше 0');
  check('Nk', v=>v>0, 'N_k должно быть больше 0');
  if(!isNaN(coverv) && !isNaN(hfv) && coverv>=hfv) fail('cover', 'a должен быть меньше h_f');
  if(!isNaN(c1v) && !isNaN(Bv) && c1v>=Bv) fail('c1', 'c₁ должен быть меньше B — колонна не может быть шире подошвы');
  if(!isNaN(c2v) && !isNaN(Lv) && c2v>=Lv) fail('c2', 'c₂ должен быть меньше L — колонна не может быть длиннее подошвы');
  if(!isNaN(Dv) && !isNaN(hfv) && Dv<hfv) fail('D', 'D не может быть меньше h_f — подошва не может выступать ниже глубины заложения');
  const eB0v = check('eB0', v=>!isNaN(v), 'e_B должен быть числом');
  const eL0v = check('eL0', v=>!isNaN(v), 'e_L должен быть числом');
  if(!isNaN(eB0v) && !isNaN(c1v) && !isNaN(Bv) && Math.abs(eB0v)+c1v/2>=Bv/2) fail('eB0', 'Колонна со смещением e_B выходит за пределы подошвы вдоль B');
  if(!isNaN(eL0v) && !isNaN(c2v) && !isNaN(Lv) && Math.abs(eL0v)+c2v/2>=Lv/2) fail('eL0', 'Колонна со смещением e_L выходит за пределы подошвы вдоль L');
  if(selectedState.soilMode==='phi'){
    if(!document.getElementById('undrained').checked){
      check('phi', v=>v>0.5, "φ' должен быть больше 0,5° (иначе используйте недренированные условия)");
      check('c', v=>v>=0, "c' не может быть отрицательным");
    } else {
      check('cu', v=>v>0, 'c_u должно быть больше 0');
    }
    check('gamma', v=>v>0, 'γ должен быть больше 0');
    check('gammaBelow', v=>v>0, "γ' должен быть больше 0");
  } else {
    check('R0', v=>v>0, 'R0 должно быть больше 0');
    check('gammaR0', v=>v>0, 'γ_II должен быть больше 0');
  }
  if(document.getElementById('gwl').value.trim()!==''){
    check('gwl', v=>v>=0, 'УГВ не может быть отрицательным (глубина от поверхности земли)');
    check('gammaSat', v=>v>1, 'γ_sat должен быть больше 1 т/м³ (вес воды)');
  }
  document.querySelectorAll('#layersBody tr').forEach(r=>{
    ['layer-h','layer-E','layer-gamma','layer-gsat'].forEach(cls=>{
      const el = r.querySelector('.'+cls);
      const v = parseFloat(el.value);
      if(isNaN(v)||v<=0){ errors.push('Некорректный слой грунта'); el.classList.add('field-invalid'); }
    });
  });
  const box = document.getElementById('validationResult');
  if(errors.length){
    box.innerHTML = `<div class="card fail"><div class="verdict fail validation-banner">Проверьте исходные данные:<ul>${errors.map(e=>`<li>${e}</li>`).join('')}</ul></div></div>`;
    return false;
  }
  box.innerHTML = '';
  return true;
}

// ==================== ОСНОВНОЙ РАСЧЁТ ====================
function recalcAll(){
  // N_k = N/1,4 (оценка между γ_G=1,35 и γ_Q=1,5 по EN 1990), пока поле не тронуто вручную (см. nkManual)
  const NK_AUTO_DIVISOR = 1.4;
  const NkEl = document.getElementById('Nk');
  if(!nkManual || isNaN(parseFloat(NkEl.value))){
    const Nraw = parseFloat(document.getElementById('N').value);
    if(!isNaN(Nraw)) NkEl.value = Math.round(Nraw/NK_AUTO_DIVISOR*10)/10;
    nkManual = false;
  }
  if(!validateInputs()){
    ['bearingResult','pressureResult','punchingResult','flexResult','settleResult','settleSchemeWrap','summaryResult'].forEach(id=>document.getElementById(id).innerHTML='');
    return;
  }
  const c1 = parseFloat(document.getElementById('c1').value);
  const c2 = parseFloat(document.getElementById('c2').value);
  const Bmm = parseFloat(document.getElementById('B').value);
  const Lmm = parseFloat(document.getElementById('L').value);
  const hf = parseFloat(document.getElementById('hf').value);
  const Dmm = parseFloat(document.getElementById('D').value);
  const cover = parseFloat(document.getElementById('cover').value);
  const eB0mm = parseFloat(document.getElementById('eB0').value) || 0; // мм — смещение оси колонны от центра подошвы вдоль B
  const eL0mm = parseFloat(document.getElementById('eL0').value) || 0; // мм — смещение оси колонны от центра подошвы вдоль L
  const fck = parseFloat(document.getElementById('fck').value);
  const N = parseFloat(document.getElementById('N').value);
  const Mx = parseFloat(document.getElementById('Mx').value);
  const My = parseFloat(document.getElementById('My').value);
  const Hx = parseFloat(document.getElementById('Hx').value);
  const Hy = parseFloat(document.getElementById('Hy').value);
  const Gsur = parseFloat(document.getElementById('Gsur').value) || 0;
  const Nk = parseFloat(document.getElementById('Nk').value);

  const Bm = Bmm/1000, Lm = Lmm/1000, Dm = Dmm/1000;
  const eB0 = eB0mm/1000, eL0 = eL0mm/1000; // м
  const A = Bm*Lm;
  const Gf = 2.5*(hf/1000)*A; // тс — собственный вес бетона подошвы (γ=2,5 тс/м³)
  // ---------- Грунтовые воды ----------
  const GW = 1.0; // т/м³ — удельный вес воды
  const gwlRaw = parseFloat(document.getElementById('gwl').value);
  const hasGwl = isFinite(gwlRaw) && gwlRaw >= 0;
  const gwl = hasGwl ? gwlRaw : Infinity;                 // м от поверхности земли
  const gSatTop = parseFloat(document.getElementById('gammaSat').value) || 2.0;
  const hDry = Math.min(gwl, Dm), hWet = hasGwl ? Math.max(Dm - gwl, 0) : 0;   // м над подошвой: выше / ниже УГВ
  const zwBase = gwl - Dm;                                // м: УГВ ниже подошвы (+) / выше подошвы (−)
  const Uw = GW*hWet*A;                                   // тс — гидростатическое давление воды на подошву (взвешивание)
  const Vdry = N + Gf + Gsur;
  const Vtotal = Vdry - Uw; // тс — вертикальная нагрузка на уровне подошвы с учётом взвешивания (несущая способность, эпюра давления)

  drawGeomScheme(c1, c2, Bmm, Lmm, hf, Dmm, cover, N, Hx, Gsur, eB0mm, Mx, gwl);

  // ---------- Несущая способность (Приложение D, СП РК EN 1997-1) ----------
  // Полный эксцентриситет = геометрическое смещение колонны от центра подошвы + эксцентриситет от момента
  const eB = eB0 + (N!==0 ? Mx/N : 0); // м, смещение вдоль B
  const eL = eL0 + (N!==0 ? My/N : 0); // м, смещение вдоль L
  const Bp = Bm - 2*Math.abs(eB);
  const Lp = Lm - 2*Math.abs(eL);
  const rep = {}; // промежуточные величины для расчётной записки
  let bearingHtml, bearingOk = false, RdOrR = NaN, sigmaDesign = NaN, eccTooLarge = false;

  if(Bp<=0 || Lp<=0){
    eccTooLarge = true;
    bearingHtml = `<div class="verdict fail">✗ Эксцентриситет слишком велик — эффективная ширина/длина подошвы (B'=${fmt(Bp)} м, L'=${fmt(Lp)} м) выходит на 0 или отрицательна. Увеличьте B/L или уменьшите моменты (см. 6.5.4 — нагрузки с большими эксцентриситетами).</div>`;
  } else {
    const Beff = Math.min(Bp,Lp), Leff = Math.max(Bp,Lp);
    const Ap = Beff*Leff;
    const isBmin = Bp<=Lp;
    const HB = isBmin ? Hx : Hy, HL = isBmin ? Hy : Hx;
    const H = Math.sqrt(HB*HB+HL*HL);
    const mB = (2+(Beff/Leff))/(1+(Beff/Leff));
    const mL = (2+(Leff/Beff))/(1+(Leff/Beff));
    const theta = H>0 ? Math.atan2(HB,HL) : 0;
    const mTheta = H>0 ? mL*Math.pow(Math.cos(theta),2)+mB*Math.pow(Math.sin(theta),2) : mB;
    const gamma = parseFloat(document.getElementById('gamma') ? document.getElementById('gamma').value : document.getElementById('gammaR0').value) || 1.8;
    const qEff = gamma*hDry + (gSatTop-GW)*hWet; // тс/м² — эффективное боковое давление грунта на уровне подошвы
    const qTot = gamma*hDry + gSatTop*hWet;      // тс/м² — полное (для недренированных условий)
    let q = qEff;
    let Rult, detailHtml;
    rep.geo = { Bp, Lp, Beff, Leff, Ap, H, gamma, q, mTheta, mB, mL, HB, HL, thetaDeg: theta*180/Math.PI };
    rep.water = { hasGwl, gwl, zwBase, hDry, hWet, Uw, gSatTop, qEff, qTot };

    if(selectedState.soilMode==='phi'){
      const undrained = document.getElementById('undrained').checked;
      const gammaBelow = parseFloat(document.getElementById('gammaBelow').value);
      if(undrained){
        const cu = parseFloat(document.getElementById('cu').value);
        q = qTot; rep.geo.q = qTot;
        const bc = 1;
        const sc = 1+0.2*(Beff/Leff);
        const ic = 0.5*(1+Math.sqrt(Math.max(0, 1-H/(Ap*cu))));
        Rult = (Math.PI+2)*cu*bc*sc*ic + q;
        rep.b = { mode:'undrained', cu, bc, sc, ic };
        detailHtml = `<p>Недренированные условия (Приложение D.3, формула D.1):</p>
          $$R/A' = (\\pi+2)\\,c_u\\,b_c\\,s_c\\,i_c + q$$
          <table class="usedparams">
            <tr><td>B' × L'</td><td>${fmt(Bp)} × ${fmt(Lp)} м</td></tr>
            <tr><td>s<sub>c</sub></td><td>${fmt(sc,3)}</td></tr>
            <tr><td>i<sub>c</sub></td><td>${fmt(ic,3)}</td></tr>
            <tr><td>q = ${hasGwl?'γ·h₁ + γ<sub>sat</sub>·h₂':'γ·D'}</td><td>${fmt(q)} тс/м²</td></tr>
            <tr><td>R (предельное)</td><td>${fmt(Rult)} тс/м²</td></tr>
          </table>`;
      } else {
        const phiDeg = parseFloat(document.getElementById('phi').value);
        const cVal = parseFloat(document.getElementById('c').value);
        const phir = phiDeg*Math.PI/180;
        // вес грунта под подошвой в пределах B': выше УГВ — γ', ниже УГВ — γ_sat − γ_w
        const dW = hasGwl ? Math.min(Math.max(zwBase,0), Beff) : Beff;
        const gammaBelowEff = (gammaBelow*dW + (gSatTop-GW)*(Beff-dW))/Beff;
        rep.water.gBelowRaw = gammaBelow; rep.water.dW = dW; rep.water.gBelowEff = gammaBelowEff;
        const Nq = Math.exp(Math.PI*Math.tan(phir))*Math.pow(Math.tan(Math.PI/4+phir/2),2);
        const Nc = (Nq-1)/Math.tan(phir);
        const Ngamma = 2*(Nq-1)*Math.tan(phir);
        const sq = 1+(Beff/Leff)*Math.sin(phir);
        const sgamma = 1-0.3*(Beff/Leff);
        const sc = (sq*Nq-1)/(Nq-1);
        const denom = Vtotal + Ap*cVal/Math.tan(phir);
        const iq = H>0 ? Math.pow(clamp(1-H/denom,0,1), mTheta) : 1;
        const igamma = H>0 ? Math.pow(clamp(1-H/denom,0,1), mTheta+1) : 1;
        const ic = iq - (1-iq)/(Nc*Math.tan(phir));
        Rult = cVal*Nc*sc*ic + q*Nq*sq*iq + 0.5*gammaBelowEff*Beff*Ngamma*sgamma*igamma;
        rep.b = { mode:'drained', phiDeg, cVal, gammaBelow: gammaBelowEff, Nq, Nc, Ngamma, sq, sc, sgamma, iq, ic, igamma, denom };
        detailHtml = `<p>Дренированные условия (Приложение D.4, формула D.2):</p>
          $$R/A' = c'N_c s_c i_c + q'N_q s_q i_q + 0{,}5\\,\\gamma'B'N_\\gamma s_\\gamma i_\\gamma$$
          <table class="usedparams">
            <tr><td>B' × L'</td><td>${fmt(Bp)} × ${fmt(Lp)} м</td></tr>
            <tr><td>N<sub>q</sub> / N<sub>c</sub> / N<sub>γ</sub></td><td>${fmt(Nq,2)} / ${fmt(Nc,2)} / ${fmt(Ngamma,2)}</td></tr>
            <tr><td>s<sub>q</sub> / s<sub>c</sub> / s<sub>γ</sub></td><td>${fmt(sq,3)} / ${fmt(sc,3)} / ${fmt(sgamma,3)}</td></tr>
            <tr><td>i<sub>q</sub> / i<sub>c</sub> / i<sub>γ</sub></td><td>${fmt(iq,3)} / ${fmt(ic,3)} / ${fmt(igamma,3)}</td></tr>
            <tr><td>q' = ${hasGwl?'γ·h₁ + (γ<sub>sat</sub> − γ<sub>w</sub>)·h₂':'γ·D'}</td><td>${fmt(q)} тс/м²</td></tr>
            <tr><td>R (предельное)</td><td>${fmt(Rult)} тс/м²</td></tr>
          </table>`;
      }
      RdOrR = Rult/1.4; // DA2, γR;v = 1,4
      rep.b.Rult = Rult;
      sigmaDesign = Vtotal/Ap;
      bearingOk = sigmaDesign <= RdOrR;
      bearingHtml = `<div class="card" id="bearingCard">
        <div class="card-header"><span class="title">Несущая способность основания</span><span class="ref">Приложение D · Подход 2</span></div>
        <div class="card-body">${detailHtml}
          <table class="usedparams">
            <tr><td>G<sub>f</sub> = 2,5·h<sub>f</sub>·A (вес бетона подошвы)</td><td>${fmt(Gf)} тс</td></tr>
            <tr><td>G<sub>пр</sub> (пригруз на уступах)</td><td>${fmt(Gsur)} тс</td></tr>
            <tr><td>V<sub>total</sub> = N + G<sub>f</sub> + G<sub>пр</sub></td><td>${fmt(Vtotal)} тс</td></tr>
            <tr><td>R<sub>d</sub> = R / γ<sub>R;v</sub></td><td>${fmt(RdOrR)} тс/м²</td></tr>
            <tr><td>σ<sub>d</sub> = V<sub>total</sub> / A'</td><td>${fmt(sigmaDesign)} тс/м²</td></tr>
          </table>
        </div>
        ${gaugeRowHtml('Несущая способность (σ<sub>d</sub>/R<sub>d</sub>)', sigmaDesign/RdOrR*100)}
        <div class="verdict ${bearingOk?'ok':'fail'}">${bearingOk?'✓ Условие σ<sub>d</sub> ≤ R<sub>d</sub> выполняется.':'✗ Условие σ<sub>d</sub> ≤ R<sub>d</sub> НЕ выполняется — увеличьте B/L.'}</div>
      </div>`;
    } else {
      const R0v = parseFloat(document.getElementById('R0').value);
      const gammaR0 = parseFloat(document.getElementById('gammaR0').value);
      const k1=0.125, k2=0.25, b0=1, d0=2;
      const Beff_r0 = Math.min(Bp,Lp);
      const R = R0v*(1+k1*(Beff_r0-b0)/b0) + k2*gammaR0*(Dm-d0);
      RdOrR = R;
      rep.b = { mode:'r0', R0v, gammaR0, k1, k2, b0, d0, Beff_r0, R };
      sigmaDesign = Vtotal/Ap;
      bearingOk = sigmaDesign <= RdOrR;
      bearingHtml = `<div class="card" id="bearingCard">
        <div class="card-header"><span class="title">Несущая способность основания</span><span class="ref">Табличное R0</span></div>
        <div class="card-body">
          <p>Расчётное сопротивление грунта, скорректированное на глубину и ширину:</p>
          $$R = R_0\\cdot\\left(1+k_1\\cdot\\frac{B'-b_0}{b_0}\\right)+k_2\\cdot\\gamma_{II}\\cdot(D-d_0)$$
          <table class="usedparams">
            <tr><td>B' × L'</td><td>${fmt(Bp)} × ${fmt(Lp)} м</td></tr>
            <tr><td>R</td><td>${fmt(R)} тс/м²</td></tr>
            <tr><td>G<sub>f</sub> = 2,5·h<sub>f</sub>·A (вес бетона подошвы)</td><td>${fmt(Gf)} тс</td></tr>
            <tr><td>G<sub>пр</sub> (пригруз на уступах)</td><td>${fmt(Gsur)} тс</td></tr>
            <tr><td>V<sub>total</sub> = N + G<sub>f</sub> + G<sub>пр</sub></td><td>${fmt(Vtotal)} тс</td></tr>
            <tr><td>σ<sub>d</sub> = V<sub>total</sub> / A'</td><td>${fmt(sigmaDesign)} тс/м²</td></tr>
          </table>
        </div>
        ${gaugeRowHtml('Несущая способность (σ<sub>d</sub>/R)', sigmaDesign/RdOrR*100)}
        <div class="verdict ${bearingOk?'ok':'fail'}">${bearingOk?'✓ Условие σ<sub>d</sub> ≤ R выполняется.':'✗ Условие σ<sub>d</sub> ≤ R НЕ выполняется — увеличьте B/L.'}</div>
      </div>`;
    }
  }
  document.getElementById('bearingResult').innerHTML = bearingHtml;
  renderMath(document.getElementById('bearingResult'));

  // ---------- Проверка давления при внецентренном загружении (угловые/крайние точки) ----------
  // Валовое давление (с учётом веса подошвы и пригруза) — для сравнения с несущей способностью грунта
  const Wb = Lm*Bm*Bm/6, Wl = Bm*Lm*Lm/6;
  const sigmaAvg = N/A; // чистое давление (только нагрузка колонны) — используется в продавливании и армировании
  const sigmaAvgGross = Vtotal/A;
  const sigmaMax = sigmaAvgGross + Math.abs(Mx)/Wb + Math.abs(My)/Wl;
  const sigmaMin = sigmaAvgGross - Math.abs(Mx)/Wb - Math.abs(My)/Wl;
  const Rref = isFinite(RdOrR) ? RdOrR : NaN;
  const check12 = isFinite(Rref) ? sigmaMax <= 1.2*Rref : false;
  const checkNoUplift = sigmaMin >= 0;
  // Давление по 4 углам подошвы (со знаком Mx/My) — для схемы эпюры в плане
  const pTR = sigmaAvgGross + Mx/Wb + My/Wl;
  const pTL = sigmaAvgGross - Mx/Wb + My/Wl;
  const pBR = sigmaAvgGross + Mx/Wb - My/Wl;
  const pBL = sigmaAvgGross - Mx/Wb - My/Wl;
  drawPressureScheme(Bm, Lm, c1, c2, eB, eL, pTR, pTL, pBR, pBL, eB0, eL0);
  const pressureHtml = `<div class="card" id="pressureCard">
    <div class="card-header"><span class="title">Давление под подошвой (внецентренное загружение)</span></div>
    <div class="card-body">
      <table class="usedparams">
        <tr><td>σ<sub>ср</sub> = V<sub>total</sub>/A</td><td>${fmt(sigmaAvgGross)} тс/м²</td></tr>
        <tr><td>σ<sub>max</sub> (угол)</td><td>${fmt(sigmaMax)} тс/м²</td></tr>
        <tr><td>σ<sub>min</sub> (угол)</td><td>${fmt(sigmaMin)} тс/м²</td></tr>
        <tr><td>1,2·R<sub>d</sub></td><td>${isFinite(Rref)?fmt(1.2*Rref):'—'} тс/м²</td></tr>
      </table>
    </div>
    ${badgeRowHtml('σ<sub>max</sub> ≤ 1,2·R<sub>d</sub>', check12, check12?'✓ выполняется':'✗ не выполняется')}
    ${badgeRowHtml('σ<sub>min</sub> ≥ 0 (без отрыва подошвы)', checkNoUplift, checkNoUplift?'✓ выполняется':'✗ отрыв подошвы')}
  </div>`;
  document.getElementById('pressureResult').innerHTML = pressureHtml;

  // ---------- Продавливание ----------
  const barDiaB = parseFloat(document.getElementById('barDiaB').value);
  const barSpacingB = parseFloat(document.getElementById('barSpacingB').value);
  const barClassB = parseFloat(document.getElementById('barClassB').value);
  const barDiaL = parseFloat(document.getElementById('barDiaL').value);
  const barSpacingL = parseFloat(document.getElementById('barSpacingL').value);
  const dx = hf-cover-barDiaB/2; // первый слой (вдоль L, работает на изгиб по B)
  const dy = hf-cover-barDiaB-barDiaL/2; // второй слой
  const dAvg = (dx+dy)/2;
  const rholx = rhoFromRebar(barDiaB, barSpacingB, dx);
  const rholy = rhoFromRebar(barDiaL, barSpacingL, dy);
  const p_kPa = sigmaAvg*G; // тс/м² → кПа, чистое (нетто) давление грунта для вычета
  const punch = calculatePunching({
    c1, c2, p:p_kPa, d:dAvg, fck, N:N*G, Mx:Mx*G, My:My*G, rholx, rholy, fykPlate:barClassB,
    footingAreaMm2: Bmm*Lmm,
    betaMethod: document.getElementById('betaMethod').value
  });
  const punchOk = punch.scanUtil <= 1;
  const punchFaceOk = punch.vEd0 <= punch.vRdMax;
  const punchingHtml = `<div class="card" id="punchingCard">
    <div class="card-header"><span class="title">Продавливание</span><span class="ref">EN 1992-1-1 §6.4</span></div>
    <div class="card-body">
      <p>Расчётная поперечная сила у контрольного периметра u₁ (2d от грани колонны) с вычетом чистого отпора грунта в пределах площади A(2d):</p>
      <table class="usedparams">
        <tr><td>d (средняя рабочая высота)</td><td>${fmt(dAvg,0)} мм</td></tr>
        <tr><td>β (${punch.betaRes.formula})</td><td>${fmt(punch.betaRes.beta,3)}</td></tr>
        <tr><td>u₁ / u₀</td><td>${fmt(punch.u1,0)} / ${fmt(punch.u0,0)} мм</td></tr>
        <tr><td>v<sub>Ed</sub> (у u₁)</td><td>${fmt(punch.vEdCrit,3)} МПа</td></tr>
        <tr><td>v<sub>Rd,c</sub></td><td>${fmt(punch.vRdc,3)} МПа</td></tr>
        <tr><td>Критический периметр: a = ${fmt(punch.scanGov.t,2)}·d, v<sub>Ed</sub> / v<sub>Rd,c</sub>·2d/a</td><td>${fmt(punch.scanGov.vEd,3)} / ${fmt(punch.scanGov.vRd,3)} МПа</td></tr>
        <tr><td>v<sub>Ed</sub> (у грани колонны, u₀)</td><td>${fmt(punch.vEd0,3)} МПа</td></tr>
        <tr><td>f<sub>cd</sub> = α<sub>cc</sub>·f<sub>ck</sub>/γ<sub>c</sub> = ${fmt(ACC,2)}·${fmt(fck,0)}/1,5 (α<sub>cc</sub> — НП к СП РК EN 1992-1-1, п. 3.1.6(1))</td><td>${fmt(ACC*fck/1.5,2)} МПа</td></tr>
        <tr><td>v<sub>Rd,max</sub> = 0,5·ν·f<sub>cd</sub> = 0,5·${fmt(0.6*(1-fck/250),3)}·${fmt(ACC*fck/1.5,2)}</td><td>${fmt(punch.vRdMax,3)} МПа</td></tr>
      </table>
      ${!punch.rhoMinOk ? '<div class="note">⚠ ρ<sub>l</sub> ниже минимального армирования плиты (§9.2.1.1) — формула v<sub>Rd,c</sub> формально недостоверна, но не блокирует расчёт.</div>' : ''}
      ${punch.perimeterBeyondEdge ? '<div class="note">ℹ Контрольный периметр u₁ (2d от грани колонны) выходит за пределы подошвы — фундамент компактный: отпор грунта вычитается по всей площади подошвы, а продавливание проверяется на более близких периметрах (a &lt; 2d, §6.4.4(2)).</div>' : ''}
    </div>
    ${gaugeRowHtml('Продавливание по критическому периметру (a = ' + fmt(punch.scanGov.t,2) + '·d, v<sub>Ed</sub>/v<sub>Rd,c</sub>)', punch.scanUtil*100)}
    ${gaugeRowHtml('Смятие у грани колонны (v<sub>Ed</sub>/v<sub>Rd,max</sub>)', punch.vEd0/punch.vRdMax*100)}
    <div class="verdict ${(punchOk&&punchFaceOk)?'ok':'fail'}">${(punchOk&&punchFaceOk)?'✓ Продавливание не требует поперечной арматуры.':'✗ Прочность на продавливание недостаточна — увеличьте h<sub>f</sub> (подбор поперечной арматуры на продавливание в объём расчёта не входит).'}</div>
  </div>`;
  document.getElementById('punchingResult').innerHTML = punchingHtml;

  // ---------- Армирование подошвы на изгиб ----------
  function flexDesign(aCant, pFace, pEdge, d_mm, dia, spacing, fyk){
    const M_kNm = (aCant*aCant/6)*(pFace+2*pEdge)*G; // тс·м/м → кН·м/м
    const b=1000, fcd=ACC*fck/1.5, fyd=fyk/1.15;
    const mu = Math.max(M_kNm,0)*1e6/(b*d_mm*d_mm*fcd);
    const over = mu>0.295;
    const omega = 1-Math.sqrt(Math.max(0,1-2*Math.min(mu,0.295)));
    let AsReq = omega*b*d_mm*fcd/fyd;
    const AsMin = Math.max(0.26*getFctm(fck)/fyk, 0.0013)*b*d_mm;
    AsReq = Math.max(AsReq, AsMin);
    const AsProv = (Math.PI*dia*dia/4)*(1000/spacing);
    return { M_kNm, AsReq, AsProv, over, util: AsReq/AsProv*100, aCant, pFace, pEdge, d:d_mm, dia, spacing, fyk, fcd, fyd, mu, omega, AsCalc: omega*b*d_mm*fcd/fyd, AsMin: Math.max(0.26*getFctm(fck)/fyk, 0.0013)*b*d_mm };
  }
  // Пресcs под подошвой как функция координаты (сигн. Mx/My) — нужна для асимметричных вылетов при смещённой колонне
  const pAtB = x => sigmaAvg + (Mx/Wb)*(2*x/Bm); // x, м — координата вдоль B от центра подошвы
  const pAtL = y => sigmaAvg + (My/Wl)*(2*y/Lm);
  const aBneg = Bm/2 + eB0 - c1/2000, aBpos = Bm/2 - eB0 - c1/2000; // вылеты консоли по обе стороны от колонны, вдоль B
  const aLneg = Lm/2 + eL0 - c2/2000, aLpos = Lm/2 - eL0 - c2/2000; // вдоль L
  // выбираем сторону с бОльшим моментом (AsReq монотонно растёт с M — при равенстве AsReq из-за упора в As,min показывает реально нагруженную сторону)
  function governing(a, b){ return a.M_kNm>=b.M_kNm ? {...a, over:a.over||b.over} : {...b, over:a.over||b.over}; }
  const flexBneg = flexDesign(aBneg, pAtB(eB0-c1/2000), pAtB(-Bm/2), dx, barDiaB, barSpacingB, barClassB);
  const flexBpos = flexDesign(aBpos, pAtB(eB0+c1/2000), pAtB(Bm/2), dx, barDiaB, barSpacingB, barClassB);
  const flexB = governing(flexBneg, flexBpos);
  const barClassL = parseFloat(document.getElementById('barClassL').value);
  const flexLneg = flexDesign(aLneg, pAtL(eL0-c2/2000), pAtL(-Lm/2), dy, barDiaL, barSpacingL, barClassL);
  const flexLpos = flexDesign(aLpos, pAtL(eL0+c2/2000), pAtL(Lm/2), dy, barDiaL, barSpacingL, barClassL);
  const flexL = governing(flexLneg, flexLpos);
  const hasOffset = Math.abs(eB0)>0.0005 || Math.abs(eL0)>0.0005;
  const flexOk = flexB.util<=100 && flexL.util<=100 && !flexB.over && !flexL.over;
  const flexHtml = `<div class="card" id="flexCard">
    <div class="card-header"><span class="title">Армирование подошвы на изгиб</span><span class="ref">EN 1992-1-1</span></div>
    <div class="card-body">
      <table class="usedparams">
        <tr><td>f<sub>cd</sub> = α<sub>cc</sub>·f<sub>ck</sub>/γ<sub>c</sub> = ${fmt(ACC,2)}·${fmt(fck,0)}/1,5</td><td>${fmt(ACC*fck/1.5,2)} МПа</td></tr>
        <tr><td>Вылет консоли a<sub>B</sub> (−/+ сторона)</td><td>${fmt(aBneg)} / ${fmt(aBpos)} м</td></tr>
        <tr><td>Вылет консоли a<sub>L</sub> (−/+ сторона)</td><td>${fmt(aLneg)} / ${fmt(aLpos)} м</td></tr>
        <tr><td>M<sub>Ed,B</sub> / M<sub>Ed,L</sub> (по более нагруженной стороне)</td><td>${fmt(flexB.M_kNm)} / ${fmt(flexL.M_kNm)} кН·м/м</td></tr>
        <tr><td>A<sub>s,req</sub> направление B</td><td>${fmt(flexB.AsReq,0)} мм²/м (Ø${barDiaB} шаг ${barSpacingB} → A<sub>s,пр</sub>=${fmt(flexB.AsProv,0)})</td></tr>
        <tr><td>A<sub>s,req</sub> направление L</td><td>${fmt(flexL.AsReq,0)} мм²/м (Ø${barDiaL} шаг ${barSpacingL} → A<sub>s,пр</sub>=${fmt(flexL.AsProv,0)})</td></tr>
      </table>
      ${hasOffset ? '<div class="note">Колонна смещена от центра подошвы — вылеты консоли и изгибающие моменты посчитаны отдельно по каждой стороне, армирование подобрано по более нагруженной.</div>' : ''}
      ${flexB.over||flexL.over ? '<div class="note">⚠ μ превышает предел одиночного армирования — необходимо увеличить h<sub>f</sub>.</div>' : ''}
    </div>
    ${gaugeRowHtml('Использование арматуры, направление B', flexB.util)}
    ${gaugeRowHtml('Использование арматуры, направление L', flexL.util)}
    <div class="verdict ${flexOk?'ok':'fail'}">${flexOk?'✓ Принятого армирования достаточно.':'✗ Требуется увеличить диаметр/уменьшить шаг арматуры.'}</div>
  </div>`;
  document.getElementById('flexResult').innerHTML = flexHtml;

  // ---------- Осадка ----------
  const gammaForSettle = selectedState.soilMode==='phi' ? parseFloat(document.getElementById('gamma').value) : parseFloat(document.getElementById('gammaR0').value);
  const rows = document.querySelectorAll('#layersBody tr');
  const maxSub = 0.4*Math.min(Bm,Lm);
  const suVal = parseFloat(document.getElementById('suLimit').value);
  function computeSettlement(NkVal){
    const sv0Eff = gammaForSettle*hDry + (gSatTop-GW)*hWet;   // эффективное бытовое давление на уровне подошвы
    const svTot0 = gammaForSettle*hDry + gSatTop*hWet;        // полное (из нагрузки вычитается и вес воды над подошвой)
    const p0 = NkVal/A - svTot0;
    let z=0, sigmaZg=sv0Eff, sTotal=0, ngstReached=false, detailRows='';
    // профиль для графика: точки σzp и 0,2σzg по глубине, границы слоёв, глубина НГСТ
    const pts = [{z:0, zp:p0, zg02:0.2*sv0Eff}], layBounds = [], subs = [];
    let hc = null, zCum = 0, lastGammaEff = gammaForSettle;
    rows.forEach(r=>{
      const h = parseFloat(r.querySelector('.layer-h').value);
      const E = parseFloat(r.querySelector('.layer-E').value);
      const gammaLayerDry = parseFloat(r.querySelector('.layer-gamma').value);
      const gSatLayer = parseFloat(r.querySelector('.layer-gsat').value) || (gammaLayerDry+0.2);
      let gammaLayer = gammaLayerDry;   // эффективный вес слоя уточняется ниже по глубине подслоя (выше/ниже УГВ)
      layBounds.push({z0:zCum, z1:zCum+h, h, E, gamma:gammaLayerDry, gsat:gSatLayer}); zCum += h;
      if(ngstReached){
        detailRows += `<tr style="color:#888;"><td>Слой h=${fmt(h,1)} м — ниже НГСТ, не учтён</td><td>—</td></tr>`;
        z+=h; sigmaZg+=gammaLayerDry*h; return;
      }
      const zStart=z, zl0 = zCum - h;
      const EwRaw = parseFloat(r.querySelector('.layer-ew').value);
      const Ewet = (EwRaw > 0) ? EwRaw : E;
      // слой делится ровно по уровню грунтовых вод: часть выше воды и часть ниже воды
      const segs = [];
      if(hasGwl && zwBase > zl0+1e-9 && zwBase < zl0+h-1e-9){
        segs.push({len: zwBase-zl0, wet:false}, {len: zl0+h-zwBase, wet:true});
      } else {
        segs.push({len: h, wet: hasGwl && zwBase <= zl0+1e-9});
      }
      let sLayer=0, nSub=0;
      layerLoop:
      for(const sg of segs){
        const n=Math.max(1,Math.ceil(sg.len/maxSub)), subH=sg.len/n, Eseg = sg.wet ? Ewet : E;
        gammaLayer = sg.wet ? (gSatLayer-GW) : gammaLayerDry;
        lastGammaEff = gammaLayer;
        for(let i=0;i<n;i++){
          nSub++;
          const zMid=z+subH/2;
          const sigmaZgMid = sigmaZg+gammaLayer*subH/2;
          const alpha = (Bm*Lm)/((Bm+zMid)*(Lm+zMid));
          const pLayer = p0*alpha;
          pts.push({z:zMid, zp:pLayer, zg02:0.2*sigmaZgMid});
          const subRec = {layer:layBounds.length, z0:z, z1:z+subH, h:subH, zMid, alpha, szp:pLayer, szg:sigmaZgMid, lim:0.2*sigmaZgMid, E:Eseg, wet:sg.wet, ds:0, ngst:false};
          subs.push(subRec);
          if(pLayer <= 0.2*sigmaZgMid){
            subRec.ngst = true;
            const a = pts[pts.length-2], b = pts[pts.length-1];
            const d0 = a.zp-a.zg02, d1 = b.zp-b.zg02;
            hc = d0<=0 ? 0 : a.z + (d0/(d0-d1))*(b.z-a.z);
            ngstReached=true; sigmaZg+=gammaLayer*subH; z+=subH; break layerLoop; }
          // s[мм] = 0,8·σzp[МПа]·h[мм]/E[МПа]; σzp[МПа]=pLayer[тс/м²]·G/1000, h[мм]=subH[м]·1000 — множители сокращаются:
          sLayer += 0.8*pLayer*G*subH/Eseg; // мм
          subRec.ds = 0.8*pLayer*G*subH/Eseg;
          sigmaZg+=gammaLayer*subH; z+=subH;
        }
      }
      sTotal += sLayer;
      const subNote = nSub>1 ? `, ÷${nSub}` : '';
      const eTxt = (segs.length===2 && Ewet!==E) ? `${fmt(E,0)} / ${fmt(Ewet,0)} (выше / ниже УГВ)` : (segs.length===1 && segs[0].wet ? fmt(Ewet,0) : fmt(E,0));
      detailRows += `<tr><td>Слой h=${fmt(h,1)} м, E=${eTxt} МПа${subNote}${segs.length===2 ? ', УГВ внутри слоя' : ''} (${fmt(zStart,2)}–${fmt(z,2)} м)</td><td>Δs=${fmt(sLayer,2)} мм</td></tr>`;
    });
    const suOk = (!isNaN(suVal) && suVal>0) ? sTotal<=suVal : true;
    // Если слоёв не хватило — оценка, на сколько метров глубже добавить слои (вес грунта — как у последнего слоя)
    let need = null;
    if(!ngstReached && rows.length>0 && p0>0){
      const zEnd = zCum;
      // моделируем добавление слоя подслоями той же толщины (0,4·min(B;L)): ищем первый подслой, где σzp ≤ 0,2σzg
      for(let i=0; i<2000; i++){
        const zMid = zEnd + (i+0.5)*maxSub;
        const alpha = (Bm*Lm)/((Bm+zMid)*(Lm+zMid));
        if(p0*alpha <= 0.2*(sigmaZg + lastGammaEff*(i+0.5)*maxSub)){ need = {extra: Math.ceil((i+1)*maxSub*10)/10, zEst: zEnd+(i+1)*maxSub}; break; }
      }
    }
    return { p0, sTotal, ngstReached, detailRows, suOk, svTot0, sv0Eff, subs, need, profile:{pts, layBounds, hc, totalDepth:zCum, need} };
  }

  // Поле Nk показывается, только если грубая оценка (диапазон N/1,5…N/1,35) реально может изменить вердикт по осадке.
  const nkSectionEl = document.getElementById('nkSection');
  const nkAmbiguousNoteEl = document.getElementById('nkAmbiguousNote');
  let nkAmbiguous = true;
  if(!nkManual){
    const boundLo = computeSettlement(N/1.5);
    const boundHi = computeSettlement(N/1.35);
    nkAmbiguous = boundLo.suOk !== boundHi.suOk;
  }
  nkSectionEl.style.display = (nkManual || nkAmbiguous) ? '' : 'none';
  nkAmbiguousNoteEl.style.display = (!nkManual && nkAmbiguous) ? '' : 'none';

  const settleRes = computeSettlement(parseFloat(NkEl.value));
  const { p0, sTotal, ngstReached, detailRows, suOk: suOkRaw, profile: settleProfile, need: settleNeed } = settleRes;
  const settleSchemeSvg = settlementSchemeSvg(settleProfile, {Bm, hfm:hf/1000, Dm, c1m:c1/1000, zw: zwBase, gwl});
  document.getElementById('settleSchemeWrap').innerHTML = settleSchemeSvg;
  // Если заданных слоёв не хватило, чтобы дойти до НГСТ, осадка занижена — вердикт «выполняется» недопустим
  const ngstIncomplete = !ngstReached && rows.length>0;
  const suOk = suOkRaw && !ngstIncomplete;
  const needTxt = (ngstIncomplete && settleNeed) ? `Граница сжимаемой толщи ожидается на глубине ≈ ${fmt(settleNeed.zEst,1)} м от подошвы — добавьте слои грунта ещё ≈ ${fmt(settleNeed.extra,1)} м (оценка с весом грунта как у последнего слоя).` : '';
  const hintEl = document.getElementById('settleHint');
  hintEl.innerHTML = ngstIncomplete ? `⚠ Слоёв не хватает до нижней границы сжимаемой толщи. ${needTxt}` : '';
  hintEl.style.display = ngstIncomplete ? '' : 'none';
  let settleVerdict = '';
  if(ngstIncomplete){
    settleVerdict = `<div class="verdict fail">✗ Сжимаемая толща не пройдена: слоёв задано на глубину ${fmt(Array.from(rows).reduce((a,r)=>a+parseFloat(r.querySelector('.layer-h').value),0),2)} м, а нижняя граница сжимаемой толщи (σ<sub>zp</sub> ≤ 0,2σ<sub>zg</sub>) ещё не достигнута. Осадка s=${fmt(sTotal)} мм занижена — добавьте слои грунта на большую глубину.</div>`;
  } else if(!isNaN(suVal) && suVal>0){
    settleVerdict = `<div class="verdict ${suOk?'ok':'fail'}">${suOk?`✓ Осадка s=${fmt(sTotal)} мм ≤ S_u=${fmt(suVal,0)} мм`:`✗ Осадка s=${fmt(sTotal)} мм превышает S_u=${fmt(suVal,0)} мм`}</div>`;
  }
  const ngstWarn = (!ngstReached && rows.length>0) ? `<div class="note">⚠ НГСТ не достигнута в пределах заданных слоёв — добавьте ещё слоёв на бо́льшую глубину.</div>` : '';
  const settleHtml = `<div class="ref-line" style="padding:12px 16px 0;">СП РК EN 1997-1, Приложение F (метод послойного суммирования, коэфф. затухания по методу 2:1 для прямоугольной подошвы)</div>
    <div style="padding:0 16px;">
      <div class="settle-scheme">${settleSchemeSvg}</div>
      <table class="usedparams">
        <tr><td>p₀ = N<sub>k</sub>/A − γ·D</td><td>${fmt(p0)} тс/м²</td></tr>
      </table>
      <table class="summary-table" style="margin-top:8px;">
        <tr><th>Слой</th><th>Приращение осадки</th></tr>
        ${detailRows}
      </table>
      ${ngstWarn}
      <table class="usedparams"><tr><td><b>Суммарная осадка s</b></td><td><b>${fmt(sTotal)} мм</b></td></tr></table>
    </div>
    ${settleVerdict}`;
  document.getElementById('settleResult').innerHTML = settleHtml;

  // ---------- Выводы (сводка всех проверок) ----------
  const summaryRows = [
    ['Несущая способность основания (σ<sub>d</sub>/R<sub>d</sub>)', eccTooLarge ? null : sigmaDesign/RdOrR*100, !eccTooLarge && bearingOk],
    ['Давление под подошвой: σ<sub>max</sub> ≤ 1,2·R<sub>d</sub>', null, check12],
    ['Без отрыва подошвы (σ<sub>min</sub> ≥ 0)', null, checkNoUplift],
    ['Продавливание по критическому периметру (v<sub>Ed</sub>/v<sub>Rd,c</sub>)', punch.scanUtil*100, punchOk],
    ['Смятие у грани колонны (v<sub>Ed</sub>/v<sub>Rd,max</sub>)', punch.vEd0/punch.vRdMax*100, punchFaceOk],
    ['Армирование подошвы, направление B', flexB.util, flexB.util<=100 && !flexB.over],
    ['Армирование подошвы, направление L', flexL.util, flexL.util<=100 && !flexL.over],
    ...(ngstIncomplete ? [[`Осадка: сжимаемая толща не пройдена${settleNeed ? ' — добавьте слои ещё ≈ ' + fmt(settleNeed.extra,1) + ' м' : ' (добавьте слои до НГСТ)'}`, null, false]]
        : (!isNaN(suVal) && suVal>0) ? [[`Осадка (${fmt(sTotal)} мм из допустимых ${fmt(suVal,0)} мм)`, sTotal/suVal*100, suOk]] : [])
  ];
  const allOk = summaryRows.every(r=>r[2]);
  const checksListHtml = summaryRows.map(([name,pct,ok])=>
    pct===null ? badgeRowHtml(name, ok, ok?'✓ выполняется':'✗ не выполняется') : gaugeRowHtml(name, pct)
  ).join('');
  const summaryHtml = `<div class="card ${allOk?'':'fail'}" id="summaryCard">
    <div class="card-header"><span class="title">Выводы</span>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="export-btn secondary" onclick="saveCalcFile()">💾 Сохранить</button>
        <button class="export-btn secondary" onclick="document.getElementById('importFileInput').click()">📂 Загрузить</button>
        <button class="export-btn secondary" onclick="openHelpModal()">📖 Справка</button>
        <button class="export-btn" onclick="printReport()">🖨️ Расчётная записка</button>
      </div>
    </div>
    <div class="checks">${checksListHtml}</div>
    <div style="height:12px;"></div>
  </div>`;
  document.getElementById('summaryResult').innerHTML = summaryHtml;
  renderMath(document.getElementById('summaryResult'));

  // ---------- Расчётная записка (печатный отчёт) ----------
  const fckLabel = document.getElementById('fck').selectedOptions[0].textContent;
  const barClassBLabel = document.getElementById('barClassB').selectedOptions[0].textContent;
  const barClassLLabel = document.getElementById('barClassL').selectedOptions[0].textContent;
  let soilDesc;
  if(selectedState.soilMode==='phi'){
    soilDesc = document.getElementById('undrained').checked
      ? `недренир.: c<sub>u</sub>=${fmt(parseFloat(document.getElementById('cu').value),1)} тс/м², γ=${fmt(parseFloat(document.getElementById('gamma').value))} т/м³`
      : `φ'=${fmt(parseFloat(document.getElementById('phi').value),1)}°, c'=${fmt(parseFloat(document.getElementById('c').value))} тс/м², γ=${fmt(parseFloat(document.getElementById('gamma').value))} т/м³`;
  } else {
    soilDesc = `R0=${fmt(parseFloat(document.getElementById('R0').value),1)} тс/м², γ<sub>II</sub>=${fmt(parseFloat(document.getElementById('gammaR0').value))} т/м³`;
  }
  const inputsReportHtml = `<table class="summary-table">
    <tr><th>Параметр</th><th>Значение</th></tr>
    <tr><td>c₁ × c₂ — сечение колонны</td><td>${fmt(c1,0)} × ${fmt(c2,0)} мм</td></tr>
    <tr><td>B × L — подошва</td><td>${fmt(Bmm,0)} × ${fmt(Lmm,0)} мм</td></tr>
    <tr><td>h<sub>f</sub> — высота плитной части (подошвы)</td><td>${fmt(hf,0)} мм</td></tr>
    <tr><td>D — глубина заложения</td><td>${fmt(Dmm,0)} мм</td></tr>
    <tr><td>a — защитный слой арматуры</td><td>${fmt(cover,0)} мм</td></tr>
    ${(Math.abs(eB0mm)>0.5||Math.abs(eL0mm)>0.5) ? `<tr><td>e<sub>B</sub> / e<sub>L</sub> — смещение колонны от центра подошвы</td><td>${fmt(eB0mm,0)} / ${fmt(eL0mm,0)} мм</td></tr>` : ''}
    <tr><td>Класс бетона</td><td>${fckLabel}</td></tr>
    <tr><td>N / M<sub>x</sub> / M<sub>y</sub> (ULS)</td><td>${fmt(N)} тс / ${fmt(Mx)} / ${fmt(My)} тс·м</td></tr>
    <tr><td>H<sub>x</sub> / H<sub>y</sub></td><td>${fmt(Hx)} / ${fmt(Hy)} тс</td></tr>
    <tr><td>G<sub>f</sub> / G<sub>пр</sub> / ${hasGwl && hWet>0 ? 'U<sub>w</sub> / ' : ''}V<sub>total</sub></td><td>${fmt(Gf)} / ${fmt(Gsur)} / ${hasGwl && hWet>0 ? fmt(Uw)+' / ' : ''}${fmt(Vtotal)} тс</td></tr>
    <tr><td>N<sub>k</sub> (характеристическая)</td><td>${fmt(Nk)} тс</td></tr>
    <tr><td>Грунт основания</td><td>${soilDesc}</td></tr>
    ${hasGwl ? `<tr><td>УГВ от поверхности земли / γ<sub>sat</sub></td><td>${fmt(gwl,2)} м (${zwBase>0 ? fmt(zwBase,2)+' м ниже подошвы' : fmt(-zwBase,2)+' м выше подошвы'}) / ${fmt(gSatTop,2)} т/м³</td></tr>` : ''}
    <tr><td>Армирование, направление B</td><td>Ø${barDiaB} шаг ${barSpacingB} мм, ${barClassBLabel}</td></tr>
    <tr><td>Армирование, направление L</td><td>Ø${barDiaL} шаг ${barSpacingL} мм, ${barClassLLabel}</td></tr>
  </table>`;
  const summaryReportHtml = `
    <div class="pr-summary ${allOk?'pass':'fail'}">
      <div class="verdict">${allOk ? 'Все проверки выполняются' : 'Не все проверки выполняются — см. разделы выше'}</div>
      <div class="pr-tiles" style="grid-template-columns:repeat(4,1fr);">
        ${summaryRows.map(([name,pct,ok])=>`<div class="pr-tile ${ok?'ok':'bad'}"><div class="lbl">${name}</div><div class="num">${pct===null ? (ok?'да':'нет') : pct.toFixed(0)+'%'}</div><div class="sub">${ok?'выполняется':'НЕ выполняется'}</div></div>`).join('')}
      </div>
    </div>`;
  const geomSchemeSvg = document.getElementById('geomSchemeWrap').innerHTML;
  const pressureSchemeSvg = document.getElementById('pressureSchemeWrap').innerHTML;
  const qrShareUrl = buildShareUrl();
  const qrImgDataUrl = generateQrDataUrl(qrShareUrl);
  const prDate = new Date().toLocaleString('ru-RU', {day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  const prQrBlock = qrImgDataUrl
    ? `<div class="pr-qrrow"><div class="pr-qr"><img src="${qrImgDataUrl}" alt="QR-код проверки расчёта"></div>
        <div class="pr-qrdesc"><strong>Повторное открытие расчёта</strong><br>Сканируйте QR-код: калькулятор PSD PRO откроется с теми же исходными данными для сверки результата.</div></div>`
    : `<p>Открыть калькулятор с этими исходными данными: <a href="${qrShareUrl}">${qrShareUrl}</a></p>`;
  // ---------- Пошаговая часть записки: формулы с подстановкой и пояснениями (KaTeX) ----------
  const tx = (v,d=2) => isFinite(v) ? v.toFixed(d).replace('.','{,}') : '?';
  const DS = s => s.split('@@').map(x => `$$${x}$$`).join('');
  const verdictP = (cond, okT, failT) => `<p><b class="${cond?'v-ok':'v-fail'}">${cond?'✓ ':'✗ '}${cond?okT:failT}</b></p>`;
  const U_TS = '\\text{ тс}', U_P = '\\text{ тс/м}^{2}';

  // --- 3. Несущая способность ---
  const waterNote = hasGwl ? `<p class="note">Учтены грунтовые воды: УГВ на глубине ${fmt(gwl,2)} м от поверхности земли — ${zwBase>0 ? fmt(zwBase,2)+' м ниже подошвы' : fmt(-zwBase,2)+' м выше подошвы'}. Вес водонасыщенного грунта γ<sub>sat</sub> = ${fmt(gSatTop,2)} т/м³, вес воды γ<sub>w</sub> = 1,0 т/м³. Вес грунта ниже уровня воды принимается взвешенным (γ<sub>sat</sub> − γ<sub>w</sub>), на подошву, расположенную ниже УГВ, действует давление воды (взвешивание). Пригруз G<sub>пр</sub> вводится с учётом взвешивания пользователем.</p>` : '';
  const qTexLine = (sym, g, eff) => (hasGwl && hWet>0)
    ? `${sym} = \\gamma h_1 + ${eff ? '(\\gamma_{sat}-\\gamma_w)' : '\\gamma_{sat}'}h_2 = ${tx(g.gamma)}\\cdot ${tx(hDry)} + ${eff ? '('+tx(gSatTop)+'-1{,}0)' : tx(gSatTop)}\\cdot ${tx(hWet)} = ${tx(g.q)}${U_P}`
    : `${sym} = \\gamma\\cdot D = ${tx(g.gamma)}\\cdot ${tx(Dm)} = ${tx(g.q)}${U_P}`;
  let bearingSteps;
  {
    const Vsym = `${DS(`G_f = 2{,}5\\cdot h_f\\cdot B\\cdot L = 2{,}5\\cdot ${tx(hf/1000,3)}\\cdot ${tx(Bm)}\\cdot ${tx(Lm)} = ${tx(Gf)}${U_TS}`)}
      ${(hasGwl && hWet>0) ? DS(`U_w = \\gamma_w\\,h_w\\,A = 1{,}0\\cdot ${tx(hWet)}\\cdot ${tx(A)} = ${tx(Uw)}${U_TS}`) : ''}
      ${(hasGwl && hWet>0) ? DS(`V = N + G_f + G_{пр} - U_w = ${tx(N)} + ${tx(Gf)} + ${tx(Gsur)} - ${tx(Uw)} = ${tx(Vtotal)}${U_TS}`) : DS(`V = N + G_f + G_{пр} = ${tx(N)} + ${tx(Gf)} + ${tx(Gsur)} = ${tx(Vtotal)}${U_TS}`)}`;
    const eccTex = `${DS(`e_B = e_{B0} + \\frac{M_x}{N} = ${tx(eB0,3)} + \\frac{${tx(Mx)}}{${tx(N)}} = ${tx(eB,3)}\\text{ м}@@e_L = e_{L0} + \\frac{M_y}{N} = ${tx(eL0,3)} + \\frac{${tx(My)}}{${tx(N)}} = ${tx(eL,3)}\\text{ м}`)}`;
    if(eccTooLarge){
      bearingSteps = `<p>Нагрузка на уровне подошвы определяется с учётом веса бетона подошвы $G_f$ (γ = 2,5 тс/м³) и пригруза на уступах $G_{пр}$.</p>${Vsym}
        <p>Эксцентриситет равнодействующей — сумма геометрического смещения колонны и эксцентриситета от момента:</p>${eccTex}
        ${verdictP(false,'','Эффективные размеры подошвы B\' = '+fmt(Bp)+' м, L\' = '+fmt(Lp)+' м выходят на 0 или становятся отрицательными — эксцентриситет слишком велик, требуется увеличить B/L или уменьшить моменты.')}`;
    } else {
      const g = rep.geo, b = rep.b;
      let rText = '';
      if(b.mode==='undrained'){
        rText = `<p>Недренированные условия (СП РК EN 1997-1, Приложение D.3). Сопротивление основания определяется недренированной прочностью $c_u$:</p>
          ${DS(`\\frac{R}{A'} = (\\pi+2)\\,c_u\\,b_c\\,s_c\\,i_c + q`)}
          ${DS(`s_c = 1+0{,}2\\,\\frac{B'}{L'} = 1+0{,}2\\cdot\\frac{${tx(g.Beff)}}{${tx(g.Leff)}} = ${tx(b.sc,3)}`)}
          ${DS(`i_c = \\frac{1}{2}\\left(1+\\sqrt{1-\\frac{H}{A'\\,c_u}}\\right) = \\frac{1}{2}\\left(1+\\sqrt{1-\\frac{${tx(g.H)}}{${tx(g.Ap)}\\cdot ${tx(b.cu,1)}}}\\right) = ${tx(b.ic,3)}`)}
          ${DS(qTexLine('q', g, false))}
          ${DS(`\\frac{R}{A'} = (\\pi+2)\\cdot ${tx(b.cu,1)}\\cdot 1\\cdot ${tx(b.sc,3)}\\cdot ${tx(b.ic,3)} + ${tx(g.q)} = ${tx(b.Rult)}${U_P}`)}`;
      } else if(b.mode==='drained'){
        const phiR = b.phiDeg*Math.PI/180, tanPhi = Math.tan(phiR), sinPhi = Math.sin(phiR);
        const rr = g.Beff/g.Leff;
        const base = g.H>0 ? clamp(1-g.H/b.denom,0,1) : 1;
        const cotTerm = g.Ap*b.cVal/tanPhi;
        const t1 = b.cVal*b.Nc*b.sc*b.ic, t2 = g.q*b.Nq*b.sq*b.iq, t3 = 0.5*b.gammaBelow*g.Beff*b.Ngamma*b.sgamma*b.igamma;
        rText = `<p>Дренированные условия (СП РК EN 1997-1, Приложение D.4). Сопротивление основания складывается из вклада сцепления, пригруза от грунта выше подошвы и собственного веса грунта под подошвой. Расчёт ведётся по эффективным размерам $B' \\times L'$ в напряжениях по эффективному давлению:</p>
          ${DS(`\\frac{R}{A'} = c'N_c s_c i_c + q'N_q s_q i_q + 0{,}5\\,\\gamma' B' N_\\gamma s_\\gamma i_\\gamma`)}
          <p><b>Шаг 1. Коэффициенты несущей способности.</b> Угол внутреннего трения $\\varphi' = ${tx(b.phiDeg,1)}^\\circ$, $\\tan\\varphi' = ${tx(tanPhi,4)}$, $\\sin\\varphi' = ${tx(sinPhi,4)}$:</p>
          ${DS(`N_q = e^{\\pi\\tan\\varphi'}\\tan^2\\!\\left(45^\\circ+\\frac{\\varphi'}{2}\\right) = e^{\\pi\\cdot ${tx(tanPhi,4)}}\\cdot\\tan^2(${tx(45+b.phiDeg/2,1)}^\\circ) = ${tx(Math.exp(Math.PI*tanPhi),3)}\\cdot ${tx(Math.pow(Math.tan(Math.PI/4+phiR/2),2),3)} = ${tx(b.Nq,3)}`)}
          ${DS(`N_c = \\frac{N_q-1}{\\tan\\varphi'} = \\frac{${tx(b.Nq,3)}-1}{${tx(tanPhi,4)}} = ${tx(b.Nc,3)}@@N_\\gamma = 2\\,(N_q-1)\\tan\\varphi' = 2\\cdot(${tx(b.Nq,3)}-1)\\cdot ${tx(tanPhi,4)} = ${tx(b.Ngamma,3)}`)}
          <p><b>Шаг 2. Коэффициенты формы подошвы</b> ($B'/L' = ${tx(rr,3)}$):</p>
          ${DS(`s_q = 1+\\frac{B'}{L'}\\sin\\varphi' = 1+${tx(rr,3)}\\cdot ${tx(sinPhi,4)} = ${tx(b.sq,3)}`)}
          ${DS(`s_\\gamma = 1-0{,}3\\,\\frac{B'}{L'} = 1-0{,}3\\cdot ${tx(rr,3)} = ${tx(b.sgamma,3)}`)}
          ${DS(`s_c = \\frac{s_q N_q-1}{N_q-1} = \\frac{${tx(b.sq,3)}\\cdot ${tx(b.Nq,3)}-1}{${tx(b.Nq,3)}-1} = ${tx(b.sc,3)}`)}
          <p><b>Шаг 3. Коэффициенты наклона нагрузки.</b> ${g.H>0 ? `Горизонтальная сила $H = \\sqrt{H_B^2+H_L^2} = \\sqrt{${tx(g.HB)}^2+${tx(g.HL)}^2} = ${tx(g.H)}$ тс. Показатель степени зависит от направления силы:` : 'Горизонтальная сила отсутствует ($H = 0$), поэтому все коэффициенты наклона равны 1.'}</p>
          ${g.H>0 ? `${DS(`m_B = \\frac{2+B'/L'}{1+B'/L'} = ${tx(g.mB,3)},\\quad m_L = \\frac{2+L'/B'}{1+L'/B'} = ${tx(g.mL,3)},\\quad \\theta = \\arctan\\frac{H_B}{H_L} = ${tx(g.thetaDeg,1)}^\\circ`)}
          ${DS(`m = m_L\\cos^2\\theta + m_B\\sin^2\\theta = ${tx(g.mTheta,3)}`)}
          ${DS(`V + A'c'\\cot\\varphi' = ${tx(Vtotal)} + ${tx(g.Ap)}\\cdot ${tx(b.cVal)}/${tx(tanPhi,4)} = ${tx(b.denom)}${U_TS}@@1-\\frac{H}{V+A'c'\\cot\\varphi'} = 1-\\frac{${tx(g.H)}}{${tx(b.denom)}} = ${tx(base,4)}`)}
          ${DS(`i_q = ${tx(base,4)}^{${tx(g.mTheta,3)}} = ${tx(b.iq,3)}@@i_\\gamma = ${tx(base,4)}^{${tx(g.mTheta+1,3)}} = ${tx(b.igamma,3)}`)}` : ''}
          ${DS(`i_c = i_q-\\frac{1-i_q}{N_c\\tan\\varphi'} = ${tx(b.iq,3)}-\\frac{1-${tx(b.iq,3)}}{${tx(b.Nc,3)}\\cdot ${tx(tanPhi,4)}} = ${tx(b.ic,3)}`)}
          <p><b>Шаг 4. Давление грунта выше подошвы и вес грунта под подошвой.</b></p>
          ${DS(qTexLine("q'", g, true))}
          ${(hasGwl && rep.water.gBelowEff !== undefined) ? `<p>Вес грунта под подошвой в пределах глубины $B'$ принимается с учётом воды (выше УГВ — $\\gamma'_0 = ${tx(rep.water.gBelowRaw)}$ т/м³, ниже — $\\gamma_{sat}-\\gamma_w$):</p>${DS(`\\gamma' = \\frac{\\gamma'_0\\,d_w + (\\gamma_{sat}-\\gamma_w)(B'-d_w)}{B'} = \\frac{${tx(rep.water.gBelowRaw)}\\cdot ${tx(rep.water.dW)} + (${tx(gSatTop)}-1{,}0)(${tx(g.Beff)}-${tx(rep.water.dW)})}{${tx(g.Beff)}} = ${tx(rep.water.gBelowEff)}\\text{ т/м}^{3}`)}` : ''}
          <p><b>Шаг 5. Предельное сопротивление</b> — три слагаемых:</p>
          ${DS(`c'N_c s_c i_c = ${tx(b.cVal)}\\cdot ${tx(b.Nc,3)}\\cdot ${tx(b.sc,3)}\\cdot ${tx(b.ic,3)} = ${tx(t1)}${U_P}`)}
          ${DS(`q'N_q s_q i_q = ${tx(g.q)}\\cdot ${tx(b.Nq,3)}\\cdot ${tx(b.sq,3)}\\cdot ${tx(b.iq,3)} = ${tx(t2)}${U_P}`)}
          ${DS(`0{,}5\\gamma' B' N_\\gamma s_\\gamma i_\\gamma = 0{,}5\\cdot ${tx(b.gammaBelow)}\\cdot ${tx(g.Beff)}\\cdot ${tx(b.Ngamma,3)}\\cdot ${tx(b.sgamma,3)}\\cdot ${tx(b.igamma,3)} = ${tx(t3)}${U_P}`)}
          ${DS(`\\frac{R}{A'} = ${tx(t1)} + ${tx(t2)} + ${tx(t3)} = ${tx(b.Rult)}${U_P}`)}`;
      } else {
        rText = `<p>Расчётное сопротивление грунта по табличному значению $R_0$, скорректированное на ширину и глубину заложения фундамента:</p>
          ${DS(`R = R_0\\left(1+k_1\\,\\frac{B'-b_0}{b_0}\\right)+k_2\\,\\gamma_{II}\\,(D-d_0)`)}
          ${DS(`R = ${tx(b.R0v,1)}\\left(1+${tx(b.k1,3)}\\cdot\\frac{${tx(b.Beff_r0)}-${tx(b.b0,1)}}{${tx(b.b0,1)}}\\right)+${tx(b.k2,2)}\\cdot ${tx(b.gammaR0)}\\cdot(${tx(Dm)}-${tx(b.d0,1)}) = ${tx(b.R)}${U_P}`)}`;
      }
      const rdText = b.mode==='r0'
        ? `<p>Расчётное сопротивление принимается равным $R_d = R = ${tx(RdOrR)}$ тс/м². Среднее давление под эффективной площадью подошвы:</p>`
        : `<p>Расчётное сопротивление по Подходу 2 (DA2) — предельное сопротивление делится на частный коэффициент $\\gamma_{R;v} = 1{,}4$. Среднее давление под эффективной площадью подошвы:</p>
           ${DS(`R_d = \\frac{R}{\\gamma_{R;v}} = \\frac{${tx(b.Rult)}}{1{,}4} = ${tx(RdOrR)}${U_P}`)}`;
      bearingSteps = `${waterNote}<p>Проверка несущей способности выполняется на уровне подошвы под полной вертикальной нагрузкой — усилием от колонны, весом бетона подошвы $G_f$ (γ = 2,5 тс/м³) и пригрузом на уступах $G_{пр}$.</p>${Vsym}
        <p>Эксцентриситет равнодействующей — сумма геометрического смещения колонны от центра подошвы и эксцентриситета от момента. Внецентренность уменьшает размеры подошвы, работающей под нагрузкой (эффективные размеры):</p>
        ${eccTex}
        ${DS(`B' = B-2|e_B| = ${tx(Bm)}-2\\cdot ${tx(Math.abs(eB),3)} = ${tx(g.Bp)}\\text{ м}@@L' = L-2|e_L| = ${tx(Lm)}-2\\cdot ${tx(Math.abs(eL),3)} = ${tx(g.Lp)}\\text{ м}@@A' = B'L' = ${tx(g.Ap)}\\text{ м}^{2}`)}
        ${rText}${rdText}
        ${DS(`\\sigma_d = \\frac{V}{A'} = \\frac{${tx(Vtotal)}}{${tx(g.Ap)}} = ${tx(sigmaDesign)}${U_P}`)}
        ${DS(`\\sigma_d = ${tx(sigmaDesign)}\\;${bearingOk?'\\le':'>'}\\;R_d = ${tx(RdOrR)}${U_P}@@\\frac{\\sigma_d}{R_d} = ${tx(sigmaDesign/RdOrR*100,0)}\\%`)}
        ${verdictP(bearingOk,'Условие $\\sigma_d \\le R_d$ выполняется — несущая способность основания обеспечена.','Условие $\\sigma_d \\le R_d$ не выполняется — необходимо увеличить размеры подошвы B и L.')}`;
    }
  }

  // --- 4. Давление под подошвой ---
  const kernB = Bm/6, kernL = Lm/6;
  const eVB = Vtotal>0 ? Math.abs(Mx)/Vtotal : 0, eVL = Vtotal>0 ? Math.abs(My)/Vtotal : 0;
  const pressureSteps = `<p>Давление под подошвой при внецентренном загружении определяется как сумма равномерного давления от вертикальной нагрузки и давления от изгибающих моментов (линейная эпюра). Проверяются наибольшее краевое давление, отсутствие отрыва подошвы и положение равнодействующей в ядре сечения.</p>
    <p><b>Шаг 1. Равномерное давление</b> от полной вертикальной нагрузки на уровне подошвы $V$ (см. раздел 3${hasGwl && hWet>0 ? ', с вычетом давления воды' : ''}):</p>
    ${DS(`\\sigma_{ср} = \\frac{V}{A} = \\frac{${tx(Vtotal)}}{${tx(Bm)}\\cdot ${tx(Lm)}} = \\frac{${tx(Vtotal)}}{${tx(A)}} = ${tx(sigmaAvgGross)}${U_P}`)}
    <p><b>Шаг 2. Моменты сопротивления подошвы</b> (для моментов $M_x$ и $M_y$ соответственно):</p>
    ${DS(`W_B = \\frac{L B^2}{6} = \\frac{${tx(Lm)}\\cdot ${tx(Bm)}^2}{6} = ${tx(Wb,3)}\\text{ м}^{3}@@W_L = \\frac{B L^2}{6} = \\frac{${tx(Bm)}\\cdot ${tx(Lm)}^2}{6} = ${tx(Wl,3)}\\text{ м}^{3}`)}
    <p><b>Шаг 3. Давление в углах подошвы.</b> Знак слагаемых зависит от направления моментов: $M_x = ${tx(Mx)}$ тс·м и $M_y = ${tx(My)}$ тс·м.</p>
    ${DS(`p_{max} = \\sigma_{ср} + \\frac{|M_x|}{W_B} + \\frac{|M_y|}{W_L} = ${tx(sigmaAvgGross)} + \\frac{${tx(Math.abs(Mx))}}{${tx(Wb,3)}} + \\frac{${tx(Math.abs(My))}}{${tx(Wl,3)}} = ${tx(sigmaMax)}${U_P}`)}
    ${DS(`p_{min} = \\sigma_{ср} - \\frac{|M_x|}{W_B} - \\frac{|M_y|}{W_L} = ${tx(sigmaAvgGross)} - \\frac{${tx(Math.abs(Mx))}}{${tx(Wb,3)}} - \\frac{${tx(Math.abs(My))}}{${tx(Wl,3)}} = ${tx(sigmaMin)}${U_P}`)}
    ${DS(`p_{TR} = ${tx(pTR)}\\;\\;p_{TL} = ${tx(pTL)}\\;\\;p_{BR} = ${tx(pBR)}\\;\\;p_{BL} = ${tx(pBL)}${U_P}`)}
    <p><b>Шаг 4. Положение равнодействующей в ядре сечения.</b> Эксцентриситет от моментов относительно полной нагрузки $V$ не должен выходить за ядро ($B/6$ и $L/6$):</p>
    ${DS(`e_B = \\frac{|M_x|}{V} = \\frac{${tx(Math.abs(Mx))}}{${tx(Vtotal)}} = ${tx(eVB,3)}\\text{ м}\\;${eVB<=kernB?'\\le':'>'}\\;\\frac{B}{6} = ${tx(kernB,3)}\\text{ м}`)}
    ${DS(`e_L = \\frac{|M_y|}{V} = \\frac{${tx(Math.abs(My))}}{${tx(Vtotal)}} = ${tx(eVL,3)}\\text{ м}\\;${eVL<=kernL?'\\le':'>'}\\;\\frac{L}{6} = ${tx(kernL,3)}\\text{ м}`)}
    <p><b>Шаг 5. Проверки.</b> Наибольшее краевое давление ограничивается значением $1{,}2R_d$ (где $R_d$ — расчётное сопротивление основания из раздела 3), а отрицательное давление означало бы отрыв подошвы от грунта:</p>
    ${DS(`p_{max} = ${tx(sigmaMax)}\\;${check12?'\\le':'>'}\\;1{,}2R_d = 1{,}2\\cdot ${tx(Rref)} = ${tx(1.2*Rref)}${U_P}@@\\frac{p_{max}}{1{,}2R_d} = ${tx(sigmaMax/(1.2*Rref)*100,0)}\\%`)}
    ${verdictP(check12,'Условие $p_{max} \\le 1{,}2R_d$ выполняется.','Условие $p_{max} \\le 1{,}2R_d$ не выполняется.')}
    ${DS(`p_{min} = ${tx(sigmaMin)}${U_P}\\;${checkNoUplift?'\\ge':'<'}\\;0`)}
    ${verdictP(checkNoUplift,'$p_{min} \\ge 0$ — отрыва подошвы нет, вся подошва работает на сжатие.','$p_{min} < 0$ — происходит отрыв подошвы от грунта, эпюра давления неполная.')}`;

  // --- 5. Продавливание ---
  const pb = punch.betaRes, kk = punch.kShear;
  const nKN = N*G;
  let betaText;
  const exMm = punch.ex*1000, eyMm = punch.ey*1000;
  const eccLine = `${DS(`e_x = \\frac{M_y}{N} = \\frac{${tx(My)}}{${tx(N)}} = ${tx(exMm,0)}\\text{ мм}@@e_y = \\frac{M_x}{N} = \\frac{${tx(Mx)}}{${tx(N)}} = ${tx(eyMm,0)}\\text{ мм}`)}`;
  if(pb.mode==='figure'){
    betaText = `<p>Коэффициент β принят по рис. 6.21N Национального приложения к СП РК EN 1992-1-1 — для внутренней колонны, жёсткость которой не зависит от рамной работы:</p>${DS(`\\beta = 1{,}15`)}
      <p class="note">Моменты в этом методе в β не учитываются. При существенных моментах или рамной работе выберите определение β по формулам (6.39) / (6.43).</p>`;
  } else if(pb.mode==='none'){
    betaText = `<p>Моменты отсутствуют ($e_x = e_y = 0$), нагрузка центральная, поэтому принимается</p>${DS(`\\beta = 1{,}0`)}`;
  } else if(pb.mode==='one'){
    betaText = `<p>Эксцентриситет действует в одном направлении:</p>${eccLine}
      <p>Коэффициент β по формуле (6.39); коэффициент $k$ — по таблице 6.1 при $c_1/c_2 = ${tx(c1/c2,2)}$, $k = ${tx(pb.kTab,3)}$. Момент сопротивления контрольного периметра:</p>
      ${DS(`W_1 = \\frac{c_1^2}{2}+c_1c_2+4c_2d+16d^2+2\\pi d c_1 = \\frac{${tx(c1,0)}^2}{2}+${tx(c1,0)}\\cdot ${tx(c2,0)}+4\\cdot ${tx(c2,0)}\\cdot ${tx(dAvg,1)}+16\\cdot ${tx(dAvg,1)}^2+2\\pi\\cdot ${tx(dAvg,1)}\\cdot ${tx(c1,0)} = ${tx(pb.W1,0)}\\text{ мм}^{2}`)}
      ${DS(`\\beta = 1+k\\,\\frac{|e|\\,u_1}{W_1} = 1+${tx(pb.kTab,3)}\\cdot\\frac{${tx(Math.abs(pb.e),0)}\\cdot ${tx(punch.u1,0)}}{${tx(pb.W1,0)}} = ${tx(pb.beta,3)}`)}`;
  } else {
    betaText = `<p>Эксцентриситеты действуют в двух направлениях:</p>${eccLine}
      <p>Коэффициент β по формуле (6.43):</p>
      ${DS(`b_y = c_2+4d = ${tx(c2,0)}+4\\cdot ${tx(dAvg,1)} = ${tx(pb.by,0)}\\text{ мм}@@b_z = c_1+4d = ${tx(c1,0)}+4\\cdot ${tx(dAvg,1)} = ${tx(pb.bz,0)}\\text{ мм}`)}
      ${DS(`\\beta = 1+1{,}8\\sqrt{\\left(\\frac{e_y}{b_z}\\right)^2+\\left(\\frac{e_x}{b_y}\\right)^2} = 1+1{,}8\\sqrt{\\left(\\frac{${tx(eyMm,0)}}{${tx(pb.bz,0)}}\\right)^2+\\left(\\frac{${tx(exMm,0)}}{${tx(pb.by,0)}}\\right)^2} = ${tx(pb.beta,3)}`)}`;
  }
  const fcdV = ACC*fck/1.5, nuV = 0.6*(1-fck/250);
  const AsX = Math.PI*barDiaB*barDiaB/4*(1000/barSpacingB), AsY = Math.PI*barDiaL*barDiaL/4*(1000/barSpacingL);
  const rhoUsed = Math.min(punch.rhol, 0.02);
  const term1 = 0.12*kk*Math.pow(100*rhoUsed*fck, 1/3);
  const punchSteps = `<p>Продавливание проверяется по СП РК EN 1992-1-1, §6.4: на контрольном периметре $u_1$, отстоящем на $2d$ от грани колонны, и у самой грани колонны (периметр $u_0$). Расчёт ведётся от расчётной нагрузки $N$ с вычетом отпора грунта в пределах контрольного периметра.</p>
    <p><b>Шаг 1. Рабочая высота.</b> Арматура двух направлений лежит в двух слоях, поэтому рабочая высота разная; для проверки принимается среднее значение:</p>
    ${DS(`d_x = h_f - a - \\frac{\\varnothing_B}{2} = ${tx(hf,0)}-${tx(cover,0)}-\\frac{${barDiaB}}{2} = ${tx(dx,1)}\\text{ мм}`)}
    ${DS(`d_y = h_f - a - \\varnothing_B - \\frac{\\varnothing_L}{2} = ${tx(hf,0)}-${tx(cover,0)}-${barDiaB}-\\frac{${barDiaL}}{2} = ${tx(dy,1)}\\text{ мм}`)}
    ${DS(`d = \\frac{d_x+d_y}{2} = \\frac{${tx(dx,1)}+${tx(dy,1)}}{2} = ${tx(dAvg,1)}\\text{ мм}`)}
    <p><b>Шаг 2. Коэффициент продольного армирования.</b> Площадь арматуры на 1 м ширины в каждом направлении:</p>
    ${DS(`A_{s,x} = \\frac{\\pi\\varnothing_B^2}{4}\\cdot\\frac{1000}{s_B} = \\frac{\\pi\\cdot ${barDiaB}^2}{4}\\cdot\\frac{1000}{${barSpacingB}} = ${tx(AsX,0)}\\text{ мм}^{2}\\text{/м}@@A_{s,y} = \\frac{\\pi\\varnothing_L^2}{4}\\cdot\\frac{1000}{s_L} = \\frac{\\pi\\cdot ${barDiaL}^2}{4}\\cdot\\frac{1000}{${barSpacingL}} = ${tx(AsY,0)}\\text{ мм}^{2}\\text{/м}`)}
    ${DS(`\\rho_{lx} = \\frac{A_{s,x}}{1000\\,d_x} = \\frac{${tx(AsX,0)}}{1000\\cdot ${tx(dx,1)}} = ${tx(rholx,5)}@@\\rho_{ly} = \\frac{A_{s,y}}{1000\\,d_y} = \\frac{${tx(AsY,0)}}{1000\\cdot ${tx(dy,1)}} = ${tx(rholy,5)}`)}
    ${DS(`\\rho_l = \\sqrt{\\rho_{lx}\\rho_{ly}} = \\sqrt{${tx(rholx,5)}\\cdot ${tx(rholy,5)}} = ${tx(punch.rhol,5)}\\;\\;(\\le 0{,}02)`)}
    ${DS(`f_{ctm} = 0{,}30\\,f_{ck}^{2/3} = 0{,}30\\cdot ${tx(fck,0)}^{2/3} = ${tx(punch.fctm)}\\text{ МПа}`)}
    ${DS(`\\rho_{min} = \\max\\left(0{,}26\\,\\frac{f_{ctm}}{f_{yk}};\\;0{,}0013\\right) = \\max\\left(0{,}26\\cdot\\frac{${tx(punch.fctm)}}{${tx(barClassB,0)}};\\;0{,}0013\\right) = ${tx(punch.rhoMin,5)}`)}
    ${verdictP(punch.rhoMinOk,'$\\rho_l \\ge \\rho_{min}$ — минимальное армирование (§9.2.1.1) обеспечено.','$\\rho_l < \\rho_{min}$ — армирование ниже минимального (§9.2.1.1).')}
    <p><b>Шаг 3. Контрольные периметры и площадь</b> ($c_1 = ${fmt(c1,0)}$ мм, $c_2 = ${fmt(c2,0)}$ мм, $d = ${tx(dAvg,1)}$ мм):</p>
    ${DS(`u_0 = 2(c_1+c_2) = 2\\cdot(${tx(c1,0)}+${tx(c2,0)}) = ${tx(punch.u0,0)}\\text{ мм}`)}
    ${DS(`u_1 = 2(c_1+c_2)+2\\pi\\cdot 2d = ${tx(punch.u0,0)}+2\\pi\\cdot 2\\cdot ${tx(dAvg,1)} = ${tx(punch.u1,0)}\\text{ мм}`)}
    ${DS(`A(2d) = c_1c_2+2\\cdot 2d\\,(c_1+c_2)+\\pi(2d)^2 = ${tx(c1,0)}\\cdot ${tx(c2,0)}+4\\cdot ${tx(dAvg,1)}\\cdot ${tx(c1+c2,0)}+\\pi\\cdot(2\\cdot ${tx(dAvg,1)})^2 = ${tx(punch.aCritRaw/1e6,3)}\\text{ м}^{2}${punch.perimeterBeyondEdge?`\\;>\\;A = ${tx(A,3)}\\text{ м}^{2}`:''}`)}
    ${punch.perimeterBeyondEdge ? '<p class="note">Площадь внутри периметра $u_1$ превышает площадь подошвы — фундамент компактный: для вычета отпора грунта принимается вся площадь подошвы, а критический периметр ищется на расстояниях $a < 2d$ (см. ниже).</p>' : ''}
    <p><b>Шаг 4. Коэффициент β</b>, учитывающий неравномерность касательных напряжений от момента:</p>
    ${betaText}
    <p><b>Шаг 5. Расчётная поперечная сила и напряжение.</b> Часть нагрузки в пределах контрольного периметра передаётся непосредственно на грунт (чистый отпор, без веса фундамента) и вычитается (§6.4.4(2)). Нагрузка в кН: $N = ${tx(N)}\\cdot 9{,}81 = ${tx(nKN,1)}$ кН.</p>
    ${DS(`p = \\frac{N}{A} = \\frac{${tx(N)}}{${tx(A)}} = ${tx(sigmaAvg)}${U_P} = ${tx(punch.p)}\\text{ кПа}`)}
    ${DS(`\\Delta V = p\\cdot A(2d) = ${tx(punch.p)}\\cdot ${tx(punch.aCrit/1e6,3)} = ${tx(punch.deltaVCrit,1)}\\text{ кН}`)}
    ${DS(`V_{Ed,red} = N - \\Delta V = ${tx(nKN,1)} - ${tx(punch.deltaVCrit,1)} = ${tx(punch.netN,1)}\\text{ кН}`)}
    ${DS(`v_{Ed} = \\frac{\\beta\\,V_{Ed,red}}{u_1\\,d} = \\frac{${tx(pb.beta,3)}\\cdot ${tx(punch.netN*1000,0)}}{${tx(punch.u1,0)}\\cdot ${tx(dAvg,1)}} = ${tx(punch.vEdCrit,3)}\\text{ МПа}`)}
    <p><b>Шаг 6. Сопротивление бетона без поперечной арматуры</b> (формула 6.47; $C_{Rd,c} = 0{,}18/\\gamma_c = 0{,}18/1{,}5 = 0{,}12$):</p>
    ${DS(`k = \\min\\left(1+\\sqrt{\\frac{200}{d}};\\;2{,}0\\right) = \\min\\left(1+\\sqrt{\\frac{200}{${tx(dAvg,1)}}};\\;2{,}0\\right) = ${tx(kk,3)}`)}
    ${DS(`v_{min} = 0{,}035\\,k^{3/2}\\sqrt{f_{ck}} = 0{,}035\\cdot ${tx(kk,3)}^{3/2}\\cdot\\sqrt{${tx(fck,0)}} = ${tx(punch.vmin,3)}\\text{ МПа}`)}
    ${DS(`C_{Rd,c}\\,k\\,(100\\rho_l f_{ck})^{1/3} = 0{,}12\\cdot ${tx(kk,3)}\\cdot(100\\cdot ${tx(rhoUsed,5)}\\cdot ${tx(fck,0)})^{1/3} = ${tx(term1,3)}\\text{ МПа}`)}
    ${DS(`v_{Rd,c} = \\max(${tx(term1,3)};\\;${tx(punch.vmin,3)}) = ${tx(punch.vRdc,3)}\\text{ МПа}`)}
    <p><b>Поиск критического периметра</b> (§6.4.4(2)). Для фундаментов периметр может лежать ближе $2d$ от грани колонны: на периметре на расстоянии $a \le 2d$ усилие уменьшается на отпор грунта внутри него, а сопротивление возрастает в $2d/a$ раз:</p>
    ${DS(`u(a) = u_0 + 2\\pi a,\\quad A(a) = c_1c_2 + 2a(c_1+c_2) + \\pi a^2,\\quad v_{Ed}(a) = \\frac{\\beta\\,(N - p\\,A(a))}{u(a)\\,d},\\quad v_{Rd,c}(a) = v_{Rd,c}\\cdot\\frac{2d}{a}`)}
    <table class="summary-table sub-table"><tr><th>a / d</th><th>a, мм</th><th>u, мм</th><th>A(a), м²</th><th>V<sub>Ed,red</sub>, кН</th><th>v<sub>Ed</sub>, МПа</th><th>v<sub>Rd,c</sub>·2d/a, МПа</th><th>v<sub>Ed</sub>/v<sub>Rd,c</sub></th></tr>
      ${punch.scanRows.map(r=>`<tr><td>${fmt(r.t,2).replace('.',',')}</td><td>${fmt(r.a,0)}</td><td>${fmt(r.u,0)}</td><td>${fmt(r.Ared/1e6,3).replace('.',',')}</td><td>${fmt(r.V,0)}</td><td>${fmt(r.vEd,3).replace('.',',')}</td><td>${fmt(r.vRd,3).replace('.',',')}</td><td>${fmt(r.util*100,0)} %</td></tr>`).join('')}
      <tr style="font-weight:700;"><td>${fmt(punch.scanGov.t,2).replace('.',',')}</td><td>${fmt(punch.scanGov.a,0)}</td><td>${fmt(punch.scanGov.u,0)}</td><td>${fmt(punch.scanGov.Ared/1e6,3).replace('.',',')}</td><td>${fmt(punch.scanGov.V,0)}</td><td>${fmt(punch.scanGov.vEd,3).replace('.',',')}</td><td>${fmt(punch.scanGov.vRd,3).replace('.',',')}</td><td>${fmt(punch.scanUtil*100,0)} % (критический)</td></tr></table>
    ${DS(`v_{Ed}(a_{crit}) = ${tx(punch.scanGov.vEd,3)}\\;${punchOk?'\\le':'>'}\\;v_{Rd,c}\\frac{2d}{a_{crit}} = ${tx(punch.scanGov.vRd,3)}\\text{ МПа}@@\\frac{v_{Ed}}{v_{Rd,c}} = ${tx(punch.scanUtil*100,0)}\\%\\;\\;(a_{crit} = ${tx(punch.scanGov.t,2)}\\,d)`)}
    ${verdictP(punchOk,'Продавливание по критическому периметру — поперечная арматура не требуется.','Продавливание по критическому периметру не обеспечено — увеличьте $h_f$ (подбор поперечной арматуры в расчёт не входит).')}
    <p><b>Шаг 7. Проверка у грани колонны</b> — предельная несущая способность сжатых бетонных «распорок» (§6.4.5(3)):</p>
    ${DS(`f_{cd} = \\frac{\\alpha_{cc}f_{ck}}{\\gamma_c} = \\frac{${tx(ACC,2)}\\cdot ${tx(fck,0)}}{1{,}5} = ${tx(fcdV)}\\text{ МПа}`)}
    ${DS(`\\nu = 0{,}6\\left(1-\\frac{f_{ck}}{250}\\right) = 0{,}6\\left(1-\\frac{${tx(fck,0)}}{250}\\right) = ${tx(nuV,3)}`)}
    ${DS(`v_{Rd,max} = 0{,}5\\,\\nu f_{cd} = 0{,}5\\cdot ${tx(nuV,3)}\\cdot ${tx(fcdV)} = ${tx(punch.vRdMax,3)}\\text{ МПа}`)}
    ${DS(`v_{Ed,0} = \\frac{\\beta N}{u_0 d} = \\frac{${tx(pb.beta,3)}\\cdot ${tx(nKN*1000,0)}}{${tx(punch.u0,0)}\\cdot ${tx(dAvg,1)}} = ${tx(punch.vEd0,3)}\\text{ МПа}\\;${punchFaceOk?'\\le':'>'}\\;v_{Rd,max} = ${tx(punch.vRdMax,3)}\\text{ МПа}`)}
    ${verdictP(punchFaceOk,'$v_{Ed,0} \\le v_{Rd,max}$ — прочность у грани колонны обеспечена.','$v_{Ed,0} > v_{Rd,max}$ — прочность у грани колонны не обеспечена.')}`;

  // --- 6. Армирование подошвы ---
  const sideB = flexBneg.M_kNm >= flexBpos.M_kNm ? 'neg' : 'pos';
  const sideL = flexLneg.M_kNm >= flexLpos.M_kNm ? 'neg' : 'pos';
  function flexStepsFor(name, f, side, Mmom, W, Lsize, e0, csize, dirChar){
    const xFace = side==='neg' ? (e0 - csize/2000) : (e0 + csize/2000);
    const xEdge = side==='neg' ? -Lsize/2 : Lsize/2;
    const pxTex = (x, val) => `p(x) = \\sigma_N + \\frac{M}{W}\\cdot\\frac{2x}{${dirChar}} = ${tx(sigmaAvg)} + \\frac{${tx(Mmom)}}{${tx(W,3)}}\\cdot\\frac{2\\cdot(${tx(x,3)})}{${tx(Lsize)}} = ${tx(val)}${U_P}`;
    return `<p><b>Направление ${name}.</b> Расчётная схема — консоль вылетом $a$ от грани колонны до края подошвы, защемлённая по грани колонны. Расчёт ведётся по ${side==='neg' ? 'отрицательной' : 'положительной'} стороне подошвы как более нагруженной (вылет $a = ${tx(f.aCant)}$ м).</p>
      <p>Давление грунта (чистое, от $N$) на координатах грани колонны $x = ${tx(xFace,3)}$ м и края подошвы $x = ${tx(xEdge,3)}$ м от центра подошвы:</p>
      ${DS(pxTex(xFace, f.pFace).replace('p(x)','p_{гр}'))}
      ${DS(pxTex(xEdge, f.pEdge).replace('p(x)','p_{кр}'))}
      <p>Изгибающий момент в сечении по грани колонны на 1 м ширины — от трапециевидной эпюры давления ($p_{кр}$ — равномерная часть, $p_{гр}-p_{кр}$ — треугольная):</p>
      ${DS(`M_{Ed} = \\frac{p_{кр}\\,a^2}{2}+\\frac{(p_{гр}-p_{кр})\\,a^2}{3} = \\frac{a^2}{6}\\,(p_{гр}+2p_{кр})\\cdot g = \\frac{${tx(f.aCant)}^2}{6}\\,(${tx(f.pFace)}+2\\cdot ${tx(f.pEdge)})\\cdot 9{,}81 = ${tx(f.M_kNm)}\\text{ кН}{\\cdot}\\text{м/м}`)}
      <p>Рабочая высота $d = ${tx(f.d,1)}$ мм (Ø${f.dia} с шагом ${f.spacing} мм, $f_{yk} = ${tx(f.fyk,0)}$ МПа, $f_{yd} = f_{yk}/1{,}15 = ${tx(f.fyd,1)}$ МПа). Относительный момент и относительная высота сжатой зоны:</p>
      ${DS(`\\mu = \\frac{M_{Ed}}{b\\,d^2 f_{cd}} = \\frac{${tx(f.M_kNm*1e6,0)}}{1000\\cdot ${tx(f.d,1)}^2\\cdot ${tx(f.fcd)}} = ${tx(f.mu,4)}\\;${f.mu<=0.295?'\\le':'>'}\\;0{,}295`)}
      ${DS(`\\omega = 1-\\sqrt{1-2\\mu} = 1-\\sqrt{1-2\\cdot ${tx(f.mu,4)}} = ${tx(f.omega,4)}`)}
      <p>Требуемая площадь арматуры на 1 м ширины — по расчёту и по минимальному армированию (§9.2.1.1):</p>
      ${DS(`A_{s,calc} = \\frac{\\omega\\,b\\,d\\,f_{cd}}{f_{yd}} = \\frac{${tx(f.omega,4)}\\cdot 1000\\cdot ${tx(f.d,1)}\\cdot ${tx(f.fcd)}}{${tx(f.fyd,1)}} = ${tx(f.AsCalc,0)}\\text{ мм}^{2}\\text{/м}`)}
      ${DS(`A_{s,min} = \\max\\left(0{,}26\\,\\frac{f_{ctm}}{f_{yk}};\\;0{,}0013\\right) b\\,d = \\max\\left(0{,}26\\cdot\\frac{${tx(getFctm(fck))}}{${tx(f.fyk,0)}};\\;0{,}0013\\right)\\cdot 1000\\cdot ${tx(f.d,1)} = ${tx(f.AsMin,0)}\\text{ мм}^{2}\\text{/м}`)}
      ${DS(`A_{s,req} = \\max(${tx(f.AsCalc,0)};\\;${tx(f.AsMin,0)}) = ${tx(f.AsReq,0)}\\text{ мм}^{2}\\text{/м}`)}
      ${DS(`A_{s,пр} = \\frac{\\pi\\,\\varnothing^2}{4}\\cdot\\frac{1000}{s} = \\frac{\\pi\\cdot ${f.dia}^2}{4}\\cdot\\frac{1000}{${f.spacing}} = ${tx(f.AsProv,0)}\\text{ мм}^{2}\\text{/м}\\;${f.AsReq<=f.AsProv?'\\ge':'<'}\\;A_{s,req}${'@@'}\\frac{A_{s,req}}{A_{s,пр}} = ${tx(f.util,0)}\\%`)}`;
  }
  const flexSteps = `<p>Подошва рассчитывается как консоль, защемлённая по грани колонны, под действием чистого отпора грунта (без собственного веса, который воспринимается самим грунтом). Давление в точке с координатой $x$ вдоль направления $B$ (аналогично для $L$):</p>
    ${DS(`p(x) = \\sigma_N + \\frac{M}{W}\\cdot\\frac{2x}{B},\\qquad \\sigma_N = \\frac{N}{A} = \\frac{${tx(N)}}{${tx(A)}} = ${tx(sigmaAvg)}${U_P}`)}
    <p>Прочностные характеристики: $f_{cd} = \\alpha_{cc}f_{ck}/\\gamma_c = ${tx(ACC,2)}\\cdot ${tx(fck,0)}/1{,}5 = ${tx(fcdV)}$ МПа; $f_{yd} = f_{yk}/1{,}15$. При смещении колонны вылеты по обе стороны разные, поэтому расчёт ведётся по более нагруженной стороне.</p>
    ${flexStepsFor('B (стержни вдоль оси X)', flexB, sideB, Mx, Wb, Bm, eB0, c1, 'B')}
    ${flexStepsFor('L (стержни вдоль оси Y)', flexL, sideL, My, Wl, Lm, eL0, c2, 'L')}
    ${(flexB.over||flexL.over) ? '<p class="note">μ превышает предел одиночного армирования (0,295) — необходимо увеличить h<sub>f</sub>.</p>' : ''}
    ${verdictP(flexOk,'Принятого армирования подошвы достаточно в обоих направлениях.','Принятого армирования недостаточно — увеличьте диаметр или уменьшите шаг арматуры.')}`;

  // --- 7. Осадка ---
  const settleSteps = `<p>Осадка определяется методом послойного суммирования (СП РК EN 1997-1, Приложение F). Дополнительное давление на уровне подошвы — от характеристической нагрузки за вычетом бытового давления грунта на отметке заложения:</p>
    ${hasGwl ? DS(`\\sigma_{v0} = \\gamma h_1 + \\gamma_{sat}h_2 = ${tx(gammaForSettle)}\\cdot ${tx(hDry)} + ${tx(gSatTop)}\\cdot ${tx(hWet)} = ${tx(settleRes.svTot0)}${U_P}@@p_0 = \\frac{N_k}{A} - \\sigma_{v0} = \\frac{${tx(parseFloat(NkEl.value))}}{${tx(A)}} - ${tx(settleRes.svTot0)} = ${tx(p0)}${U_P}`) + '<p>Бытовое давление $\\sigma_{zg}$ для критерия границы сжимаемой толщи считается эффективным (с взвешенным весом грунта ниже УГВ).</p>' : DS(`p_0 = \\frac{N_k}{A} - \\gamma D = \\frac{${tx(parseFloat(NkEl.value))}}{${tx(A)}} - ${tx(gammaForSettle)}\\cdot ${tx(Dm)} = ${tx(p0)}${U_P}`)}
    <p>Основание разбивается на слои (толстые слои дополнительно делятся на подслои не толще $0{,}4\\min(B;L)$ = ${fmt(maxSub)} м). Давление на глубине $z$ от подошвы убывает по методу 2:1 для прямоугольной подошвы, осадка слоя — по формуле с коэффициентом 0,8:</p>
    ${DS(`\\sigma_{zp} = p_0\\cdot\\frac{B\\,L}{(B+z)(L+z)}@@s = 0{,}8\\sum\\frac{\\sigma_{zp,i}\\,h_i}{E_i}`)}
    <p>Сжимаемая толща ограничивается нижней границей, на которой дополнительное давление становится меньше 20 % бытового: $\\sigma_{zp} \\le 0{,}2\\,\\sigma_{zg}$.</p>
    <div class="settle-scheme">${settleSchemeSvg}</div>
    <table class="summary-table"><tr><th>Слой</th><th>Приращение осадки</th></tr>${detailRows}</table>
    <p><b>Подробная раскладка по подслоям.</b> Каждый слой делится на подслои (по границам слоёв, по уровню грунтовых вод и не толще указанного выше предела). В середине подслоя определяются коэффициент затухания $\\alpha$, дополнительное давление $\\sigma_{zp}$ и эффективное бытовое давление $\\sigma_{zg}$ (оно нарастает сверху вниз на $\\gamma\\,h$, ниже УГВ — с взвешенным весом грунта). Осадка подслоя $\\Delta s_i = 0{,}8\\,\\sigma_{zp,i}\\,h_i/E_i$; суммирование прекращается, когда $\\sigma_{zp} \\le 0{,}2\\sigma_{zg}$.</p>
    ${(() => {
      const fc = (v,d) => fmt(v,d).replace('.',',');
      const sb = settleRes.subs || [];
      if(!sb.length) return '';
      let cum = 0;
      const trs = sb.map((x,i)=>{
        cum += x.ds;
        return `<tr${x.ngst?' style="color:#a12b25;font-weight:700;"':''}><td>${i+1}</td><td>${x.layer}${x.wet?' (ниже УГВ)':''}</td><td>${fc(x.z0,2)}–${fc(x.z1,2)}</td><td>${fc(x.h,2)}</td><td>${fc(x.zMid,2)}</td><td>${fc(x.alpha,3)}</td><td>${fc(x.szp,2)}</td><td>${fc(x.szg,2)}</td><td>${fc(x.lim,2)}</td><td>${fc(x.E,0)}</td><td>${x.ngst?'НГСТ':fc(x.ds,2)}</td><td>${x.ngst?'—':fc(cum,2)}</td></tr>`;
      }).join('');
      const f = sb[0], fMPa = f.szp*G/1000;
      return `<table class="summary-table sub-table"><tr><th>№</th><th>Слой</th><th>z от–до, м</th><th>h<sub>i</sub>, м</th><th>z<sub>i</sub>, м</th><th>α</th><th>σ<sub>zp</sub>, тс/м²</th><th>σ<sub>zg</sub>, тс/м²</th><th>0,2σ<sub>zg</sub></th><th>E, МПа</th><th>Δs<sub>i</sub>, мм</th><th>Σs, мм</th></tr>${trs}</table>
      <p>Пример для подслоя 1 (z<sub>1</sub> = ${fc(f.zMid,2)} м от подошвы):</p>
      ${DS(`\\alpha_1 = \\frac{B\\,L}{(B+z_1)(L+z_1)} = \\frac{${tx(Bm)}\\cdot ${tx(Lm)}}{(${tx(Bm)}+${tx(f.zMid)})(${tx(Lm)}+${tx(f.zMid)})} = ${tx(f.alpha,3)}@@\\sigma_{zp,1} = \\alpha_1 p_0 = ${tx(f.alpha,3)}\\cdot ${tx(p0)} = ${tx(f.szp)}${U_P} = ${tx(fMPa,4)}\\text{ МПа}`)}
      ${DS(`\\Delta s_1 = 0{,}8\\,\\frac{\\sigma_{zp,1}\\,h_1}{E_1} = 0{,}8\\cdot\\frac{${tx(fMPa,4)}\\cdot ${tx(f.h*1000,0)}}{${tx(f.E,0)}} = ${tx(f.ds,2)}\\text{ мм}`)}`;
    })()}
    ${ngstWarn}
    ${DS(`s = \\sum \\Delta s_i = ${tx(sTotal)}\\text{ мм}`)}
    ${ngstIncomplete ? verdictP(false, '', 'Сжимаемая толща не пройдена — осадка занижена, добавьте слои грунта на большую глубину до выполнения условия $\\sigma_{zp} \\le 0{,}2\\,\\sigma_{zg}$' + (settleNeed ? ` (оценка: ещё ≈ ${fmt(settleNeed.extra,1)} м, до глубины ≈ ${fmt(settleNeed.zEst,1)} м от подошвы)` : '') + '.') : (!isNaN(suVal) && suVal>0) ? verdictP(suOk,`Осадка $s = ${tx(sTotal)}$ мм не превышает предельную $S_u = ${tx(suVal,0)}$ мм.`, `Осадка $s = ${tx(sTotal)}$ мм превышает предельную $S_u = ${tx(suVal,0)}$ мм.`) : '<p class="note">Предельная осадка $S_u$ не задана — проверка по деформациям не выполнялась.</p>'}`;

  // --- Заключение и допущения ---
  const adviceCol = name => {
    if(name.includes('Несущая способность')) return 'увеличьте размеры подошвы B и L или глубину заложения, уточните характеристики грунта';
    if(name.includes('1,2')) return 'увеличьте размеры подошвы либо уменьшите моменты и эксцентриситет колонны';
    if(name.includes('отрыв')) return 'увеличьте размеры подошвы, уменьшите моменты или сместите колонну к центру подошвы';
    if(name.includes('Продавливание')) return 'увеличьте высоту плитной части h<sub>f</sub> или класс бетона; при необходимости предусмотрите поперечную арматуру на продавливание (в расчёт не входит)';
    if(name.includes('Смятие')) return 'увеличьте сечение колонны, высоту плитной части h<sub>f</sub> или класс бетона';
    if(name.includes('Армирование')) return 'увеличьте диаметр или уменьшите шаг арматуры, при необходимости увеличьте h<sub>f</sub>';
    if(name.includes('Осадка')) return 'увеличьте площадь подошвы, уточните модули деформации и добавьте слои до нижней границы сжимаемой толщи';
    return 'проверьте исходные данные';
  };
  const conclusionHtml = `<div class="steps">
    <p>${allOk ? '<b class="v-ok">✓ По результатам расчёта все проверки выполняются</b> — принятые размеры фундамента, класс бетона и армирование удовлетворяют требованиям СП РК EN 1997-1 и СП РК EN 1992-1-1 для заданных нагрузок и характеристик грунта.' : '<b class="v-fail">✗ Часть проверок не выполняется</b> — принятые решения требуют корректировки (рекомендации приведены ниже по каждой проверке).'}</p>
    <ul>${summaryRows.map(([name,pct,ok])=>`<li>${name}: ${pct===null ? '' : `использование ${fmt(pct,0)} % — `}<b class="${ok?'v-ok':'v-fail'}">${ok?'выполняется':'не выполняется'}</b>${ok ? '' : `. Рекомендация: ${adviceCol(name)}.`}</li>`).join('')}</ul>
  </div>`;
  lastReportHTML = `
    <div class="pr-head">
      <div class="pr-kicker">PSD PRO · Расчётная записка</div>
      <h1>Расчёт фундамента под колонну</h1>
      <div class="meta">
        <div class="ref">СП РК EN 1997-1 — несущая способность основания, осадка;<br>СП РК EN 1992-1-1 — продавливание, армирование подошвы</div>
        <div class="date">Дата формирования<br><strong>${prDate}</strong></div>
      </div>
    </div>
    <div class="pr-sec"><h2>1. Расчётная схема</h2>
      <div class="pr-schemes"><div class="pr-scheme-box">${geomSchemeSvg}</div><div class="pr-scheme-box">${pressureSchemeSvg}</div></div>
    </div>
    <div class="pr-sec"><h2>2. Исходные данные</h2>${inputsReportHtml}</div>
    <div class="pr-sec"><h2>3. Несущая способность основания</h2><div class="steps">${bearingSteps}</div></div>
    <div class="pr-sec"><h2>4. Давление под подошвой</h2><div class="steps">${pressureSteps}</div></div>
    <div class="pr-sec"><h2>5. Продавливание</h2><div class="steps">${punchSteps}</div></div>
    <div class="pr-sec"><h2>6. Армирование подошвы</h2><div class="steps">${flexSteps}</div></div>
    <div class="pr-sec"><h2>7. Осадка</h2><div class="steps">${settleSteps}</div></div>
    <div class="pr-sec"><h2>8. Результаты расчёта</h2>${summaryReportHtml}</div>
    <div class="pr-sec"><h2>9. Заключение</h2>${conclusionHtml}</div>
    <div class="pr-sec pr-verify-inline"><h2>10. Проверка расчёта по QR-коду</h2>${prQrBlock}</div>
    <div class="pr-foot"><strong>Область применения:</strong> отдельный фундамент мелкого заложения под колонну: несущая способность и давление под подошвой,
      осадка по СП РК EN 1997-1, продавливание и армирование подошвы по СП РК EN 1992-1-1. Документ сформирован автоматически калькулятором
      PSD PRO (www.psdpro.kz); результат подлежит проверке инженером.</div>
  `;
}

// ==================== СОХРАНЕНИЕ ВВЕДЁННЫХ ДАННЫХ (localStorage) ====================
const FORM_STORAGE_KEY = 'psdpro-fundament-pod-kolonnu-v1';
const FORM_DATA_FORMAT = 'psdpro-fundament-pod-kolonnu-data';
const FORM_FIELD_IDS = ['c1','c2','fck','B','L','hf','D','cover','eB0','eL0','N','Mx','My','Hx','Hy','Gsur','Nk',
  'undrained','phi','c','cu','gamma','gammaBelow','R0','gammaR0','suLimit',
  'barDiaB','barSpacingB','barClassB','barDiaL','barSpacingL','barClassL','betaMethod','gwl','gammaSat'];
function saveFormState(){
  try{
    const state = {};
    FORM_FIELD_IDS.forEach(id=>{
      const el = document.getElementById(id);
      if(!el) return;
      state[id] = (el.type==='checkbox') ? el.checked : el.value;
    });
    state.soilMode = selectedState.soilMode;
    state.nkManual = nkManual;
    state.layers = Array.from(document.querySelectorAll('#layersBody tr')).map(r=>({
      h: r.querySelector('.layer-h').value, E: r.querySelector('.layer-E').value, gamma: r.querySelector('.layer-gamma').value, gsat: r.querySelector('.layer-gsat').value, Ew: r.querySelector('.layer-ew').value
    }));
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(state));
  }catch(e){}
}
// Собрать/применить полное состояние формы — используется localStorage, экспорт/импорт .json и QR-ссылкой
function buildAppState(){
  const state = {};
  FORM_FIELD_IDS.forEach(id=>{
    const el = document.getElementById(id);
    if(!el) return;
    state[id] = (el.type==='checkbox') ? el.checked : el.value;
  });
  state.soilMode = selectedState.soilMode;
  state.nkManual = nkManual;
  state.layers = Array.from(document.querySelectorAll('#layersBody tr')).map(r=>({
    h: r.querySelector('.layer-h').value, E: r.querySelector('.layer-E').value, gamma: r.querySelector('.layer-gamma').value, gsat: r.querySelector('.layer-gsat').value, Ew: r.querySelector('.layer-ew').value
  }));
  return state;
}
function applyAppState(state){
  FORM_FIELD_IDS.forEach(id=>{
    if(!(id in state)) return;
    const el = document.getElementById(id);
    if(!el) return;
    if(el.type==='checkbox') el.checked = state[id]; else el.value = state[id];
  });
  // если флаг не сохранён (старая версия) — считаем, что Nk не задавался вручную, чтобы автопересчёт/скрытие поля включались по умолчанию
  nkManual = (typeof state.nkManual === 'boolean') ? state.nkManual : false;
  if(state.layers && state.layers.length){
    document.getElementById('layersBody').innerHTML = '';
    state.layers.forEach(l=>addLayerRow(parseFloat(l.h), parseFloat(l.E), parseFloat(l.gamma), parseFloat(l.gsat), parseFloat(l.Ew)));
  }
  if(state.soilMode){
    selectedState.soilMode = state.soilMode;
    document.querySelectorAll('[data-soilmode]').forEach(x=>x.classList.toggle('active', x.dataset.soilmode===state.soilMode));
    document.getElementById('soil-phi').classList.toggle('active', state.soilMode==='phi');
    document.getElementById('soil-r0').classList.toggle('active', state.soilMode==='r0');
  }
  document.getElementById('undrained').dispatchEvent(new Event('change'));
}
function loadFormState(){
  try{
    const raw = localStorage.getItem(FORM_STORAGE_KEY);
    if(!raw) return;
    applyAppState(JSON.parse(raw));
  }catch(e){}
}

// ==================== ЭКСПОРТ/ИМПОРТ .JSON, СПРАВКА, ПЕЧАТЬ ====================
function exportDataFile(){
  const state = buildAppState();
  state.format = FORM_DATA_FORMAT;
  state.version = 1;
  state.savedAt = new Date().toISOString();
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fundament-pod-kolonnu-${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
// «Сохранить» открывает общую модалку шапки: на компьютер (файл) или в личный кабинет.
function saveCalcFile(){
  saveFormState(); // кабинет берёт снимок из localStorage (psdpro-*), поэтому актуализируем его
  if(window.PSDPRO && typeof window.PSDPRO.openSaveCalcModal === 'function') window.PSDPRO.openSaveCalcModal(exportDataFile);
  else exportDataFile();
}
function importDataFile(inputEl){
  const file = inputEl.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const data = JSON.parse(reader.result);
      if(data.format !== FORM_DATA_FORMAT){
        alert('Этот файл не подходит для калькулятора «Фундамент под колонну» (сохранён другим калькулятором).');
        return;
      }
      applyAppState(data);
      saveFormState();
      recalcAll();
    }catch(e){
      alert('Не удалось прочитать файл — проверьте, что это .json, сохранённый кнопкой «Сохранить» на этой странице.');
    }
  };
  reader.readAsText(file);
  inputEl.value = '';
}

// === QR-проверка расчёта (кодирует исходные данные в ссылку — сканирование открывает калькулятор с теми же значениями) ===
function buildShareUrl(){
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(buildAppState()))));
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('d', encoded);
  return url.toString();
}
function applyShareStateFromUrl(){
  try{
    const encoded = new URLSearchParams(window.location.search).get('d');
    if(!encoded) return false;
    applyAppState(JSON.parse(decodeURIComponent(escape(atob(encoded)))));
    return true;
  }catch(e){ return false; }
}
// Печатный размер (мм) должен давать ≥5 px на модуль QR, иначе камера телефона код не распознаёт.
function generateQrDataUrl(text){
  if(typeof QRCode === 'undefined') return '';
  const tempDiv = document.createElement('div');
  tempDiv.style.cssText = 'position:absolute;left:-9999px;top:-9999px;';
  document.body.appendChild(tempDiv);
  try{
    const size = 300;
    new QRCode(tempDiv, { text, width:size, height:size, correctLevel: QRCode.CorrectLevel.L });
    const canvas = tempDiv.querySelector('canvas');
    return canvas ? canvas.toDataURL('image/png') : '';
  }catch(e){
    return '';
  }finally{
    document.body.removeChild(tempDiv);
  }
}
function openHelpModal(){ document.getElementById('helpModal').style.display = 'flex'; }
let lastReportHTML = '';
function printReport(){
  const area = document.getElementById('printArea');
  area.innerHTML = lastReportHTML;
  renderMath(area);
  // Печатаем не сразу: только что вставленная QR-картинка (data:-URI) иногда
  // не успевает отрисоваться браузером до снятия печатного снимка — тогда
  // на распечатке остаётся пустой прямоугольник вместо кода. Двойной
  // requestAnimationFrame гарантирует, что прошёл хотя бы один цикл layout+paint.
  requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
document.getElementById('geomCard').addEventListener('input', ()=>{ saveFormState(); recalcAll(); });
document.getElementById('geomCard').addEventListener('change', ()=>{ saveFormState(); recalcAll(); });
document.getElementById('suLimit').addEventListener('input', ()=>{ saveFormState(); recalcAll(); });

addLayerRow(1.0, 12, 1.8);
addLayerRow(2.0, 18, 1.9);
// Ссылка из QR-кода (?d=...) имеет приоритет над сохранённым в браузере состоянием
if(applyShareStateFromUrl()) saveFormState();
else loadFormState();
recalcAll();

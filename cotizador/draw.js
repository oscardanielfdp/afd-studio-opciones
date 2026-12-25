/* AFD Studio · dibujo en elevación del ambiente, a las medidas del cliente. Unidades: cm. */
window.AFD_DRAW = (() => {
  const MATS = {
    'taj-mahal': 'Taj Mahal', patagonia: 'Patagonia', cammeo: 'Cammeo', 'nero-marquina': 'Nero Marquina',
    manzano: 'Madera manzano', gales: 'Melamina Gales', zocalo: 'Melamina clara'
  };
  const WALLS = { 'azul-marino': ['Azul marino', '#252A41', 1], molduras: ['Beige verdoso', '#CFCBB9', 0], blanco: ['Blanco cálido', '#F1EFEA', 0], grafito: ['Grafito', '#33343A', 1] };
  const SCENES = {
    bano: { name: 'Baño', w: 1.8, h: 2.4, wall: 'azul-marino', wood: 'gales', mats: ['nero-marquina', 'cammeo', 'patagonia'], photo: 'g-bano', cap: 'Baño de visitas, obra terminada' },
    cocina: { name: 'Cocina', w: 3.6, h: 2.5, wall: 'blanco', wood: 'zocalo', mats: ['taj-mahal', 'nero-marquina', 'patagonia'], photo: 'g-cocina-alexia', cap: 'Cocina con isla, obra terminada' },
    sala: { name: 'Sala', w: 4.2, h: 2.5, wall: 'molduras', wood: 'gales', mats: ['nero-marquina', 'taj-mahal', 'patagonia'], photo: 'g-sala-estar', cap: 'Sala comedor, obra terminada' },
    closet: { name: 'Closet', w: 2.4, h: 2.4, wall: 'blanco', wood: 'gales', mats: ['zocalo', 'gales', 'manzano'], photo: 'tv-render-1', cap: 'Mobiliario a medida, render' }
  };
  const f = n => Math.round(n * 10) / 10;
  let uid = 0;

  function build(scene, W, H) {
    const line = [], base = [], over = [], mat = [], glow = [], fill = { push: v => (mat.length ? over : base).push(v) };
    const L = (d, o = '') => line.push(`<path class="ln ${o}" pathLength="1" d="${d}"/>`);
    const box = (x, y, w, h, r = 0) => r ? `M${f(x + r)} ${f(y)}h${f(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${f(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${f(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${f(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}z`;
    const B = (x, y, w, h, c, r = 0, o = '') => { if (c) fill.push(`<path d="${box(x, y, w, h, r)}" ${c === 'wood' ? 'fill="url(#WOOD)"' : `fill="${c}"`}/>`); L(box(x, y, w, h, r), o); };
    const M = (x, y, w, h) => { mat.push(box(x, y, w, h)); L(box(x, y, w, h)); };
    const y = v => H - v; // altura desde el piso
    if (scene === 'bano') {
      const n = Math.max(2, Math.round(W / 62)), pw = W / n;
      for (let i = 0; i < n; i++) { L(box(i * pw + 8, 16, pw - 16, H - 112), 'thin'); L(box(i * pw + 8, y(84), pw - 16, 72), 'thin'); }
      L(`M0 ${y(90)}H${W}`, 'thin'); L(`M0 8H${W}`, 'thin'); glow.push(`<rect x="0" y="8" width="${W}" height="46" fill="url(#GDOWN)"/>`);
      const cw = Math.min(W - 66, W * .62), cx = 0;
      B(cx + 6, 30, cw - 12, H - 30 - 104, '#AEB9C6', 0); fill.push(`<path d="M${cx + 6} ${H - 104}L${cx + cw * .55} 30h${cw * .16}L${cx + cw * .3} ${H - 104}z" fill="#fff" opacity=".22"/>`);
      M(cx, y(94), cw, 9); M(cx, y(85), cw, 17);
      const bx = cx + cw * .5; fill.push(`<path d="M${bx - 24} ${y(99)}h48c-2 11-10 14-24 14s-22-3-24-14z" fill="#FBFAF7"/>`);
      L(`M${bx - 24} ${y(99)}h48c-2 11-10 14-24 14s-22-3-24-14z`); L(`M${bx + 30} ${y(85)}V${y(122)}h-20v4`, 'bold');
      const tx = W - 40; fill.push(`<path d="M${tx - 17} ${y(78)}h34v34h-34zM${tx - 21} ${y(43)}h42c0 14-6 20-10 24v19h-22v-19c-4-4-10-10-10-24z" fill="#FBFAF7"/>`);
      L(box(tx - 17, y(78), 34, 34, 2)); L(`M${tx - 21} ${y(43)}h42c0 14-6 20-10 24v19h-22v-19c-4-4-10-10-10-24z`);
      B(tx - 32, y(142), 60, 5, 'wood'); L(`M${tx - 14} ${y(142)}v-9h10v9M${tx - 9} ${y(151)}c-6-6-4-12 0-14c4 2 6 8 0 14`, 'thin');
      const sx = cw + (W - cw) * .22; B(sx - 3, y(196), 6, 22, '#1B1B1D', 2); glow.push(`<ellipse cx="${sx}" cy="${y(186)}" rx="44" ry="66" fill="url(#GR)"/>`);
    }
    if (scene === 'cocina') {
      const fr = 72, rest = W - fr, n = Math.max(3, Math.round(rest / 60)), m = rest / n, top = 220;
      B(0, y(top), fr, top - 8, '#24252A'); L(`M${fr / 2} ${y(top)}V${y(8)}M${fr / 2 - 5} ${y(140)}v40M${fr / 2 + 5} ${y(140)}v40`, 'thin');
      M(fr, y(148), rest, 58); // salpicadero
      for (let i = 0; i < n; i++) B(fr + i * m, y(top), m, 72, i % 3 === 2 ? 'wood' : '#34363E');
      for (let i = 0; i < n; i++) B(fr + i * m, y(86), m, 78, i % 2 ? '#34363E' : 'wood');
      M(fr, y(90), rest, 5); L(`M${fr} ${y(8)}H${W}`);
      const sk = fr + m * .5, ck = fr + m * (n - 1.5); L(`M${sk + 14} ${y(90)}v-30a9 9 0 0 1 18 0v7`, 'bold'); L(`M${sk - 12} ${y(88)}h52`, 'thin');
      B(ck - 28, y(92.5), 56, 2.5, '#111'); B(ck - m / 2 + 5, y(78), m - 10, 46, '#17181B', 2); L(`M${ck - m / 2 + 12} ${y(70)}h${m - 24}`);
      glow.push(`<rect x="${fr}" y="${y(148)}" width="${rest}" height="40" fill="url(#GDOWN)"/>`);
      const vx = fr + m * (n > 3 ? 1.9 : 1.6); L(`M${vx - 7} ${y(90)}l2-15h10l2 15M${vx} ${y(105)}c-14-6-12-22-6-26M${vx} ${y(105)}c12-6 14-18 8-24M${vx} ${y(105)}v-26`, 'thin');
    }
    if (scene === 'sala') {
      const n = Math.max(4, Math.round(W / 70)), pw = W / n;
      for (let i = 0; i < n; i++) L(box(i * pw + 9, 22, pw - 18, H - 44), 'thin');
      const cw = Math.min(W * .62, 300), cx = (W - cw) / 2;
      B(cx, y(215), cw * .26, 130, 'wood'); for (let i = 1; i < 9; i++) L(`M${f(cx + cw * .26 * i / 9)} ${y(215)}v130`, 'thin');
      B(cx + cw * .26, y(175), cw * .74, 88, 'wood'); B(cx + cw * .4, y(168), cw * .54, 74, '#101114', 1);
      M(cx + cw * .28, y(168), cw * .1, 34); M(cx + cw * .28, y(130), cw * .1, 34); glow.push(`<rect x="${cx}" y="${y(87)}" width="${cw}" height="34" fill="url(#GDOWN)"/>`);
      B(cx - 12, y(44), cw + 24, 38, 'wood'); const k = 4; for (let i = 1; i < k; i++) L(`M${f(cx - 12 + (cw + 24) * i / k)} ${y(44)}v38`, 'thin'); M(cx - 16, y(50), cw + 32, 6);
      const px = cx - 48; L(`M${px - 15} ${y(0)}l-4-34h38l-4 34zM${px} ${y(34)}c-4-40 2-60 0-86M${px} ${y(86)}c-22-2-28-16-26-30c16 4 24 14 26 30M${px} ${y(98)}c18-6 26-18 24-34c-16 4-24 18-24 34M${px} ${y(118)}c-16-6-22-20-18-32c12 6 18 18 18 32`);
      const lx = cx + cw + 44; L(`M${lx} ${y(2)}V${y(150)}M${lx - 14} ${y(2)}h28`); fill.push(`<path d="M${lx - 20} ${y(148)}h40l-8-30h-24z" fill="#F4EFE4"/>`); L(`M${lx - 20} ${y(148)}h40l-8-30h-24z`); glow.push(`<ellipse cx="${lx}" cy="${y(146)}" rx="70" ry="70" fill="url(#GR)"/>`);
    }
    if (scene === 'closet') {
      const n = Math.max(3, Math.round(W / 60)), m = W / n;
      for (let i = 0; i < n; i++) {
        const x = i * m, open = i === 1 || (n > 4 && i === n - 2);
        if (!open) { M(x, 8, m, H - 16); L(`M${f(x + (i % 2 ? 6 : m - 6))} ${y(130)}v34`, 'bold'); }
        else {
          B(x, 8, m, H - 16, '#EDE6DA'); B(x, 48, m, 3, 'wood'); L(`M${f(x + 5)} 66h${f(m - 10)}`, 'bold');
          for (let j = 0; j < 5; j++) { const gx = x + 12 + j * (m - 24) / 4; fill.push(`<path d="M${f(gx - 4)} 74h8v${52 + j % 2 * 12}h-8z" fill="${['#C9BBA6', '#2F3138', '#A8B0B8', '#E9E5DC', '#8A6F55'][j]}"/>`); L(`M${f(gx)} 66v6M${f(gx - 4)} 74h8v${52 + j % 2 * 12}h-8z`, 'thin'); }
          for (let j = 0; j < 3; j++) B(x, y(80 - j * 24), m, 24, 'wood'); glow.push(`<rect x="${x}" y="51" width="${m}" height="70" fill="url(#GDOWN)"/>`);
        }
      }
      L(`M0 ${y(8)}H${W}`);
    }
    return { line, fill: base, over, mat, glow };
  }

  /* o: { scene, w, h (m), wall, wood, mats:[a,b,c], base:'../media/mat/', tier } */
  function svg(o) {
    const sc = SCENES[o.scene] || SCENES.bano, W = Math.round((+o.w || sc.w) * 100), H = Math.round((+o.h || sc.h) * 100), id = 'd' + (++uid);
    const s = build(o.scene, W, H), P = Math.max(26, W * .11), base = o.base || '../media/mat/', wall = WALLS[o.wall] || WALLS[sc.wall];
    const mats = o.mats || sc.mats, k = W / 240, t = Math.max(9, 9.5 * k), wood = o.wood || sc.wood;
    const pat = (pid, m, size) => `<pattern id="${id}${pid}" patternUnits="userSpaceOnUse" width="${size}" height="${size}"><image href="${base}${m}-s.webp" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice"/></pattern>`;
    const fix = x => x.replaceAll('url(#', `url(#${id}`);
    const dim = (x1, y1, x2, y2, txt, v) => { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = 3.4 * k;
      return `<path class="dl" pathLength="1" d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}"/>` + (v ? `<path class="dt" d="M${f(x1 - a)} ${f(y1 + a)}l${2 * a} ${-2 * a}M${f(x2 - a)} ${f(y2 + a)}l${2 * a} ${-2 * a}"/>` : `<path class="dt" d="M${f(x1 - a)} ${f(y1 + a)}l${2 * a} ${-2 * a}M${f(x2 - a)} ${f(y2 + a)}l${2 * a} ${-2 * a}"/>`)
        + `<text class="dx" font-size="${f(t)}" text-anchor="middle" ${v ? `transform="translate(${f(mx - 5 * k)} ${f(my)}) rotate(-90)"` : `x="${f(mx)}" y="${f(my + t * 1.35)}"`}>${txt}</text>`; };
    return `<svg class="elev" data-tier="${o.tier ?? 1}" viewBox="${f(-P)} ${f(-P * .35)} ${f(W + P * 1.45)} ${f(H + P * 1.15)}" style="--sw:${f(.85 * k * 1.15)}" role="img" aria-label="Dibujo de ${sc.name.toLowerCase()}, ${(W / 100).toFixed(2)} por ${(H / 100).toFixed(2)} metros">
    <defs>${pat('WOOD', wood, 90)}${mats.map((m, i) => pat('M' + i, m, 130)).join('')}
      <linearGradient id="${id}GDOWN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE3A6" stop-opacity=".85"/><stop offset="1" stop-color="#FFE3A6" stop-opacity="0"/></linearGradient>
      <radialGradient id="${id}GR"><stop offset="0" stop-color="#FFE3A6" stop-opacity=".9"/><stop offset="1" stop-color="#FFE3A6" stop-opacity="0"/></radialGradient></defs>
    <g class="fills"><rect class="wall" width="${W}" height="${H}" fill="${wall[1]}"/>${fix(s.fill.join(''))}</g>
    <g class="mats">${mats.map((m, i) => `<g class="mt mt${i}">${s.mat.map(d => `<path d="${d}" fill="url(#${id}M${i})"/>`).join('')}</g>`).join('')}</g>
    <g class="fills">${fix(s.over.join(''))}</g>
    <g class="glow">${fix(s.glow.join(''))}</g>
    <g class="lines ${wall[2] ? 'on-dark' : ''}"><path class="ln frame" pathLength="1" d="M0 0H${W}V${H}H0z"/>${s.line.join('')}<path class="ln" pathLength="1" d="M${f(-P * .3)} ${H}H${f(W + P * .3)}"/></g>
    <g class="dims">${dim(0, H + P * .3, W, H + P * .3, (W / 100).toFixed(2) + ' m')}${dim(-P * .34, H, -P * .34, 0, (H / 100).toFixed(2) + ' m', 1)}</g></svg>`;
  }
  const css = `.elev{display:block;width:100%;height:auto;overflow:visible}
.elev .ln{fill:none;stroke:#15171C;stroke-width:var(--sw);stroke-linejoin:round;stroke-linecap:round;vector-effect:none}
.elev .thin{stroke-width:calc(var(--sw)*.55);opacity:.6}.elev .bold{stroke-width:calc(var(--sw)*2.1)}
.elev .on-dark .thin{stroke:#fff;opacity:.38}
.elev .dl,.elev .dt{fill:none;stroke:var(--blue,#2447E6);stroke-width:calc(var(--sw)*.9)}
.elev .dx{fill:var(--blue,#2447E6);font-weight:600;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.elev .mt{opacity:0;transition:opacity .55s ease}
.elev[data-tier="0"] .mt0,.elev[data-tier="1"] .mt1,.elev[data-tier="2"] .mt2{opacity:1}
.elev .glow{opacity:0;transition:opacity .7s ease;mix-blend-mode:screen}.elev.is-lit .glow{opacity:1}
.elev .fills,.elev .mats{transition:opacity 1s ease}
.elev.is-lit .wall{filter:brightness(.86)}
@keyframes elevDraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes elevIn{from{opacity:0}to{opacity:1}}
.elev.play .ln,.elev.play .dl{stroke-dasharray:1;animation:elevDraw 1.5s cubic-bezier(.6,0,.2,1) both;animation-delay:calc(var(--i,0)*14ms)}
.elev.play .dl{animation-delay:1.1s;animation-duration:.8s}.elev.play .dt,.elev.play .dx{animation:elevIn .4s 1.7s both}
.elev.play .fills,.elev.play .mats{animation:elevIn 1.1s 1.5s both}
@media (prefers-reduced-motion:reduce){.elev.play *{animation:none!important;stroke-dasharray:none!important}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const play = el => { if (!el) return; el.querySelectorAll('.ln').forEach((p, i) => p.style.setProperty('--i', i)); el.classList.remove('play'); void el.getBoundingClientRect(); el.classList.add('play'); };
  const guess = name => { const n = String(name || '').toLowerCase(); return /ba[ñn]o|sshh/.test(n) ? 'bano' : /cocina|kitchen/.test(n) ? 'cocina' : /closet|dormitorio|cuarto/.test(n) ? 'closet' : 'sala'; };
  return { svg, play, guess, MATS, WALLS, SCENES };
})();

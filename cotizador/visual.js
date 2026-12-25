/* Capa visual del cotizador: dibujo por cotización, página del cliente y aceptación firmada. */
window.AFD_VIS = (() => {
  const A = () => window.__afd, D = AFD_DRAW, ph = [['g-bano', 'Baño'], ['g-cocina-alexia', 'Cocina'], ['g-sala-estar', 'Sala'], ['g-bar', 'Bar'], ['tv-render-1', 'Mueble de TV']];
  const FEM = { cocina: 1, sala: 1 };
  const label = q => (q.project || '').split('·').pop().replace(/\(.*?\)/g, '').trim() || D.SCENES[vis(q).scene].name;
  function vis(q) {
    if (!q.vis) { const sc = D.guess(q.rooms?.[0] ? q.rooms[0].name : (q.project || '') + ' ' + q.groups.map(g => g.name).join(' ')), s = D.SCENES[sc]; q.vis = { scene: sc, w: s.w, h: s.h, wall: s.wall, wood: s.wood, mats: [...s.mats], hi: null, msg: q.kind === 'diseno' ? 'Primero diseñamos tu espacio: renders, planos y materiales. Revisa los ambientes y acepta desde aquí.' : 'Diseñamos y construimos todo con un solo equipo. Mira tu ambiente, revisa lo que incluye y acepta desde aquí.', photo: s.photo, cap: s.cap }; }
    return q.vis;
  }
  const draw = (q, tier = 1) => { const v = vis(q); return D.svg({ ...v, tier }); };
  const thumb = q => draw(q);
  const mini = name => { const sc = D.guess(name), s = D.SCENES[sc]; return D.svg({ scene: sc, ...s, tier: 1 }); };
  const steps = q => { const t = q.track || {}, on = { Enviada: 1, Aprobada: 3, Rechazada: 1 }[q.status] || 0, n = Math.max(on, t.open ? 2 : 0); return `<span class="steps" aria-label="${['Sin enviar', 'Enviada', 'Abierta por el cliente', 'Aceptada'][n]}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; };

  /* ---------- lo que viaja al cliente: textos y precios, nunca costos ni margen ---------- */
  function payload(q) {
    const { S, qcalc, pkgOf, payOf, splitsOf, payText, isD, gateText } = A(), v = vis(q), c = qcalc(q), D1 = isD(q), on = l => (l.inc || 'Sí') !== 'No', op = l => (l.inc === 'Opcional' ? { o: 1 } : {});
    const hi = v.hi != null ? v.hi : (q.attn || '').trim().split(/\s+/)[0] || '', nm = label(q);
    return {
      v: 1, num: q.num, date: q.date, valid: +S.cfg.validity || 15, project: label(q), hi, attn: q.attn || '', t1: D1 ? 'Este es el diseño de tu' : FEM[v.scene] ? 'Esta es tu nueva' : 'Este es tu nuevo', t2: nm.charAt(0).toLowerCase() + nm.slice(1), msg: v.msg,
      scene: v.scene, w: +v.w, h: +v.h, wall: v.wall, wood: v.wood, mats: v.mats, photo: v.photo, cap: v.cap,
      ...(D1 ? { ds: 1, inc: pkgOf(q).desc } : {}), gate: gateText(q),
      groups: (D1 ? [{ n: 'Diseño por ambiente', l: q.rooms.filter(on).map(r => ({ d: r.name, n: r.note || '', u: '', q: 1, ...op(r), t: c.lines[r.id].total, i: c.lines[r.id].igv })) }]
        : q.groups.map(g => ({ n: g.name, l: g.lines.filter(on).map(l => { const x = c.lines[l.id]; return { d: l.desc || (x.p ? x.p.desc : ''), n: l.note || '', u: l.unit, q: +l.qty || 0, p: x.pu, ...op(l), t: x.total, i: x.igv }; }) }))).filter(g => g.l.length),
      pay: splitsOf(q), payt: payOf(q) ? payText(payOf(q), splitsOf(q)) : '', notes: q.notes.filter(Boolean),
      studio: { name: S.cfg.studio, owner: S.cfg.owner, ig: S.cfg.instagram, phone: S.cfg.phone }
    };
  }
  const link = async q => new URL('propuesta.html', location.href.split('#')[0]).href + '#d=' + await AFD_CODEC.pack(payload(q));

  /* ---------- estudio: controles a la izquierda, teléfono del cliente en vivo a la derecha ---------- */
  let cur = null, ready = false;
  const push = () => { const f = document.getElementById('phone'); if (f && ready && cur) f.contentWindow.postMessage({ afd: payload(cur) }, location.origin); };
  addEventListener('message', e => { const f = document.getElementById('phone'); if (e.origin === location.origin && f && e.source === f.contentWindow && e.data?.afdReady) { ready = true; push(); } });
  function studio(q) {
    const { esc, view, money, qcalc } = A(), v = vis(q); cur = q; ready = false;
    const chips = (k, opts, val, cls = '') => `<div class="vchips ${cls}" role="group">${opts.map(([id, n, st]) => `<button type="button" data-vk="${k}" data-vv="${id}" aria-pressed="${id === val}" title="${esc(n)}">${st || ''}<span>${esc(n)}</span></button>`).join('')}</div>`;
    const sw = m => `<i style="background-image:url(../media/mat/${m}-s.webp)"></i>`, mats = Object.entries(D.MATS), d = payload(q);
    view.innerHTML = `
    <a class="back" href="#q-${q.id}">Volver a la cotización</a>
    <div class="vhead"><h1>Página de <em>${esc(d.hi || 'tu cliente')}</em></h1><div class="vhead__a"><button class="ghost" data-vact="open">Ver como cliente</button><button class="btn walnut" data-vact="copy">Copiar enlace</button></div></div>
    <div class="vis">
      <div class="vis__form">
        <section class="card vdraw"><div id="vdraw">${draw(q)}</div></section>
        <section class="card"><h3>Ambiente y medidas</h3>
          ${chips('scene', Object.entries(D.SCENES).map(([k, s]) => [k, s.name]), v.scene)}
          <div class="vsize"><label>Ancho <b class="num" id="vw-o">${(+v.w).toFixed(2)} m</b><input type="range" min="1.2" max="6" step="0.05" value="${v.w}" data-vr="w"></label><label>Alto <b class="num" id="vh-o">${(+v.h).toFixed(2)} m</b><input type="range" min="2.1" max="3.4" step="0.05" value="${v.h}" data-vr="h"></label></div>
          <h4>Muros</h4>${chips('wall', Object.entries(D.WALLS).map(([k, w]) => [k, w[0], `<i style="background:${w[1]}"></i>`]), v.wall, 'sw')}
          <h4>Madera</h4>${chips('wood', ['manzano', 'gales', 'zocalo'].map(m => [m, D.MATS[m], sw(m)]), v.wood, 'sw')}
          <h4>Material principal</h4>${chips('mat1', mats.map(([k, m]) => [k, m, sw(k)]), v.mats[1], 'sw')}</section>
        <section class="card"><h3>Saludo</h3><div class="grid"><label class="f">Nombre con el que saludas<input class="in" data-vi="hi" id="v-hi" value="${esc(d.hi)}"></label><label class="f">Mensaje corto<textarea class="in" data-vi="msg" id="v-msg" rows="3">${esc(v.msg)}</textarea></label></div>
          <h4>Foto de un trabajo tuyo</h4>${chips('photo', [...ph.map(([f, n]) => [f, n, `<i style="background-image:url(../media/${f}-m.webp)"></i>`]), ['', 'Sin foto']], v.photo, 'pics')}</section>
      </div>
      <aside class="vis__phone"><div class="phone"><iframe id="phone" src="propuesta.html" title="Vista previa del teléfono del cliente"></iframe></div>
        <p class="hint">Vista en vivo. Lo que pagas al proveedor y tu ganancia no viajan en el enlace.</p></aside>
    </div>`;
  }
  const redraw = full => { const { save } = A(); save(); if (full) { const y = scrollY, f = document.activeElement?.dataset, k = f && (f.vk ? `[data-vk="${f.vk}"][data-vv="${f.vv}"]` : null); const ph0 = document.querySelector('.vis__phone'); studioKeep(ph0); scrollTo(0, y); if (k) document.querySelector(k)?.focus({ preventScroll: true }); } else document.getElementById('vdraw').innerHTML = draw(cur); push(); };
  function studioKeep() { // redibuja solo los controles, el teléfono no se recarga
    const old = document.querySelector('.vis__form'), box = document.createElement('div'), { view } = A(), real = view, hold = ready;
    const fake = { set innerHTML(h) { box.innerHTML = h; } }; A().view = fake; try { studio(cur); } finally { A().view = real; } ready = hold; old.replaceWith(box.querySelector('.vis__form'));
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-vk],[data-vact]'); if (!b || !A()) return; const { snap, toast, save, render } = A();
    if (b.dataset.vk) { snap(); const v = vis(cur), k = b.dataset.vk, val = b.dataset.vv;
      if (k === 'scene') { const s = D.SCENES[val]; Object.assign(v, { scene: val, w: s.w, h: s.h, wall: s.wall, wood: s.wood, mats: [...s.mats], photo: s.photo, cap: s.cap }); }
      else if (k.startsWith('mat')) v.mats[+k[3]] = val;
      else if (k === 'photo') { v.photo = val; v.cap = ({ 'g-bano': 'Baño de visitas, obra terminada', 'g-cocina-alexia': 'Cocina con isla, obra terminada', 'g-sala-estar': 'Sala comedor, obra terminada', 'g-bar': 'Bar a medida, obra terminada', 'tv-render-1': 'Mueble de TV, render' })[val] || ''; }
      else v[k] = val; return redraw(true); }
    if (b.dataset.vact === 'open') { const w = window.open('about:blank', '_blank'); const u = await link(cur); w ? (w.location = u) : (location.href = u); return; }
    if (b.dataset.vact === 'copy') { const u = await link(cur); try { await navigator.clipboard.writeText(u); toast('Enlace copiado. Pégalo en WhatsApp o en un correo.'); } catch (x) { prompt('Copia este enlace', u); } if (cur.status === 'Borrador') { cur.status = 'Enviada'; } cur.track = { ...cur.track, sent: Date.now() }; save(); return; }
    if (b.dataset.vact === 'apply') { const q = A().Q(b.dataset.id), k = q.accepted; snap(); const n = payloadIndex(q);
      k.extras.forEach(x => { if (n[x]) n[x].inc = 'Sí'; }); k.applied = true; save(); render(); toast('Cotización actualizada con lo que eligió', { label: 'Deshacer', fn: A().undo }); }
  });
  const payloadIndex = q => { const m = {}; let gi = 0; if (q.rooms) { q.rooms.filter(r => (r.inc || 'Sí') !== 'No').forEach((r, i) => { m['0.' + i] = r; }); return m; } q.groups.forEach(g => { const ls = g.lines.filter(l => (l.inc || 'Sí') !== 'No'); if (!ls.length) return; ls.forEach((l, li) => { m[gi + '.' + li] = l; }); gi++; }); return m; };
  let snapped = false;
  document.addEventListener('input', e => { const el = e.target, d = el.dataset; if (!cur || !(d.vr || d.vi)) return; const v = vis(cur); if (!snapped) { A().snap(); snapped = true; setTimeout(() => { snapped = false; }, 900); }
    if (d.vr) { v[d.vr] = +el.value; document.getElementById('v' + d.vr + '-o').textContent = (+el.value).toFixed(2) + ' m'; redraw(); } else { v[d.vi] = el.value; redraw(); } });

  /* ---------- la aceptación vuelve dentro de un enlace ---------- */
  const sig = s => { const n = (String(s).match(/\d+/g) || []).map(Number), h = Math.max(20, ...n.filter((_, i) => i % 2)); return `<svg class="sig" viewBox="-4 -4 108 ${h + 8}"><path d="${/^[ML\d ]*$/.test(s) ? s : ''}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
  function accepted(q) {
    const k = q.accepted; if (!k) return ''; const { esc, money, longDate } = A(), ok = Math.abs(k.check - k.total) < 0.011, need = !k.applied && k.extras.length;
    return `<section class="card acc"><b>Aceptada por ${esc(k.name)}</b><small>${esc(longDate(new Date(k.date).toLocaleDateString('sv')))}${k.extras.length ? `, con ${k.extras.length} adicional${k.extras.length > 1 ? 'es' : ''}` : ''}, ${money(k.total)}</small>${sig(k.sig)}${ok ? '' : '<p class="warn">El total firmado no coincide con esta cotización. Seguro la cambiaste después de enviarla: revísala antes de empezar.</p>'}${need ? `<button class="btn sm" data-vact="apply" data-id="${q.id}">Pasar su elección a la cotización</button>` : ''}</section>`;
  }
  function take(k) {
    const { S, save, snap } = A(), q = S.quotes.find(x => x.num === k.num); if (!q || !Array.isArray(k.extras)) return null;
    if (q.accepted && q.accepted.date === k.date) return q;
    const check = AFD_SUM.calc(payload(q), k.extras).total; snap(); q.accepted = { extras: k.extras.map(String), total: +k.total || 0, name: String(k.name || '').slice(0, 80), date: String(k.date), sig: String(k.sig || ''), check, applied: false }; q.status = 'Aprobada'; q.track = { ...q.track, open: q.track?.open || Date.now() }; save(); return q;
  }
  async function receive(code) {
    const { toast } = A(); let q = null; try { q = take(await AFD_CODEC.unpack(code)); } catch (e) { }
    if (q) { A().writeNow(); location.replace('#q-' + q.id); setTimeout(() => toast(`${q.accepted.name} aceptó la propuesta ${q.num}`), 200); }
    else { A().view.innerHTML = '<div class="card empty"><h3>No encontré esa cotización aquí</h3><p>Abre este enlace en la computadora donde la creaste, o carga tu respaldo en Ajustes.</p><a class="btn" href="#cotizaciones">Ver cotizaciones</a></div>'; }
  }
  /* aviso en vivo cuando la propuesta se abre o se firma en este mismo navegador */
  function event(raw) { try { const e = JSON.parse(raw), a = A(), q = a.S.quotes.find(x => x.num === e.num); if (!q || (q.track?.seen || 0) >= e.at) return; q.track = { ...q.track, seen: e.at };
    if (e.type === 'abierta') { q.track.open = e.at; a.save(); a.toast(`${(q.attn || 'Tu cliente').split(' ')[0]} abrió su propuesta`, { label: 'Ver', fn: () => { location.hash = '#q-' + q.id; } }); if (/^#?(cotizaciones)?$/.test(location.hash)) a.render(); }
    if (e.type === 'aceptada' && take(e.ok)) { a.toast(`${e.ok.name} firmó la propuesta`, { label: 'Ver', fn: () => { location.hash = '#q-' + q.id; } }); if (!location.hash.startsWith('#visual-')) a.render(); } } catch (x) { } }
  addEventListener('storage', e => { if (e.key === 'afd-evento' && e.newValue) event(e.newValue); });
  document.addEventListener('afd-ready', () => { const r = localStorage.getItem('afd-evento'); if (r) event(r); });
  return { thumb, mini, steps, studio, accepted, receive, payload, link };
})();

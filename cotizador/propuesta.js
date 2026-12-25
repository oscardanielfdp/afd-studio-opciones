/* Página del cliente. Lee la propuesta que viene dentro del enlace (#d=...). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), n0 = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
  const S = v => 'S/ ' + nf.format(v), M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const app = $('#app'), sheet = $('#sheet'), scrim = $('#scrim'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let D, extras = [], shown = 0, raf = 0, opener = null, signed = null, lit = false, first = true, embedded = false;
  const key = () => 'afd-propuesta-' + D.num;
  const tell = (type, extra = {}) => { try { localStorage.setItem('afd-evento', JSON.stringify({ type, num: D.num, at: Date.now(), ...extra })); } catch (e) { } };
  const cur = () => AFD_SUM.calc(D, extras);
  const pctOf = p => Math.round(p * 100) + '%';
  const payName = (i, n) => i === 0 ? 'Adelanto' : i === n - 1 ? 'Saldo' : 'Pago ' + (i + 1);
  function due() { const [y, m, d] = D.date.split('-').map(Number), t = new Date(y, m - 1, d + D.valid); return `${t.getDate()} de ${M[t.getMonth()]}`; }

  function render() {
    const ex = [];
    D.groups.forEach((g, gi) => g.l.forEach((l, li) => { if (l.o) ex.push([gi + '.' + li, l]); }));
    document.title = `Propuesta ${D.num} · ${D.studio.name}`;
    app.innerHTML = `
    <header class="bar"><img src="monogram.svg" alt="${esc(D.studio.name)}"><span class="num">N° ${esc(D.num)}. Válida hasta el ${due()}</span></header>
    <div class="cols">
      <div class="left">
        <h1>${D.hi ? `Hola, ${esc(D.hi)}.` : 'Hola.'} ${esc(D.t1)} <em>${esc(D.t2)}</em></h1>
        ${D.msg ? `<p class="lead">${esc(D.msg)}</p>` : ''}
        <div class="stage" style="margin-top:24px">${AFD_DRAW.svg({ scene: D.scene, w: D.w, h: D.h, wall: D.wall, wood: D.wood, mats: D.mats, tier: 1 })}
          <div class="stage__foot"><div class="mat" id="mat"></div><button class="lamp" id="lamp" type="button" aria-pressed="false">Luz</button></div></div>
      </div>
      <div class="right">
        <div class="price"><b class="num" id="price" aria-live="polite"></b><small id="igv"></small></div>
        ${D.inc ? `<p class="tierline">${esc(D.inc)}</p>` : ''}
        ${ex.length ? `<section class="blk rise"><h2>Puedes <em>sumar</em></h2>${ex.map(([k, l]) => `<button class="ext" type="button" role="switch" aria-checked="false" data-x="${k}"><i></i><span>${esc(l.d)}${l.n ? `<small>${esc(l.n)}</small>` : ''}</span><b class="num" data-xp="${k}"></b></button>`).join('')}</section>` : ''}
        <section class="blk rise"><h2>Todo lo que <em>incluye</em></h2>
          ${D.groups.map((g, gi) => `<details class="grp" ${gi === 0 ? 'open' : ''}><summary><span>${esc(g.n)}</span><span class="num" data-g="${gi}"></span></summary>${g.l.map((l, li) => l.o ? '' : `<div class="ln-i"><span>${esc(l.d)}</span><span class="num" data-l="${gi}.${li}"></span><small>${[l.n, l.p == null ? '' : `${+l.q} ${l.u} a ${S(l.p)}`].filter(Boolean).map(esc).join('. ')}</small></div>`).join('')}</details>`).join('')}
        </section>
        <section class="blk rise"><h2>Cómo se <em>paga</em></h2><div class="payb" id="payb" aria-hidden="true"></div><ul class="payl" id="payl"></ul>${[D.payt, D.gate].filter(Boolean).map(t => `<p class="payt">${esc(t)}</p>`).join('')}</section>
        ${D.photo ? `<section class="blk rise"><h2>Ya lo <em>construimos</em></h2><figure class="proof"><img src="../media/${esc(D.photo)}-m.webp" alt="${esc(D.cap)}" loading="lazy"><figcaption>${esc(D.cap)}</figcaption></figure></section>` : ''}
        ${D.notes.length ? `<section class="blk rise"><h2>Consideraciones</h2><ul class="notes">${D.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></section>` : ''}
        <footer class="foot">${esc(D.studio.owner)}. ${esc(D.studio.name)}, Lima${D.studio.ig ? `. ${esc(D.studio.ig)}` : ''}</footer>
      </div>
    </div>
    <div class="cta"><div><small id="ctl"></small><b class="num" id="ctp"></b></div><button class="go" id="accept" type="button">Aceptar</button></div>`;
    paint(true);
    if (!calm) AFD_DRAW.play($('.stage .elev'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.rise').forEach(e => embedded ? e.classList.add('in') : io.observe(e));
    if (signed) showSigned();
  }
  function count(to) {
    cancelAnimationFrame(raf); const from = shown, t0 = performance.now(), el = $('#price'), dur = calm ? 0 : 750;
    const step = t => { const k = dur ? Math.min(1, (t - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 4); shown = from + (to - from) * e; el.textContent = 'S/ ' + (k < 1 ? n0.format(shown) : nf.format(to)); if (k < 1) raf = requestAnimationFrame(step); };
    step(t0); raf = requestAnimationFrame(step);
  }
  function paint(init) {
    const c = cur(); count(c.total);
    $('#igv').innerHTML = c.igv ? `Incluye IGV<br>${S(c.igv)}` : 'Sin IGV';
    const mk = D.mats[1]; $('#mat').innerHTML = `<i style="background-image:url(../media/mat/${mk}-s.webp)"></i><span>${esc(AFD_DRAW.MATS[mk])}<small>${D.scene === 'closet' ? 'Puertas' : 'Superficie principal'}</small></span>`;
    $$('[data-l]').forEach(e => { const [g, l] = e.dataset.l.split('.'), v = S(D.groups[g].l[l].t); e.textContent = v; });
    $$('[data-g]').forEach(e => { e.textContent = S(c.groups[e.dataset.g]); });
    $$('[data-xp]').forEach(e => { const [g, l] = e.dataset.xp.split('.'); const x = D.groups[g].l[l]; e.textContent = '+ ' + S(x.t + x.i); });
    const ps = c.pays.map((p, i) => [p, payName(i, c.pays.length)]).filter(([p]) => p.total > 0);
    $('#payb').innerHTML = ps.map(([p]) => `<div style="--p:${p.pct}">${pctOf(p.pct)}</div>`).join('');
    $('#payl').innerHTML = ps.map(([p, n]) => `<li><b>${n}</b><b class="num">${S(p.total)}</b><small class="num">Base ${S(p.base)}${p.igv ? ` + IGV ${S(p.igv)}` : ''}</small></li>`).join('');
    $('#ctl').textContent = 'Total' + (extras.length ? ` con ${extras.length} adicional${extras.length > 1 ? 'es' : ''}` : ''); $('#ctp').textContent = S(c.total);
  }
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.x) { if (signed) return; const k = b.dataset.x, on = !extras.includes(k); extras = on ? [...extras, k] : extras.filter(x => x !== k); b.setAttribute('aria-checked', on); paint(); }
    else if (b.id === 'lamp') { lit = !lit; b.setAttribute('aria-pressed', lit); $('.stage .elev').classList.toggle('is-lit', lit); }
    else if (b.id === 'accept') { opener = b; signed ? stepDone() : stepSign(); }
  });

  /* ---------- aceptar: resumen, firma y constancia ---------- */
  function open(html) { sheet.innerHTML = `<button class="x" type="button" aria-label="Cerrar" data-x>✕</button>${html}`; sheet.hidden = scrim.hidden = false; app.inert = true; document.documentElement.style.overflow = 'hidden'; sheet.scrollTop = 0; $('.x', sheet).focus({ preventScroll: true }); }
  function close() { sheet.hidden = scrim.hidden = true; app.inert = false; document.documentElement.style.overflow = ''; opener?.focus({ preventScroll: true }); }
  scrim.onclick = close; document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) close(); });
  sheet.addEventListener('click', e => { if (e.target.closest('.x')) close(); });
  sheet.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = $$('button:not(:disabled),input,a[href]', sheet); if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } });
  const resume = c => `<div class="resume"><div><span>Proyecto</span><b>${esc(D.project)}</b></div>${extras.map(k => { const [g, l] = k.split('.'); return `<div><span>Adicional</span><b>${esc(D.groups[g].l[l].d)}</b></div>`; }).join('')}<div><span>Total${c.igv ? ' con IGV' : ''}</span><b class="num">${S(c.total)}</b></div><div><span>Adelanto ${pctOf(c.pays[0].pct)}</span><b class="num">${S(c.pays[0].total)}</b></div></div>`;
  function stepSign() {
    const c = cur();
    open(`<h2 id="sheet-t">Firma y <em>empezamos</em></h2><p>Revisa tu elección. Aquí no se cobra nada: el adelanto lo coordinas después con Alexia.</p>${resume(c)}
      <label class="fld">Tu nombre completo<input id="sn" autocomplete="name" value="${esc(D.attn || '')}"></label>
      <div class="pad" id="pad"><canvas id="cv" aria-label="Firma con el dedo o el mouse"></canvas><span>Firma aquí con el dedo</span><button type="button" id="clr">Borrar</button></div>
      <label class="chk"><input type="checkbox" id="ck"><span>Acepto la propuesta N° ${esc(D.num)} con sus consideraciones y forma de pago.</span></label>
      <button class="go wide" id="sg" type="button" disabled>Firmar y aceptar</button>`);
    const cv = $('#cv'), r = cv.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1), ctx = cv.getContext('2d'); cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.scale(dpr, dpr); ctx.lineWidth = 2.6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = '#111318';
    let strokes = [], st = null; const pt = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const len = () => strokes.reduce((s, a) => s + a.slice(1).reduce((q, p, i) => q + Math.hypot(p[0] - a[i][0], p[1] - a[i][1]), 0), 0);
    const chk = () => { $('#sg').disabled = !(len() > 40 && $('#ck').checked && $('#sn').value.trim().length > 2); };
    cv.onpointerdown = e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); st = [pt(e)]; strokes.push(st); $('#pad').classList.add('has'); };
    cv.onpointermove = e => { if (!st) return; const p = pt(e), q = st.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2) return; ctx.beginPath(); ctx.moveTo(...q); ctx.lineTo(...p); ctx.stroke(); st.push(p); };
    cv.onpointerup = cv.onpointercancel = () => { st = null; chk(); };
    $('#clr').onclick = () => { strokes = []; ctx.clearRect(0, 0, r.width, r.height); $('#pad').classList.remove('has'); chk(); };
    $('#ck').onchange = $('#sn').oninput = chk;
    $('#sg').onclick = () => {
      const all = strokes.flat(), x0 = Math.min(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), k = 100 / Math.max(1, Math.max(...all.map(p => p[0])) - x0);
      const sig = strokes.map(a => a.filter((p, i) => i % Math.ceil(a.length / 28) === 0 || i === a.length - 1).map(p => [Math.round((p[0] - x0) * k), Math.round((p[1] - y0) * k)].join(' ')).join('L')).map(s => 'M' + s).join('');
      signed = { num: D.num, extras, total: cur().total, first: cur().pays[0].total, name: $('#sn').value.trim(), date: new Date().toISOString(), sig };
      if (!embedded) { try { localStorage.setItem(key(), JSON.stringify(signed)); } catch (e) { } tell('aceptada', { ok: signed }); }
      showSigned(); stepDone();
    };
  }
  const sigSvg = s => { const n = (s.match(/\d+/g) || []).map(Number), h = Math.max(20, ...n.filter((_, i) => i % 2)); return `<svg viewBox="-4 -4 108 ${h + 8}" aria-label="Firma"><path d="${/^[ML\d ]*$/.test(s) ? s : ''}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
  function showSigned() { const a = $('#accept'); a.textContent = 'Ver constancia'; if (!$('.signed')) $('.right').insertAdjacentHTML('afterbegin', `<div class="signed" style="margin:0 0 24px">${sigSvg(signed.sig)}<div><b>Propuesta aceptada</b><br>${esc(signed.name)}</div></div>`); }
  async function stepDone() {
    const c = cur(), code = await AFD_CODEC.pack(signed), back = location.href.split('#')[0].replace(/propuesta\.html$/, 'index.html') + '#ok-' + code;
    const txt = `Hola Alexia, acepté la propuesta ${D.num} por ${S(c.total)}. Mi constancia firmada: ${back}`;
    const wa = 'https://wa.me/' + String(D.studio.phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(txt);
    open(`<div class="done"><svg class="ok" viewBox="0 0 86 86" aria-hidden="true"><circle cx="43" cy="43" r="41"/><path pathLength="1" d="M26 45l12 12 23-26"/></svg><h2 id="sheet-t">Listo, <em>${esc(signed.name.split(' ')[0])}</em></h2><p>Falta un paso: envíale la constancia a Alexia para coordinar el adelanto.</p>${resume(c)}
      <a class="go wide" id="wa" href="${wa}" target="_blank" rel="noopener">Enviar por WhatsApp</a><button class="alt" id="pr" type="button">Guardar en PDF</button></div>`);
    $('#pr').onclick = () => print();
  }
  function start(d) {
    D = d; extras = []; signed = null; shown = first ? 0 : shown;
    if (!embedded) try { const s = JSON.parse(localStorage.getItem(key())); if (s && s.total) { signed = s; extras = s.extras; } } catch (e) { }
    render(); $$('.ext').forEach(x => x.setAttribute('aria-checked', extras.includes(x.dataset.x))); first = false;
  }
  addEventListener('message', e => { if (e.origin === location.origin && e.source === parent && e.data?.afd) { embedded = true; const y = scrollY, p = first; const old = calm; start(e.data.afd); if (!p) { $('.elev')?.classList.remove('play'); scrollTo(0, y); } } });
  const go = async () => {
    const m = location.hash.match(/^#d=(.+)/);
    if (!m) { if (parent !== window) { parent.postMessage({ afdReady: 1 }, location.origin); return; } }
    try { start(await AFD_CODEC.unpack(m[1])); tell('abierta'); }
    catch (e) { app.innerHTML = '<div class="err"><h1>Este enlace está <em>incompleto</em></h1><p>Pídele a Alexia que te lo envíe otra vez.</p></div>'; }
  };
  addEventListener('hashchange', () => location.reload()); go();
})();

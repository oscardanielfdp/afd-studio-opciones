(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], M = '../media/', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  gsap.registerPlugin(ScrollTrigger); let lenis; if (!calm) { lenis = new Lenis({ lerp: .1 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); lenis ? lenis.scrollTo(a.hash, { offset: a.hash === '#inicio' ? -90 : -40, duration: 1.3 }) : $(a.hash).scrollIntoView(); }));

  /* entrada: una foto al centro que se parte en tres */
  if (!calm) {
    const ps = $$('.tri__p'), pre = $('.pre'), tri = $('.tri'); scrollTo(0, 0); lenis.stop();
    const r = tri.getBoundingClientRect(), cy = innerHeight / 2 - (r.top + r.height / 2); gsap.set(tri, { zIndex: 41, position: 'relative' }); gsap.set('.hot', { autoAlpha: 0 });
    const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.inOut' }, onComplete() { lenis.start(); gsap.set(tri, { clearProps: 'zIndex' }); pre.remove(); ScrollTrigger.refresh(); } })
      .set([ps[0], ps[2]], { autoAlpha: 0 }).set(pre.firstElementChild, { zIndex: 42, position: 'relative' })
      .fromTo(ps[1], { y: cy, scale: .55, clipPath: 'inset(50% 20% 50% 20% round 40px)' }, { clipPath: 'inset(0% 20% 0% 20% round 40px)', duration: .9 })
      .to(pre, { yPercent: -100, duration: 1.1 }, '+=.25').to(ps[1], { y: 0, scale: 1, clipPath: 'inset(0% 0% 0% 0% round 34px)', duration: 1.15 }, '<')
      .set([ps[0], ps[2]], { autoAlpha: 1 }, '-=.55').from(ps[0], { xPercent: 104, duration: 1 }, '<').from(ps[2], { xPercent: -104, duration: 1 }, '<')
      .from('.hero h1,.hero p,.hero>.hero__b,.top', { y: 26, opacity: 0, duration: .9, stagger: .07, ease: 'expo.out' }, '-=.75').to('.hot', { autoAlpha: 1, duration: .5, stagger: .1 }, '-=.3');
    { const im = new Image(), go0 = () => intro.play(); im.src = M + 'g-cocina-alexia.webp'; im.decode().then(go0, go0); setTimeout(go0, 1800); }
    setTimeout(() => { if (intro.progress() < 1) intro.progress(1); }, 7000); // seguro: la intro nunca se queda puesta
    ps.forEach((p, i) => gsap.to($('i', p), { y: [34, -20, 34][i], ease: 'none', scrollTrigger: { trigger: tri, start: 'top 40%', end: 'bottom top', scrub: true } }));
  }

  /* mesa de trabajo: boceto junto a la obra */
  const DK = [['cocina', 'Cocina', 'g-cocina-full', ['nero-marquina', 'manzano', 'damero']], ['sala-comedor', 'Sala', 'g-sala-general', ['taj-mahal', 'patagonia', 'molduras']], ['sshh-visita', 'Baño', 'g-bano', ['cammeo', 'azul-marino', 'cammeo']]];
  const cs = $('.card--s'), cf = $('.card--f'), chips = $('.chips'), tabs = $('.tabs'); let di = -1, mob = innerWidth < 861;
  tabs.innerHTML = DK.map(([, n], i) => `<button role="tab" type="button" data-i="${i}">${n}</button>`).join('');
  const pos = land => mob ? [{ xPercent: -88, yPercent: -62, rotation: -6 }, { xPercent: -14, yPercent: -40, rotation: 5 }] : land ? [{ xPercent: -86, yPercent: -53, rotation: -4 }, { xPercent: -14, yPercent: -47, rotation: 3 }] : [{ xPercent: -104, yPercent: -52, rotation: -5 }, { xPercent: 4, yPercent: -48, rotation: 4 }];
  function desk(i) { if (i === di) return; const init = di < 0; di = i; const [id, n, f, m] = DK[i]; $$('button', tabs).forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
    $('.desk__p').textContent = AFD.rooms.find(r => r.id === id).story[0]; const p = pos(f === 'g-bano');
    const put = () => { $('img', cs).src = M + f + '-sketch.webp'; $('img', cf).src = M + f + (mob ? '-m' : '') + '.webp'; $('img', cs).alt = 'Boceto de ' + n; $('img', cf).alt = n + ', obra terminada'; [cs, cf].forEach(c => { c.style.height = f === 'g-bano' && !mob ? '68%' : ''; $('img', c).style.aspectRatio = f === 'g-bano' ? '4/3' : '3/4'; }); chips.innerHTML = m.map(x => `<i style="background-image:url(${M}mat/${x}-s.webp)"></i>`).join(''); };
    if (init || calm) { put(); gsap.set(cs, p[0]); gsap.set(cf, p[1]); return; }
    gsap.timeline().to([cs, cf], { yPercent: '-=130', rotation: '+=12', opacity: 0, duration: .45, ease: 'power3.in', stagger: .05 }).to($$('i', chips), { scale: 0, duration: .25 }, 0).add(put)
      .fromTo(cs, { ...p[0], yPercent: 60, rotation: -22, opacity: 0 }, { ...p[0], opacity: 1, duration: .95, ease: 'expo.out' }).fromTo(cf, { ...p[1], yPercent: 60, rotation: 24, opacity: 0 }, { ...p[1], opacity: 1, duration: .95, ease: 'expo.out' }, '-=.8').add(() => gsap.from($$('i', chips), { scale: 0, duration: .6, stagger: .08, ease: 'back.out(1.6)' }), '-=.6'); }
  tabs.onclick = e => e.target.dataset.i && desk(+e.target.dataset.i); tabs.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { desk((di + d + 3) % 3); $$('button', tabs)[di].focus(); } }; desk(0);
  if (!calm) { gsap.from([cs, cf], { y: 260, rotation: i => i ? 26 : -26, opacity: 0, duration: 1.3, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.desk__t', start: 'top 72%' } }); gsap.from('.chips i', { scale: 0, duration: .7, stagger: .1, delay: .5, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.desk__t', start: 'top 72%' } }); }

  /* carrusel centrado, se arrastra */
  const CR = [['g-sala-luz', 'Sala', 'Terciopelo claro y piedra Patagonia'], ['g-bar', 'Bar', 'Vidrio oscuro y piedra Taj Mahal'], ['g-bano', 'Baño de visitas', 'Lavatorio sobre piedra Cammeo'], ['sala-render-1', 'Sala comedor', 'Molduras rectas y mesas a medida'], ['la-molina-bar', 'Bar La Molina', 'Piedra natural retroiluminada'], ['coronel-portillo', 'Biblioteca familiar', 'Elegancia clásica, diseño a medida'], ['tv-render-1', 'Sala de TV', 'Melamina Gales y nichos con luz'], ['terraza-resultado', 'Terraza', 'Madera, fibras y verde']];
  const tr = $('.car__t'); tr.innerHTML = CR.map(([f, n]) => `<div class="sl"><img src="${M + f}.webp" alt="${n}" loading="lazy" draggable="false"><span>${AFD.tag(f)}</span></div>`).join(''); const sl = $$('.sl', tr); let ci = 2, x0 = 0, xs = 0, dragX = null;
  const off = i => innerWidth / 2 - (sl[i].offsetLeft + sl[i].offsetWidth / 2); const cap = $('.car__cap');
  function car(i, q) { ci = Math.max(0, Math.min(CR.length - 1, i)); sl.forEach((s, k) => s.classList.toggle('on', k === ci)); xs = off(ci); gsap.to(tr, { x: xs, duration: calm || q ? 0 : 1, ease: 'expo.out', overwrite: true }); $('b', cap).textContent = CR[ci][1]; $('small', cap).textContent = CR[ci][2]; }
  $$('.rnd').forEach(b => b.onclick = () => car((ci + +b.dataset.d + CR.length) % CR.length)); const cv = $('.car__v');
  cv.onpointerdown = e => { dragX = e.clientX; x0 = gsap.getProperty(tr, 'x'); cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (dragX != null) gsap.set(tr, { x: x0 + e.clientX - dragX }); };
  cv.onpointerup = cv.onpointercancel = e => { if (dragX == null) return; const d = e.clientX - dragX; dragX = null; if (Math.abs(d) < 6) { const h = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sl'); return car(h ? sl.indexOf(h) : ci); } const x = gsap.getProperty(tr, 'x') + d * .3; let b = 0; sl.forEach((_, i) => { if (Math.abs(off(i) - x) < Math.abs(off(b) - x)) b = i; }); car(b); };
  $$('img', tr).forEach(i => i.addEventListener('load', () => { if (dragX == null) car(ci, true); })); car(ci, true); if (!calm) gsap.from('.car__v', { xPercent: 18, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.car__v', start: 'top 85%' } });
  let rw = innerWidth; addEventListener('resize', () => { if (rw === innerWidth) return; rw = innerWidth; car(ci, true); const m = innerWidth < 861; if (m !== mob) { mob = m; const k = di; di = -1; desk(k); } });

  if (!calm) $$('.k3__in,.ways article,.faq details,.end__in').forEach(e => gsap.from(e, { y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: e, start: 'top 90%' } }));
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); import('./kitchen.js').then(m => m.start($('.k3__c canvas'), $('#k-lay'), $('#k-mat'), calm)); } }, { rootMargin: '700px' }).observe($('.k3'));

  /* planificador: cinco pasos y un resumen listo para enviar */
  const dl = $('.plan'), box = $('#plan-s'); let st = 0, A = {}, opener;
  const Q = [
    { k: 'que', t: '¿Qué quieres cambiar?', o: [['Cocina', 'g-cocina-alexia', 'cocina'], ['Sala o comedor', 'g-sala-estar', 'sala'], ['Baño', 'g-bano', 'bano'], ['Closet o dormitorio', 'cuarto-render-1', 'closet']] },
    { k: 'med', t: '¿Cuánto mide el muro principal?', size: 1 },
    { k: 'prio', t: '¿Qué te importa más?', o: [['Más espacio para guardar'], ['Un lugar para recibir gente'], ['Materiales con carácter'], ['Mejor luz']] },
    { k: 'cuando', t: '¿Cuándo te gustaría empezar?', o: [['Lo antes posible'], ['En los próximos meses'], ['Solo estoy explorando']] },
    { k: 'nom', t: '¿Cómo te llamas?', name: 1 }];
  const drawIt = play => { const S = AFD_DRAW.SCENES, sc = A.sc || 'cocina'; $('#plan-d').innerHTML = AFD_DRAW.svg({ scene: sc, ...S[sc], w: A.w || S[sc].w, h: A.h || S[sc].h, tier: 1 }); if (play && !calm) AFD_DRAW.play($('#plan-d svg')); };
  const text = () => `Hola Alexia, soy ${A.nom}.\nQuiero cambiar: ${A.que}\nMuro principal: ${(+A.w).toFixed(2)} x ${(+A.h).toFixed(2)} m\nLo que más me importa: ${A.prio}\nCuándo: ${A.cuando}`;
  function step(i, back) { st = i; $('.plan__bar i').style.width = (i / Q.length * 100) + '%'; $('#plan-b').disabled = !i; const q = Q[i];
    if (!q) { box.innerHTML = `<h2 id="plan-t">Listo, ${A.nom.replace(/[<>&]/g, '')}.</h2><p class="sum"></p><button class="pill dark" type="button" id="pl-c">Copiar y abrir Instagram</button>`; $('.sum').textContent = text(); $('#pl-c').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text()); b.textContent = 'Copiado. Pégalo en el chat'; } catch (x) { b.textContent = 'Copia el texto de arriba'; } window.open(AFD.ig, '_blank', 'noopener'); }; }
    else if (q.size) { const S = AFD_DRAW.SCENES[A.sc]; A.w ??= S.w; A.h ??= S.h; box.innerHTML = `<h2 id="plan-t">${q.t}</h2><label class="rg">Ancho <b></b><input type="range" min="1.2" max="6" step=".05" value="${A.w}" data-s="w"></label><label class="rg">Alto <b></b><input type="range" min="2.1" max="3.4" step=".05" value="${A.h}" data-s="h"></label><button class="pill dark" type="button" id="pl-n">Continuar</button>`; const lb = () => $$('.rg', box).forEach(l => $('b', l).textContent = (+$('input', l).value).toFixed(2) + ' m'); lb(); $$('.rg input', box).forEach(r => r.oninput = () => { A[r.dataset.s] = +r.value; lb(); drawIt(); }); $('#pl-n').onclick = () => step(st + 1); }
    else if (q.name) { box.innerHTML = `<h2 id="plan-t">${q.t}</h2><form><label><span style="display:block;margin-bottom:8px;font-weight:500">Tu nombre</span><input class="inp" name="n" autocomplete="given-name" required value="${(A.nom || '').replace(/"/g, '')}"></label><button class="pill dark" style="margin-top:14px;width:100%">Ver mi resumen</button></form>`; $('form', box).onsubmit = e => { e.preventDefault(); const v = e.target.n.value.trim(); if (!v) return; A.nom = v; step(st + 1); }; }
    else { box.innerHTML = `<h2 id="plan-t">${q.t}</h2>` + q.o.map(([n, f, sc]) => `<button type="button" class="op ${f ? '' : 'txt'}" data-n="${n}" data-sc="${sc || ''}" aria-pressed="${A[q.k] === n}">${f ? `<img src="${M + f}-m.webp" alt="">` : ''}${n}</button>`).join(''); $$('.op', box).forEach(b => b.onclick = () => { A[q.k] = b.dataset.n; if (b.dataset.sc) { if (A.sc !== b.dataset.sc) { A.w = A.h = null; } A.sc = b.dataset.sc; drawIt(1); } step(st + 1); }); }
    if (!calm) gsap.from(box.children, { x: back ? -30 : 30, opacity: 0, duration: .5, stagger: .05, ease: 'expo.out' }); (box.querySelector('.op,input') || box.querySelector('button')).focus({ preventScroll: true }); }
  $$('[data-plan]').forEach(b => b.onclick = () => { opener = b; A = b.dataset.plan ? { que: 'Cocina', sc: 'cocina' } : {}; dl.showModal(); lenis?.stop(); drawIt(1); step(b.dataset.plan ? 1 : 0); });
  $('#plan-x').onclick = () => dl.close(); $('#plan-b').onclick = () => st && step(st - 1, 1); dl.addEventListener('close', () => { lenis?.start(); opener?.focus({ preventScroll: true }); }); dl.onclick = e => { if (e.target === dl) dl.close(); };
  addEventListener('load', () => ScrollTrigger.refresh());
})();

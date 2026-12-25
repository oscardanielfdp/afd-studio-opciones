(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], M = '../media/';
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, wide = matchMedia('(min-width:861px)');
  gsap.registerPlugin(ScrollTrigger); const E = 'expo.inOut';
  let lenis; if (!calm) { lenis = new Lenis({ lerp: .1 }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
  const go = (t, o = {}) => lenis ? lenis.scrollTo(t, { duration: 1.3, ...o }) : (typeof t === 'number' ? scrollTo(0, t) : $(t).scrollIntoView());
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); go(a.hash); }));
  const AR = {}; // proporción real de cada foto, para no recortarla
  const ar = (img, box) => { const f = () => box.style.setProperty('--ar', img.naturalWidth / img.naturalHeight); img.complete && img.naturalWidth ? f() : img.addEventListener('load', f, { once: true }); };

  /* portada: la foto enmarcada crece hasta llenar la pantalla */
  const slides = [['g-sala-ancha', 'Sala comedor'], ['g-cocina-alexia', 'Cocina'], ['g-bano', 'Baño de visitas']], box = $('.hero__slides');
  box.innerHTML = slides.map(([f, n], i) => `<img src="${M + f}.webp" alt="${n}, obra terminada" ${i ? 'loading="lazy" style="clip-path:inset(0 0 100% 0)"' : ''}>`).join('');
  let cur = 0, busy = false; const imgs = $$('img', box);
  function next() { if (busy) return; busy = true; const a = imgs[cur]; cur = (cur + 1) % slides.length; const b = imgs[cur]; box.append(b);
    gsap.fromTo(b, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: calm ? 0 : 1.2, ease: E, onComplete() { busy = false; } }); if (!calm) { gsap.fromTo(b, { scale: 1.18 }, { scale: 1, duration: 1.6, ease: 'expo.out' }); gsap.fromTo(a, { yPercent: 0 }, { yPercent: 14, duration: 1.2, ease: E, onComplete: () => gsap.set(a, { yPercent: 0 }) }); }
    $('.hero__next small').textContent = `${cur + 1} / 3`; $('.hero__next b').textContent = slides[cur][1]; }
  $('.hero__next').onclick = next; $('.hero__frame').onclick = next;
  if (!calm) {
    const tl = gsap.timeline({ paused: true, defaults: { ease: E } }), go0 = () => tl.play(); // espera a que la foto esté lista
    imgs[0].decode().then(go0, go0); setTimeout(go0, 2500);
    tl.fromTo('.hero__frame', { clipPath: () => wide.matches ? 'inset(17% 22% 17% 22%)' : 'inset(26% 12% 26% 12%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.7, delay: .35 })
      .fromTo(imgs[0], { scale: 1.35 }, { scale: 1, duration: 2 }, .35).from('.hero h1 i', { yPercent: 110, duration: 1.2, stagger: .1, ease: 'expo.out' }, 1.35).from('.nav,.hero__a,.hero__next', { opacity: 0, duration: .8, ease: 'none' }, 1.7);
    gsap.to('.hero__slides', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  /* manifiesto: las palabras se encienden al bajar */
  const t = $('.mani__t'); t.innerHTML = t.textContent.split(' ').map(w => `<span>${w}</span>`).join(' ');
  if (calm) $$('span', t).forEach(s => s.style.opacity = 1); else { gsap.to('.mani__t span', { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: t, start: 'top 78%', end: 'bottom 48%', scrub: .5 } }); gsap.fromTo('.mani__p img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.mani__p', scrub: true } }); }

  /* proyectos */
  const pic = $('.proj__pic'), list = $('.proj__list');
  pic.innerHTML = AFD.projects.map((p, i) => `<img src="${M + p.img}${i ? '-m' : ''}.webp" alt="" class="${i ? '' : 'on'}" loading="lazy">`).join('');
  list.innerHTML = AFD.projects.map((p, i) => `<li><button type="button" data-p="${i}" data-cur="Ver"><img src="${M + p.img}-m.webp" alt="" loading="lazy"><b>${p.name}</b><span>${p.type}</span></button></li>`).join('');
  const show = i => { const all = $$('img', pic); if (all[i].classList.contains('on')) return; all.forEach(x => { x.classList.remove('was'); if (x.classList.contains('on')) { x.classList.add('was'); x.classList.remove('on'); } }); all[i].classList.add('on'); };
  $$('button', list).forEach(b => { b.onpointerenter = b.onfocus = () => show(+b.dataset.p); b.onclick = () => +b.dataset.p ? sheet(AFD.projects[b.dataset.p]) : go('#ambientes'); });
  const dlg = $('.sheet');
  function sheet(p) { dlg.innerHTML = `<figure><img src="${M + p.img}.webp" alt="${p.name}, obra terminada"><figcaption>Obra terminada</figcaption></figure><div><h2>${p.name}</h2><p>${p.headline}</p><ul>${p.concepts.map(c => `<li>${c}</li>`).join('')}</ul></div><button type="button">Cerrar</button>`; dlg.showModal(); lenis?.stop(); $('button', dlg).onclick = () => dlg.close(); }
  dlg.addEventListener('close', () => lenis?.start());

  /* ambientes: recorrido fijo, un ambiente por tramo de scroll */
  const idx = $('.rooms__idx'), stage = $('.rooms__stage');
  idx.innerHTML = AFD.rooms.map((r, i) => `<button type="button" data-r="${i}">${r.name}</button>`).join('');
  stage.innerHTML = AFD.rooms.map((r, i) => `<article class="room" id="r-${r.id}"><h3><i>${r.name}</i></h3><div class="room__big"><img src="${M + r.imgs[0]}.webp" alt="${r.name}" ${i ? 'loading="lazy"' : ''}><span class="tag">${AFD.tag(r.imgs[0])}</span></div><div class="room__txt">${r.title !== r.name ? `<b>${r.title}</b>` : ''}<p>${r.story[0] || 'Un lugar para sentarse afuera, con madera, fibras y verde.'}</p></div><div class="room__th">${r.imgs.map((f, k) => `<button type="button" data-f="${f}" aria-pressed="${!k}" aria-label="Foto ${k + 1} de ${r.name}"><img src="${M + f}-m.webp" alt="" loading="lazy"></button>`).join('')}</div></article>`).join('');
  const rooms = $$('.room'), dots = $$('button', idx); let ri = -1;
  rooms.forEach(r => { const big = $('.room__big', r); ar($('img', big), big);
    $$('.room__th button', r).forEach(b => b.onclick = () => { if (b.getAttribute('aria-pressed') === 'true') return; $$('.room__th button', r).forEach(x => x.setAttribute('aria-pressed', x === b)); const old = $('img', big), n = new Image(); n.alt = old.alt; n.src = M + b.dataset.f + '.webp';
      n.decode().catch(() => { }).then(() => { old.after(n); ar(n, big); $('.tag', big).textContent = AFD.tag(b.dataset.f); gsap.fromTo(n, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: calm ? 0 : .9, ease: E, onComplete: () => $$('img', big).slice(0, -1).forEach(x => x.remove()) }); }); }); });
  function setRoom(i) { if (i === ri) return; const a = rooms[ri], b = rooms[i], down = i > ri; ri = i; dots.forEach((d, k) => d.setAttribute('aria-current', k === i));
    rooms.forEach(r => { if (r !== a && r !== b) { r.classList.remove('on'); gsap.killTweensOf($$('*', r)); } }); b.classList.add('on'); b.style.zIndex = 2; if (a) a.style.zIndex = 1;
    if (calm || !a) { a?.classList.remove('on'); return; }
    const im = $('.room__big', b); gsap.set([im, $('h3 i', b), $('.room__txt', b), $('.room__th', b)], { clearProps: 'all' }); ar($('img', im), im);
    gsap.fromTo(im, { clipPath: down ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0% 0 0% 0)', duration: .95, ease: E }); gsap.fromTo($$('img', im), { scale: 1.2 }, { scale: 1, duration: 1.2, ease: 'expo.out' });
    gsap.fromTo($('h3 i', b), { yPercent: down ? 110 : -110 }, { yPercent: 0, duration: .9, ease: 'expo.out', delay: .15 }); gsap.fromTo([$('.room__txt', b), $('.room__th', b)], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .7, delay: .35, stagger: .08 });
    gsap.to([$('h3', a), $('.room__txt', a), $('.room__th', a)], { opacity: 0, duration: .2, onComplete: () => gsap.set([$('h3', a), $('.room__txt', a), $('.room__th', a)], { opacity: 1 }) }); gsap.delayedCall(.22, () => { $('h3', a).style.visibility = $('.room__txt', a).style.visibility = $('.room__th', a).style.visibility = 'hidden'; }); gsap.delayedCall(.96, () => { ['h3', '.room__txt', '.room__th'].forEach(s => $(s, a).style.visibility = ''); if (rooms[ri] !== a) a.classList.remove('on'); }); }
  const mm = gsap.matchMedia(); let rst;
  mm.add('(min-width:861px)', () => { setRoom(0); rst = ScrollTrigger.create({ trigger: '.rooms', start: 'top top', end: () => '+=' + innerHeight * 5, pin: '.rooms__pin', onUpdate: s => setRoom(Math.min(5, Math.floor(s.progress * 6 * .999))) });
    dots.forEach((d, i) => d.onclick = () => go(rst.start + (rst.end - rst.start) * (i + .5) / 6)); return () => { rst = null; ri = -1; }; });
  mm.add('(max-width:860px)', () => { rooms.forEach((r, i) => ScrollTrigger.create({ trigger: r, start: 'top 40%', end: 'bottom 40%', onToggle: s => { if (s.isActive) { dots.forEach((d, k) => d.setAttribute('aria-current', k === i)); idx.scrollTo({ left: dots[i].offsetLeft - 20, behavior: 'smooth' }); } } })); dots.forEach((d, i) => d.onclick = () => go('#' + rooms[i].id, { offset: -56 }));
    if (!calm) $$('.room__big').forEach(b => gsap.fromTo(b, { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 1.1, ease: E, scrollTrigger: { trigger: b, start: 'top 82%' } })); });

  /* antes, diseño, obra: una misma cocina */
  const EV = [['Antes', 'Una cocina tradicional, completamente blanca y con espacios delimitados.'], ['Diseño', 'Una isla central. Replanteamos la distribución, liberamos el espacio lateral e integramos la lavandería.'], ['Obra terminada', 'Enchapes en madera manzano, piedra sinterizada Nero Marquina y piso en damero.']], ev = $$('.evo__frame img'); let ei = -1;
  const setEv = i => { if (i === ei) return; ei = i; $('.evo__n').textContent = '0' + (i + 1); $('.evo__h').textContent = EV[i][0]; $('.evo__p').textContent = EV[i][1]; $('.evo .tag').textContent = ['Antes', 'Render', 'Obra terminada'][i]; if (!calm) gsap.fromTo('.evo__h,.evo__p,.evo__n', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .6, stagger: .05, overwrite: true }); };
  setEv(0); gsap.set(ev.slice(1), { clipPath: 'inset(100% 0 0 0)' });
  gsap.timeline({ scrollTrigger: { trigger: '.evo', start: 'top top', end: '+=220%', pin: '.evo__pin', scrub: .4, onUpdate: s => setEv(s.progress < .33 ? 0 : s.progress < .72 ? 1 : 2) } })
    .to({}, { duration: .25 }).to(ev[1], { clipPath: 'inset(0% 0 0 0)', ease: 'none', duration: 1 }).to({}, { duration: .3 }).to(ev[2], { clipPath: 'inset(0% 0 0 0)', ease: 'none', duration: 1 }).to({}, { duration: .35 });

  /* materiales y proceso: columnas que se abren */
  const open = (els, i) => els.forEach((e, k) => { e.classList.toggle('on', k === i); });
  const MT = [['taj-mahal', 'Taj Mahal', 'Bar, comedor y mesas de centro'], ['patagonia', 'Patagonia', 'Mesas de centro a medida'], ['nero-marquina', 'Nero Marquina', 'Isla y salpicadero de la cocina'], ['cammeo', 'Cammeo', 'Lavatorio del baño de visitas'], ['damero', 'Damero', 'Piso de la cocina'], ['azul-marino', 'Azul marino', 'Muros y puerta del baño']];
  $('.mats__row').innerHTML = MT.map(([f, n, u]) => `<div class="mat" role="listitem" tabindex="0"><img src="${M}mat/${f}.webp" alt="" loading="lazy"><div><b>${n}</b><small>${u}</small></div></div>`).join('');
  const ST = [['Conversamos', 'Una reunión gratuita para auditar el espacio, escuchar ideas o revisar un diseño que ya tengas.', 'sala-antes-1'], ['Medimos', 'Vamos al lugar, tomamos medidas y elegimos materiales específicos para ti.', 'mat/taj-mahal'], ['Diseñamos', 'Ves cada ambiente en renders y planos antes de aprobar.', 'cocina-render-2'], ['Construimos', 'Un solo equipo lleva la obra, los muebles a medida y las piedras.', 'g-cocina-linea'], ['Entregamos', 'Luces, plantas y objetos en su sitio. Listo para vivir.', 'g-sala-estar']];
  $('.proc__cols').innerHTML = ST.map(([n, p, f], i) => `<div class="step" tabindex="0"><img src="${M + f + (f.includes('/') ? '' : '-m')}.webp" alt="" loading="lazy"><h3>${n}</h3><p>${p}</p><em class="num">0${i + 1}</em></div>`).join('');
  for (const s of ['.mat', '.step']) { const els = $$(s); open(els, s === '.mat' ? 2 : 0); els.forEach((e, i) => { e.onpointerenter = ev => { if (ev.pointerType === 'mouse') open(els, i); }; e.onclick = e.onfocus = () => open(els, i); }); }

  /* títulos que suben */
  if (!calm) { $$('.split span,.mats h2,.proc h2,.end h2 span').forEach(e => gsap.from(e, { yPercent: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: e, start: 'top 92%' } })); }

  /* cursor */
  const c = $('.cursor'), lab = $('span', c); if (matchMedia('(hover:hover)').matches && !calm) { const x = gsap.quickTo(c, 'x', { duration: .45, ease: 'power3' }), y = gsap.quickTo(c, 'y', { duration: .45, ease: 'power3' });
    addEventListener('pointermove', e => { x(e.clientX); y(e.clientY); const h = e.target.closest?.('.hero__frame,[data-cur],.room__big'), tone = e.target.closest?.('[data-tone]'); c.classList.toggle('on', !!h && !h.matches('.room__big')); c.classList.toggle('inv', tone?.dataset.tone === 'light'); if (h) lab.textContent = h.dataset.cur || 'Otra'; }); } else c.remove();
  addEventListener('load', () => ScrollTrigger.refresh()); document.fonts.ready.then(() => ScrollTrigger.refresh());
})();

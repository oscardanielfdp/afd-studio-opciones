/* AFD Studio · Cotizador · Tutorial guiado.
   Practice mode: the app swaps to the example data, nothing is written to localStorage,
   and the real data is put back when the tutorial ends or is closed (see __afd.tour in app.js). */
(() => {
const FLAG = 'afd-cotizador-tour';
const $ = (s, r = document) => r.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const api = () => window.__afd;
const dlg = $('#dlg');
const mqSheet = window.matchMedia('(max-width: 760px)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

async function waitFor(fn, ms = 3000) {
  const t0 = performance.now();
  for (;;) {
    let v = null; try { v = fn(); } catch (e) { /* not ready */ }
    if (v) return v;
    if (performance.now() - t0 > ms) return null;
    await sleep(40);
  }
}

/* ---------- state ---------- */
const T = { active: false, busy: false, steps: [], i: -1, quoteId: null, lineId: null, token: 0, raf: 0, advancing: false, lastCheck: 0, key: '', missSince: 0, retries: 0, lines0: 0, igv0: 1, igvL0: null, split0: '', gastos0: 0, forceSheet: false };
const qid = () => T.quoteId || 'ejemplo';
const quote = () => api().S.quotes.find(q => q.id === qid());
const g0 = () => quote().groups[0];
const lineId = () => T.lineId || g0().lines[0].id;
const lineOf = () => quote().groups.flatMap(g => g.lines).find(x => x.id === lineId());
const hashIs = h => (location.hash || '#cotizaciones') === h;
const mbarOn = () => { const m = $('#mbar'); return !!m && getComputedStyle(m).display !== 'none'; };
const dOpen = sel => dlg.open && !!$(sel, dlg);
const addBtn = () => $(`[data-gid="${g0().id}"] [data-act="add-line"]`);
const costIdx = () => {
  const S = api().S, used = c => Object.values(S.apu).some(rows => rows.some(r => r.ins === c));
  let i = S.insumos.findIndex(x => x.code === 'IN-MO-GAS');
  if (i < 0 || !used(S.insumos[i].code)) i = S.insumos.findIndex(x => used(x.code));
  return Math.max(0, i);
};
async function openNewQuote() {
  if (dOpen('#nq')) return;
  if (dlg.open) dlg.close();
  const b = await waitFor(() => $('[data-act="new-quote"]'));
  if (b) b.click();
  await waitFor(() => dOpen('#nq'));
}

/* ---------- steps ---------- */
const edRoute = () => '#q-' + qid(), DIS = '#q-diseno2';
const docRoute = () => '#doc-' + qid();
const viewBtn = () => $('#aside .sum__acts a[href^="#doc-"]');
/* a step that waits for the real click on a section of the top bar */
const tab = (name, label, route, done) => ({ route, kind: 'click', target: () => $(`.tabs a[data-tab="${name}"]`),
  prep() { $(`.tabs a[data-tab="${name}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); },
  text: `Haz clic en ${label}.`, done });
const STEPS = {
  nav: { route: '#cotizaciones', kind: 'info', target: () => $('.tabs'),
    text: 'Estas son las secciones del cotizador. Aquí practicas con un ejemplo y no se guarda nada.' },
  'd-card': { route: '#cotizaciones', kind: 'info', target: () => $(`.qrow[href="${DIS}"]`),
    text: 'Primero va el presupuesto de diseño. El de obra viene después y se cobra aparte.' },
  'd-rooms': { route: DIS, kind: 'edit', target: () => $('#q-rooms'),
    text: 'Aquí agregas cada ambiente que vas a diseñar, con su honorario.' },
  'd-paid': { route: DIS, kind: 'click', target: () => $('#q-paid'),
    text: 'El diseño se cancela al 100% antes de la obra. Haz clic en Cancelado al 100%.', done: () => !!api().Q('diseno2')?.paid,
    act: () => $('#q-paid [data-v="1"]')?.click() },
  'd-obra': { route: DIS, kind: 'info', target: () => $('[data-act="d-obra"]'),
    text: 'Con este botón pasas los mismos ambientes al presupuesto de obra.' },
  new: { route: '#cotizaciones', kind: 'click', target: () => $('[data-act="new-quote"]'),
    text: 'Aquí empiezas. Haz clic en Nueva cotización.', done: () => dOpen('#nq') },
  tpl: { route: '#cotizaciones', kind: 'click', dlg: true,
    async prep() { if (T.quoteId) { api().tour.drop(T.quoteId); T.quoteId = null; T.lineId = null; } await openNewQuote(); },
    target: () => (dOpen('#nq') ? dlg : null),
    text: 'Elige Baño de visitas y haz clic en Crear cotización. Ya trae sus partidas.',
    done: () => location.hash.startsWith('#q-'), after: () => { T.quoteId = location.hash.slice(3); },
    act: () => {
      const t = api().S.templates.find(x => x.name === 'Baño de visitas'), r = t && $(`#nq input[value="${t.id}"]`, dlg);
      if (r) r.checked = true;
      $('#nq button[type="submit"]', dlg).click();
    } },
  addline: { route: edRoute, kind: 'click', target: addBtn,
    text: 'Cada ambiente tiene sus partidas. Haz clic en Agregar partida.', done: () => dOpen('#pick-q') },
  pick: { route: edRoute, kind: 'click', dlg: true,
    async prep() {
      if (!dOpen('#pick-q')) { if (dlg.open) dlg.close(); const b = await waitFor(addBtn); if (b) b.click(); await waitFor(() => dOpen('#pick-q')); }
      T.lines0 = g0().lines.length;
    },
    target: () => (dOpen('#pick-q') ? $('.dlg__body', dlg) : null),
    text: 'Busca por nombre y haz clic en la partida que quieras.',
    done: () => g0().lines.length > T.lines0, after: () => { T.lineId = g0().lines.at(-1).id; },
    act: () => $('#pick-list [data-i]', dlg)?.click() },
  qty: { route: edRoute, kind: 'edit', target: () => $(`[data-lid="${lineId()}"]`),
    text: 'Cambia la cantidad de esta partida. El total se actualiza al instante.' },
  pucost: { route: edRoute, kind: 'edit', target: () => $(`[data-lid="${lineId()}"] .pu`),
    text: 'P. unitario es lo que le pagas a tu proveedor, sin IGV ni ganancia.' },
  marline: { route: edRoute, kind: 'edit', target: () => $(`[data-lid="${lineId()}"] .line__mar`),
    text: 'Aquí pones cuánto quieres ganar en esta partida. Escribe 30. Tu cliente solo ve el precio final.' },
  igv: { route: edRoute, kind: 'click', target: () => $('#q-igvrow .seg'),
    text: 'Este es el IGV de todo el presupuesto. Haz clic en La mitad.',
    prep() { T.igv0 = quote().igvShare; }, done: () => quote().igvShare !== T.igv0,
    act: () => $('[data-act="q-igv"][data-v="0.5"]').click() },
  igvline: { route: edRoute, kind: 'click', target: () => $(`[data-lid="${lineId()}"] .line__tax`),
    text: 'Cada partida puede tener su propio IGV. Haz clic en No en esta partida.',
    prep() { T.igvL0 = lineOf()?.igv ?? null; }, done: () => (lineOf()?.igv ?? null) !== T.igvL0,
    act: () => $(`[data-lid="${lineId()}"] [data-act="l-igv"][data-v="0"]`)?.click() },
  margin: { route: edRoute, kind: 'edit', target: () => $('#q-margin')?.closest('.cond__row'),
    text: 'Esta es tu ganancia en todas las partidas. Escribe 30 y mira cómo cambia el total.' },
  paysplit: { route: edRoute, kind: 'click', target: () => $('#q-payrow'),
    text: 'Arrastra la perilla para repartir los pagos. Abajo ves el IGV de cada uno.',
    prep() { T.split0 = JSON.stringify(quote().paySplit || null); }, done: () => JSON.stringify(quote().paySplit || null) !== T.split0,
    act: () => $('#q-payrow [data-knob]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })) },
  totals: { route: edRoute, kind: 'info', target: () => (mbarOn() ? $('#aside .sum') : $('#aside')),
    text: 'Aquí ves el total, el IGV y cada pago. Más abajo está tu ganancia real, solo para ti.' },
  view: { route: edRoute, kind: 'click', target: viewBtn,
    text: 'Haz clic en Ver cotización en PDF para ver lo que recibe tu cliente.', done: () => location.hash.startsWith('#doc-') },
  print: { route: docRoute, kind: 'info', target: () => $('[data-act="print"]'),
    text: 'Este botón imprime o guarda un PDF. Elige Guardar como PDF para enviarlo.' },
  cost: { route: '#insumos', kind: 'edit', target: () => $('#i-' + costIdx() + '-cost')?.closest('tr'),
    text: 'Catálogo: aquí viven tus costos. Cambia este una vez y se actualiza en todas las cotizaciones.' },
  'go-cat': tab('catalogo', 'Catálogo', docRoute, () => ['#catalogo', '#insumos', '#centros'].includes(location.hash)),
  'cat-info': { route: '#catalogo', kind: 'info', target: () => $('.tblwrap'),
    text: 'El Catálogo guarda tus partidas y sus costos. Si cambias un costo, se actualiza en todas las cotizaciones.' },
  'go-tpl': tab('plantillas', 'Plantillas', '#catalogo', () => location.hash === '#plantillas'),
  tpls: { route: '#plantillas', kind: 'info', target: () => $('.tplgrid > .grid'),
    text: 'Una plantilla es un ambiente con sus partidas listas. Elígela al crear una cotización.' },
  'go-ctl': tab('control', 'Control de obra', '#plantillas', () => location.hash === '#control'),
  'ctl-info': { route: '#control', kind: 'info', target: () => $('.kpis'),
    text: 'Control de obra compara lo que presupuestaste con lo que gastas. Así sabes si te pasas.' },
  gasto: { route: '#control', kind: 'click', target: () => (mqSheet.matches ? $('#gform button[type="submit"]') : $('#gcard')),
    text: 'Aquí anotas cada compra de la obra. Haz clic en Agregar gasto para registrar el ejemplo.',
    async prep() {
      const f = await waitFor(() => $('#gform')); T.gastos0 = api().S.gastos.length;
      if (f && !f.desc.value) { f.desc.value = 'Pintura adicional'; f.amount.value = '150'; f.center.value = 'CC-PIN'; }
    },
    done: () => api().S.gastos.length > T.gastos0, act: () => $('#gform button[type="submit"]').click() },
  'go-aj': tab('ajustes', 'Ajustes', '#control', () => location.hash === '#ajustes'),
  ajtax: { route: '#ajustes', kind: 'edit', target: () => $('#sec-tax'),
    text: 'Ajustes es lo que vale para todas las cotizaciones: el IGV, tu ganancia y el redondeo.' },
  ajpay: { route: '#ajustes', kind: 'info', target: () => $('#sec-pay'),
    text: 'Aquí eliges cómo se reparten tus pagos y qué texto se imprime. Cada forma de pago tiene sus perillas.' },
  backup: { route: '#ajustes', kind: 'info', target: () => $('#backup-btns .btn'),
    text: 'Descargar respaldo guarda una copia de toda tu información en un solo archivo. Sirve para tenerla segura o llevarla a otra computadora.' },
  backup2: { route: '#ajustes', kind: 'info', target: () => $('#backup-btns label.ghost'),
    text: 'Para recuperarla, haz clic en Cargar respaldo y elige ese archivo. Reemplaza lo que ves ahora.' },

  /* only in the one-screen tutorials */
  'l-new': { route: '#cotizaciones', kind: 'info', target: () => $('[data-act="new-quote"]'), text: 'Aquí creas una cotización nueva a partir de una plantilla.' },
  'l-filter': { route: '#cotizaciones', kind: 'info', target: () => $('.toolbar'), text: 'Busca por cliente o proyecto, o filtra por estado.' },
  'l-row': { route: '#cotizaciones', kind: 'info', target: () => $('.qrow'), text: 'Haz clic en una cotización para abrirla y editarla.' },
  'e-head': { route: edRoute, kind: 'edit', target: () => $('#q-project')?.closest('.grid'), text: 'Escribe el proyecto y el cliente. Salen en la cotización que recibe tu cliente.' },
  'addline-i': { route: edRoute, kind: 'info', target: addBtn, text: 'Con este botón agregas partidas del catálogo a cada ambiente.' },
  'igv-e': { route: edRoute, kind: 'edit', target: () => $('#q-igvrow .seg'), text: 'Este es el IGV de toda la cotización. Prueba con La mitad.' },
  'view-i': { route: edRoute, kind: 'info', target: viewBtn, text: 'Este botón abre la cotización que recibe tu cliente.' },
  'd-tot': { route: docRoute, kind: 'info', target: () => $('.doc__tot'), text: 'Tu cliente ve el subtotal, el IGV y el total. No ve lo que pagas al proveedor ni tu ganancia.' },
  'd-back': { route: docRoute, kind: 'info', target: () => $('.docbar .back'), text: 'Usa Volver a editar si quieres cambiar algo.' },
  'c-row': { route: '#catalogo', kind: 'info', target: () => $('tr.click'), text: 'Cada fila es una partida con su costo. Al hacer clic en una, se abre para editarla.' },
  'c-tabs': { route: '#catalogo', kind: 'info', target: () => $('.subtabs'), text: 'Insumos son los precios base de materiales y mano de obra. Los centros de costo agrupan tus gastos.' },
  'c-centers': { route: '#centros', kind: 'edit', target: () => $('#c-' + Math.max(0, api().S.centers.findIndex(c => c.code === 'CC-CAR')) + '-m')?.closest('tr'), text: 'Cada centro de costo puede tener su propia ganancia. Vacío usa la ganancia por defecto.' },
  't-edit': { route: '#plantillas', kind: 'edit', target: () => $('#t-name')?.closest('label'), text: 'Cambia el nombre, las partidas y las cantidades de la plantilla. Se guarda solo.' },
  't-new': { route: '#plantillas', kind: 'info', target: () => $('[data-act="new-tpl"]'), text: 'Crea una plantilla nueva desde cero. También puedes guardar una cotización como plantilla.' },
  'k-sel': { route: '#control', kind: 'edit', target: () => $('#ctl-q')?.closest('label'), text: 'Elige la cotización que quieres controlar.' },
  'k-kpis': { route: '#control', kind: 'info', target: () => $('.kpis'), text: 'Lo vendido, lo presupuestado, lo gastado y tu ganancia real.' },
  'k-bar': { route: '#control', kind: 'info', target: () => $('.cbar'), text: 'Cada barra es un centro de costo. La marca negra es lo presupuestado y el rojo avisa que te pasaste.' },
  'a-studio': { route: '#ajustes', kind: 'edit', target: () => $('#sec-studio'), text: 'Estos datos salen en la cabecera de cada cotización.' },
  'a-bank': { route: '#ajustes', kind: 'edit', target: () => $('#sec-bank'), text: 'Si llenas la cuenta, sale al final de la cotización.' },
};
const FULL = ['nav', 'd-card', 'd-rooms', 'd-paid', 'd-obra', 'new', 'tpl', 'addline', 'pick', 'qty', 'pucost', 'marline', 'igv', 'igvline', 'margin', 'paysplit', 'totals', 'view', 'print', 'go-cat', 'cat-info', 'go-tpl', 'tpls', 'go-ctl', 'ctl-info', 'gasto', 'go-aj', 'ajtax', 'ajpay', 'backup', 'backup2'];
const SCREENS = {
  lista: ['l-new', 'l-filter', 'l-row'],
  editor: ['e-head', 'addline-i', 'qty', 'pucost', 'marline', 'igv-e', 'igvline', 'margin', 'paysplit', 'totals', 'view-i'],
  diseno: ['d-rooms', 'd-paid', 'd-obra'],
  doc: ['d-tot', 'print', 'd-back'],
  catalogo: ['c-row', 'c-tabs', 'cost', 'c-centers'],
  plantillas: ['tpls', 't-edit', 't-new'],
  control: ['k-sel', 'k-kpis', 'k-bar', 'gasto'],
  ajustes: ['ajtax', 'ajpay', 'a-studio', 'a-bank', 'backup', 'backup2'],
};
const SCREEN_NAME = { lista: 'Cotizaciones', editor: 'Presupuesto de obra', diseno: 'Presupuesto de diseño', doc: 'Cotización del cliente', catalogo: 'Catálogo', plantillas: 'Plantillas', control: 'Control de obra', ajustes: 'Ajustes' };
function screenOf() {
  const h = (location.hash || '#cotizaciones').slice(1);
  if (h.startsWith('q-')) { const q = api().Q(h.slice(2)); return q && api().isD(q) ? 'diseno' : 'editor'; }
  if (h.startsWith('doc-')) return 'doc';
  if (['catalogo', 'insumos', 'centros'].includes(h)) return 'catalogo';
  return ['plantillas', 'control', 'ajustes'].includes(h) ? h : 'lista';
}
const routeOf = st => (typeof st.route === 'function' ? st.route() : st.route);
const cur = () => T.steps[T.i];
const resolve = st => { try { return st.target(); } catch (e) { return null; } };

/* ---------- overlay ---------- */
let root, shield, ring, bubble;
function build() {
  if (root) return;
  root = document.createElement('div'); root.id = 'tour'; root.hidden = true;
  root.innerHTML = `<div class="tour__shield"></div><div class="tour__ring"></div>
    <div class="tour__bubble" role="dialog" aria-label="Tutorial" aria-modal="false">
      <div class="tour__bar"><i></i></div>
      <div class="tour__meta"><span class="tour__count"></span><span class="tour__chip" title="Con datos de ejemplo. Nada se guarda.">Práctica</span></div>
      <p class="tour__text" aria-live="polite"></p>
      <div class="tour__btns"><button type="button" class="link tour__exit">Salir</button><span class="sp"></span>
        <button type="button" class="ghost sm tour__prev">Atrás</button><button type="button" class="btn walnut sm tour__next">Siguiente</button></div>
    </div>`;
  document.body.appendChild(root);
  shield = $('.tour__shield', root); ring = $('.tour__ring', root); bubble = $('.tour__bubble', root);
  $('.tour__exit', root).onclick = () => exit();
  $('.tour__prev', root).onclick = () => { if (T.i > 0 && !T.busy) go(T.i - 1); };
  $('.tour__next', root).onclick = onNext;
  const nudge = () => { bubble.classList.remove('is-nudge'); void bubble.offsetWidth; bubble.classList.add('is-nudge'); };
  shield.addEventListener('click', nudge); ring.addEventListener('click', nudge);
}
function drawBubble(st) {
  const n = T.steps.length, last = T.i === n - 1;
  $('.tour__count', root).textContent = `${T.i + 1} de ${n}`;
  $('.tour__bar i', root).style.width = ((T.i + 1) / n * 100) + '%';
  $('.tour__text', root).textContent = st.text;
  $('.tour__prev', root).disabled = T.i === 0;
  const nx = $('.tour__next', root);
  nx.textContent = last ? 'Terminar' : 'Siguiente';
  nx.className = (st.kind === 'click' ? 'ghost' : 'btn walnut') + ' sm tour__next';
}
const rrPath = (x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`; };
const headerBottom = () => Math.max(0, ($('.top') || { getBoundingClientRect: () => ({ bottom: 0 }) }).getBoundingClientRect().bottom);

function paint(r, el, st) {
  const W = shield.offsetWidth, H = shield.offsetHeight, pad = 6;
  const x = Math.max(0, r.left - pad), y = Math.max(0, r.top - pad), x2 = Math.min(W, r.right + pad), y2 = Math.min(H, r.bottom + pad);
  const rad = clamp((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) + pad, 10, 24);
  ring.style.left = x + 'px'; ring.style.top = y + 'px'; ring.style.width = (x2 - x) + 'px'; ring.style.height = (y2 - y) + 'px'; ring.style.borderRadius = rad + 'px';
  ring.classList.toggle('is-block', st.kind === 'info'); ring.classList.toggle('is-wait', st.kind === 'click');
  ring.hidden = false;
  shield.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z ${rrPath(x, y, x2 - x, y2 - y, rad)}")`;
  placeBubble({ left: x, top: y, right: x2, bottom: y2, width: x2 - x, height: y2 - y }, W, H, el);
}
let sheetOn = false;
function setSheet(on) {
  if (sheetOn === on) return;
  sheetOn = on; document.body.classList.toggle('tour-sheet', on); bubble.classList.toggle('is-sheet', on);
}
const nlb = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nlb')) || 0;
function placeBubble(r, W, H, el) {
  H -= nlb();
  const m = 10, g = 14, hb = headerBottom();
  const sheet = mqSheet.matches || T.forceSheet;
  setSheet(sheet);
  let bw = bubble.offsetWidth, bh = bubble.offsetHeight;
  if (sheet) {
    const below = H - r.bottom - g - m, above = r.top - g - (hb + 8);
    const atTop = below < bh && above >= bh;
    bubble.style.left = ''; bubble.style.right = '';
    bubble.style.top = atTop ? (hb + 8) + 'px' : 'auto';
    bubble.style.bottom = atTop ? 'auto' : 'calc(max(10px, env(safe-area-inset-bottom)) + var(--nlb, 0px))';
    return;
  }
  bubble.style.bottom = 'auto'; bubble.style.right = 'auto';
  const ax = r.width > bw ? r.left : r.left + r.width / 2 - bw / 2, ay = r.top + r.height / 2 - bh / 2;
  const minY = hb + m;
  const cands = [
    [clamp(ax, m, W - bw - m), r.bottom + g], [clamp(ax, m, W - bw - m), r.top - g - bh],
    [r.right + g, clamp(ay, minY, H - bh - m)], [r.left - g - bw, clamp(ay, minY, H - bh - m)],
  ];
  let pick = cands.find(([x, y]) => x >= m && x + bw <= W - m && y >= m && y + bh <= H - m);
  if (!pick) {
    if (el && (el === dlg || el.closest('dialog'))) { T.forceSheet = true; return placeBubble(r, W, H, el); } // dialogs: pin the dialog high and use the bottom strip
    const overlap = ([x, y]) => Math.max(0, Math.min(x + bw, r.right) - Math.max(x, r.left)) * Math.max(0, Math.min(y + bh, r.bottom) - Math.max(y, r.top));
    pick = [[W - bw - m, H - bh - m], [m, H - bh - m], [W - bw - m, minY], [m, minY]].sort((a, b) => overlap(a) - overlap(b))[0];
  }
  bubble.style.left = pick[0] + 'px'; bubble.style.top = pick[1] + 'px';
}
function reveal(el) {
  if (!el || el.closest('dialog, #mbar, .top')) return;
  const r = el.getBoundingClientRect(), H = innerHeight;
  const top = headerBottom() + 10, bottom = H - nlb() - (sheetOn ? bubble.offsetHeight + 24 : 12), avail = bottom - top;
  let dy = 0;
  if (r.height > avail) dy = r.top - top;
  else if (r.top < top || r.bottom > bottom) dy = r.top - (top + (avail - r.height) / 2);
  if (Math.abs(dy) > 2) window.scrollTo({ top: Math.max(0, window.scrollY + dy), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- flow ---------- */
async function go(i, retry) {
  const my = ++T.token, st = T.steps[i];
  T.i = i; T.advancing = false; T.busy = true; T.forceSheet = false; if (!retry) T.retries = 0;
  ring.hidden = true; shield.style.clipPath = ''; T.key = '';
  drawBubble(st);
  const want = routeOf(st);
  if (!hashIs(want)) { location.hash = want; await sleep(90); }
  if (my !== T.token) return;
  if (!st.dlg && dlg.open) dlg.close();
  if (st.prep) { try { await st.prep(); } catch (e) { console.warn('tutorial prep', e); } }
  if (my !== T.token) return;
  const el = await waitFor(() => resolve(st), 3000);
  if (my !== T.token) return;
  T.busy = false; T.missSince = 0;
  if (el) {
    reveal(el);
    // a re-render can cancel the smooth scroll: if the page has not moved, ask again
    let y = window.scrollY;
    [300, 800].forEach(ms => setTimeout(() => { if (T.active && T.token === my) { if (Math.abs(window.scrollY - y) < 1) reveal(resolve(st)); y = window.scrollY; } }, ms));
  } else { shield.style.clipPath = ''; placeBubble({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }, shield.offsetWidth, shield.offsetHeight); }
  if (st.kind === 'info') $('.tour__next', root).focus({ preventScroll: true });
}
function advance() {
  const st = cur();
  if (st.after) { try { st.after(); } catch (e) { /* keep going */ } }
  if (T.i >= T.steps.length - 1) return finish(true);
  go(T.i + 1);
}
async function onNext() {
  if (T.busy) return;
  const st = cur(), idx = T.i;
  const isDone = () => { try { return !!(st.done && st.done()); } catch (e) { return false; } };
  if (st.kind === 'click' && !isDone()) {
    try { st.act ? await st.act() : resolve(st)?.click(); } catch (e) { /* ignore */ }
    await sleep(750);
    if (T.active && T.i === idx && !T.advancing) { T.advancing = true; advance(); }
    return;
  }
  T.advancing = true; advance();
}
function loop() {
  T.raf = requestAnimationFrame(loop);
  if (!T.active || T.busy) return;
  const st = cur(); if (!st) return;
  const now = performance.now();
  // did the user do what the step asks? (the target may be gone by then, e.g. a dialog that closes)
  if (now - T.lastCheck > 120) {
    T.lastCheck = now;
    let ok = false; try { ok = st.kind === 'click' && st.done && st.done(); } catch (e) { /* not yet */ }
    if (ok && !T.advancing) { T.advancing = true; const idx = T.i; setTimeout(() => { if (T.active && T.i === idx) advance(); }, 450); }
  }
  if (T.advancing) return;
  const el = resolve(st), r = el && el.getBoundingClientRect();
  if (!r || (!r.width && !r.height)) {
    if (!T.missSince) T.missSince = now;
    else if (now - T.missSince > 1500 && T.retries < 3) { T.retries++; T.missSince = 0; go(T.i, true); }
    return;
  }
  T.missSince = 0;
  const key = [r.left, r.top, r.width, r.height, shield.offsetWidth, shield.offsetHeight, bubble.offsetHeight, mqSheet.matches].map(v => Math.round(+v)).join();
  if (key !== T.key) { T.key = key; paint(r, el, st); }
}

async function start(mode) {
  if (T.active || !api()) return;
  closeMenu(); hideOffer(); markSeen();
  build();
  const ids = mode === 'screen' ? SCREENS[screenOf()] : FULL;
  Object.assign(T, { active: true, busy: true, steps: ids.map(id => STEPS[id]), i: 0, quoteId: null, lineId: null, token: T.token + 1, advancing: false });
  root.hidden = false; ring.hidden = true; shield.style.clipPath = '';
  drawBubble(T.steps[0]);
  api().tour.begin(routeOf(T.steps[0]));
  await sleep(120);
  if (!T.raf) loop();
  go(0);
}
function finish(done) {
  if (!T.active) return;
  T.active = false; T.token++; cancelAnimationFrame(T.raf); T.raf = 0;
  root.hidden = true; shield.style.clipPath = ''; T.forceSheet = false; setSheet(false);
  api().tour.end();
  const t = $('#toast');
  t.innerHTML = `<span>${done ? 'Listo. Tus datos están como los dejaste.' : 'Saliste del tutorial. Tus datos no cambiaron.'}</span>`;
  t.hidden = false; setTimeout(() => { t.hidden = true; }, 3200);
  $('#tour-open').focus({ preventScroll: true });
}
const exit = () => finish(false);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (T.active) { e.preventDefault(); exit(); } else closeMenu();
});

/* ---------- header button, menu and first-visit offer ---------- */
const btn = $('#tour-open'), menu = $('#tour-menu');
function closeMenu() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
function openMenu() {
  const scr = screenOf(), n = SCREENS[scr].length;
  menu.innerHTML = `<button type="button" data-t="full"><b>Tutorial completo</b><small>${FULL.length} pasos con un ejemplo, unos 8 minutos</small></button>
    <button type="button" data-t="screen"><b>Solo esta pantalla</b><small>${SCREEN_NAME[scr]}, ${n} pasos</small></button>
    <p>Es práctica con datos de ejemplo. No cambia tus datos.</p>`;
  menu.hidden = false; btn.setAttribute('aria-expanded', 'true');
  hideOffer(); markSeen();
}
btn.addEventListener('click', e => { e.stopPropagation(); if (T.active) return; menu.hidden ? openMenu() : closeMenu(); });
menu.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) start(b.dataset.t); });
document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) closeMenu(); });

let offer = null;
function markSeen() { try { localStorage.setItem(FLAG, '1'); } catch (e) { /* no storage */ } }
function hideOffer() { if (offer) { offer.remove(); offer = null; } }
function showOffer() {
  let seen = false; try { seen = !!localStorage.getItem(FLAG); } catch (e) { /* no storage */ }
  if (seen || T.active) return;
  offer = document.createElement('aside'); offer.className = 'tour-offer no-print'; offer.setAttribute('role', 'dialog'); offer.setAttribute('aria-label', 'Tutorial');
  offer.innerHTML = `<h3>¿Primera vez aquí?</h3><p>Te muestro cómo armar una cotización con un ejemplo. Son ${FULL.length} pasos cortos y no cambia tus datos.</p>
    <div class="tour-offer__btns"><button type="button" class="btn walnut sm" data-o="go">Empezar el tutorial</button><button type="button" class="ghost sm" data-o="no">Ahora no</button></div>`;
  offer.addEventListener('click', e => { const b = e.target.closest('[data-o]'); if (!b) return; if (b.dataset.o === 'go') start('full'); else { markSeen(); hideOffer(); } });
  document.body.appendChild(offer);
}
const init = () => setTimeout(showOffer, 900);
if (api()) init(); else document.addEventListener('afd-ready', init, { once: true });
})();

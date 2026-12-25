/* AFD Studio · Cotizador. One state object, saved in this browser, rendered by view. */
{
const KEY = 'afd-cotizador-visual-v1';
const SEED = window.AFD_SEED;
const STATUS = ['Borrador', 'Enviada', 'Aprobada', 'Rechazada'];
const DOCS = ['Factura', 'Boleta', 'RHE', 'Sin comprobante'];
const CONF = ['Estimado', 'Cotizado', 'Publicado'];
const view = document.getElementById('view');
const dlg = document.getElementById('dlg');
let S, hist = [], pendingSnap = null, saveT = null, openLine = null, listFilter = { q: '', st: '', k: '' }, catFilter = { q: '', c: '' }, tplSel = null, ctlSel = null;

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const r2 = v => Math.round((+v || 0) * 100) / 100;
const PEN = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
const money = v => PEN.format(r2(v)).replace(/ /g, ' ');
const n2 = v => (v == null || v === '' ? '' : String(r2(v)));
const pct = v => (Math.round((+v || 0) * 1000) / 10).toString() + '%';
const pIn = v => (v == null ? '' : String(Math.round(v * 1000) / 10));
const parseNum = s => { const t = String(s ?? '').replace(/[^0-9.,-]/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.'); return t === '' || t === '-' ? null : +t; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const longDate = iso => { const [y, m, d] = String(iso || today()).split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${y}`; };
const clone = o => JSON.parse(JSON.stringify(o));
const icon = { chev: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dots: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m15 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' };

/* ---------- state ---------- */
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) { S = JSON.parse(raw); migrate(); return; } } catch (e) { /* no storage */ }
  reset();
}
function reset() {
  S = clone(SEED); migrate();
  S.quotes = [...designSamples(), sampleQuote(), ...moreSamples()];
  S.gastos.forEach(g => { g.quote = 'ejemplo'; });
}
/* Modelo 2 (observaciones de Alexia, 2026-12-24): sin gamas, y el diseño vive en su propio presupuesto.
   Convierte datos o respaldos anteriores sin mover ningún total. */
function migrate() {
  if (S.model >= 2) return;
  const bake = l => (l.code && P(l.code) && l.tier && l.tier !== 'Estándar' ? pcost(P(l.code), tierIdx(l.tier)).cost : null);
  S.templates.forEach(t => t.lines.forEach(l => { const c = bake(l); if (c != null) l.cost = c; delete l.tier; }));
  S.payments.forEach(p => { if (/solo dise/i.test(p.name)) p.kind = 'diseno'; });
  if (!S.payments.some(p => p.kind === 'diseno')) S.payments.push({ id: 'pgd0', name: 'Solo diseño', kind: 'diseno', first: 0.5, splits: [0.5, 0.5], text: '50% para iniciar el diseño. 50% a la entrega de renders y planos finales.' });
  if (!S.payments.some(p => p.id === 'pgd1')) S.payments.push({ id: 'pgd1', name: 'Diseño al 100%', kind: 'diseno', first: 1, splits: [1, 0], text: '100% al aprobar el presupuesto de diseño.' });
  const extra = [];
  for (const q of S.quotes) {
    const fee = q.fee != null ? +q.fee : +(S.packages.find(p => p.id === q.pkg) || S.packages[0] || {}).fee || 0;
    const empty = !q.groups.some(g => g.lines.length);
    q.groups.forEach(g => g.lines.forEach(l => { const c = l.costOv == null ? bake(l) : null; if (c != null) l.costOv = c; delete l.tier; }));
    if (fee > 0 && !q.kind) {
      const room = { id: uid(), name: 'Diseño y proyecto', note: '', price: fee, inc: 'Sí' };
      if (empty) { q.kind = 'diseno'; q.rooms = [room]; q.groups = []; q.paid = false; q.pay = dPay().id; q.paySplit = null; }
      else {
        const d = { id: uid(), kind: 'diseno', num: q.num + '-D', date: q.date, status: q.status, project: q.project, client: q.client, attn: q.attn, place: q.place, pkg: q.pkg, igvShare: q.igvShare, margin: null, pay: dPay().id, texts: null, notes: [...(dText()?.items || [])], groups: [], rooms: [room], paid: false };
        extra.push(d); q.designId = d.id;
      }
    }
    q.kind ||= 'obra'; delete q.fee; if (q.kind === 'obra') delete q.pkg;
    if (q.accepted) { q.accepted.applied = true; delete q.accepted.tier; }
  }
  S.quotes.push(...extra); S.model = 2;
}
const isD = q => q.kind === 'diseno';
const dPay = () => S.payments.find(p => p.kind === 'diseno') || S.payments[0];
const dText = () => S.texts.find(t => /dise/i.test(t.name)) || S.texts[0];
const designOf = q => S.quotes.find(x => isD(x) && x.id === q.designId);
const obraOf = d => S.quotes.find(x => !isD(x) && x.designId === d.id);
function writeNow() {
  const el = document.getElementById('saved');
  savePending = false;
  try { localStorage.setItem(KEY, JSON.stringify(S)); el.textContent = 'Guardado'; el.classList.remove('is-error'); }
  catch (e) { el.textContent = 'Sin guardar'; el.classList.add('is-error'); }
  el.classList.remove('is-dirty');
}
function save() {
  const el = document.getElementById('saved');
  if (tourSnap) { el.textContent = 'Práctica'; return; } // tutorial: nothing is written
  el.textContent = 'Guardando…'; el.classList.add('is-dirty');
  clearTimeout(saveT); savePending = true;
  saveT = setTimeout(writeNow, 250);
}

/* ---------- tutorial hooks: practice mode keeps real data untouched ---------- */
let tourSnap = null, savePending = false;
const openDlg = () => (tourSnap ? dlg.show() : dlg.showModal());
function tourBegin(hash) {
  if (tourSnap) return;
  if (savePending) { clearTimeout(saveT); writeNow(); }
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) { /* no storage */ }
  tourSnap = { raw, mem: JSON.stringify(S), hist, flt: [listFilter, catFilter, tplSel, ctlSel], hash: location.hash };
  if (dlg.open) dlg.close();
  hist = []; document.getElementById('undo').disabled = true;
  reset(); listFilter = { q: '', st: '', k: '' }; catFilter = { q: '', c: '' }; tplSel = null; ctlSel = null; openLine = null;
  document.body.classList.add('is-tour');
  document.getElementById('saved').textContent = 'Práctica';
  if (location.hash === hash || (!location.hash && hash === '#cotizaciones')) render(); else location.hash = hash;
}
function tourEnd() {
  if (!tourSnap) return;
  const t = tourSnap; tourSnap = null;
  if (dlg.open) dlg.close();
  clearTimeout(saveT); savePending = false;
  try { if (t.raw === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, t.raw); } catch (e) { /* no storage */ }
  S = JSON.parse(t.mem); hist = t.hist; [listFilter, catFilter, tplSel, ctlSel] = t.flt; openLine = null;
  document.body.classList.remove('is-tour');
  const el = document.getElementById('saved'); el.textContent = 'Guardado'; el.classList.remove('is-dirty');
  document.getElementById('undo').disabled = !hist.length;
  document.getElementById('toast').hidden = true;
  const h = t.hash || '#cotizaciones';
  if (location.hash === h || (!location.hash && h === '#cotizaciones')) render(); else location.hash = h;
}
function tourDrop(id) { const i = S.quotes.findIndex(q => q.id === id); if (i >= 0) { S.quotes.splice(i, 1); S.cfg.nextNum--; } }
function snap() { hist.push(JSON.stringify(S)); if (hist.length > 80) hist.shift(); document.getElementById('undo').disabled = false; }
function undo() {
  if (!hist.length) return;
  S = JSON.parse(hist.pop()); save(); render();
  document.getElementById('undo').disabled = !hist.length;
  toast('Cambio deshecho');
}
let toastT;
function toast(msg, action) {
  const t = document.getElementById('toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button">${esc(action.label)}</button>` : '');
  t.hidden = false;
  if (action) t.querySelector('button').onclick = () => { t.hidden = true; action.fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, action ? 6000 : 2600);
}

/* ---------- lookups ---------- */
const P = code => S.partidas.find(p => p.code === code);
const INS = code => S.insumos.find(i => i.code === code);
const CEN = code => S.centers.find(c => c.code === code);
const Q = id => S.quotes.find(q => q.id === id);
const tierIdx = name => { const i = S.tiers.findIndex(t => t.name === name); return i < 0 ? 1 : i; };
const pkgOf = q => S.packages.find(p => p.id === q.pkg) || S.packages[0];
const paysFor = q => S.payments.filter(p => (p.kind === 'diseno') === isD(q));
const payOf = q => S.payments.find(p => p.id === q.pay) || paysFor(q)[0] || S.payments[0];

/* ---------- payment plans: split in percent (steps of 10), base + IGV + total per payment ---------- */
const sumTo1 = a => Math.abs(a.reduce((s, x) => s + (+x || 0), 0) - 1) < 0.006;
function planSplits(pay) {
  if (pay && Array.isArray(pay.splits) && pay.splits.length >= 2 && sumTo1(pay.splits)) return pay.splits.map(Number);
  const first = pay ? Math.max(0, Math.min(1, +pay.first || 0)) : 1;
  const m = pay ? String(pay.name || '').match(/\d+(?:[.,]\d+)?(?=\s*%)/g) : null;
  if (m && m.length >= 2) { const a = m.map(x => +x.replace(',', '.') / 100); if (sumTo1(a) && Math.abs(a[0] - first) < 0.006) return a; }
  return [first, Math.round((1 - first) * 10000) / 10000];
}
function splitsOf(q) {
  const base = planSplits(payOf(q)), s = q.paySplit;
  return Array.isArray(s) && s.length === base.length && sumTo1(s) ? s.map(Number) : base;
}
const labelsOf = n => Array.from({ length: n }, (_, i) => (i === 0 ? 'Adelanto' : i === n - 1 ? 'Saldo' : `Pago ${i + 1}`));
function payRows(sub, igv, splits) {
  let cum = 0, pb = 0, pi = 0;
  return splits.map((p, i) => {
    cum += Math.round(p * 10000);
    const f = i === splits.length - 1 ? 1 : cum / 10000;
    const cb = r2(sub * f), ci = r2(igv * f);
    const row = { pct: p, base: r2(cb - pb), igv: r2(ci - pi) };
    row.total = r2(row.base + row.igv); pb = cb; pi = ci;
    return row;
  });
}
const pctNum = v => Math.round((+v || 0) * 100);
/* keeps the wording in step with the split: "80% de adelanto..." becomes "70% de adelanto..." */
function retext(text, oldS, newS) {
  const s = String(text ?? ''), re = /(\d+(?:[.,]\d+)?)(\s*%)/g, found = [...s.matchAll(re)];
  const k = Math.min(found.length, oldS.length, newS.length);
  if (!k) return s;
  for (let i = 0; i < k; i++) if (Math.abs(+found[i][1].replace(',', '.') - pctNum(oldS[i])) > 0.01) return s;
  let i = 0;
  return s.replace(re, (all, n, sign) => (i < k ? pctNum(newS[i++]) + sign : all));
}
const payText = (pay, splits) => retext(pay.text, planSplits(pay), splits);
const autoName = n => /^\s*\d+(?:[.,]\d+)?%(\s*\/\s*\d+(?:[.,]\d+)?%)*\s*$/.test(n || '');

/* ---------- money logic ---------- */
function pcost(p, ti) {
  const rows = S.apu[p.code] || [];
  let mat = 0, lab = 0;
  for (const r of rows) { const i = INS(r.ins); if (!i) continue; const v = (+r.q || 0) * (+i.cost || 0); if (i.type === 'Material') mat += v; else lab += v; }
  const ratio = mat > 0 && p.mat[1] > 0 ? mat / p.mat[1] : 1;
  const labor = lab > 0 ? lab : (+p.labor || 0);
  const m = (+p.mat[ti] || 0) * ratio;
  return { cost: r2(m + labor), mat: r2(m), lab: r2(labor), apu: rows.length > 0, ratio };
}
function marginFor(q, l, center) {
  const c = CEN(center);
  if (l && l.margin != null) return [l.margin, 'solo en esta partida'];
  if (q.margin != null) return [q.margin, 'de toda la cotización'];
  if (c && c.margin != null) return [c.margin, 'del centro ' + c.name];
  return [S.cfg.margin, 'por defecto'];
}
function priceOf(cost, m, lp) {
  const raw = cost * (1 + S.cfg.gg) * (1 + S.cfg.imp) * (1 + m) * (1 + lp);
  const rnd = +S.cfg.round || 0;
  return rnd > 0 ? Math.ceil(raw / rnd - 1e-9) * rnd : r2(raw);
}
function lcalc(q, l) {
  const p = l.code ? P(l.code) : null;
  const base = p ? pcost(p, 1) : { cost: +l.cost || 0, mat: 0, lab: 0, apu: false };
  const unitCost = l.costOv != null ? +l.costOv : base.cost;
  const center = l.center || (p && p.center) || '';
  const [m, msrc] = marginFor(q, l, center);
  const lv = S.levels.find(x => x.name === (l.level || 'Normal'));
  const lp = lv ? +lv.pct : 0;
  const auto = priceOf(unitCost, m, lp);
  const pu = l.price != null ? +l.price : auto;
  const qty = +l.qty || 0;
  const total = r2(pu * qty);
  const share = l.igv != null ? +l.igv : +q.igvShare;
  return { p, base, unitCost, center, m, msrc, lp, lv, auto, pu, qty, total, share, igv: r2(total * share * S.cfg.igv), cost: r2(unitCost * qty) };
}
/* un ambiente del presupuesto de diseño: honorario propio, o el del paquete si está vacío */
function rcalc(q, r) { const auto = +pkgOf(q).fee || 0, total = r2(r.price != null ? +r.price : auto); return { auto, total, share: +q.igvShare, igv: r2(total * q.igvShare * S.cfg.igv) }; }
function qcalc(q) {
  const out = { sub: 0, igv: 0, opc: 0, cost: 0, centers: {}, lines: {}, groups: {} };
  const addC = (code, cost, sale) => { const o = out.centers[code || '—'] ||= { cost: 0, sale: 0 }; o.cost += cost; o.sale += sale; };
  if (isD(q)) for (const r of q.rooms) {
    const c = rcalc(q, r), inc = r.inc || 'Sí'; out.lines[r.id] = c;
    if (inc === 'Sí') { out.sub += c.total; out.igv += c.igv; addC('CC-DIS', 0, c.total); } else if (inc === 'Opcional') out.opc += c.total;
  }
  for (const g of q.groups) {
    let gs = 0;
    for (const l of g.lines) {
      const c = lcalc(q, l); out.lines[l.id] = c;
      const inc = l.inc || 'Sí';
      if (inc === 'Sí') { out.sub += c.total; out.igv += c.igv; out.cost += c.cost; gs += c.total; addC(c.center, c.cost, c.total); }
      else if (inc === 'Opcional') out.opc += c.total;
    }
    out.groups[g.id] = r2(gs);
  }
  out.sub = r2(out.sub); out.igv = r2(out.igv); out.cost = r2(out.cost); out.opc = r2(out.opc);
  out.total = r2(out.sub + out.igv);
  out.share = out.sub > 0 && S.cfg.igv > 0 ? out.igv / (out.sub * S.cfg.igv) : q.igvShare;
  out.profit = r2(out.sub - out.cost);
  out.mreal = out.sub > 0 ? out.profit / out.sub : 0;
  out.pays = payRows(out.sub, out.igv, splitsOf(q));
  out.first = out.pays[0].total; out.rest = r2(out.total - out.first);
  out.igvDiff = q.groups.reduce((n, g) => n + g.lines.filter(l => l.igv != null && (l.inc || 'Sí') !== 'No' && +l.igv !== +q.igvShare).length, 0);
  return out;
}
const igvLabel = (c) => {
  const s = Math.round(c.share * 100);
  if (c.igv === 0) return 'IGV';
  return s >= 100 ? `IGV ${pct(S.cfg.igv)}` : `IGV ${pct(S.cfg.igv)} sobre el ${s}% del subtotal`;
};

/* ---------- quotes: create ---------- */
function blankQuote() {
  const n = S.cfg.nextNum++;
  const tx = S.texts[0];
  return { id: uid(), num: `${String(n).padStart(4, '0')}-${new Date().getFullYear()}`, date: today(), status: 'Borrador', project: '', client: '', attn: '', place: '',
    kind: 'obra', designId: null, igvShare: 1, margin: null, pay: S.payments.find(p => p.kind !== 'diseno').id,
    texts: tx ? tx.id : null, notes: tx ? [...tx.items] : [], groups: [] };
}
function blankDesign(names = []) {
  const q = blankQuote(), tx = dText();
  delete q.designId;
  return Object.assign(q, { kind: 'diseno', pkg: (S.packages.find(p => +p.fee > 0) || S.packages[0]).id, pay: dPay().id, texts: tx ? tx.id : null, notes: tx ? [...tx.items] : [], rooms: names.map(n => roomOf(n)), paid: false });
}
const roomOf = (name, o = {}) => ({ id: uid(), name, note: '', price: null, inc: 'Sí', ...o });
/* pasa los ambientes del diseño al presupuesto de obra; si ya existe, suma solo los que faltan */
function roomsToObra(d, q) {
  let n = 0;
  q.designId = d.id; ['project', 'client', 'attn', 'place'].forEach(k => { if (!q[k]) q[k] = d[k]; });
  for (const r of d.rooms) if ((r.inc || 'Sí') === 'Sí' && !q.groups.some(g => g.rid === r.id || g.name.trim().toLowerCase() === r.name.trim().toLowerCase())) { q.groups.push({ id: uid(), rid: r.id, name: r.name, lines: [] }); n++; }
  return n;
}
function addTemplate(q, tpl) {
  for (const t of tpl.lines) {
    let g = q.groups.find(x => x.name.trim().toLowerCase() === t.room.trim().toLowerCase());
    if (!g) { g = { id: uid(), name: t.room, lines: [] }; q.groups.push(g); }
    g.lines.push(lineFrom(t.code, { qty: t.qty, level: t.level || 'Normal', costOv: t.cost ?? null }));
  }
}
function lineFrom(code, o = {}) {
  const p = code ? P(code) : null;
  return Object.assign({ id: uid(), code: code || null, desc: p ? p.desc : '', note: '', unit: p ? p.unit : 'glb', qty: 1, level: 'Normal', inc: 'Sí',
    margin: null, igv: null, price: null, costOv: null, cost: 0, center: null }, o);
}
function sampleQuote() {
  const q = { id: 'ejemplo', num: '0043-2026', date: '2026-12-13', status: 'Enviada', project: 'Baño de visitas (ejemplo)', client: 'Cliente de ejemplo', attn: 'María Ejemplo', place: 'Miraflores, Lima',
    kind: 'obra', designId: 'diseno', igvShare: 0.5, margin: null,
    pay: (S.payments.find(p => p.name === '50% / 30% / 20%') || S.payments[0]).id, texts: S.texts[0].id, notes: [...S.texts[0].items], groups: [] };
  addTemplate(q, S.templates.find(t => t.name === 'Baño de visitas'));
  const notes = ['Retiro de enchape y tabique existente', 'Azul marino en muros y cielo', 'Puerta en el mismo azul', '', 'Cammeo, faldón de 15 cm',
    'Lavatorio de sobreponer, grifería negra', 'Grifería y accesorios negros', '', 'Cornisa retroiluminada', 'Braquete de pared'];
  const ls = q.groups[0].lines;
  notes.forEach((n, i) => { if (ls[i]) ls[i].note = n; });
  ls[6].igv = 1;
  ls.push(lineFrom('MA-05', { note: 'Repisa de nogal sobre el inodoro', qty: 1, inc: 'Opcional' }));
  return q;
}

function designSamples() {
  const mk = (o, rooms) => { const q = Object.assign(blankDesign(), o); S.cfg.nextNum--; q.rooms = rooms.map(([n, note, x]) => roomOf(n, { note, ...x })); return q; };
  return [mk({ id: 'diseno', num: '0042-2026', date: '2026-12-05', project: 'Baño de visitas (ejemplo)', client: 'Cliente de ejemplo', attn: 'María Ejemplo', place: 'Miraflores, Lima', status: 'Aprobada', paid: true }, [['Baño de visitas', 'Renders, planos y lista de materiales']]),
    mk({ id: 'diseno2', num: '0041-2026', date: '2026-12-20', project: 'Departamento completo (ejemplo)', client: 'Cliente de ejemplo', attn: 'Rosa Ejemplo', place: 'Lima', status: 'Enviada' }, [['Cocina', 'Con isla y comedor de diario'], ['Sala comedor', 'Con mueble de TV'], ['Dormitorio principal', 'Con walking closet'], ['Terraza', '', { inc: 'Opcional' }]])];
}

function moreSamples() {
  const mk = (num, date, project, tpl, attn, status) => { const q = Object.assign(blankQuote(), { num, date, project, client: 'Cliente de ejemplo', attn, place: 'Lima', status }); addTemplate(q, S.templates.find(t => t.name === tpl)); return q; };
  return [mk('0044-2026', '2026-12-16', 'Cocina con isla (ejemplo)', 'Cocina', 'Diego Ejemplo', 'Borrador'), mk('0045-2026', '2026-12-18', 'Sala comedor (ejemplo)', 'Sala comedor', 'Lucía Ejemplo', 'Borrador')];
}

/* ---------- routing ---------- */
function route() {
  const h = (location.hash || '#cotizaciones').slice(1);
  const tab = h.startsWith('q-') || h.startsWith('doc-') || h.startsWith('visual-') || h.startsWith('ok-') ? 'cotizaciones' : (['insumos', 'centros'].includes(h) ? 'catalogo' : h);
  $$('.tabs a').forEach(a => { if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  return h;
}
function render() {
  const a = document.activeElement, aid = a && a.id, sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const y = window.scrollY;
  const h = route();
  document.title = 'Cotizador · AFD Studio';
  if (h.startsWith('q-')) { const q = Q(h.slice(2)); q ? renderQuote(q) : (location.hash = '#cotizaciones'); }
  else if (h.startsWith('doc-')) { const q = Q(h.slice(4)); q ? renderDoc(q) : (location.hash = '#cotizaciones'); }
  else if (h.startsWith('visual-')) { const q = Q(h.slice(7)); q ? AFD_VIS.studio(q) : (location.hash = '#cotizaciones'); }
  else if (h.startsWith('ok-')) AFD_VIS.receive(h.slice(3));
  else if (h === 'catalogo' || h === 'insumos' || h === 'centros') renderCatalog(h);
  else if (h === 'plantillas') renderTemplates();
  else if (h === 'control') renderControl();
  else if (h === 'ajustes') renderSettings();
  else renderList();
  window.scrollTo(0, y);
  if (aid) { const b = document.getElementById(aid); if (b) { b.focus({ preventScroll: true }); if (sel && 'setSelectionRange' in b) try { b.setSelectionRange(sel[0], sel[1]); } catch (e) { } } }
}
let lastHash = location.hash;
window.addEventListener('hashchange', () => { const fresh = location.hash !== lastHash; lastHash = location.hash; openLine = null; render(); if (fresh) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); } });

/* ---------- view: list ---------- */
function renderList() {
  const f = listFilter;
  const rows = S.quotes.filter(q => (!f.st || q.status === f.st) && (!f.k || (q.kind || 'obra') === f.k) && (!f.q || [q.num, q.project, q.client].join(' ').toLowerCase().includes(f.q.toLowerCase())))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.num.localeCompare(a.num));
  const tot = rows.reduce((s, q) => s + qcalc(q).total, 0);
  view.innerHTML = `
  <div class="head"><div><h1>Cotizaciones</h1><p>Primero el presupuesto de diseño, después el de obra. El precio se recalcula solo.</p></div>
    <div class="head__actions"><button class="btn walnut" data-act="new-quote">Nueva cotización</button></div></div>
  ${S.quotes.length ? '' : `<div class="card empty"><h3>Todavía no tienes cotizaciones</h3><p>Crea la primera a partir de una plantilla. Toma menos de un minuto.</p><button class="btn walnut" data-act="new-quote">Nueva cotización</button></div>`}
  <div class="toolbar" ${S.quotes.length ? '' : 'hidden'}>
    <input class="in" id="lq" type="search" placeholder="Buscar por número, proyecto o cliente" value="${esc(f.q)}" data-act="list-q" aria-label="Buscar">
    <div class="seg" role="group" aria-label="Tipo">${[['', 'Todo'], ['diseno', 'Diseño'], ['obra', 'Obra']].map(([k, n]) => `<button type="button" data-act="list-k" data-v="${k}" aria-pressed="${(f.k || '') === k}">${n}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Estado">${['', ...STATUS].map(s => `<button type="button" data-act="list-st" data-v="${s}" aria-pressed="${f.st === s}">${s || 'Todas'}</button>`).join('')}</div>
    <span class="muted" style="margin-left:auto;font-size:13px">${rows.length} ${rows.length === 1 ? 'presupuesto' : 'presupuestos'} · ${money(tot)}</span>
  </div>
  <div class="qlist">${rows.map(q => { const c = qcalc(q); return `
    <a class="qrow qcard ${isD(q) ? 'is-dis' : ''}" href="#q-${q.id}">
      <div class="qcard__pic">${AFD_VIS.thumb(q)}</div>
      <div class="qcard__top"><span class="num">${esc(q.num)} · ${isD(q) ? 'Diseño' : 'Obra'}</span><span class="chip s-${q.status.toLowerCase()}">${esc(q.status)}</span></div>
      <div class="qrow__proj">${esc(q.project || 'Sin nombre de proyecto')}</div>
      <div class="qrow__client">${esc(q.attn || q.client || 'Sin cliente')}. ${esc(longDate(q.date))}</div>
      <div class="qcard__foot"><b class="qrow__total money">${money(c.total)}</b>${AFD_VIS.steps(q)}</div>
    </a>`; }).join('') || (S.quotes.length ? `<div class="empty card">Ninguna cotización coincide. Prueba otra palabra o elige Todas.</div>` : '')}</div>`;
}

/* ---------- view: quote editor ---------- */
function renderQuote(q) {
  const c = qcalc(q), pk = pkgOf(q), D = isD(q), ds = D ? null : designOf(q);
  const custom = ![1, 0.5, 0].includes(+q.igvShare);
  let gi = 0;
  view.innerHTML = `
  <a class="back" href="#cotizaciones">${icon.back} Cotizaciones</a>
  <div class="qed">
    <div>
      <section class="card">
        <div class="qhead">
          <div>
            <div class="qhead__num"><h1>${D ? 'Diseño' : 'Obra'}</h1><input class="in num" id="q-num" value="${esc(q.num)}" data-q="num" aria-label="Número"></div>
            <div class="seg" role="group" aria-label="Estado" style="margin-top:12px">${STATUS.map(s => `<button type="button" data-act="q-status" data-v="${s}" aria-pressed="${q.status === s}">${s}</button>`).join('')}</div>
          </div>
          <label class="f" style="width:180px">Fecha<input class="in" type="date" id="q-date" value="${esc(q.date)}" data-q="date"></label>
        </div>
        <div class="grid g2" style="margin-top:20px">
          <label class="f">Proyecto<input class="in" id="q-project" value="${esc(q.project)}" data-q="project" placeholder="Ej. Departamento Miraflores · Cocina"></label>
          <label class="f">Cliente<input class="in" id="q-client" value="${esc(q.client)}" data-q="client" placeholder="Nombre del cliente"></label>
          <label class="f">Persona de contacto<input class="in" id="q-attn" value="${esc(q.attn)}" data-q="attn" placeholder="A quién va dirigida"></label>
          <label class="f">Lugar de la obra<input class="in" id="q-place" value="${esc(q.place)}" data-q="place" placeholder="Distrito, Lima"></label>
        </div>
        <div class="cond" id="q-cond">
          ${D ? `<div class="cond__row cond__row--start"><span>Paquete de diseño</span><div>
            <div class="seg" role="group" aria-label="Paquete">${S.packages.map(p => `<button type="button" data-act="q-pkg" data-v="${p.id}" aria-pressed="${q.pkg === p.id}">${esc(p.name)}</button>`).join('')}</div>
            <div class="hint" style="margin-top:6px">${esc(pk.desc)} Honorario inicial por ambiente: ${money(pk.fee)}.</div></div></div>`
          : `<div class="cond__row cond__row--start"><span>Presupuesto de diseño</span><div>
            <select class="in" style="max-width:420px" id="q-design" data-q="designId" aria-label="Presupuesto de diseño">${[['', 'Sin diseño enlazado'], ...S.quotes.filter(isD).map(x => [x.id, `${x.num} · ${x.project || 'Sin nombre'}`])].map(([id, n]) => `<option value="${id}" ${(q.designId || '') === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
            <div class="hint" style="margin-top:6px">${ds ? `${ds.paid ? 'Diseño cancelado al 100%.' : 'Diseño pendiente de pago.'} <a class="link" style="font-size:inherit" href="#q-${ds.id}">Abrir</a>` : 'El diseño se cobra antes y aparte. No entra en este total ni en estos pagos.'}</div></div></div>`}
          <div class="cond__row cond__row--start"><span>IGV de todo ${D ? 'el diseño' : 'el presupuesto'}</span><div id="q-igvrow"><div class="seg" role="group" aria-label="IGV de todo el presupuesto">
            ${[[1, 'Todo con IGV'], [0.5, 'La mitad'], [0, 'Sin IGV']].map(([v, n]) => `<button type="button" data-act="q-igv" data-v="${v}" aria-pressed="${!custom && +q.igvShare === v}">${n}</button>`).join('')}
            <input class="seg__in num" id="q-igvc" inputmode="decimal" value="${custom ? pIn(q.igvShare) : ''}" placeholder="Otro %" data-q="igvShare" data-t="pct" aria-label="Otro porcentaje con IGV">
          </div><div class="hint" style="margin-top:6px">${D ? `Vale para todos los ambientes (IGV ${pct(S.cfg.igv)}).` : `Vale para todas las partidas (IGV ${pct(S.cfg.igv)}). Cada partida tiene su propio control para cambiarla sola.`}</div></div></div>
          ${D ? '' : `<div class="cond__row cond__row--start"><span>Tu ganancia</span><div>
            <div style="display:flex;gap:8px;align-items:center"><input class="in r num" style="width:110px" id="q-margin" inputmode="decimal" value="${pIn(q.margin)}" data-q="margin" data-t="pct" placeholder="${pIn(S.cfg.margin)}" aria-label="Ganancia de todo el presupuesto, en porcentaje"> %</div>
            <div class="hint" style="margin-top:6px">Sobre lo que pagas al proveedor, en todas las partidas. Vacío usa la de cada centro de costo. El precio suma además ${pct(S.cfg.gg)} de gastos generales${+S.cfg.round ? ` y se redondea a S/ ${S.cfg.round}` : ''} (se cambia en Ajustes). Tu cliente nunca ve estos porcentajes.</div></div></div>`}
          <div class="cond__row cond__row--start"><span>Forma de pago</span><div id="q-payrow" class="payrow">
            <select class="in" id="q-pay" data-q="pay" aria-label="Forma de pago">${paysFor(q).map(p => `<option value="${p.id}" ${payOf(q).id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
            <div class="payrow__split"><div class="payrow__cap"><b>Reparto de los pagos</b><span class="hint">Arrastra la perilla, de 10 en 10.</span><button type="button" class="link" data-act="q-split-reset" id="q-split-reset" ${q.paySplit ? '' : 'hidden'}>Volver al de la forma de pago</button></div>
              ${splitHtml('q', splitsOf(q).map(pctNum))}</div>
            <div id="q-paytbl">${payTblHtml(c)}</div>
            <p class="hint" id="q-paytext" style="margin:0">${esc(payText(payOf(q), splitsOf(q)))}</p>
          </div></div>
          ${D ? `<div class="cond__row cond__row--start" id="q-paid"><span>Pago del diseño</span><div>
            <div class="seg" role="group" aria-label="Pago del diseño">${[['', 'Pendiente'], ['1', 'Cancelado al 100%']].map(([v, n]) => `<button type="button" data-act="q-paid" data-v="${v}" aria-pressed="${!!q.paid === !!v}">${n}</button>`).join('')}</div>
            <div class="hint" style="margin-top:6px">La obra empieza cuando el diseño está cancelado al 100%.</div></div></div>` : ''}
        </div>
      </section>

      ${D ? roomsHtml(q, c) : ''}

      ${q.groups.map(g => { gi++; return groupHtml(q, g, gi, c); }).join('')}

      <div style="display:${D ? 'none' : 'flex'};gap:10px;flex-wrap:wrap;margin-top:18px">
        <button class="ghost" data-act="add-group">Agregar ambiente</button>
        <button class="ghost" data-act="load-tpl">Cargar plantilla</button>
      </div>

      <section class="card" id="q-consid" style="margin-top:18px">
        <h3>Consideraciones</h3>
        <p class="hint" style="margin:6px 0 14px">Notas que se imprimen al final de la cotización. Una por línea.</p>
        <div class="grid">
          <label class="f">Empezar con los textos de<select class="in" id="q-texts" data-act="q-texts">${S.texts.map(t => `<option value="${t.id}" ${q.texts === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
          <textarea class="in" id="q-notes" data-q="notes" data-t="lines" rows="${Math.max(4, q.notes.length + 1)}" aria-label="Consideraciones, una por línea">${esc(q.notes.join('\n'))}</textarea>
        </div>
      </section>
    </div>
    <aside class="qed__aside" id="aside">${asideHtml(q, c)}</aside>
  </div>
  <div class="mbar no-print" id="mbar">${mbarHtml(q, c)}</div>`;
}
const ROOMS = ['Cocina', 'Baño', 'Sala comedor', 'Dormitorio', 'Closet', 'Terraza', 'Bar', 'Estudio'];
function roomsHtml(q, c) {
  return `<section class="group" id="q-rooms"><div class="group__head"><span class="group__name" style="cursor:default">Ambientes</span><span class="group__sum money" id="rooms-sum">${money(c.sub)}</span></div>
    ${q.rooms.map(r => { const x = c.lines[r.id], inc = r.inc || 'Sí'; return `<div class="room ${inc === 'Opcional' ? 'is-opc' : ''} ${inc === 'No' ? 'is-no' : ''}" data-rid="${r.id}">
      <div class="room__pic">${AFD_VIS.mini(r.name)}</div>
      <div class="room__t"><input class="in" id="r-${r.id}-name" value="${esc(r.name)}" data-r="name" placeholder="Ambiente" aria-label="Ambiente"><input class="in note" id="r-${r.id}-note" value="${esc(r.note)}" data-r="note" placeholder="Qué incluye (opcional)" aria-label="Qué incluye"></div>
      <div class="room__inc"><span class="mlabel">Incluir</span><div class="inc" role="group" aria-label="Incluir en el total">${[['Sí', 'Sí'], ['Opcional', 'Opc.'], ['No', 'No']].map(([v, t]) => `<button type="button" data-act="r-inc" data-v="${v}" aria-pressed="${inc === v}">${t}</button>`).join('')}</div></div>
      <div class="room__p"><span class="mlabel">Honorario sin IGV</span><input class="in num r ${r.price == null ? 'is-auto' : ''}" id="r-${r.id}-price" inputmode="decimal" value="${n2(x.total)}" data-r="price" data-t="num" aria-label="Honorario de diseño"></div>
      <button class="more" data-act="r-del" aria-label="Quitar ${esc(r.name)}">✕</button></div>`; }).join('') || '<div class="group__empty">Agrega el primer ambiente que vas a diseñar.</div>'}
    <div class="group__foot">${ROOMS.map(n => `<button class="ghost sm" data-act="r-add" data-v="${n}">+ ${n}</button>`).join('')}<button class="ghost sm" data-act="r-add" data-v="">+ Otro</button></div></section>`;
}
function groupHtml(q, g, gi, c) {
  return `<section class="group" data-gid="${g.id}">
    <div class="group__head"><span class="group__idx">${gi}</span>
      <input class="group__name" id="g-${g.id}" value="${esc(g.name)}" data-g="${g.id}" aria-label="Nombre del ambiente">
      <span class="group__sum money" data-o="gs-${g.id}">${money(c.groups[g.id])}</span>
      <button class="more" data-act="group-menu" data-g="${g.id}" aria-label="Opciones del ambiente">${icon.dots}</button>
    </div>
    ${g.lines.map((l, i) => lineHtml(q, g, l, `${gi}.${i + 1}`, c.lines[l.id])).join('')}
    ${g.lines.length ? '' : `<div class="group__empty">Este ambiente aún no tiene partidas. Agrega la primera.</div>`}
    <div class="group__foot"><button class="${g.lines.length ? 'ghost' : 'btn walnut'} sm" data-act="add-line" data-g="${g.id}">+ Agregar partida</button><button class="ghost sm" data-act="add-free" data-g="${g.id}" title="Una línea que no está en el catálogo">+ Línea libre</button></div>
  </section>`;
}
/* ---------- payment split slider (one knob per cut, steps of 10) and the per-payment table ---------- */
const cumOf = pcts => { let c = 0; return pcts.slice(0, -1).map(p => (c += p)); };
function splitHtml(id, pcts) {
  const n = pcts.length, lb = labelsOf(n), cum = cumOf(pcts);
  let from = 0;
  return `<div class="split" data-split="${id}" data-p="${pcts.join(',')}">
    <div class="split__track" data-track>
      <div class="split__bar">${pcts.map((p, i) => { const f = from; from += p; return `<span class="split__fill k${i % 4}" data-fill="${i}" style="left:${f}%;width:${p}%"></span>`; }).join('')}</div>
      ${cum.map((c, i) => `<button type="button" class="split__knob" data-knob="${i}" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${c}" aria-valuetext="${lb[i]} ${pcts[i]}%, ${lb[i + 1]} ${pcts[i + 1]}%" aria-label="Repartir entre ${lb[i].toLowerCase()} y ${lb[i + 1].toLowerCase()}" style="left:${c}%"></button>`).join('')}
    </div>
    <div class="split__lbls">${pcts.map((p, i) => `<span class="split__lbl"><i class="k${i % 4}"></i>${lb[i]} <b data-pct="${i}">${p}%</b></span>`).join('')}</div>
  </div>`;
}
function splitPaint(sp, pcts) {
  const lb = labelsOf(pcts.length), cum = cumOf(pcts);
  sp.dataset.p = pcts.join(',');
  let from = 0;
  pcts.forEach((p, i) => { const f = $(`[data-fill="${i}"]`, sp); if (f) { f.style.left = from + '%'; f.style.width = p + '%'; } from += p; const t = $(`[data-pct="${i}"]`, sp); if (t) t.textContent = p + '%'; });
  cum.forEach((c, i) => { const k = $(`[data-knob="${i}"]`, sp); if (k) { k.style.left = c + '%'; k.setAttribute('aria-valuenow', c); k.setAttribute('aria-valuetext', `${lb[i]} ${pcts[i]}%, ${lb[i + 1]} ${pcts[i + 1]}%`); } });
}
function payTblHtml(c) {
  const lb = labelsOf(c.pays.length);
  return `<div class="paytbl" role="table" aria-label="Cuánto pagas en cada pago">
    <div class="paytbl__h" role="row"><span>Pago</span><span>Base</span><span>IGV</span><span>Total</span></div>
    ${c.pays.map((p, i) => `<div class="paytbl__r" role="row"><span class="n"><b>${lb[i]}</b> ${pctNum(p.pct)}%</span><span data-l="Base" class="money">${money(p.base)}</span><span data-l="IGV" class="money">${p.igv ? money(p.igv) : '–'}</span><span data-l="Total" class="money t">${money(p.total)}</span></div>`).join('')}
    <div class="paytbl__r sum" role="row"><span class="n"><b>Total</b></span><span data-l="Base" class="money">${money(c.sub)}</span><span data-l="IGV" class="money">${c.igv ? money(c.igv) : '–'}</span><span data-l="Total" class="money t">${money(c.total)}</span></div>
  </div>`;
}

/* IGV of one partida: "Como la cotización" (follows the whole quote), Sí (100%), No (0%) or its own %. */
const igvDiff = (q, l) => l.igv != null && Math.abs(+l.igv - +q.igvShare) > 1e-9;
function igvStrip(q, l, lc) {
  const v = l.igv == null ? null : +l.igv, own = v != null && v !== 0 && v !== 1;
  const btn = (val, t, on, tip) => `<button type="button" data-act="l-igv" data-v="${val}" aria-pressed="${on}" title="${tip}">${t}</button>`;
  return `<span class="igv__lbl">IGV</span>
    <div class="inc igv__seg" role="group" aria-label="IGV de esta partida">
      ${btn('', 'Como la cotización', v == null, 'Usa el IGV de toda la cotización')}${btn('1', 'Sí', v === 1, 'Esta partida paga IGV completo')}${btn('0', 'No', v === 0, 'Esta partida no paga IGV')}
      <input class="igv__in num" inputmode="decimal" value="${own ? pIn(v) : ''}" placeholder="%" data-l="igv" data-t="pct" aria-label="Qué porcentaje de esta partida paga IGV" title="Qué porcentaje de esta partida paga IGV">
    </div>
    <span class="igv__note">${igvNote(q, l, lc)}</span>`;
}
const igvNote = (q, l, lc) => (igvDiff(q, l)
  ? `<b>Distinto de la cotización (${Math.round(q.igvShare * 100)}%).</b> IGV ${money(lc.igv)}`
  : `${l.igv == null ? `Igual que la cotización (${Math.round(q.igvShare * 100)}%). ` : ''}IGV ${lc.igv ? money(lc.igv) : '–'}`);
function igvPaint(el, q, l, lc) {
  const v = l.igv == null ? null : +l.igv, own = v != null && v !== 0 && v !== 1;
  el.classList.toggle('is-diff', igvDiff(q, l));
  const on = { '': v == null, '1': v === 1, '0': v === 0 };
  $$('[data-act="l-igv"]', el).forEach(b => b.setAttribute('aria-pressed', String(on[b.dataset.v])));
  const inp = $('.igv__in', el); if (inp && inp !== document.activeElement) inp.value = own ? pIn(v) : '';
  $('.igv__note', el).innerHTML = igvNote(q, l, lc);
}
/* Ganancia de una partida: la de todo el presupuesto o la suya. Al cliente solo le llega el P. unitario ya calculado. */
const pcNote = (l, lc) => `Cliente: ${esc(money(lc.pu))} / ${esc(l.unit)}`;
const marNote = (q, l, lc) => (l.price != null ? `<b>Precio fijo al cliente.</b> <button type="button" class="link" style="min-height:0;padding:0;font-size:12.5px" data-act="l-auto">Volver a calcularlo con tu ganancia</button>`
  : `${l.margin != null ? `<b>${pct(lc.m)} solo en esta partida.</b>` : `${pct(lc.m)} ${esc(lc.msrc)}.`} Te quedan ${money(lc.total - lc.cost)}`);
const marStrip = (q, l, lc) => `<span class="igv__lbl">Ganancia</span>
    <div class="inc igv__seg" role="group" aria-label="Ganancia de esta partida"><button type="button" data-act="l-mar" aria-pressed="${l.margin == null}" title="Usa la ganancia de todo el presupuesto">Como la cotización</button>
      <input class="igv__in num" id="l-${l.id}-margin" inputmode="decimal" value="${pIn(l.margin)}" placeholder="%" data-l="margin" data-t="pct" aria-label="Qué porcentaje ganas en esta partida" title="Qué porcentaje ganas en esta partida"></div>
    <span class="igv__note">${marNote(q, l, lc)}</span>`;
function marPaint(el, q, l, lc) {
  el.classList.toggle('is-diff', l.margin != null || l.price != null);
  $('[data-act="l-mar"]', el).setAttribute('aria-pressed', String(l.margin == null));
  const i = $('.igv__in', el); if (i !== document.activeElement) i.value = pIn(l.margin);
  $('.igv__note', el).innerHTML = marNote(q, l, lc);
}
function lineHtml(q, g, l, idx, lc) {
  const inc = l.inc || 'Sí', p = lc.p, id = l.id, open = openLine === id;
  const cen = CEN(lc.center);
  return `<div class="line ${inc === 'Opcional' ? 'is-opc' : ''} ${inc === 'No' ? 'is-no' : ''}" data-lid="${id}">
    <div class="line__idx">${idx}</div>
    <div class="line__what">
      <div class="line__code">${p ? `<b>${esc(p.code)}</b><span>${esc(cen ? cen.name : '')}</span>` : `<b>Línea libre</b><span>${esc(cen ? cen.name : 'Sin centro')}</span>`}</div>
      <input class="in desc" id="l-${id}-desc" value="${esc(l.desc)}" data-l="desc" placeholder="${esc(p ? p.desc : 'Descripción')}" aria-label="Descripción">
    </div>
    <div class="line__note"><span class="mlabel">Detalle</span><input class="in note" id="l-${id}-note" value="${esc(l.note)}" data-l="note" placeholder="Detalle para el cliente (opcional)" aria-label="Detalle"></div>
    <div class="qty"><span class="mlabel">Cantidad</span><input class="in num" id="l-${id}-qty" inputmode="decimal" value="${n2(l.qty)}" data-l="qty" data-t="num" aria-label="Cantidad"><span>${esc(l.unit)}</span></div>
    <div class="pu"><span class="mlabel">P. unitario</span><input class="in num ${p && l.costOv == null ? 'is-auto' : ''}" id="l-${id}-pu" inputmode="decimal" value="${n2(lc.unitCost)}" data-l="${p ? 'costOv' : 'cost'}" data-t="num" aria-label="Precio unitario del proveedor, sin IGV ni ganancia" title="Lo que pagas al proveedor, sin IGV ni ganancia">
      <small>${p && l.costOv != null ? `<button class="link" style="min-height:0;padding:0;font-size:11.5px" data-act="l-cost">Volver a ${esc(money(lc.base.cost))}</button>` : 'Del proveedor'}</small></div>
    <div class="sel-lvl"><span class="mlabel">Dificultad</span><select class="in" id="l-${id}-level" data-l="level" aria-label="Dificultad">${S.levels.map(v => `<option value="${esc(v.name)}" ${(l.level || 'Normal') === v.name ? 'selected' : ''}>${esc(v.name)}${+v.pct ? ' +' + pct(v.pct) : ''}</option>`).join('')}</select></div>
    <div class="incw"><span class="mlabel">Incluir</span><div class="inc" role="group" aria-label="Incluir en el total">${[['Sí', 'Sí'], ['Opcional', 'Opc.'], ['No', 'No']].map(([v, t]) => `<button type="button" data-act="l-inc" data-v="${v}" aria-pressed="${inc === v}" title="${v === 'Opcional' ? 'Se muestra en rojo como adicional, no suma' : v === 'No' ? 'Oculta en la cotización del cliente' : 'Suma al total'}">${t}</button>`).join('')}</div></div>
    <div class="total money" data-o="lt-${id}">${money(lc.total)}<small data-o="pc-${id}">${pcNote(l, lc)}</small></div>
    <button class="more" data-act="l-more" aria-expanded="${open}" aria-label="Detalle de la línea">${icon.dots}</button>
    <div class="line__calc"><div class="line__igv line__mar ${l.margin != null || l.price != null ? 'is-diff' : ''}">${marStrip(q, l, lc)}</div>
      <div class="line__igv line__tax ${igvDiff(q, l) ? 'is-diff' : ''}">${igvStrip(q, l, lc)}</div></div>
    ${open ? lineDetail(q, g, l, lc) : ''}
  </div>`;
}
function lineDetail(q, g, l, lc) {
  const id = l.id, p = lc.p;
  return `<div class="ldet">
    <label class="f">Precio fijo al cliente<input class="in num r" id="l-${id}-price" inputmode="decimal" value="${n2(l.price)}" data-l="price" data-t="num" placeholder="${n2(lc.auto)} (calculado)"></label>
    <label class="f">Centro de costo<select class="in" id="l-${id}-center" data-l="center"><option value="">${p ? 'Del catálogo (' + esc((CEN(p.center) || {}).name || p.center) + ')' : 'Elegir'}</option>${S.centers.map(c => `<option value="${c.code}" ${l.center === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
    <label class="f">Unidad<input class="in" id="l-${id}-unit" value="${esc(l.unit)}" data-l="unit"></label>
    <div class="ldet__why">
      <span>Proveedor <b>${money(lc.unitCost)}</b>${p && l.costOv == null ? ` (material ${money(lc.base.mat)} + mano de obra ${money(lc.base.lab)}${lc.base.apu ? ', por APU' : ''})` : ''}</span>
      <span>Gastos generales <b>${pct(S.cfg.gg)}</b>${S.cfg.imp ? ` · imprevistos <b>${pct(S.cfg.imp)}</b>` : ''}</span>
      <span>Ganancia <b>${pct(lc.m)}</b> ${esc(lc.msrc)}</span>
      <span>Dificultad <b>${pct(lc.lp)}</b></span>
      <span>P. unitario al cliente <b>${money(lc.auto)}</b>${+S.cfg.round ? ` (redondeado a S/ ${S.cfg.round})` : ''}</span>
      <span>Total menos proveedor <b>${money(lc.total - lc.cost)}</b></span>
    </div>
    <div class="ldet__acts">
      <button class="ghost sm" data-act="l-dup">Duplicar</button>
      ${q.groups.length > 1 ? `<select class="in" style="width:auto;min-height:34px;font-size:13px" data-act="l-move" aria-label="Mover a otro ambiente"><option value="">Mover a…</option>${q.groups.filter(x => x.id !== g.id).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}
      ${p ? `<button class="ghost sm" data-act="l-swap">Cambiar partida</button>` : ''}
      <button class="ghost sm danger" data-act="l-del">Eliminar</button>
    </div>
  </div>`;
}
function asideHtml(q, c) {
  const cs = Object.entries(c.centers).filter(([, v]) => v.sale > 0).sort((a, b) => b[1].sale - a[1].sale);
  const max = Math.max(1, ...cs.map(([, v]) => v.sale));
  const D = isD(q), ds = D ? null : designOf(q), ob = D ? obraOf(q) : null;
  return `${AFD_VIS.accepted(q)}${ds && !ds.paid ? `<section class="card gate"><b>Falta cancelar el diseño</b><p>La obra empieza cuando el diseño ${esc(ds.num)} esté pagado al 100%.</p><a class="ghost sm" href="#q-${ds.id}">Ver el diseño</a></section>` : ''}<section class="card sum">
    <div class="sum__lbl">Total</div>
    <div class="sum__total money">${money(c.total)}</div>
    <div class="hint">${q.igvShare === 0 && !Object.values(c.lines).some(x => x.share) ? 'Sin IGV' : 'Incluye IGV'}</div>
    <dl class="rows">
      <div><dt>Subtotal</dt><dd class="money">${money(c.sub)}</dd></div>
      <div><dt>${esc(igvLabel(c))}</dt><dd class="money">${c.igv ? money(c.igv) : '–'}</dd></div>
      ${c.igvDiff ? `<div class="igvdiff"><dt>Partidas con IGV distinto</dt><dd>${c.igvDiff}</dd></div>` : ''}
      ${c.opc ? `<div class="opc"><dt>Adicionales opcionales</dt><dd class="money">${money(c.opc)}</dd></div>` : ''}
    </dl>
    <dl class="rows rows--pay">
      ${c.pays.map((p, i) => `<div class="pay"><dt>${labelsOf(c.pays.length)[i]} ${pctNum(p.pct)}%<small>Base ${money(p.base)} · IGV ${p.igv ? money(p.igv) : '–'}</small></dt><dd class="money">${money(p.total)}</dd></div>`).join('')}
    </dl>
    <div class="sum__acts">
      <a class="btn walnut" href="#visual-${q.id}">Página del cliente</a>
      <a class="ghost" href="#doc-${q.id}">Ver cotización en PDF</a>
      ${D ? `<button class="ghost" data-act="d-obra">${ob ? 'Abrir' : 'Crear'} presupuesto de obra</button>` : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button class="ghost sm" data-act="q-dup">Duplicar</button>${D ? '' : '<button class="ghost sm" data-act="q-save-tpl">Guardar plantilla</button>'}</div>
      <button class="ghost sm danger" data-act="q-del">Eliminar cotización</button>
    </div>
  </section>
  ${D ? '' : `<section class="card sum internal">
    <div class="sum__lbl">Solo para el estudio</div>
    <dl class="rows" style="border:0;margin-top:8px;padding-top:0">
      <div><dt>Costo directo</dt><dd class="money">${money(c.cost)}</dd></div>
      <div><dt>Utilidad</dt><dd class="money">${money(c.profit)}</dd></div>
      <div><dt>Ganancia sobre la venta</dt><dd>${pct(c.mreal)}</dd></div>
    </dl>
    <div class="bars">${cs.map(([code, v]) => { const cn = CEN(code); return `<div class="bar"><div class="bar__top"><span>${esc(cn ? cn.name : code)}</span><span class="money">${money(v.sale)}</span></div>
      <div class="bar__track" style="width:${(v.sale / max * 100).toFixed(1)}%"><span class="bar__cost" style="width:${(v.cost / v.sale * 100).toFixed(1)}%"></span><span class="bar__profit" style="flex:1"></span></div></div>`; }).join('')}</div>
    <div class="legend"><span><i style="background:#C3C9D5"></i>Costo</span><span><i style="background:#8FA4F7"></i>Utilidad</span></div>
  </section>`}`;
}
const mbarHtml = (q, c) => `<div><small>Total con IGV</small><b class="money">${money(c.total)}</b></div><a class="btn sm" href="#visual-${q.id}">Página del cliente</a>`;
function paintQuote(q) {
  const c = qcalc(q), all = q.groups.flatMap(g => g.lines);
  if (isD(q)) { const e = document.getElementById('rooms-sum'); if (e) e.textContent = money(c.sub); q.rooms.forEach(r => { const i = document.getElementById(`r-${r.id}-price`); if (i && i !== document.activeElement) i.value = n2(c.lines[r.id].total); }); }
  else for (const [id, lc] of Object.entries(c.lines)) {
    const t = view.querySelector(`[data-o="lt-${id}"]`);
    if (t) t.firstChild.nodeValue = money(lc.total);
    const ig = view.querySelector(`[data-lid="${id}"] .line__tax`), ln = all.find(x => x.id === id);
    if (ig && ln) { igvPaint(ig, q, ln, lc); marPaint(view.querySelector(`[data-lid="${id}"] .line__mar`), q, ln, lc); view.querySelector(`[data-o="pc-${id}"]`).innerHTML = pcNote(ln, lc); }
    const pu = document.getElementById(`l-${id}-pu`);
    if (pu && pu !== document.activeElement) pu.value = n2(lc.unitCost);
  }
  for (const [gid, v] of Object.entries(c.groups)) { const e = view.querySelector(`[data-o="gs-${gid}"]`); if (e) e.textContent = money(v); }
  const pt = document.getElementById('q-paytbl'); if (pt) pt.innerHTML = payTblHtml(c);
  const px = document.getElementById('q-paytext'); if (px) px.textContent = payText(payOf(q), splitsOf(q));
  const pr = document.getElementById('q-split-reset'); if (pr) pr.hidden = !q.paySplit;
  const a = document.getElementById('aside'); if (a) a.innerHTML = asideHtml(q, c);
  const m = document.getElementById('mbar'); if (m) m.innerHTML = mbarHtml(q, c);
}

/* ---------- view: client document ---------- */
const gateText = q => (isD(q) ? 'El diseño se cancela al 100% antes de iniciar la ejecución de la obra.' : designOf(q) ? `El diseño se presupuesta aparte (N° ${designOf(q).num}) y se cancela al 100% antes de iniciar la obra.` : '');
function renderDoc(q) {
  const c = qcalc(q), pk = pkgOf(q), pay = payOf(q), cf = S.cfg, D = isD(q);
  document.title = `Cotización ${q.num}${q.project ? ' · ' + q.project : ''}`;
  let gi = 0;
  const rows = [];
  if (D) { rows.push(`<tr class="gh"><td></td><td>Paquete ${esc(pk.name)}<span class="note">${esc(pk.desc)}</span></td><td class="r">${money(c.sub)}</td></tr>`);
    q.rooms.filter(r => (r.inc || 'Sí') !== 'No').forEach((r, i) => { const o = r.inc === 'Opcional'; rows.push(`<tr class="${o ? 'opc' : ''}"><td>${i + 1}</td><td>${esc(r.name)}${o ? '<span class="tag">Adicional</span>' : ''}${r.note ? `<span class="note">${esc(r.note)}</span>` : ''}</td><td class="r">${money(c.lines[r.id].total)}</td></tr>`); }); }
  for (const g of q.groups) {
    const vis = g.lines.filter(l => (l.inc || 'Sí') !== 'No');
    if (!vis.length) continue;
    gi++;
    rows.push(`<tr class="gh"><td>${gi}</td><td colspan="4">${esc(g.name)}</td><td class="r">${money(c.groups[g.id])}</td></tr>`);
    vis.forEach((l, i) => { const lc = c.lines[l.id], o = l.inc === 'Opcional';
      rows.push(`<tr class="${o ? 'opc' : ''}"><td>${gi}.${i + 1}</td><td>${esc(l.desc || (lc.p ? lc.p.desc : ''))}${o ? '<span class="tag">Adicional</span>' : ''}${l.note ? `<span class="note">${esc(l.note)}</span>` : ''}</td><td>${esc(l.unit)}</td><td class="r">${esc(String(+l.qty))}</td><td class="r">${money(lc.pu)}</td><td class="r">${money(lc.total)}</td></tr>`); });
  }
  const bank = [cf.bank && `Cuenta: ${cf.bank}`, cf.cci && `CCI: ${cf.cci}`].filter(Boolean);
  view.innerHTML = `
  <div class="docbar no-print"><a class="back" href="#q-${q.id}" style="margin:0">${icon.back} Volver a editar</a>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn walnut" data-act="print">Imprimir o guardar PDF</button></div>
    <p class="hint docbar__tip">Así lo verá tu cliente. En la ventana que se abre, elige Guardar como PDF para enviarlo por WhatsApp o correo.</p></div>
  <article class="doc">
    <div class="doc__top">
      <div class="doc__brand"><img src="monogram.svg" alt="${esc(cf.studio)}"><div>${esc(cf.studio.toUpperCase())}${cf.sub ? ' · ' + esc(cf.sub.toUpperCase()) : ''}</div></div>
      <div class="doc__meta">Presupuesto${D ? ' de diseño' : ''}<b>N° ${esc(q.num)}</b>${esc(cf.address.split(',')[0] || 'Lima')}, ${esc(longDate(q.date))}${cf.ruc ? `<br>RUC ${esc(cf.ruc)}` : ''}</div>
    </div>
    <div class="doc__to">
      ${q.client ? `<span>Señores</span><strong>${esc(q.client)}</strong>` : ''}
      ${q.attn ? `<span>Atención</span><span style="color:inherit">${esc(q.attn)}</span>` : ''}
      ${q.project ? `<span>Proyecto</span><strong>${esc(q.project)}</strong>` : ''}
      ${q.place ? `<span>Lugar</span><span style="color:inherit">${esc(q.place)}</span>` : ''}
    </div>
    <table><thead><tr>${D ? '<th style="width:48px">Ítem</th><th>Ambiente</th><th class="r" style="width:130px">Honorario</th>' : `<th style="width:48px">Ítem</th><th>Descripción</th><th style="width:44px">Und</th><th class="r" style="width:56px">Cant.</th><th class="r" style="width:96px">P. unit.</th><th class="r" style="width:104px">Parcial</th>`}</tr></thead>
      <tbody>${rows.join('') || '<tr><td colspan="6" style="color:#8C877F">Sin partidas todavía.</td></tr>'}</tbody></table>
    <div class="doc__tot">
      <div><span>Subtotal</span><span class="money">${money(c.sub)}</span></div>
      ${c.igv ? `<div><span>${esc(igvLabel(c))}</span><span class="money">${money(c.igv)}</span></div>` : ''}
      <div class="big"><span>Total${c.igv ? '' : ' (sin IGV)'}</span><span class="money">${money(c.total)}</span></div>
      ${c.opc ? `<div class="opc"><span>Adicionales opcionales, no incluidos</span><span class="money">${money(c.opc)}</span></div>` : ''}
    </div>
    ${pay ? `<h4>Forma de pago</h4><p style="margin:0">${esc(payText(pay, splitsOf(q)))}</p>
      <table class="paydoc"><thead><tr><th>Pago</th><th class="r">Base</th>${c.igv ? '<th class="r">IGV</th>' : ''}<th class="r">Total</th></tr></thead><tbody>
      ${c.pays.filter(p => p.total > 0).map(p => `<tr><td>${labelsOf(c.pays.length)[c.pays.indexOf(p)]} ${pctNum(p.pct)}%</td><td class="r">${money(p.base)}</td>${c.igv ? `<td class="r">${money(p.igv)}</td>` : ''}<td class="r"><b>${money(p.total)}</b></td></tr>`).join('')}
      </tbody></table>${gateText(q) ? `<p style="margin:10px 0 0">${esc(gateText(q))}</p>` : ''}` : ''}
    ${q.notes.filter(Boolean).length ? `<h4>Consideraciones</h4><ul>${q.notes.filter(Boolean).map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${bank.length ? `<h4>Datos bancarios</h4><p style="margin:0">${bank.map(esc).join('<br>')}</p>` : ''}
    <div class="doc__foot"><span>${esc(cf.owner || cf.studio)}${cf.email ? ' · ' + esc(cf.email) : ''}${cf.phone ? ' · ' + esc(cf.phone) : ''}${cf.instagram ? ' · ' + esc(cf.instagram) : ''}</span><span>Validez: ${esc(String(cf.validity))} días calendario</span></div>
  </article>`;
}

/* ---------- view: catalog ---------- */
function renderCatalog(sub) {
  const tabs = `<div class="subtabs">${[['catalogo', 'Partidas'], ['insumos', 'Insumos'], ['centros', 'Centros de costo']].map(([h, n]) => `<a class="ghost sm" href="#${h}" ${sub === h ? 'style="background:var(--ink);color:#fff;border-color:var(--ink)"' : ''}>${n}</a>`).join('')}</div>`;
  if (sub === 'insumos') return renderInsumos(tabs);
  if (sub === 'centros') return renderCenters(tabs);
  const f = catFilter;
  const rows = S.partidas.filter(p => (!f.c || p.center === f.c) && (!f.q || [p.code, p.desc, p.cat].join(' ').toLowerCase().includes(f.q.toLowerCase())));
  const est = (p) => priceOf(pcost(p, 1).cost, marginFor({ margin: null }, null, p.center)[0], 0);
  view.innerHTML = `
  <div class="head"><div><h1>Catálogo</h1><p>Lo que pagas al proveedor por cada partida, sin IGV ni ganancia. Si una partida tiene APU, su costo sale de los insumos y se actualiza solo.</p></div>
    <div class="head__actions"><button class="btn walnut" data-act="new-partida">Nueva partida</button></div></div>
  ${tabs}
  <div class="toolbar">
    <input class="in" id="cq" type="search" placeholder="Buscar partida" value="${esc(f.q)}" data-act="cat-q" aria-label="Buscar partida">
    <select class="in" style="max-width:260px" id="cc" data-act="cat-c" aria-label="Centro de costo"><option value="">Todos los centros</option>${S.centers.map(c => `<option value="${c.code}" ${f.c === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <span class="muted" style="margin-left:auto;font-size:13px">${rows.length} partidas · haz clic en una para editarla</span>
  </div>
  <div class="tblwrap"><table class="tbl stack"><thead><tr><th>Código</th><th>Partida</th><th>Und</th><th class="r">P. unitario</th><th class="r">Precio al cliente</th><th>Estado del precio</th></tr></thead>
  <tbody>${rows.map(p => `<tr class="click" data-act="edit-partida" data-code="${esc(p.code)}" tabindex="0">
    <td class="code" data-l="Código">${esc(p.code)}</td><td data-l="Partida">${esc(p.desc)}<div class="hint">${esc(p.cat)} · ${esc((CEN(p.center) || {}).name || p.center)}${S.apu[p.code] ? ' · costo por insumos' : ''}</div></td><td data-l="Und">${esc(p.unit)}</td>
    <td class="r money" data-l="P. unitario">${money(pcost(p, 1).cost)}</td><td class="r money" data-l="Precio al cliente"><b>${money(est(p))}</b></td>
    <td data-l="Estado del precio"><span class="chip c-${esc(String(p.conf).toLowerCase())}">${esc(p.conf)}</span></td></tr>`).join('') || '<tr><td colspan="6" class="empty">Ninguna partida coincide. Prueba otra palabra o elige Todos los centros.</td></tr>'}</tbody></table></div>
  <p class="hint" style="margin-top:12px">P. unitario: lo que pagas al proveedor, sin IGV ni ganancia. Precio al cliente: con gastos generales y la ganancia del centro, sin dificultad, redondeado. Las partidas Estimado necesitan cotización real de proveedor.</p>`;
}
function renderInsumos(tabs) {
  const used = code => Object.entries(S.apu).filter(([, rows]) => rows.some(r => r.ins === code)).map(([k]) => k);
  view.innerHTML = `
  <div class="head"><div><h1>Catálogo</h1><p>Precio unitario de cada material y mano de obra. Cambia un costo y todas las partidas que lo usan se recalculan.</p></div>
    <div class="head__actions"><button class="btn walnut" data-act="new-insumo">Nuevo insumo</button></div></div>
  ${tabs}
  <div class="tblwrap"><table class="tbl stack"><thead><tr><th>Código</th><th>Descripción</th><th>Tipo</th><th>Und</th><th class="r">Costo</th><th>Proveedor</th><th>Estado del precio</th><th>Usado en</th><th></th></tr></thead>
  <tbody>${S.insumos.map((i, n) => { const u = used(i.code); return `<tr>
    <td class="code" data-l="Código">${esc(i.code)}</td>
    <td data-l="Descripción"><input class="in" id="i-${n}-desc" value="${esc(i.desc)}" data-ins="${n}" data-k="desc" aria-label="Descripción"></td>
    <td data-l="Tipo"><select class="in" id="i-${n}-type" data-ins="${n}" data-k="type" aria-label="Tipo">${['Material', 'Mano de obra', 'Equipo', 'Subcontrato'].map(t => `<option ${i.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
    <td data-l="Und"><input class="in" style="width:64px" id="i-${n}-unit" value="${esc(i.unit)}" data-ins="${n}" data-k="unit" aria-label="Unidad"></td>
    <td class="r" data-l="Costo"><input class="in r num" style="width:110px" id="i-${n}-cost" inputmode="decimal" value="${n2(i.cost)}" data-ins="${n}" data-k="cost" data-t="num" aria-label="Costo"></td>
    <td data-l="Proveedor"><input class="in" id="i-${n}-sup" value="${esc(i.supplier)}" data-ins="${n}" data-k="supplier" placeholder="Proveedor" aria-label="Proveedor"></td>
    <td data-l="Estado del precio"><select class="in" id="i-${n}-conf" data-ins="${n}" data-k="conf" aria-label="Estado del precio">${CONF.map(t => `<option ${i.conf === t ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
    <td class="hint" data-l="Usado en">${u.length ? esc(u.join(', ')) : 'Sin uso'}</td>
    <td><button class="more" data-act="del-insumo" data-n="${n}" aria-label="Eliminar insumo">✕</button></td></tr>`; }).join('')}</tbody></table></div>`;
}
function renderCenters(tabs) {
  view.innerHTML = `
  <div class="head"><div><h1>Catálogo</h1><p>Cada partida, línea y gasto cae en un centro de costo. La ganancia del centro se usa cuando el presupuesto y la partida no tienen una propia.</p></div>
    <div class="head__actions"><button class="btn walnut" data-act="new-center">Nuevo centro</button></div></div>
  ${tabs}
  <div class="tblwrap"><table class="tbl stack"><thead><tr><th>Código</th><th>Centro de costo</th><th class="r">Ganancia</th><th>Responsable</th><th>Qué incluye</th><th></th></tr></thead>
  <tbody>${S.centers.map((c, n) => `<tr><td class="code" data-l="Código">${esc(c.code)}</td>
    <td data-l="Centro de costo"><input class="in" id="c-${n}-name" value="${esc(c.name)}" data-cen="${n}" data-k="name" aria-label="Nombre"></td>
    <td class="r" data-l="Ganancia"><input class="in r num" style="width:110px" id="c-${n}-m" inputmode="decimal" value="${pIn(c.margin)}" data-cen="${n}" data-k="margin" data-t="pct" placeholder="${pIn(S.cfg.margin)} def." aria-label="Margen %"></td>
    <td data-l="Responsable"><input class="in" id="c-${n}-o" value="${esc(c.owner)}" data-cen="${n}" data-k="owner" aria-label="Responsable"></td>
    <td data-l="Qué incluye"><input class="in" id="c-${n}-d" value="${esc(c.desc)}" data-cen="${n}" data-k="desc" aria-label="Descripción"></td>
    <td><button class="more" data-act="del-center" data-n="${n}" aria-label="Eliminar centro">✕</button></td></tr>`).join('')}</tbody></table></div>
  <p class="hint" style="margin-top:12px">Ganancia en %. Vacío usa la ganancia por defecto (${pct(S.cfg.margin)}), que se cambia en Ajustes.</p>`;
}
function partidaDialog(code) {
  const p = P(code); if (!p) return;
  const ae = document.activeElement, aid = ae && dlg.contains(ae) ? ae.id : null, st = dlg.open ? dlg.scrollTop : 0;
  const rows = S.apu[p.code] || [];
  const k = [0, 1, 2].map(t => pcost(p, t));
  dlg.className = 'dlg wide';
  dlg.innerHTML = `<div class="dlg__head"><h2>${esc(p.code)}</h2><button class="ghost icon-btn" data-act="dlg-close" aria-label="Cerrar">✕</button></div>
  <div class="dlg__body grid">
    <label class="f">Descripción<input class="in" id="p-desc" value="${esc(p.desc)}" data-p="desc"></label>
    <div class="grid g4">
      <label class="f">Categoría<input class="in" id="p-cat" value="${esc(p.cat)}" data-p="cat"></label>
      <label class="f">Unidad<input class="in" id="p-unit" value="${esc(p.unit)}" data-p="unit"></label>
      <label class="f">Centro de costo<select class="in" id="p-center" data-p="center">${S.centers.map(c => `<option value="${c.code}" ${p.center === c.code ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label class="f">Estado del precio<select class="in" id="p-conf" data-p="conf">${CONF.map(t => `<option ${p.conf === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <div class="grid g4">
      <label class="f">Material<input class="in r num" id="p-mat1" inputmode="decimal" value="${n2(p.mat[1])}" data-p="mat1" data-t="num"></label>
      <label class="f">Mano de obra<input class="in r num" id="p-labor" inputmode="decimal" value="${n2(p.labor)}" data-p="labor" data-t="num"></label>
    </div>
    <label class="f">Fuente<input class="in" id="p-source" value="${esc(p.source)}" data-p="source"></label>
    <div class="card" style="padding:16px;background:#FBFAF7">
      <h3>APU · lo que usa una unidad</h3>
      <p class="hint" style="margin:4px 0 12px">Si agregas insumos aquí, el costo sale de ellos: el material y la mano de obra de arriba se reemplazan por los del APU.</p>
      ${rows.length ? `<table class="tbl"><thead><tr><th>Insumo</th><th class="r">Cantidad</th><th class="r">Costo unit.</th><th class="r">Parcial</th><th></th></tr></thead><tbody>
      ${rows.map((r, n) => { const i = INS(r.ins); return `<tr><td><select class="in" id="a-${n}-ins" data-apu="${n}" data-k="ins">${S.insumos.map(x => `<option value="${x.code}" ${x.code === r.ins ? 'selected' : ''}>${esc(x.code)} · ${esc(x.desc)}</option>`).join('')}</select></td>
        <td class="r"><input class="in r num" style="width:90px" id="a-${n}-q" inputmode="decimal" value="${n2(r.q)}" data-apu="${n}" data-k="q" data-t="num"></td>
        <td class="r money">${i ? money(i.cost) + ' / ' + esc(i.unit) : '—'}</td><td class="r money">${money((+r.q || 0) * (i ? +i.cost : 0))}</td>
        <td><button class="more" data-act="apu-del" data-n="${n}" aria-label="Quitar insumo">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="hint">Sin APU. El costo sale de los montos de arriba.</p>'}
      <button class="ghost sm" style="margin-top:10px" data-act="apu-add">+ Agregar insumo</button>
    </div>
    <div class="grid g3"><div class="kpi"><small>P. unitario</small><b class="money">${money(k[1].cost)}</b><span class="hint">material ${money(k[1].mat)} + mano de obra ${money(k[1].lab)}</span></div></div>
  </div>
  <div class="dlg__foot"><span class="hint" style="margin-right:auto;align-self:center">Los cambios se guardan solos.</span><button class="ghost danger" data-act="del-partida">Eliminar partida</button><button class="btn" data-act="dlg-close">Listo</button></div>`;
  dlg.dataset.code = p.code;
  if (!dlg.open) openDlg();
  dlg.scrollTop = st;
  if (aid) document.getElementById(aid)?.focus({ preventScroll: true });
}

/* ---------- view: templates ---------- */
function renderTemplates() {
  if (!S.templates.find(t => t.id === tplSel)) tplSel = S.templates[0] ? S.templates[0].id : null;
  const t = S.templates.find(x => x.id === tplSel);
  const est = tp => { const q = blankQuoteLite(); addTemplate(q, tp); return qcalc(q); };
  view.innerHTML = `
  <div class="head"><div><h1>Plantillas</h1><p>Un ambiente tipo con sus partidas y cantidades. Al cargarla en una cotización, cada línea toma el precio del día y se puede editar.</p></div>
    <div class="head__actions"><button class="btn walnut" data-act="new-tpl">Nueva plantilla</button></div></div>
  <div style="display:grid;grid-template-columns:280px minmax(0,1fr);gap:20px;align-items:start" class="tplgrid">
    <div class="grid">${S.templates.map(x => { const c = est(x); return `<button class="ghost" style="justify-content:flex-start;min-height:64px;border-radius:12px;${x.id === tplSel ? 'background:var(--paper);border-color:var(--ink)' : ''}" data-act="tpl-sel" data-id="${x.id}"><span class="tpl__t"><b>${esc(x.name)}</b><span class="opt__s">${x.lines.length} partidas · <span class="money">${money(c.sub)}</span></span></span></button>`; }).join('')}</div>
    ${t ? `<section class="card">
      <div style="display:flex;gap:12px;align-items:end;flex-wrap:wrap"><label class="f" style="flex:1">Nombre<input class="in" id="t-name" value="${esc(t.name)}" data-tpl="name"></label><button class="ghost danger" data-act="tpl-del">Eliminar plantilla</button></div>
      <div class="tblwrap" style="margin-top:16px"><table class="tbl stack"><thead><tr><th>Ambiente</th><th>Partida</th><th class="r">Cantidad</th><th class="r">P. unitario</th><th>Dificultad</th><th></th></tr></thead><tbody>
      ${t.lines.map((l, n) => `<tr>
        <td data-l="Ambiente"><input class="in" style="min-width:110px" id="t-${n}-room" value="${esc(l.room)}" data-tl="${n}" data-k="room" aria-label="Ambiente"></td>
        <td data-l="Partida"><select class="in" style="min-width:220px" id="t-${n}-code" data-tl="${n}" data-k="code" aria-label="Partida">${S.partidas.map(p => `<option value="${p.code}" ${p.code === l.code ? 'selected' : ''}>${esc(p.code)} · ${esc(p.desc)}</option>`).join('')}</select></td>
        <td class="r" data-l="Cantidad"><input class="in r num" style="width:90px" id="t-${n}-qty" inputmode="decimal" value="${n2(l.qty)}" data-tl="${n}" data-k="qty" data-t="num" aria-label="Cantidad"></td>
        <td class="r" data-l="P. unitario"><input class="in r num" style="width:110px" id="t-${n}-cost" inputmode="decimal" value="${n2(l.cost)}" data-tl="${n}" data-k="cost" data-t="num" placeholder="${P(l.code) ? n2(pcost(P(l.code), 1).cost) : ''}" aria-label="Precio unitario del proveedor"></td>
        <td data-l="Dificultad"><select class="in" id="t-${n}-level" data-tl="${n}" data-k="level" aria-label="Dificultad">${S.levels.map(x => `<option ${(l.level || 'Normal') === x.name ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></td>
        <td><button class="more" data-act="tl-del" data-n="${n}" aria-label="Quitar">✕</button></td></tr>`).join('')}
      </tbody></table></div>
      <button class="ghost sm" style="margin-top:12px" data-act="tl-add">+ Agregar partida</button>
      <p class="hint" style="margin-top:14px">P. unitario vacío usa el del catálogo. Precio de referencia hoy, sin IGV: <b class="money">${money(est(t).sub)}</b></p>
    </section>` : '<div class="card empty"><h3>Aún no tienes plantillas</h3><p>Una plantilla es un ambiente con sus partidas ya armadas.</p><button class="btn walnut" data-act="new-tpl">Nueva plantilla</button></div>'}
  </div>`;
}
const blankQuoteLite = () => ({ id: 'tmp', kind: 'obra', igvShare: 1, margin: null, groups: [], pay: null });

/* ---------- view: control ---------- */
function renderControl() {
  const obras = S.quotes.filter(q => !isD(q));
  if (!obras.some(q => q.id === ctlSel)) ctlSel = (obras.find(q => q.status === 'Aprobada') || obras[0] || {}).id;
  const q = Q(ctlSel);
  if (!q) { view.innerHTML = `<div class="head"><div><h1>Control de obra</h1></div></div><div class="card empty"><h3>Aún no hay nada que controlar</h3><p>Primero crea una cotización. Después podrás anotar aquí lo que gastas en la obra.</p><a class="btn walnut" href="#cotizaciones">Ir a Cotizaciones</a></div>`; return; }
  const c = qcalc(q), rate = S.cfg.igv;
  const gs = S.gastos.filter(g => g.quote === q.id);
  const base = g => g.igvIncl ? r2(g.amount / (1 + rate)) : +g.amount;
  const spent = {}; let sp = 0;
  for (const g of gs) { const b = base(g); spent[g.center] = (spent[g.center] || 0) + b; sp += b; }
  const codes = [...new Set([...Object.keys(c.centers), ...Object.keys(spent)])].filter(k => (c.centers[k] && c.centers[k].cost > 0) || spent[k]);
  const real = r2(c.sub - sp), used = c.cost > 0 ? sp / c.cost : 0;
  view.innerHTML = `
  <div class="head"><div><h1>Control de obra</h1><p>Lo presupuestado contra lo gastado, por centro de costo. Los montos se comparan sin IGV.</p></div>
    <label class="f" style="min-width:300px">Cotización<select class="in" id="ctl-q" data-act="ctl-q">${obras.map(x => `<option value="${x.id}" ${x.id === q.id ? 'selected' : ''}>${esc(x.num)} · ${esc(x.project || 'Sin nombre')} (${esc(x.status)})</option>`).join('')}</select></label></div>
  ${designOf(q) && !designOf(q).paid ? `<section class="card gate"><b>Falta cancelar el diseño</b><p>La obra empieza cuando el diseño ${esc(designOf(q).num)} esté pagado al 100%.</p><a class="ghost sm" href="#q-${designOf(q).id}">Ver el diseño</a></section>` : ''}
  <div class="kpis">
    <div class="kpi"><small>Venta sin IGV</small><b class="money">${money(c.sub)}</b></div>
    <div class="kpi"><small>Presupuesto de costo</small><b class="money">${money(c.cost)}</b></div>
    <div class="kpi ${used > 1 ? 'bad' : ''}"><small>Gastado · ${pct(used)} del presupuesto</small><b class="money">${money(sp)}</b></div>
    <div class="kpi ${real < c.profit ? 'bad' : 'ok'}"><small>Utilidad real · prevista ${money(c.profit)}</small><b class="money">${money(real)}</b></div>
  </div>
  <section class="card"><h3>Por centro de costo</h3>
    <div style="margin-top:8px">${codes.map(k => { const b = c.centers[k] ? c.centers[k].cost : 0, s = spent[k] || 0, mx = Math.max(b, s, 0.01); const cn = CEN(k); return `
      <div class="cbar"><span>${esc(cn ? cn.name : k)}</span><div class="cbar__track"><span class="cbar__spent ${s > b ? 'over' : ''}" style="width:${(s / mx * 100).toFixed(1)}%"></span>${b > 0 ? `<i class="cbar__mark" style="left:${(b / mx * 100).toFixed(1)}%" title="Presupuesto"></i>` : ''}</div>
      <span class="cbar__nums">${money(s)} de ${money(b)}<small>${s > b ? 'Excedido en ' + money(s - b) : 'Disponible ' + money(b - s)}</small></span></div>`; }).join('') || '<p class="hint">Sin partidas con costo.</p>'}</div>
  </section>
  <section class="card" id="gcard"><h3>Registrar gasto</h3>
    <p class="hint" style="margin:6px 0 0">Anota cada compra de la obra en su centro de costo. Así ves qué parte del presupuesto ya gastaste.</p>
    <form class="grid g4" style="margin-top:14px" id="gform">
      <label class="f span2">Qué compraste<input class="in" name="desc" placeholder="Ej. Porcelanato 60x60, 12 cajas" required></label>
      <label class="f">Monto pagado S/<input class="in r num" name="amount" inputmode="decimal" required></label>
      <label class="f">Centro de costo<select class="in" name="center">${S.centers.map(x => `<option value="${x.code}">${esc(x.name)}</option>`).join('')}</select></label>
      <label class="f">Fecha<input class="in" type="date" name="date" value="${today()}" required></label>
      <label class="f">Proveedor (opcional)<input class="in" name="supplier"></label>
      <label class="f">Comprobante<select class="in" name="doc">${DOCS.map(d => `<option>${d}</option>`).join('')}</select></label>
      <label class="f" style="align-content:end"><span style="display:flex;gap:8px;align-items:center;min-height:44px"><input type="checkbox" name="igvIncl" checked style="width:20px;height:20px"> El monto incluye IGV</span></label>
      <div style="grid-column:1/-1"><button class="btn walnut" type="submit">Agregar gasto</button></div>
    </form>
  </section>
  <section class="card"><h3>Gastos de ${esc(q.num)}</h3>
    ${gs.length ? `<div class="tblwrap" style="margin-top:12px;border:0"><table class="tbl stack"><thead><tr><th>Fecha</th><th>Descripción</th><th>Centro</th><th>Comprobante</th><th class="r">Pagado</th><th class="r">Sin IGV</th><th></th></tr></thead><tbody>
    ${gs.map(g => `<tr><td data-l="Fecha">${esc(g.date)}</td><td data-l="Descripción">${esc(g.desc)}<div class="hint">${esc(g.supplier)}</div></td><td data-l="Centro">${esc((CEN(g.center) || {}).name || g.center)}</td><td data-l="Comprobante">${esc(g.doc)}</td><td class="r money" data-l="Pagado">${money(g.amount)}</td><td class="r money" data-l="Sin IGV">${money(base(g))}</td><td><button class="more" data-act="g-del" data-id="${g.id}" aria-label="Eliminar gasto">✕</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="hint" style="margin-top:8px">Todavía no hay gastos. Registra el primero arriba y aparecerá aquí.</p>'}
  </section>`;
}

/* ---------- view: settings ---------- */
function renderSettings() {
  const cf = S.cfg;
  const fld = (k, label, t = 'text', ph = '') => `<label class="f">${label}<input class="in ${t !== 'text' ? 'r num' : ''}" id="cfg-${k}" ${t !== 'text' ? 'inputmode="decimal"' : ''} value="${esc(t === 'pct' ? pIn(cf[k]) : cf[k] ?? '')}" data-cfg="${k}" data-t="${t}" placeholder="${esc(ph)}"></label>`;
  view.innerHTML = `
  <div class="head"><div><h1>Ajustes</h1><p>Lo que vale para todas las cotizaciones. Cambia un valor y todo se recalcula. Se guarda solo.</p></div></div>
  <div class="jumps">${[['sec-tax', 'Impuestos y ganancia'], ['sec-studio', 'Estudio'], ['sec-pay', 'Formas de pago'], ['sec-bank', 'Datos bancarios'], ['sec-backup', 'Respaldo']].map(([id, n]) => `<button type="button" class="ghost sm" data-act="jump" data-to="${id}">${n}</button>`).join('')}</div>
  <section class="card" id="sec-tax"><h3>Impuestos, ganancia y redondeo</h3><div class="grid g4" style="margin-top:14px">
    ${fld('igv', 'Tasa de IGV %', 'pct')}${fld('margin', 'Ganancia por defecto %', 'pct')}${fld('gg', 'Gastos generales %', 'pct')}${fld('imp', 'Imprevistos %', 'pct')}
    ${fld('round', 'Redondear precios a S/', 'num')}${fld('validity', 'Validez en días', 'num')}${fld('nextNum', 'Siguiente número', 'num')}
  </div><p class="hint" style="margin-top:10px">Gastos generales: lo que cuesta operar. Imprevistos: un colchón por si algo sube. Precio = costo × (1 + gastos generales) × (1 + imprevistos) × (1 + ganancia) × (1 + dificultad), redondeado hacia arriba.</p></section>
  <section class="card" id="sec-studio"><h3>Datos del estudio</h3><p class="hint" style="margin:6px 0 0">Salen en la cabecera y el pie de cada cotización.</p><div class="grid g3" style="margin-top:14px">
    ${fld('studio', 'Nombre')}${fld('sub', 'Subtítulo')}${fld('owner', 'Firma')}${fld('ruc', 'RUC', 'text', 'Completar')}${fld('address', 'Ciudad')}${fld('email', 'Correo')}${fld('phone', 'Teléfono')}${fld('instagram', 'Instagram')}
  </div></section>
  <section class="card"><h3>Paquetes de diseño</h3><p class="hint" style="margin:6px 0 0">El monto es el honorario inicial de cada ambiente. Lo puedes cambiar en cada presupuesto.</p><div class="grid" style="margin-top:14px">${S.packages.map((p, n) => `<div class="grid" style="grid-template-columns:160px 140px minmax(0,1fr);gap:10px">
    <input class="in" id="pk-${n}-name" value="${esc(p.name)}" data-pk="${n}" data-k="name" aria-label="Paquete"><input class="in r num" id="pk-${n}-fee" inputmode="decimal" value="${n2(p.fee)}" data-pk="${n}" data-k="fee" data-t="num" aria-label="Honorarios"><input class="in" id="pk-${n}-desc" value="${esc(p.desc)}" data-pk="${n}" data-k="desc" aria-label="Descripción"></div>`).join('')}</div></section>
  <section class="card"><h3>Dificultad</h3><div class="grid" style="margin-top:14px">${S.levels.map((v, n) => `<div class="grid" style="grid-template-columns:160px 140px minmax(0,1fr) 40px;gap:10px">
    <input class="in" id="lv-${n}-name" value="${esc(v.name)}" data-lv="${n}" data-k="name" aria-label="Nivel"><input class="in r num" id="lv-${n}-pct" inputmode="decimal" value="${pIn(v.pct)}" data-lv="${n}" data-k="pct" data-t="pct" aria-label="Recargo %"><input class="in" id="lv-${n}-desc" value="${esc(v.desc)}" data-lv="${n}" data-k="desc" aria-label="Descripción"><button class="more" data-act="lv-del" data-n="${n}" aria-label="Quitar">✕</button></div>`).join('')}
    <div><button class="ghost sm" data-act="lv-add">+ Agregar nivel</button></div></div></section>
  <section class="card" id="sec-pay"><h3>Formas de pago</h3><p class="hint" style="margin:6px 0 0">Elige cuántos pagos son y arrastra las perillas, de 10 en 10. Los porcentajes del texto se ajustan solos. Si cambias el número de pagos, revisa el texto.</p><div class="grid" style="margin-top:14px">${S.payments.map((p, n) => { const sp = planSplits(p).map(pctNum); return `<div class="plan" id="plan-${n}">
    <div class="plan__top"><input class="in" id="pg-${n}-name" value="${esc(p.name)}" data-pg="${n}" data-k="name" aria-label="Nombre"><div class="seg" role="group" aria-label="Número de pagos">${[2, 3, 4].map(k => `<button type="button" data-act="pg-n" data-n="${n}" data-v="${k}" aria-pressed="${sp.length === k}">${k} pagos</button>`).join('')}</div>${p.kind === 'diseno' ? '<span class="chip">Diseño</span>' : ''}<button class="more" data-act="pg-del" data-n="${n}" aria-label="Quitar forma de pago">✕</button></div>
    ${splitHtml('pg' + n, sp)}
    <textarea class="in" id="pg-${n}-text" rows="2" data-pg="${n}" data-k="text" aria-label="Texto que se imprime">${esc(p.text)}</textarea></div>`; }).join('')}
    <div><button class="ghost sm" data-act="pg-add">+ Agregar forma de pago</button></div></div></section>
  <section class="card"><h3>Consideraciones</h3><div class="grid g3" style="margin-top:14px">${S.texts.map((t, n) => `<div class="grid">
    <div style="display:flex;gap:8px"><input class="in" id="tx-${n}-name" value="${esc(t.name)}" data-tx="${n}" data-k="name" aria-label="Nombre del juego"><button class="more" data-act="tx-del" data-n="${n}" aria-label="Quitar">✕</button></div>
    <textarea class="in" id="tx-${n}-items" rows="7" data-tx="${n}" data-k="items" data-t="lines" aria-label="Textos">${esc(t.items.join('\n'))}</textarea></div>`).join('')}</div>
    <button class="ghost sm" style="margin-top:12px" data-act="tx-add">+ Agregar juego de textos</button></section>
  <section class="card" id="sec-bank"><h3>Datos bancarios</h3><div class="grid g2" style="margin-top:14px">${fld('bank', 'Cuenta', 'text', 'Banco y número')}${fld('cci', 'CCI')}</div><p class="hint" style="margin-top:8px">Se imprimen al final de la cotización solo si están llenos.</p></section>
  <section class="card" id="sec-backup"><h3>Respaldo</h3><p class="hint" style="margin:6px 0 14px">Descargar respaldo guarda una copia de toda tu información en un solo archivo. Sirve para tenerla segura o llevarla a otra computadora. Para recuperarla, usa Cargar respaldo y elige ese archivo: reemplaza lo que ves ahora.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap" id="backup-btns"><button class="btn" data-act="export">Descargar respaldo</button><label class="ghost" style="cursor:pointer">Cargar respaldo<input type="file" accept="application/json,.json" id="imp" hidden></label><button class="ghost danger" data-act="reset">Volver a los datos de ejemplo</button></div></section>`;
}

/* ---------- dialogs ---------- */
function confirmDlg(text, ok = 'Eliminar') {
  return new Promise(res => {
    dlg.className = 'dlg';
    dlg.innerHTML = `<div class="dlg__body" style="padding-top:24px"><h3>${esc(text)}</h3></div><div class="dlg__foot"><button class="ghost" data-r="0">Cancelar</button><button class="btn" data-r="1" style="background:var(--red)">${esc(ok)}</button></div>`;
    dlg.onclick = e => { const b = e.target.closest('[data-r]'); if (b) { dlg.close(); dlg.onclick = null; res(b.dataset.r === '1'); } };
    dlg.onclose = () => { dlg.onclose = null; res(false); };
    openDlg(); dlg.querySelector('[data-r="0"]').focus();
  });
}
function pickerDlg(onPick, title = 'Agregar partida') {
  dlg.className = 'dlg wide';
  dlg.innerHTML = `<div class="dlg__head"><h2>${esc(title)}</h2><button class="ghost icon-btn" data-act="dlg-close" aria-label="Cerrar">✕</button></div>
    <div class="dlg__body"><input class="in" id="pick-q" type="search" placeholder="Busca por nombre, código o categoría: porcelanato, closet, PI-01" autocomplete="off" aria-label="Buscar partida"><div class="pick" id="pick-list" role="listbox"></div></div>`;
  const list = dlg.querySelector('#pick-list'), inp = dlg.querySelector('#pick-q');
  let items = [], on = 0;
  const draw = () => {
    const t = inp.value.trim().toLowerCase();
    const words = t.split(/\s+/).filter(Boolean);
    items = S.partidas.filter(p => { const h = [p.code, p.desc, p.cat].join(' ').toLowerCase(); return words.every(w => h.includes(w)); });
    on = Math.min(on, Math.max(0, items.length - 1));
    let cat = '';
    list.innerHTML = items.map((p, i) => { const head = p.cat !== cat ? `<div class="cat">${esc(cat = p.cat)}</div>` : ''; const k = pcost(p, 1).cost;
      return `${head}<button type="button" role="option" data-i="${i}" class="${i === on ? 'is-on' : ''}" aria-selected="${i === on}"><span class="code">${esc(p.code)}</span><span class="d">${esc(p.desc)}<small>${esc((CEN(p.center) || {}).name || '')} · ${esc(p.unit)}</small></span><span class="p">${money(priceOf(k, marginFor({ margin: null }, null, p.center)[0], 0))}<small>por ${esc(p.unit)}, estándar</small></span></button>`; }).join('')
      || `<div class="empty">Nada con “${esc(inp.value)}”. Usa una línea libre o crea la partida en el catálogo.</div>`;
  };
  const choose = i => { const p = items[i]; if (!p) return; dlg.close(); onPick(p.code); };
  inp.oninput = () => { on = 0; draw(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown') { on = Math.min(items.length - 1, on + 1); draw(); list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { on = Math.max(0, on - 1); draw(); list.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' }); e.preventDefault(); }
    else if (e.key === 'Enter') { choose(on); e.preventDefault(); }
  };
  list.onclick = e => { const b = e.target.closest('[data-i]'); if (b) choose(+b.dataset.i); };
  draw(); openDlg(); inp.focus();
}
function newQuoteDlg() {
  dlg.className = 'dlg';
  const free = S.quotes.filter(x => isD(x) && !obraOf(x));
  dlg.innerHTML = `<form method="dialog" id="nq"><div class="dlg__head"><h2>Nueva cotización</h2><button type="button" class="ghost icon-btn" data-act="dlg-close" aria-label="Cerrar">✕</button></div>
    <div class="dlg__body grid">
      <div class="grid g2" role="radiogroup" aria-label="Tipo">${[['diseno', '1. Diseño', 'Honorarios por ambiente. Se cancela al 100% antes de la obra.'], ['obra', '2. Obra', 'Partidas, ganancia, IGV y pagos por etapa.']].map(([v, n, t]) => `<label class="opt"><input type="radio" name="kind" value="${v}" ${v === 'obra' ? 'checked' : ''}><span class="opt__t"><b>${n}</b><span class="opt__s">${t}</span></span></label>`).join('')}</div>
      <label class="f">Proyecto<input class="in" name="project" placeholder="Ej. Casuarinas · Cocina" autocomplete="off"></label>
      <label class="f">Cliente<input class="in" name="client" placeholder="Nombre del cliente" autocomplete="off"></label>
      <fieldset class="nq-d" style="border:0;padding:0;margin:0"><legend class="f" style="font-size:12.5px;font-weight:500;color:var(--soft);margin-bottom:8px">Qué ambientes vas a diseñar</legend>
        <div class="picks">${ROOMS.map(n => `<label><input type="checkbox" name="room" value="${n}"><span>${n}</span></label>`).join('')}</div></fieldset>
      <fieldset class="nq-o" style="border:0;padding:0;margin:0"><legend class="f" style="font-size:12.5px;font-weight:500;color:var(--soft);margin-bottom:8px">Empezar con</legend>
        <div class="grid g2">${[{ id: '', name: 'En blanco', n: 'Un ambiente vacío' }, ...free.map(d => ({ id: 'd:' + d.id, name: d.project || 'Diseño ' + d.num, n: `Ambientes del diseño ${d.num}`, pic: (d.rooms[0] || {}).name || '' })), ...S.templates.map(t => ({ id: t.id, name: t.name, n: t.lines.length + ' partidas', pic: t.name }))].map((t, i) => `
          <label class="opt">${t.id ? `<span class="opt__pic">${AFD_VIS.mini(t.pic)}</span>` : ''}<input type="radio" name="tpl" value="${t.id}" ${i === 0 ? 'checked' : ''}><span class="opt__t"><b>${esc(t.name)}</b><span class="opt__s">${esc(t.n)}</span></span></label>`).join('')}</div></fieldset>
    </div>
    <div class="dlg__foot"><button type="button" class="ghost" data-act="dlg-close">Cancelar</button><button class="btn walnut" type="submit">Crear cotización</button></div></form>`;
  dlg.querySelector('#nq').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    snap();
    const D = fd.get('kind') === 'diseno', q = D ? blankDesign(fd.getAll('room')) : blankQuote(), from = D ? null : free.find(d => 'd:' + d.id === fd.get('tpl'));
    q.project = fd.get('project').trim(); q.client = fd.get('client').trim();
    const tpl = S.templates.find(t => t.id === fd.get('tpl'));
    if (D) { /* los ambientes ya entraron */ } else if (from) roomsToObra(from, q); else if (tpl) addTemplate(q, tpl); else q.groups.push({ id: uid(), name: 'Ambiente 1', lines: [] });
    S.quotes.push(q); save(); dlg.close();
    location.hash = '#q-' + q.id;
  };
  openDlg(); dlg.querySelector('[name=project]').focus();
}
function tplDlg(q) {
  dlg.className = 'dlg';
  dlg.innerHTML = `<div class="dlg__head"><h2>Cargar plantilla</h2><button class="ghost icon-btn" data-act="dlg-close" aria-label="Cerrar">✕</button></div>
    <div class="dlg__body grid"><p class="hint" style="margin:0">Las partidas se suman al ambiente del mismo nombre, o se crea uno nuevo.</p>
    ${S.templates.map(t => `<button class="ghost" style="justify-content:space-between;min-height:60px;border-radius:12px" data-tpl-pick="${t.id}"><span class="tpl__t"><b>${esc(t.name)}</b><span class="opt__s">${t.lines.length} partidas</span></span><span class="tpl__p">Agregar</span></button>`).join('')}</div>`;
  dlg.onclick = e => { const b = e.target.closest('[data-tpl-pick]'); if (!b) return; dlg.onclick = null; snap(); addTemplate(q, S.templates.find(t => t.id === b.dataset.tplPick)); save(); dlg.close(); render(); toast('Plantilla agregada'); };
  openDlg();
}
function groupMenu(q, g) {
  dlg.className = 'dlg';
  const i = q.groups.indexOf(g);
  dlg.innerHTML = `<div class="dlg__head"><h2>${esc(g.name)}</h2><button class="ghost icon-btn" data-act="dlg-close" aria-label="Cerrar">✕</button></div>
    <div class="dlg__body grid">
      <button class="ghost" data-gm="up" ${i === 0 ? 'disabled' : ''}>Subir</button><button class="ghost" data-gm="down" ${i === q.groups.length - 1 ? 'disabled' : ''}>Bajar</button>
      <button class="ghost" data-gm="dup">Duplicar ambiente</button><button class="ghost" data-gm="opc">Marcar todo como opcional</button><button class="ghost" data-gm="si">Marcar todo como incluido</button>
      <button class="ghost danger" data-gm="del">Eliminar ambiente y sus ${g.lines.length} partidas</button></div>`;
  dlg.onclick = e => {
    const b = e.target.closest('[data-gm]'); if (!b) return; dlg.onclick = null; dlg.close(); snap();
    const a = b.dataset.gm;
    if (a === 'up' || a === 'down') { const j = a === 'up' ? i - 1 : i + 1; [q.groups[i], q.groups[j]] = [q.groups[j], q.groups[i]]; }
    if (a === 'dup') { const c = clone(g); c.id = uid(); c.name += ' (copia)'; c.lines.forEach(l => l.id = uid()); q.groups.splice(i + 1, 0, c); }
    if (a === 'opc' || a === 'si') g.lines.forEach(l => l.inc = a === 'opc' ? 'Opcional' : 'Sí');
    if (a === 'del') { q.groups.splice(i, 1); toast('Ambiente eliminado', { label: 'Deshacer', fn: undo }); }
    save(); render();
  };
  openDlg();
}

/* ---------- events: typing ---------- */
const conv = (el, raw) => {
  const t = el.dataset.t;
  if (t === 'num') return parseNum(raw);
  if (t === 'pct') { const v = parseNum(raw); return v == null ? null : v / 100; }
  if (t === 'share') return raw === '' ? null : +raw;
  if (t === 'lines') return raw.split('\n').map(s => s.trim()).filter(Boolean);
  return raw;
};
view.addEventListener('focusin', e => { if (e.target.matches('input,textarea')) pendingSnap = JSON.stringify(S); });
function applyField(el) {
  const v = conv(el, el.value);
  const h = location.hash.slice(1);
  const q = h.startsWith('q-') ? Q(h.slice(2)) : null;
  if (el.dataset.q && q) {
    const k = el.dataset.q;
    if (k === 'igvShare') { if (v == null) return false; q.igvShare = Math.max(0, Math.min(1, v)); }
    else if (k === 'designId') q.designId = v || null;
    else if (k === 'pay') { q.pay = v; q.paySplit = null; }
    else q[k] = v;
    return k === 'igvShare' || k === 'margin' ? 'paint' : 'quiet';
  }
  if (el.dataset.r && q) { const r = q.rooms.find(x => x.id === el.closest('[data-rid]').dataset.rid); if (!r) return false; r[el.dataset.r] = v; return el.dataset.r === 'price' ? 'paint' : 'quiet'; }
  if (el.dataset.g && q) { const g = q.groups.find(x => x.id === el.dataset.g); if (g) g.name = v; return 'quiet'; }
  if (el.dataset.l && q) {
    const lid = el.closest('[data-lid]').dataset.lid;
    const l = q.groups.flatMap(g => g.lines).find(x => x.id === lid); if (!l) return false;
    const k = el.dataset.l;
    if (k === 'price') { l.price = v; }
    else if (k === 'qty') l.qty = v == null ? 0 : v;
    else if (k === 'center') l.center = v || null;
    else if (k === 'margin') { l.margin = v; l.price = null; }
    else if (k === 'igv') l.igv = v == null ? null : Math.max(0, Math.min(1, v));
    else l[k] =(k === 'cost' && v == null) ? 0 : v;
    return ['desc', 'note', 'unit'].includes(k) ? 'quiet' : 'paint';
  }
  if (el.dataset.cfg) { const k = el.dataset.cfg; S.cfg[k] = el.dataset.t === 'text' ? v : (v ?? 0); return 'quiet'; }
  if (el.dataset.ins != null) { const i = S.insumos[+el.dataset.ins]; i[el.dataset.k] = el.dataset.t === 'num' ? (v ?? 0) : v; return 'quiet'; }
  if (el.dataset.cen != null) { S.centers[+el.dataset.cen][el.dataset.k] = v; return 'quiet'; }
  if (el.dataset.pk != null) { S.packages[+el.dataset.pk][el.dataset.k] = el.dataset.t === 'num' ? (v ?? 0) : v; return 'quiet'; }
  if (el.dataset.lv != null) { S.levels[+el.dataset.lv][el.dataset.k] = el.dataset.t === 'pct' ? (v ?? 0) : v; return 'quiet'; }
  if (el.dataset.pg != null) { S.payments[+el.dataset.pg][el.dataset.k] = el.dataset.t === 'pct' ? (v ?? 0) : v; return 'quiet'; }
  if (el.dataset.tx != null) { S.texts[+el.dataset.tx][el.dataset.k] = v; return 'quiet'; }
  if (el.dataset.tpl) { const t = S.templates.find(x => x.id === tplSel); t[el.dataset.tpl] = v; return 'quiet'; }
  if (el.dataset.tl != null) { const t = S.templates.find(x => x.id === tplSel); const l = t.lines[+el.dataset.tl]; l[el.dataset.k] = el.dataset.k === 'cost' ? v : el.dataset.t === 'num' ? (v ?? 0) : v; if (el.dataset.k === 'code') delete l.cost; return 'quiet'; }
  return false;
}
view.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.act === 'list-q') { listFilter.q = el.value; const p = el.selectionStart; renderList(); const n = $('#lq'); n.focus(); n.setSelectionRange(p, p); return; }
  if (el.dataset.act === 'cat-q') { catFilter.q = el.value; const p = el.selectionStart; render(); const n = $('#cq'); n.focus(); n.setSelectionRange(p, p); return; }
  if (el.type === 'file' || el.tagName === 'SELECT') return;
  if (pendingSnap) { hist.push(pendingSnap); pendingSnap = null; if (hist.length > 80) hist.shift(); document.getElementById('undo').disabled = false; }
  const r = applyField(el);
  if (!r) return;
  save();
  const h = location.hash.slice(1);
  if (r === 'paint' && h.startsWith('q-')) {
    if (el.id === 'q-igvc') $$('[data-act="q-igv"]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    paintQuote(Q(h.slice(2)));
  }
});
view.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'imp') return importFile(el.files[0]);
  if (el.closest('#gform')) return; // keep what the user is typing
  if (el.dataset.act === 'cat-c') { catFilter.c = el.value; return render(); }
  if (el.dataset.act === 'ctl-q') { ctlSel = el.value; return render(); }
  const h = location.hash.slice(1), q = h.startsWith('q-') ? Q(h.slice(2)) : null;
  if (el.dataset.act === 'q-texts' && q) { snap(); q.texts = el.value; q.notes = [...(S.texts.find(t => t.id === el.value) || { items: [] }).items]; save(); return render(); }
  if (el.dataset.act === 'l-move' && q && el.value) {
    snap(); const lid = el.closest('[data-lid]').dataset.lid;
    const from = q.groups.find(g => g.lines.some(l => l.id === lid)), to = q.groups.find(g => g.id === el.value);
    const i = from.lines.findIndex(l => l.id === lid); to.lines.push(from.lines.splice(i, 1)[0]); openLine = null; save(); render(); toast('Línea movida a ' + to.name); return;
  }
  if (el.tagName === 'SELECT') {
    snap();
    if (el.dataset.k === 'code' && el.dataset.tl != null) { applyField(el); save(); return render(); }
    applyField(el); save();
  }
  setTimeout(render, 0);
});
view.addEventListener('submit', e => {
  if (e.target.id !== 'gform') return;
  e.preventDefault();
  const fd = new FormData(e.target), q = Q(ctlSel);
  const amount = parseNum(fd.get('amount'));
  if (!amount) { toast('Escribe el monto'); return; }
  snap();
  S.gastos.push({ id: uid(), date: fd.get('date'), quote: q.id, center: fd.get('center'), desc: fd.get('desc').trim(), supplier: fd.get('supplier').trim(), doc: fd.get('doc'), amount, igvIncl: !!fd.get('igvIncl') });
  save(); render(); toast('Gasto registrado');
});

/* ---------- events: clicks ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  const h = location.hash.slice(1), q = h.startsWith('q-') || h.startsWith('doc-') ? Q(h.replace(/^(q|doc)-/, '')) : null;
  const lineEl = b.closest('[data-lid]');
  const line = q && lineEl ? q.groups.flatMap(g => g.lines).find(l => l.id === lineEl.dataset.lid) : null;
  const grp = q && lineEl ? q.groups.find(g => g.lines.includes(line)) : (q && b.dataset.g ? q.groups.find(g => g.id === b.dataset.g) : null);
  switch (a) {
    case 'dlg-close': dlg.close(); if (h === 'catalogo') render(); return;
    case 'new-quote': return newQuoteDlg();
    case 'list-st': listFilter.st = b.dataset.v; return render();
    case 'list-k': listFilter.k = b.dataset.v; return render();
    case 'print': return window.print();
    case 'jump': document.getElementById(b.dataset.to)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
    case 'q-status': snap(); q.status = b.dataset.v; break;
    case 'q-pkg': snap(); q.pkg = b.dataset.v; break;
    case 'q-paid': snap(); q.paid = !!b.dataset.v; break;
    case 'r-add': { snap(); const r = roomOf(b.dataset.v); q.rooms.push(r); save(); render(); if (!b.dataset.v) setTimeout(() => document.getElementById(`r-${r.id}-name`)?.focus(), 0); return; }
    case 'r-inc': snap(); q.rooms.find(r => r.id === b.closest('[data-rid]').dataset.rid).inc = b.dataset.v; break;
    case 'r-del': { snap(); const id = b.closest('[data-rid]').dataset.rid; q.rooms = q.rooms.filter(r => r.id !== id); save(); render(); toast('Ambiente eliminado', { label: 'Deshacer', fn: undo }); return; }
    case 'd-obra': { snap(); let o = obraOf(q); const fresh = !o; if (fresh) { o = blankQuote(); S.quotes.push(o); } const n = roomsToObra(q, o); save(); location.hash = '#q-' + o.id; if (n) toast(`${n} ${n === 1 ? 'ambiente pasó' : 'ambientes pasaron'} al presupuesto de obra`); return; }
    case 'q-igv': snap(); q.igvShare = +b.dataset.v; break;
    case 'add-group': snap(); q.groups.push({ id: uid(), name: 'Ambiente ' + (q.groups.length + 1), lines: [] }); save(); render(); setTimeout(() => { const el = document.getElementById('g-' + q.groups.at(-1).id); el.focus(); el.select(); }, 0); return;
    case 'load-tpl': return tplDlg(q);
    case 'group-menu': return groupMenu(q, grp);
    case 'add-line': return pickerDlg(code => { snap(); const l = lineFrom(code); grp.lines.push(l); save(); render(); setTimeout(() => { const el = document.getElementById(`l-${l.id}-qty`); el && (el.focus(), el.select(), el.scrollIntoView({ block: "center" })); }, 60); });
    case 'add-free': { snap(); const l = lineFrom(null, { desc: '', cost: 0 }); grp.lines.push(l); openLine = l.id; save(); render(); setTimeout(() => document.getElementById(`l-${l.id}-desc`)?.focus(), 0); return; }
    case 'l-inc': snap(); line.inc = b.dataset.v; break;
    case 'l-igv': snap(); line.igv = b.dataset.v === '' ? null : +b.dataset.v; break;
    case 'q-split-reset': snap(); q.paySplit = null; break;
    case 'l-auto': snap(); line.price = null; break;
    case 'l-cost': snap(); line.costOv = null; break;
    case 'l-mar': snap(); line.margin = null; line.price = null; break;
    case 'l-more': openLine = openLine === line.id ? null : line.id; return render();
    case 'l-dup': { snap(); const c = clone(line); c.id = uid(); grp.lines.splice(grp.lines.indexOf(line) + 1, 0, c); openLine = null; break; }
    case 'l-swap': return pickerDlg(code => { snap(); const p = P(code); Object.assign(line, { code, desc: p.desc, unit: p.unit, costOv: null, price: null, center: null }); save(); render(); }, 'Cambiar partida');
    case 'l-del': { snap(); grp.lines.splice(grp.lines.indexOf(line), 1); openLine = null; save(); render(); toast('Línea eliminada', { label: 'Deshacer', fn: undo }); return; }
    case 'q-dup': { snap(); const c = clone(q); const n = S.cfg.nextNum++; c.id = uid(); c.num = `${String(n).padStart(4, '0')}-${new Date().getFullYear()}`; c.status = 'Borrador'; c.date = today(); c.project += ' (copia)'; delete c.accepted; delete c.track; if (isD(c)) { c.paid = false; c.rooms.forEach(r => r.id = uid()); } c.groups.forEach(g => { g.id = uid(); g.lines.forEach(l => l.id = uid()); }); S.quotes.push(c); save(); location.hash = '#q-' + c.id; toast('Cotización duplicada'); return; }
    case 'q-save-tpl': { snap(); const t = { id: uid(), name: q.project || 'Plantilla nueva', lines: q.groups.flatMap(g => g.lines.filter(l => l.code && (l.inc || 'Sí') !== 'No').map(l => ({ room: g.name, code: l.code, qty: l.qty, level: l.level, ...(l.costOv != null ? { cost: l.costOv } : {}) }))) }; S.templates.push(t); tplSel = t.id; save(); toast('Guardada como plantilla', { label: 'Ver', fn: () => { location.hash = '#plantillas'; } }); return; }
    case 'q-del': if (!(await confirmDlg(`¿Eliminar la cotización ${q.num}?`))) return; snap(); S.quotes.splice(S.quotes.indexOf(q), 1); save(); location.hash = '#cotizaciones'; toast('Cotización eliminada', { label: 'Deshacer', fn: () => { undo(); } }); return;
    // catalog
    case 'edit-partida': return partidaDialog(b.dataset.code);
    case 'new-partida': { snap(); const n = S.partidas.length + 1; let code = 'PA-' + String(n).padStart(2, '0'); while (P(code)) code += 'x'; S.partidas.push({ code, center: catFilter.c || S.centers[1].code, cat: 'Nueva', desc: 'Nueva partida', unit: 'und', mat: [0, 0, 0], labor: 0, source: '', conf: 'Estimado' }); save(); render(); return partidaDialog(code); }
    case 'del-partida': { const code = dlg.dataset.code; const n = S.quotes.reduce((s, x) => s + x.groups.flatMap(g => g.lines).filter(l => l.code === code).length, 0); dlg.close(); if (!(await confirmDlg(n ? `${code} se usa en ${n} líneas de cotizaciones. ¿Eliminarla igual? Esas líneas pasan a línea libre.` : `¿Eliminar la partida ${code}?`))) return; snap(); S.quotes.forEach(x => x.groups.forEach(g => g.lines.forEach(l => { if (l.code === code) { const lc = lcalc(x, l); Object.assign(l, { code: null, cost: lc.unitCost, center: lc.center }); } }))); S.partidas = S.partidas.filter(p => p.code !== code); delete S.apu[code]; save(); render(); toast('Partida eliminada', { label: 'Deshacer', fn: undo }); return; }
    case 'apu-add': { snap(); (S.apu[dlg.dataset.code] ||= []).push({ ins: S.insumos[0].code, q: 1 }); save(); return partidaDialog(dlg.dataset.code); }
    case 'apu-del': { snap(); const rows = S.apu[dlg.dataset.code]; rows.splice(+b.dataset.n, 1); if (!rows.length) delete S.apu[dlg.dataset.code]; save(); return partidaDialog(dlg.dataset.code); }
    case 'new-insumo': { snap(); let code = 'IN-' + String(S.insumos.length + 1).padStart(3, '0'); while (INS(code)) code += 'x'; S.insumos.push({ code, center: S.centers[1].code, type: 'Material', desc: '', unit: 'und', cost: 0, supplier: '', date: '', source: '', conf: 'Estimado' }); save(); render(); setTimeout(() => document.getElementById(`i-${S.insumos.length - 1}-desc`)?.focus(), 0); return; }
    case 'del-insumo': { const i = S.insumos[+b.dataset.n]; if (Object.values(S.apu).some(r => r.some(x => x.ins === i.code))) { toast('Ese insumo se usa en un APU. Quítalo del APU primero.'); return; } snap(); S.insumos.splice(+b.dataset.n, 1); save(); render(); toast('Insumo eliminado', { label: 'Deshacer', fn: undo }); return; }
    case 'new-center': { snap(); S.centers.push({ code: 'CC-' + String(S.centers.length + 1).padStart(3, '0'), name: 'Nuevo centro', margin: null, owner: '', desc: '' }); save(); render(); return; }
    case 'del-center': { const c = S.centers[+b.dataset.n]; if (S.partidas.some(p => p.center === c.code)) { toast('Hay partidas en ese centro. Muévelas primero.'); return; } snap(); S.centers.splice(+b.dataset.n, 1); save(); render(); return; }
    // templates
    case 'tpl-sel': tplSel = b.dataset.id; return render();
    case 'new-tpl': { snap(); const t = { id: uid(), name: 'Nueva plantilla', lines: [{ room: 'Ambiente', code: S.partidas[0].code, qty: 1, level: null }] }; S.templates.push(t); tplSel = t.id; save(); render(); setTimeout(() => { const el = $('#t-name'); el.focus(); el.select(); }, 0); return; }
    case 'tpl-del': { const t = S.templates.find(x => x.id === tplSel); if (!(await confirmDlg(`¿Eliminar la plantilla ${t.name}?`))) return; snap(); S.templates.splice(S.templates.indexOf(t), 1); save(); render(); toast('Plantilla eliminada', { label: 'Deshacer', fn: undo }); return; }
    case 'tl-add': { snap(); const t = S.templates.find(x => x.id === tplSel); const last = t.lines.at(-1); t.lines.push({ room: last ? last.room : 'Ambiente', code: S.partidas[0].code, qty: 1, level: null }); break; }
    case 'tl-del': { snap(); S.templates.find(x => x.id === tplSel).lines.splice(+b.dataset.n, 1); break; }
    // control
    case 'g-del': { snap(); S.gastos = S.gastos.filter(g => g.id !== b.dataset.id); save(); render(); toast('Gasto eliminado', { label: 'Deshacer', fn: undo }); return; }
    // settings
    case 'lv-add': snap(); S.levels.push({ name: 'Nuevo nivel', pct: 0, desc: '' }); break;
    case 'lv-del': snap(); S.levels.splice(+b.dataset.n, 1); break;
    case 'pg-add': snap(); S.payments.push({ id: uid(), name: '50% / 50%', first: 0.5, splits: [0.5, 0.5], text: '50% de adelanto. 50% a la entrega.' }); break;
    case 'pg-n': { const p = S.payments[+b.dataset.n], k = +b.dataset.v, old = planSplits(p); if (old.length === k) return; snap();
      const sp = ({ 2: [50, 50], 3: [50, 30, 20], 4: [40, 20, 20, 20] })[k].map(x => x / 100);
      if (autoName(p.name)) p.name = sp.map(x => pctNum(x) + '%').join(' / ');
      p.text = retext(p.text, old, sp); p.splits = sp; p.first = sp[0]; break; }
    case 'pg-del': if (S.payments.length < 2) return; snap(); S.payments.splice(+b.dataset.n, 1); break;
    case 'tx-add': snap(); S.texts.push({ id: uid(), name: 'Nuevo juego', items: [] }); break;
    case 'tx-del': snap(); S.texts.splice(+b.dataset.n, 1); break;
    case 'export': return exportFile();
    case 'reset': if (!(await confirmDlg('¿Reemplazar todo por los datos de ejemplo? Descarga un respaldo antes si quieres guardar lo actual.', 'Reemplazar'))) return; snap(); reset(); save(); location.hash = '#cotizaciones'; render(); toast('Datos de ejemplo cargados', { label: 'Deshacer', fn: undo }); return;
    default: return;
  }
  save(); render();
});
/* ---------- events: payment split slider (drag, touch and keyboard) ---------- */
const readSplit = sp => sp.dataset.p.split(',').map(Number);
const snapTo = (v, dir) => (dir > 0 ? Math.floor(v / 10 + 1e-9) * 10 + 10 : Math.ceil(v / 10 - 1e-9) * 10 - 10);
function setCut(sp, k, value, gesture) {
  const pcts = readSplit(sp), cum = cumOf(pcts);
  const lo = k > 0 ? cum[k - 1] : 0, hi = k < cum.length - 1 ? cum[k + 1] : 100;
  const v = Math.max(lo, Math.min(hi, value));
  if (v === cum[k]) return false;
  cum[k] = v;
  const next = [...cum, 100].map((c, i) => c - (i ? [...cum, 100][i - 1] : 0));
  if (gesture && !gesture.snapped) { snap(); gesture.snapped = true; } else if (!gesture) snap();
  const id = sp.dataset.split;
  if (id === 'q') {
    const h = location.hash.slice(1), q = h.startsWith('q-') ? Q(h.slice(2)) : null; if (!q) return false;
    q.paySplit = next.map(x => x / 100);
    splitPaint(sp, next); save(); paintQuote(q);
  } else {
    const n = +id.slice(2), p = S.payments[n]; if (!p) return false;
    const old = planSplits(p), sp2 = next.map(x => x / 100);
    if (autoName(p.name)) { p.name = next.map(x => x + '%').join(' / '); const nm = document.getElementById(`pg-${n}-name`); if (nm) nm.value = p.name; }
    p.text = retext(p.text, old, sp2); p.splits = sp2; p.first = sp2[0];
    const tx = document.getElementById(`pg-${n}-text`); if (tx) tx.value = p.text;
    splitPaint(sp, next); save();
  }
  return true;
}
let drag = null;
document.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  const tr = e.target.closest('[data-track]'); if (!tr) return;
  const sp = tr.closest('.split'), cum = cumOf(readSplit(sp)), rect = tr.getBoundingClientRect();
  const at = x => Math.max(0, Math.min(100, Math.round(((x - rect.left) / rect.width) * 10) * 10));
  const kn = e.target.closest('[data-knob]');
  let cands;
  if (kn) { const c = cum[+kn.dataset.knob]; cands = cum.map((v, i) => (v === c ? i : -1)).filter(i => i >= 0); }
  else { const v = at(e.clientX); let best = 0; cum.forEach((c, i) => { if (Math.abs(c - v) < Math.abs(cum[best] - v)) best = i; }); cands = cum.map((c, i) => (c === cum[best] ? i : -1)).filter(i => i >= 0); }
  drag = { sp, at, cands, k: cands.length === 1 ? cands[0] : null, gesture: { snapped: false }, id: e.pointerId };
  e.preventDefault();
  if (!kn) { const m = drag.k; if (m != null) setCut(sp, m, at(e.clientX), drag.gesture); }
  if (kn) kn.focus({ preventScroll: true }); else $('[data-knob]', sp)?.focus({ preventScroll: true });
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const v = drag.at(e.clientX), cum = cumOf(readSplit(drag.sp));
  if (drag.k == null) { const c = cum[drag.cands[0]]; if (v === c) return; drag.k = v < c ? drag.cands[0] : drag.cands.at(-1); }
  setCut(drag.sp, drag.k, v, drag.gesture);
  $(`[data-knob="${drag.k}"]`, drag.sp)?.focus({ preventScroll: true });
});
const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);
document.addEventListener('keydown', e => {
  const kn = e.target.closest && e.target.closest('[data-knob]'); if (!kn) return;
  const sp = kn.closest('.split'), k = +kn.dataset.knob, cum = cumOf(readSplit(sp)), c = cum[k];
  let v = null;
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = snapTo(c, 1);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = snapTo(c, -1);
  else if (e.key === 'Home') v = 0;
  else if (e.key === 'End') v = 100;
  if (v == null) return;
  e.preventDefault();
  setCut(sp, k, v, null);
});
dlg.addEventListener('input', e => {
  const el = e.target, code = dlg.dataset.code, p = code && P(code); if (!p) return;
  const v = conv(el, el.value);
  if (el.dataset.p) { const k = el.dataset.p; if (k.startsWith('mat')) p.mat[+k[3]] = v ?? 0; else if (k === 'labor') p.labor = v ?? 0; else p[k] = v; save(); }
  if (el.dataset.apu != null && el.dataset.k === 'q') { S.apu[code][+el.dataset.apu].q = v ?? 0; save(); }
});
dlg.addEventListener('change', e => {
  const el = e.target, code = dlg.dataset.code, p = code && P(code); if (!p) return;
  if (el.dataset.apu != null && el.dataset.k === 'ins') S.apu[code][+el.dataset.apu].ins = el.value;
  else if (el.dataset.p && el.tagName === 'SELECT') p[el.dataset.p] = el.value;
  save(); setTimeout(() => partidaDialog(code), 0);
});
dlg.addEventListener('close', () => { if (location.hash === '#catalogo') render(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
view.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr.click')) e.target.click(); });
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !e.target.matches('input,textarea') && !dlg.open) { e.preventDefault(); undo(); }
});
document.getElementById('undo').addEventListener('click', undo);

/* ---------- backup ---------- */
function exportFile() {
  const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `cotizador-afd-respaldo-${today()}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Respaldo descargado');
}
function importFile(file) {
  if (!file) return;
  file.text().then(t => {
    const d = JSON.parse(t);
    if (!d || !Array.isArray(d.quotes) || !Array.isArray(d.partidas) || !d.cfg) throw new Error('bad');
    snap(); S = d; migrate(); save(); render(); toast('Respaldo cargado', { label: 'Deshacer', fn: undo });
  }).catch(() => toast('Ese archivo no es un respaldo del cotizador'));
}

/* ---------- start ---------- */
window.__afd = { get S() { return S; }, qcalc, lcalc, isD, gateText, tour: { begin: tourBegin, end: tourEnd, drop: tourDrop, get active() { return !!tourSnap; } } };
Object.assign(window.__afd, { view, esc, money, clone, today, longDate, save, writeNow, render, snap, toast, undo, Q, payOf, pkgOf, splitsOf, payText });
load();
render();
document.dispatchEvent(new Event('afd-ready'));
}

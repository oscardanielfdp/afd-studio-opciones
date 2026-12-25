/* Empaqueta la propuesta dentro del enlace: el cliente la abre sin servidor ni cuenta. Solo viajan datos del cliente, nunca costos ni márgenes. */
window.AFD_CODEC = (() => {
  const b64 = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const un64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (u8, tr) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(tr)).arrayBuffer());
  return {
    async pack(o) { const u = new TextEncoder().encode(JSON.stringify(o)); return window.CompressionStream ? 'z' + b64(await pipe(u, new CompressionStream('deflate-raw'))) : 'j' + b64(u); },
    async unpack(t) { const u = un64(t.slice(1)); return JSON.parse(new TextDecoder().decode(t[0] === 'z' ? await pipe(u, new DecompressionStream('deflate-raw')) : u)); }
  };
})();
/* Cuentas de la propuesta: las mismas del cotizador (redondeo a 2 decimales y reparto de pagos). */
window.AFD_SUM = (() => {
  const r2 = v => Math.round((+v || 0) * 100) / 100;
  function pays(sub, igv, splits) {
    let cum = 0, pb = 0, pi = 0;
    return splits.map((p, i) => { cum += Math.round(p * 10000); const f = i === splits.length - 1 ? 1 : cum / 10000, cb = r2(sub * f), ci = r2(igv * f);
      const o = { pct: p, base: r2(cb - pb), igv: r2(ci - pi) }; o.total = r2(o.base + o.igv); pb = cb; pi = ci; return o; });
  }
  return { r2, calc(d, extras = []) {
    let sub = 0, igv = 0; const g = [];
    d.groups.forEach((gr, gi) => { let gs = 0; gr.l.forEach((l, li) => { if (l.o && !extras.includes(gi + '.' + li)) return; sub += l.t; igv += l.i; gs += l.t; }); g.push(r2(gs)); });
    sub = r2(sub); igv = r2(igv); return { sub, igv, total: r2(sub + igv), groups: g, pays: pays(sub, igv, d.pay) };
  } };
})();

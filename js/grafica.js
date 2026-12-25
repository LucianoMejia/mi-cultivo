/* Gráficas SVG con cruz y lectura al pasar el mouse o el dedo. */
(function(){
'use strict';
const MC = window.MC, NS = 'http://www.w3.org/2000/svg', MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const el = (n, a, p, t) => { const e = document.createElementNS(NS, n); for(const k in a) e.setAttribute(k, a[k]); if(t !== undefined) e.textContent = t; if(p) p.appendChild(e); return e; };
MC.num = (v, d = 0) => Number.isFinite(v) ? v.toLocaleString('es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
MC.fecha = (d, corto) => { const f = new Date(d * 864e5); return f.getUTCDate() + ' ' + MES[f.getUTCMonth()] + (corto ? '' : ' ' + f.getUTCFullYear()); };
const tip = () => document.getElementById('gtip');
MC.ocultarTip = () => tip().classList.remove('show');
MC.mostrarTip = (x, y, lineas) => { const t = tip(); t.replaceChildren(...lineas.map((l, i) => { const e = document.createElement(i ? 'div' : 'b'); e.textContent = l; return e; })); const r = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + 'px'; t.style.top = Math.max(8, y - r.height - 12) + 'px'; t.classList.add('show'); };
/* o: {h, x:[a,b], y:[a,b], marcasY, capas:[{t:'linea|puntos|barras|banda', d:[{x,y,..}], color, ...}], sel, lineasV, lineaH, leer(x)->{x,lineas}, clic(x), tiempo, titulo} */
MC.grafica = (caja, o) => {
  const obs = new ResizeObserver(() => { if(caja.isConnected) pintar(); else obs.disconnect(); });
  function pintar(){
    const W = caja.clientWidth; if(!W) return; const H = o.h, I = 30, D = 6, T = 14, B = 20;
    const X = v => I + (v - o.x[0]) / (o.x[1] - o.x[0] || 1) * (W - I - D), Y = v => T + (1 - (v - o.y[0]) / (o.y[1] - o.y[0])) * (H - T - B);
    const s = el('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': o.titulo });
    for(const v of o.marcasY){ el('line', { x1: I, x2: W - D, y1: Y(v), y2: Y(v), class: 'eje' }, s); el('text', { x: I - 6, y: Y(v) + 4, 'text-anchor': 'end' }, s, MC.num(v, o.decY ?? 0)); }
    if(o.tiempo){ const a = new Date(o.x[0] * 864e5), n = (o.x[1] - o.x[0]) / 30.4, paso = Math.max(1, Math.ceil(n / (W / 52))); let y = a.getUTCFullYear(), m = a.getUTCMonth() + 1;
      for(let q = 0; ; q++, m += paso){ const d = Date.UTC(y, m, 1) / 864e5; if(d > o.x[1]) break; if(X(d) > W - 14) break; const f = new Date(d * 864e5); el('text', { x: X(d), y: H - 4, 'text-anchor': 'middle' }, s, MES[f.getUTCMonth()] + (f.getUTCMonth() < paso ? ' ' + String(f.getUTCFullYear()).slice(2) : '')); el('line', { x1: X(d), x2: X(d), y1: H - B, y2: H - B + 4, class: 'eje' }, s); } }
    else (o.marcasX || []).forEach(v => el('text', { x: X(v), y: H - 4, 'text-anchor': 'middle' }, s, MC.num(v)));
    (o.lineasV || []).forEach(l => { el('line', { x1: X(l.x), x2: X(l.x), y1: T, y2: H - B, stroke: 'var(--ink-faint)', 'stroke-dasharray': '3 3' }, s); el('text', { x: X(l.x) + (X(l.x) > W - 60 ? -5 : 5), y: T + 4, 'text-anchor': X(l.x) > W - 60 ? 'end' : 'start' }, s, l.n); });
    for(const c of o.capas){
      const P = c.d.filter(p => Number.isFinite(p.y));
      if(c.t === 'banda') el('path', { d: P.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(Math.min(o.y[1], p.y + c.err)).toFixed(1)).join('') + [...P].reverse().map(p => 'L' + X(p.x).toFixed(1) + ' ' + Y(Math.max(o.y[0], p.y - c.err)).toFixed(1)).join('') + 'Z', fill: c.color, opacity: .13 }, s);
      if(c.t === 'linea' && P.length) el('path', { d: P.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(''), fill: 'none', stroke: c.color, 'stroke-width': c.ancho || 2, 'stroke-linejoin': 'round', ...(c.guion ? { 'stroke-dasharray': c.guion } : {}), ...(c.op ? { opacity: c.op } : {}) }, s);
      if(c.t === 'barras'){ const w = Math.max(1, Math.min(14, (W - I - D) / (o.x[1] - o.x[0]) * (c.cada || 1) - 1.5)); P.forEach(p => p.y > 0 && el('rect', { x: X(p.x) - w / 2, y: Y(p.y), width: w, height: Math.max(0, Y(0) - Y(p.y)), rx: Math.min(2, w / 2), fill: c.color, opacity: c.op || 1 }, s)); }
      if(c.t === 'puntos') P.forEach(p => el('circle', { cx: X(p.x), cy: Y(p.y), r: c.r || 3.5, ...(p.hueco ? { fill: 'var(--panel)', stroke: 'var(--ink-faint)', 'stroke-width': 1.5 } : { fill: c.color, stroke: 'var(--panel)', 'stroke-width': 1 }) }, s));
    }
    if(o.lineaH){ el('line', { x1: I, x2: W - D, y1: Y(o.lineaH.y), y2: Y(o.lineaH.y), stroke: 'var(--bajo)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, s); el('text', { x: W - D, y: Y(o.lineaH.y) - 5, 'text-anchor': 'end', class: 'dir' }, s, o.lineaH.n); }
    if(o.sel !== undefined && o.sel >= o.x[0] && o.sel <= o.x[1]) el('line', { x1: X(o.sel), x2: X(o.sel), y1: T, y2: H - B, class: 'sel' }, s);
    const cruz = el('line', { y1: T, y2: H - B, class: 'cruz', visibility: 'hidden' }, s);
    const lee = e => { const r = s.getBoundingClientRect(); return o.leer(o.x[0] + (e.clientX - r.left - I) / (W - I - D) * (o.x[1] - o.x[0]), o.y[1] - (e.clientY - r.top - T) / (H - T - B) * (o.y[1] - o.y[0])); };
    if(o.leer){ s.addEventListener('pointermove', e => { const q = lee(e); if(!q) return; cruz.setAttribute('x1', X(q.x)); cruz.setAttribute('x2', X(q.x)); cruz.setAttribute('visibility', 'visible'); MC.mostrarTip(e.clientX, e.clientY, q.lineas); }); const f = () => { cruz.setAttribute('visibility', 'hidden'); MC.ocultarTip(); }; s.addEventListener('pointerleave', f); s.addEventListener('pointercancel', f); }
    if(o.clic){ s.style.cursor = 'pointer'; s.addEventListener('click', e => { MC.ocultarTip(); o.clic(lee(e)); }); }
    caja.replaceChildren(s);
  }
  caja.classList.add('graf'); obs.observe(caja); pintar();
};
})();

/* Mi Cultivo: análisis de una foto RGB de dron. Trabaja sobre {width,height,data} (RGBA). */
(function(raiz){
'use strict';
const MC = raiz.MC;
const rasgos = (r, g, b) => { const s = r + g + b || 1; return [r / s, g / s, (2 * g - r - b) / s, s / 765]; };

/* Umbral de Otsu sobre el exceso de verde (ExG) */
MC.umbralOtsu = v => { const H = new Float64Array(256), a = -.5, z = 1; for(const x of v) H[Math.max(0, Math.min(255, Math.floor((x - a) / (z - a) * 256)))]++;
  const n = v.length; let tot = 0; for(let i = 0; i < 256; i++) tot += i * H[i]; let w = 0, s = 0, mejor = 0, ini = 0, fin = 0;
  for(let i = 0; i < 256; i++){ w += H[i]; if(!w || w === n) continue; s += i * H[i]; const d = w * (n - w) * (s / w - (tot - s) / (n - w)) ** 2; if(d > mejor * (1 + 1e-12)){ mejor = d; ini = fin = i; } else if(Math.abs(d - mejor) <= mejor * 1e-12) fin = i; }
  return a + ((ini + fin) / 2 + 1) / 256 * (z - a); };

/* Clasificador bayesiano gaussiano entrenado con los puntos que marca la persona */
const entrenar = m => { const f = c => { const X = m.filter(q => q.c === c).flatMap(q => q.px.map(p => rasgos(...p))); if(X.length < 5) return null; return X[0].map((_, j) => { const mu = MC.media(X.map(x => x[j])); return [mu, Math.max(4e-4, MC.media(X.map(x => (x[j] - mu) ** 2)) * 1.5)]; }); };
  const v = f(1), s = f(0); if(!v || !s) return null; const lp = (p, x) => p.reduce((t, [mu, va], j) => t - .5 * Math.log(va) - (x[j] - mu) ** 2 / (2 * va), 0); return x => lp(v, x) > lp(s, x); };

/* muestras: [{x,y,c}] con c = 1 planta, 0 suelo */
MC.clasificarFoto = (img, muestras = []) => {
  const { width: w, height: h, data: D } = img, n = w * h, m = new Uint8Array(n), exg = new Float32Array(n); let s = 0;
  for(let i = 0; i < n; i++){ const r = D[i * 4], g = D[i * 4 + 1], b = D[i * 4 + 2], t = r + g + b || 1; exg[i] = (2 * g - r - b) / t; s += exg[i]; }
  const R = 3, mod = entrenar(muestras.map(q => { const px = []; for(let a = -R; a <= R; a++) for(let b = -R; b <= R; b++){ const x = Math.round(q.x) + b, y = Math.round(q.y) + a; if(x >= 0 && y >= 0 && x < w && y < h){ const i = (y * w + x) * 4; px.push([D[i], D[i + 1], D[i + 2]]); } } return { c: q.c, px }; }));
  let umbral = null;
  if(mod) for(let i = 0; i < n; i++) m[i] = mod(rasgos(D[i * 4], D[i * 4 + 1], D[i * 4 + 2])) ? 1 : 0;
  else{ const mu = []; const paso = Math.max(1, Math.floor(n / 60000)); for(let i = 0; i < n; i += paso) mu.push(exg[i]); umbral = Math.max(.05, Math.min(.25, MC.umbralOtsu(mu))); for(let i = 0; i < n; i++) m[i] = exg[i] > umbral ? 1 : 0; }
  let c = 0; for(let i = 0; i < n; i++) c += m[i];
  return { m, w, h, fcv: c / n, exg: s / n, umbral, entrenado: !!mod };
};

/* Perfil de vegetación perpendicular a los surcos: fracción cubierta por cada línea de ancho `bin` */
const perfil = (P, ang, w, h, bin) => { const c = Math.cos(ang), s = Math.sin(ang), L = Math.hypot(w, h), nb = Math.ceil(L / bin) + 1, a = new Float64Array(nb), t = new Float64Array(nb);
  for(let i = 0; i < P.length; i += 3){ const q = Math.floor(((P[i] - w / 2) * -s + (P[i + 1] - h / 2) * c + L / 2) / bin); t[q]++; a[q] += P[i + 2]; } const min = P.length / 3 / nb * .25; return a.map((v, i) => t[i] > min ? v / t[i] : NaN); };
const sinTendencia = (p, r) => p.map((v, i) => { if(Number.isNaN(v)) return NaN; let s = 0, n = 0; for(let k = Math.max(0, i - r); k <= Math.min(p.length - 1, i + r); k++) if(!Number.isNaN(p[k])){ s += p[k]; n++; } return v - s / n; });
const varianza = p => { let s = 0, n = 0; for(const v of p) if(!Number.isNaN(v)){ s += v * v; n++; } return n ? s / n : 0; };

/* Busca los surcos (rectos y paralelos) y mide los tramos sin plantas.
   op.surco = distancia entre surcos en metros; op.hueco = largo mínimo de una falla en metros. */
MC.surcos = (cl, op) => {
  const { m, w, h } = cl, az = MC.azar(3), N = Math.min(60000, w * h), P = new Float32Array(N * 3);
  for(let i = 0; i < N; i++){ const x = Math.floor(az() * w), y = Math.floor(az() * h); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = m[y * w + x]; }
  const bin = Math.max(2, Math.hypot(w, h) / 500), nota = a => varianza(sinTendencia(perfil(P, a, w, h, bin), 25));
  let ang = 0, top = -1; const buscar = (a, z, p) => { for(let g = a; g <= z; g += p){ const v = nota(g * Math.PI / 180); if(v > top){ top = v; ang = g; } } }; buscar(0, 179, 1); { const a = ang; buscar(a - 1, a + 1, .1); }
  const A = ang * Math.PI / 180, fino = Math.max(1, bin / 2), pf = sinTendencia(perfil(P, A, w, h, fino), Math.round(50)), L = Math.hypot(w, h);
  /* Distancia entre surcos: primer máximo claro de la autocorrelación */
  const ac = k => { let s = 0, n = 0; for(let i = 0; i + k < pf.length; i++) if(!Number.isNaN(pf[i]) && !Number.isNaN(pf[i + k])){ s += pf[i] * pf[i + k]; n++; } return n > 10 ? s / n : 0; };
  const c0 = varianza(pf), C = []; for(let k = 0; k < Math.min(pf.length / 2.5, 200); k++) C[k] = ac(k) / (c0 || 1);
  let k = 1; while(k < C.length && C[k] > 0) k++; let mejor = 0; for(let i = k; i < C.length - 1; i++) if(C[i] > mejor) mejor = C[i]; let lag = 0; for(let i = Math.max(k, 3); i < C.length - 1; i++) if(C[i] >= C[i - 1] && C[i] >= C[i + 1] && C[i] > mejor * .75){ lag = i; break; }
  if(!lag || mejor < .25 || c0 < 2e-4) return { ok: false, conf: mejor };
  const u = C[lag - 1], v = C[lag], z = C[lag + 1], sub = u - 2 * v + z ? .5 * (u - z) / (u - 2 * v + z) : 0, sep = (lag + sub) * fino;
  /* Fase del peine y ajuste de cada surco a su máximo local */
  let f0 = 0, fm = -Infinity; const val = q => { const i = Math.floor(q / fino); return i >= 0 && i < pf.length && !Number.isNaN(pf[i]) ? pf[i] : 0; };
  for(let f = 0; f < sep; f += fino / 2){ let s = 0; for(let q = f; q < L; q += sep) s += val(q); if(s > fm){ fm = s; f0 = f; } }
  const c = Math.cos(A), s = Math.sin(A), mpp = op.surco / sep, minHueco = Math.max(4, op.hueco / mpp), ancho = sep * .5, filas = []; let total = 0, vacio = 0;
  for(let q0 = f0; q0 < L; q0 += sep){
    let q = q0, bm = -Infinity; for(let d = -sep * .2; d <= sep * .2; d += fino){ const x = val(q0 + d) - Math.abs(d) / sep * .1; if(x > bm){ bm = x; q = q0 + d; } }
    const off = q + fino / 2 - L / 2, E = []; // recorrido a lo largo del surco
    for(let t = -L / 2; t <= L / 2; t++){ const x = w / 2 + t * c - off * s, y = h / 2 + t * s + off * c; if(x < 0 || y < 0 || x >= w || y >= h){ if(E.length) break; continue; } let a = 0, n = 0; for(let e = -ancho / 2; e <= ancho / 2; e += Math.max(1, ancho / 14)){ const X = Math.round(x - e * s), Y = Math.round(y + e * c); if(X >= 0 && Y >= 0 && X < w && Y < h){ n++; a += m[Y * w + X]; } } E.push([x, y, n ? a / n : 0]); }
    if(E.length < sep * 1.5) continue;
    const r = Math.max(1, Math.round(minHueco * .08)), lleno = E.map((_, i) => { let a = 0, n = 0; for(let j = Math.max(0, i - r); j <= Math.min(E.length - 1, i + r); j++){ a += E[j][2]; n++; } return a / n > .12; });
    const huecos = []; let i = 0; while(i < E.length){ if(lleno[i]){ i++; continue; } let j = i; while(j < E.length && !lleno[j]) j++; if(j - i >= minHueco){ huecos.push([E[i][0], E[i][1], E[j - 1][0], E[j - 1][1], (j - i) * mpp]); vacio += j - i; } i = j; }
    total += E.length; filas.push({ a: [E[0][0], E[0][1]], b: [E[E.length - 1][0], E[E.length - 1][1]], huecos });
  }
  const largos = filas.flatMap(f => f.huecos.map(q => q[4]));
  return { ok: true, conf: mejor, angulo: ang, sepPx: sep, cmPx: mpp * 100, filas, metros: total * mpp, vacios: vacio * mpp, pct: total ? vacio / total * 100 : 0, huecos: largos.length, mayor: largos.length ? Math.max(...largos) : 0, ha: w * h * mpp * mpp / 10000 };
};

/* Foto simulada para probar la herramienta sin vuelo. Devuelve también la despoblación con que se dibujó. */
MC.fotoSimulada = (w = 1200, h = 800, { grados = 17, sep = 62, falla = .14, semilla = 11 } = {}) => {
  const az = MC.azar(semilla), D = new Uint8ClampedArray(w * h * 4), A = grados * Math.PI / 180, c = Math.cos(A), s = Math.sin(A);
  const G = 24, gw = Math.ceil(w / G) + 2, gh = Math.ceil(h / G) + 2, rd = Float32Array.from({ length: gw * gh }, () => az()), ruido = (x, y) => { const i = x / G | 0, j = y / G | 0, u = x / G - i, v = y / G - j, k = j * gw + i; return (rd[k] * (1 - u) + rd[k + 1] * u) * (1 - v) + (rd[k + gw] * (1 - u) + rd[k + gw + 1] * u) * v; };
  for(let y = 0; y < h; y++) for(let x = 0; x < w; x++){ const i = (y * w + x) * 4, t = ruido(x, y), g = (az() - .5) * 22, q = (x * -s + y * c) / sep, som = Math.cos(2 * Math.PI * q) * 7; D[i] = 146 + t * 34 + g - som; D[i + 1] = 112 + t * 28 + g - som; D[i + 2] = 84 + t * 22 + g - som; D[i + 3] = 255; }
  const L = Math.hypot(w, h); let tot = 0, vac = 0;
  for(let q = -L; q < L; q += sep){ let t = -L; while(t < L){ const hueco = az() < falla * .42, lar = hueco ? 60 + az() * 150 : 90 + az() * 420;
    for(let e = 0; e < lar; e++){ const x = (t + e) * c - q * s, y = (t + e) * s + q * c; if(x >= 0 && y >= 0 && x < w && y < h){ tot++; if(hueco) vac++; } }
    if(!hueco) for(let e = 9; e < lar - 8; e += 5){ const cx = (t + e) * c - (q + (az() - .5) * 8) * s, cy = (t + e) * s + (q + (az() - .5) * 8) * c; if(cx < -40 || cy < -40 || cx > w + 40 || cy > h + 40) continue;
      for(let k = 0; k < 4; k++){ const a = az() * 6.283, l = 9 + az() * 12, v = .72 + az() * .5; for(let z = 0; z < l; z += .7){ const X = cx + Math.cos(a) * z, Y = cy + Math.sin(a) * z, g = 1.9 * (1 - z / l) + .5; for(let yy = Math.floor(Y - g); yy <= Y + g; yy++) for(let xx = Math.floor(X - g); xx <= X + g; xx++) if(xx >= 0 && yy >= 0 && xx < w && yy < h){ const i = (yy * w + xx) * 4; D[i] = 74 * v; D[i + 1] = 132 * v; D[i + 2] = 48 * v; } } } }
    t += lar; } }
  return { width: w, height: h, data: D, real: vac / tot * 100 };
};
})(typeof window === 'undefined' ? globalThis : window);

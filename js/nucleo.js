/* Mi Cultivo: cálculos puros (sin DOM ni red). Todo cuelga de MC. */
(function(raiz){
'use strict';
const MC = raiz.MC = raiz.MC || {};
const DIA = 86400000;

/* ---------- Fechas (siempre AAAA-MM-DD, tratadas en UTC) ---------- */
MC.dia = s => Math.round(Date.parse(s + 'T00:00:00Z') / DIA);
MC.iso = d => new Date(d * DIA).toISOString().slice(0, 10);
MC.hoy = () => { const d = new Date(); return MC.dia(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); };

/* ---------- Estadística ---------- */
const media = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
const cuantil = (a, q) => { if(!a.length) return NaN; const b = Float64Array.from(a).sort(); const p = (b.length - 1) * q, i = Math.floor(p); return b[i] + (b[Math.min(i + 1, b.length - 1)] - b[i]) * (p - i); };
const mediana = a => cuantil(a, .5);
MC.media = media; MC.mediana = mediana; MC.cuantil = cuantil;
MC.azar = semilla => () => { semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- Proyección UTM (WGS84) ---------- */
const A = 6378137, F = 1 / 298.257223563, K0 = .9996, E2 = F * (2 - F), EP2 = E2 / (1 - E2);
MC.aUTM = (lon, lat, epsg) => {
  const zona = epsg % 100, sur = epsg >= 32700, r = Math.PI / 180;
  const f = lat * r, l = (lon - (zona * 6 - 183)) * r, s = Math.sin(f), c = Math.cos(f), t = Math.tan(f);
  const N = A / Math.sqrt(1 - E2 * s * s), T = t * t, C = EP2 * c * c, a = c * l;
  const M = A * ((1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256) * f - (3 * E2 / 8 + 3 * E2 ** 2 / 32 + 45 * E2 ** 3 / 1024) * Math.sin(2 * f) + (15 * E2 ** 2 / 256 + 45 * E2 ** 3 / 1024) * Math.sin(4 * f) - (35 * E2 ** 3 / 3072) * Math.sin(6 * f));
  const x = K0 * N * (a + (1 - T + C) * a ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5 / 120) + 500000;
  const y = K0 * (M + N * t * (a * a / 2 + (5 - T + 9 * C + 4 * C * C) * a ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6 / 720));
  return [x, sur ? y + 1e7 : y];
};
MC.deUTM = (x, y, epsg) => {
  const zona = epsg % 100; if(epsg >= 32700) y -= 1e7; x -= 500000;
  const M = y / K0, mu = M / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), C = EP2 * c * c, T = t * t, N = A / Math.sqrt(1 - E2 * s * s), R = A * (1 - E2) / (1 - E2 * s * s) ** 1.5, D = x / (N * K0);
  const lat = p - (N * t / R) * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * EP2) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * EP2 - 3 * C * C) * D ** 6 / 720);
  const lon = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * EP2 + 24 * T * T) * D ** 5 / 120) / c;
  return [lon * 180 / Math.PI + zona * 6 - 183, lat * 180 / Math.PI];
};

/* ---------- Geometría del lote: anillo = [[lon,lat],...] sin repetir el último ---------- */
MC.areaHa = anillo => {
  if(anillo.length < 3) return 0;
  const lat0 = media(anillo.map(p => p[1])) * Math.PI / 180;
  const kx = 111412.84 * Math.cos(lat0) - 93.5 * Math.cos(3 * lat0), ky = 111132.92 - 559.82 * Math.cos(2 * lat0) + 1.175 * Math.cos(4 * lat0);
  let s = 0; const [ox, oy] = anillo[0];
  for(let i = 0; i < anillo.length; i++){ const p = anillo[i], q = anillo[(i + 1) % anillo.length]; s += (p[0] - ox) * kx * (q[1] - oy) * ky - (q[0] - ox) * kx * (p[1] - oy) * ky; }
  return Math.abs(s) / 2 / 10000;
};
MC.caja = anillo => { const x = anillo.map(p => p[0]), y = anillo.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
MC.centro = anillo => { const b = MC.caja(anillo); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
MC.seCruza = anillo => {
  const n = anillo.length, d = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for(let i = 0; i < n; i++) for(let j = i + 2; j < n; j++){
    if(i === 0 && j === n - 1) continue;
    const a = anillo[i], b = anillo[i + 1], c = anillo[j], e = anillo[(j + 1) % n];
    if(d(a, b, c) * d(a, b, e) < 0 && d(c, e, a) * d(c, e, b) < 0) return true;
  }
  return false;
};
const dentro = (x, y, r) => { let si = false; for(let i = 0, j = r.length - 1; i < r.length; j = i++){ if((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) si = !si; } return si; };
/* Rejilla de 10 m alineada con Sentinel-2 y máscara de los píxeles cuyo centro cae dentro del lote */
MC.rejilla = (anillo, epsg) => {
  const u = anillo.map(p => MC.aUTM(p[0], p[1], epsg)), xs = u.map(p => p[0]), ys = u.map(p => p[1]);
  const x0 = Math.floor(Math.min(...xs) / 20) * 20, x1 = Math.ceil(Math.max(...xs) / 20) * 20, y0 = Math.floor(Math.min(...ys) / 20) * 20, y1 = Math.ceil(Math.max(...ys) / 20) * 20;
  const w = (x1 - x0) / 10, h = (y1 - y0) / 10, mascara = new Uint8Array(w * h); let n = 0;
  for(let j = 0; j < h; j++) for(let i = 0; i < w; i++) if(dentro(x0 + i * 10 + 5, y1 - j * 10 - 5, u)){ mascara[j * w + i] = 1; n++; }
  return { epsg, x0, y1, x1, y0, w, h, n, mascara };
};

/* ---------- NDVI empaquetado en un byte: 0 = sin dato ---------- */
MC.empacar = v => Math.max(1, Math.min(255, Math.round((v + .2) / 1.2 * 254) + 1));
MC.abrir = b => (b - 1) / 254 * 1.2 - .2;

/* ---------- Cobertura vegetal (FCV) a partir del NDVI ---------- */
MC.fcv = (ndvi, p) => Math.max(0, Math.min(1, (ndvi - p.ndviSuelo) / (p.ndviPlena - p.ndviSuelo)));

/* Marca fechas con caída aislada (bruma o nube que la máscara no vio) */
MC.depurar = obs => {
  obs.forEach(o => o.dudosa = false);
  for(let i = 1; i < obs.length - 1; i++){
    let a = i - 1; while(a > 0 && obs[a].dudosa) a--;
    const p = obs[a], q = obs[i + 1], o = obs[i];
    if(q.d - p.d > 45) continue;
    if(Math.min(p.ndvi, q.ndvi) - o.ndvi > .15 && Math.abs(p.ndvi - q.ndvi) < .2) o.dudosa = true; // tras una cosecha las vecinas no se parecen
  }
  return obs;
};

/* ---------- Regresión ridge con variables estandarizadas ---------- */
const resolver = (M, b) => { const n = b.length; M = M.map((f, i) => [...f, b[i]]);
  for(let i = 0; i < n; i++){ let p = i; for(let k = i + 1; k < n; k++) if(Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; if(Math.abs(M[i][i]) < 1e-12) M[i][i] = 1e-12;
    for(let k = i + 1; k < n; k++){ const f = M[k][i] / M[i][i]; for(let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; } }
  const x = Array(n).fill(0); for(let i = n - 1; i >= 0; i--){ let s = M[i][n]; for(let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x; };
MC.ridge = (X, y, lam = 1) => {
  const p = X[0].length, mu = [], sd = []; for(let j = 0; j < p; j++){ const c = X.map(f => f[j]); mu[j] = media(c); sd[j] = Math.sqrt(media(c.map(v => (v - mu[j]) ** 2))) || 1; }
  const my = media(y), Z = X.map(f => f.map((v, j) => (v - mu[j]) / sd[j])), M = [], b = [];
  for(let i = 0; i < p; i++){ M[i] = []; b[i] = 0; for(let k = 0; k < Z.length; k++) b[i] += Z[k][i] * (y[k] - my); for(let j = 0; j < p; j++){ M[i][j] = i === j ? lam : 0; for(let k = 0; k < Z.length; k++) M[i][j] += Z[k][i] * Z[k][j]; } }
  const w = resolver(M, b); return { w, mu, sd, my, predecir: f => my + f.reduce((s, v, j) => s + w[j] * (v - mu[j]) / sd[j], 0) };
};
/* Validación dejando una cosecha fuera: error en datos que el modelo no vio */
MC.validar = (X, y, lam = 1) => {
  const pred = y.map((_, i) => MC.ridge(X.filter((_, k) => k !== i), y.filter((_, k) => k !== i), lam).predecir(X[i]));
  const base = y.map((_, i) => media(y.filter((_, k) => k !== i)));
  const ss = a => a.reduce((s, v, i) => s + (v - y[i]) ** 2, 0), my = media(y), tot = y.reduce((s, v) => s + (v - my) ** 2, 0);
  return { pred, rmse: Math.sqrt(ss(pred) / y.length), rmseBase: Math.sqrt(ss(base) / y.length), r2: 1 - ss(pred) / tot };
};

/* ---------- Serie reconstruida con radar ---------- */
const lineal = (pts, d, k) => { // pts ordenados por d
  if(!pts.length) return NaN; if(d <= pts[0].d) return pts[0][k]; const u = pts[pts.length - 1]; if(d >= u.d) return u[k];
  let i = 1; while(pts[i].d < d) i++; const a = pts[i - 1], b = pts[i]; return a[k] + (b[k] - a[k]) * (d - a.d) / (b.d - a.d); };
MC.lineal = lineal;
/* El radar aporta los cambios entre dos fechas ópticas; `peso` dice cuánto se le cree. */
const estimador = (obs, radar, peso) => {
  let mod = null;
  if(peso > 0){ const X = obs.map(o => [lineal(radar, o.d, 'vh'), lineal(radar, o.d, 'cr')]); mod = MC.ridge(X, obs.map(o => o.ndvi), 1); }
  const r = d => mod.predecir([lineal(radar, d, 'vh'), lineal(radar, d, 'cr')]);
  return d => {
    const base = lineal(obs, d, 'ndvi'); if(!mod) return base;
    let i = 0; while(i < obs.length && obs[i].d < d) i++;
    if(i < obs.length && obs[i].d === d) return obs[i].ndvi;
    const a = obs[Math.max(0, i - 1)], b = obs[Math.min(i, obs.length - 1)];
    const t = b.d === a.d ? 0 : (d - a.d) / (b.d - a.d), ra = r(a.d), rb = r(b.d);
    return Math.max(-.1, Math.min(.98, base + peso * (r(d) - (ra + (rb - ra) * t))));
  };
};
MC.reconstruir = (obsTodas, radar) => {
  const obs = obsTodas.filter(o => !o.dudosa), conRadar = radar.length >= 8 && obs.length >= 8, OCULTA = 15;
  const probar = peso => { const e = []; for(const o of obs){ const q = obs.filter(p => Math.abs(p.d - o.d) > OCULTA); if(q.length < 6 || q[0].d > o.d || q[q.length - 1].d < o.d) continue; e.push(estimador(q, radar, peso)(o.d) - o.ndvi); } return e.length >= 5 ? { rmse: Math.sqrt(media(e.map(v => v * v))), n: e.length } : null; };
  const solo = probar(0); let peso = 0, mejor = solo, radarRmse = null;
  if(conRadar && solo) for(const w of [.25, .5, .75, 1]){ const r = probar(w); if(r && (!radarRmse || r.rmse < radarRmse)) radarRmse = r.rmse; if(r && r.rmse < mejor.rmse * .97){ peso = w; mejor = r; } }
  const f = obs.length ? estimador(obs, radar, peso) : () => NaN, serie = [];
  if(obs.length){ const a = obs[0].d, z = obs[obs.length - 1].d; for(let d = a; d <= z; d++) serie.push({ d, ndvi: f(d) }); }
  return { serie, en: f, peso, rmse: mejor ? mejor.rmse : null, rmseSolo: solo ? solo.rmse : null, rmseRadar: radarRmse, n: solo ? solo.n : 0, conRadar };
};

/* ---------- Bosque de aislamiento (detección de anomalías sin etiquetas) ---------- */
const cprom = n => n <= 1 ? 0 : 2 * (Math.log(n - 1) + .5772156649) - 2 * (n - 1) / n;
MC.bosque = (X, { arboles = 100, muestra = 256, semilla = 7 } = {}) => {
  const az = MC.azar(semilla), m = Math.min(muestra, X.length), lim = Math.ceil(Math.log2(Math.max(2, m))), p = X[0].length;
  const crecer = (idx, h) => {
    if(h >= lim || idx.length <= 1) return { n: idx.length };
    const j = Math.floor(az() * p); let a = Infinity, b = -Infinity; for(const i of idx){ const v = X[i][j]; if(v < a) a = v; if(v > b) b = v; }
    if(a === b) return { n: idx.length };
    const c = a + az() * (b - a); return { j, c, i: crecer(idx.filter(i => X[i][j] < c), h + 1), d: crecer(idx.filter(i => X[i][j] >= c), h + 1) };
  };
  const T = []; for(let t = 0; t < arboles; t++) T.push(crecer(Array.from({ length: m }, () => Math.floor(az() * X.length)), 0));
  const cm = cprom(m);
  return X.map(f => { let s = 0; for(const t of T){ let n = t, h = 0; while(n.j !== undefined){ n = f[n.j] < n.c ? n.i : n.d; h++; } s += h + cprom(n.n); } return 2 ** (-(s / T.length) / cm); });
};

/* Zonas atípicas en la escena `k`. Compara cada píxel con el lote, con su propio pasado y con sus vecinos. */
MC.anomalias = (rej, escenas, k, op = {}) => {
  const { w, h, mascara } = rej, minDif = op.minDif ?? .08, minPix = op.minPix ?? 4, act = escenas[k];
  const med = e => { if(e._med === undefined){ const v = []; for(let i = 0; i < e.px.length; i++) if(mascara[i] && e.px[i]) v.push(MC.abrir(e.px[i])); e._med = mediana(v); } return e._med; };
  const antes = escenas.slice(0, k).filter(e => !e.dudosa && act.d - e.d <= 120).slice(-8), m0 = med(act);
  const idx = [], X = [], dif = new Float32Array(w * h).fill(NaN), camb = new Float32Array(w * h).fill(NaN);
  for(let i = 0; i < w * h; i++) if(mascara[i] && act.px[i]) dif[i] = MC.abrir(act.px[i]) - m0;
  for(let j = 0; j < h; j++) for(let x = 0; x < w; x++){
    const i = j * w + x; if(Number.isNaN(dif[i])) continue;
    const ant = []; for(const e of antes) if(e.px[i]) ant.push(MC.abrir(e.px[i]) - med(e));
    const c = ant.length >= 2 ? dif[i] - mediana(ant) : 0; camb[i] = c;
    let s = 0, n = 0; for(let a = -2; a <= 2; a++) for(let b = -2; b <= 2; b++){ const y = j + a, z = x + b; if(y < 0 || z < 0 || y >= h || z >= w) continue; const v = dif[y * w + z]; if(!Number.isNaN(v)){ s += v; n++; } }
    idx.push(i); X.push([dif[i], c, dif[i] - s / n, s / n]);
  }
  if(X.length < 30) return { zonas: [], marca: new Int8Array(w * h), n: X.length };
  const punt = MC.bosque(X), marca = new Int8Array(w * h);
  idx.forEach((i, q) => { if(punt[q] < .55) return; const mal = Math.min(dif[i], camb[i]), bien = Math.max(dif[i], camb[i]); if(-mal >= minDif && -mal >= bien) marca[i] = -1; else if(bien >= minDif) marca[i] = 1; });
  const zonas = [], visto = new Uint8Array(w * h);
  for(const i0 of idx){ if(!marca[i0] || visto[i0]) continue; const sg = marca[i0], pila = [i0], px = []; visto[i0] = 1;
    while(pila.length){ const i = pila.pop(); px.push(i); const x = i % w, y = (i / w) | 0; for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){ const u = x + b, v = y + a; if(u < 0 || v < 0 || u >= w || v >= h) continue; const q = v * w + u; if(!visto[q] && marca[q] === sg){ visto[q] = 1; pila.push(q); } } }
    if(px.length < minPix){ px.forEach(i => marca[i] = 0); continue; }
    const cx = media(px.map(i => i % w)), cy = media(px.map(i => (i / w) | 0)); let mejor = px[0], dm = Infinity; for(const i of px){ const q = (i % w - cx) ** 2 + (((i / w) | 0) - cy) ** 2; if(q < dm){ dm = q; mejor = i; } }
    const [lon, lat] = MC.deUTM(rej.x0 + (mejor % w) * 10 + 5, rej.y1 - ((mejor / w) | 0) * 10 - 5, rej.epsg);
    const df = media(px.map(i => dif[i])), cb = media(px.map(i => camb[i]));
    zonas.push({ signo: sg, ha: px.length / 100, dif: df, cambio: cb, reciente: Math.abs(cb) >= minDif && Math.sign(cb) === sg, lon, lat, px });
  }
  zonas.sort((a, b) => a.signo - b.signo || b.ha * Math.abs(b.dif + b.cambio) - a.ha * Math.abs(a.dif + a.cambio));
  return { zonas, marca, n: X.length, previas: antes.length };
};

/* Posibles fallas de establecimiento: píxeles con cobertura baja de forma repetida */
MC.fallas = (rej, escenas, p, op = {}) => {
  const { w, h, mascara } = rej, cota = op.cota ?? .6, rep = op.rep ?? .7, bajo = new Uint16Array(w * h), n = new Uint16Array(w * h), us = escenas.filter(e => !e.dudosa).slice(-(op.ult ?? 6));
  let usadas = 0;
  for(const e of us){ const v = []; for(let i = 0; i < e.px.length; i++) if(mascara[i] && e.px[i]) v.push(MC.fcv(MC.abrir(e.px[i]), p)); const m = mediana(v); if(!(m >= .35)) continue; usadas++;
    for(let i = 0; i < e.px.length; i++) if(mascara[i] && e.px[i]){ n[i]++; if(MC.fcv(MC.abrir(e.px[i]), p) < m * cota) bajo[i]++; } }
  const marca = new Uint8Array(w * h); let c = 0, tot = 0; for(let i = 0; i < w * h; i++) if(n[i] >= Math.max(2, usadas / 2)){ tot++; if(bajo[i] / n[i] >= rep){ marca[i] = 1; c++; } }
  return { marca, usadas, ha: c / 100, pct: tot ? c / tot * 100 : 0 };
};

/* ---------- Agua: FAO-56 de coeficiente dual ---------- */
/* Kcb según cobertura y altura (Allen y Pereira, 2009) */
MC.kcb = (fc, c) => { const kd = Math.max(0, Math.min(1, c.ml * fc, fc ** (1 / (1 + c.altura)))); return .15 + kd * (c.kcbPleno - .15); };
MC.SUELOS = { // capacidad de campo, marchitez (m³/m³), agua evaporable (mm)
  arenoso: { n: 'Arenoso', cc: .12, pmp: .05, tew: 10, rew: 5 }, franco: { n: 'Franco', cc: .27, pmp: .13, tew: 20, rew: 9 },
  francoarcilloso: { n: 'Franco arcilloso', cc: .33, pmp: .19, tew: 25, rew: 10 }, arcilloso: { n: 'Arcilloso', cc: .37, pmp: .22, tew: 27, rew: 10 } };
MC.balance = (clima, fcDe, c, suelo, riegos, eficiencia = .7) => {
  const cc = suelo ? suelo.cc : .30, pmp = suelo ? suelo.pmp : .16, tew = suelo ? suelo.tew : 22, rew = suelo ? suelo.rew : 9;
  const taw = 1000 * (cc - pmp) * c.raiz, raw = c.p * taw, porDia = new Map(); (riegos || []).forEach(r => porDia.set(r.d, (porDia.get(r.d) || 0) + r.mm * eficiencia));
  let dr = 0, de = 0; const dias = [];
  for(const m of clima){
    const fc = Math.max(.01, Math.min(.99, fcDe(m.d))), kcb = MC.kcb(fc, c), i = porDia.get(m.d) || 0, agua = m.lluvia + i, kmax = Math.max(1.2, kcb + .05), few = 1 - fc;
    de = Math.max(0, de - agua); const kr = de <= rew ? 1 : Math.max(0, (tew - de) / (tew - rew)), ke = Math.min(kr * (kmax - kcb), few * kmax);
    de = Math.min(tew, de + ke * m.et0 / few);
    dr = Math.max(0, dr - agua); const ks = dr <= raw ? 1 : Math.max(0, (taw - dr) / (taw - raw));
    const etc = (kcb + ke) * m.et0, eta = (ks * kcb + ke) * m.et0; dr = Math.min(taw, dr + eta);
    dias.push({ d: m.d, et0: m.et0, lluvia: m.lluvia, fc, kcb, ke, etc, eta, dr, ks, riego: i, pron: !!m.pron });
  }
  return { dias, taw, raw };
};
/* Hargreaves-Samani, para estaciones que solo registran temperatura */
MC.hargreaves = (tmin, tmax, lat, d) => { const J = d - MC.dia(MC.iso(d).slice(0, 4) + '-01-01') + 1, f = lat * Math.PI / 180, dr = 1 + .033 * Math.cos(2 * Math.PI * J / 365), de = .409 * Math.sin(2 * Math.PI * J / 365 - 1.39), ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(f) * Math.tan(de)))), ra = 24 * 60 / Math.PI * .082 * dr * (ws * Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.sin(ws)); return Math.max(0, .0023 * .408 * ra * ((tmin + tmax) / 2 + 17.8) * Math.sqrt(Math.max(0, tmax - tmin))); };

/* ---------- Cultivos de la propuesta. Valores de partida, editables por lote ---------- */
/* fuente: 'fao' = valor de FAO-56; 'ref' = sin valor propio en FAO-56, se toma un cultivo parecido. */
MC.CULTIVOS = {
  cana:     { n: 'Caña de azúcar', kcbPleno: 1.20, altura: 3,   ml: 2,   raiz: 1.2, p: .65, fuente: 'fao' },
  cilantro: { n: 'Cilantro',       kcbPleno: .95,  altura: .3,  ml: 2,   raiz: .3,  p: .30, fuente: 'ref', como: 'hortalizas de hoja' },
  cimarron: { n: 'Cilantro cimarrón', kcbPleno: .95, altura: .2, ml: 2,  raiz: .25, p: .30, fuente: 'ref', como: 'hortalizas de hoja' },
  citricos: { n: 'Cítricos',       kcbPleno: .70,  altura: 4,   ml: 1.5, raiz: 1.2, p: .50, fuente: 'fao' },
  papaya:   { n: 'Papaya',         kcbPleno: 1.05, altura: 2.5, ml: 1.5, raiz: .7,  p: .35, fuente: 'ref', como: 'banano' },
  maracuya: { n: 'Maracuyá',       kcbPleno: .95,  altura: 2,   ml: 1.5, raiz: .7,  p: .35, fuente: 'ref', como: 'frutales de enredadera' },
  otro:     { n: 'Otro cultivo',   kcbPleno: 1.0,  altura: 1,   ml: 2,   raiz: .6,  p: .50, fuente: 'ref', como: 'un cultivo genérico' }
};
MC.COBERTURA = { ndviSuelo: .15, ndviPlena: .85 };
})(typeof window === 'undefined' ? globalThis : window);

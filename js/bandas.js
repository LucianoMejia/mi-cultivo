/* Mi Cultivo: bandas de Sentinel-2, Sentinel-1 y Landsat para comparar. Todo sale en la rejilla de 10 m del lote. */
(function(raiz){
'use strict';
const MC = raiz.MC, PC = 'https://planetarycomputer.microsoft.com/api';
/* t: indice | banda | rgb | db | temp. r: rango fijo; sin r, el contraste se ajusta al lote */
MC.FUENTES = { s2: 'Sentinel-2', s1: 'Sentinel-1, radar', ls: 'Landsat 8 y 9' };
MC.CATALOGO = {
  ndvi: { f: 's2', n: 'NDVI', que: 'Vigor', t: 'indice', b: ['red', 'nir'], r: [0, .9] },
  ndre: { f: 's2', n: 'NDRE, borde rojo', que: 'Clorofila, útil con el cultivo cerrado', t: 'indice', b: ['rededge1', 'nir08'], r: [0, .7] },
  ndmi: { f: 's2', n: 'NDMI, humedad', que: 'Agua en las hojas', t: 'indice', b: ['swir16', 'nir08'], r: [-.3, .5] },
  color: { f: 's2', n: 'Color natural', que: 'Como se ve a simple vista', t: 'rgb', b: ['red', 'green', 'blue'] },
  infra: { f: 's2', n: 'Infrarrojo en falso color', que: 'La vegetación densa se ve roja', t: 'rgb', b: ['nir', 'red', 'green'] },
  swir: { f: 's2', n: 'Onda corta en falso color', que: 'Separa vegetación, suelo y humedad', t: 'rgb', b: ['swir16', 'nir08', 'red'] },
  blue: { f: 's2', n: 'B2 azul', t: 'banda', b: ['blue'] }, green: { f: 's2', n: 'B3 verde', t: 'banda', b: ['green'] }, red: { f: 's2', n: 'B4 rojo', t: 'banda', b: ['red'] },
  rededge1: { f: 's2', n: 'B5 borde rojo, 20 m', t: 'banda', b: ['rededge1'] }, rededge2: { f: 's2', n: 'B6 borde rojo, 20 m', t: 'banda', b: ['rededge2'] }, rededge3: { f: 's2', n: 'B7 borde rojo, 20 m', t: 'banda', b: ['rededge3'] },
  nir: { f: 's2', n: 'B8 infrarrojo', t: 'banda', b: ['nir'] }, nir08: { f: 's2', n: 'B8A infrarrojo, 20 m', t: 'banda', b: ['nir08'] }, swir16: { f: 's2', n: 'B11 onda corta, 20 m', t: 'banda', b: ['swir16'] }, swir22: { f: 's2', n: 'B12 onda corta, 20 m', t: 'banda', b: ['swir22'] },
  vv: { f: 's1', n: 'Radar VV', que: 'Suelo y humedad superficial', t: 'db', b: ['vv'] }, vh: { f: 's1', n: 'Radar VH', que: 'Volumen de hojas y tallos', t: 'db', b: ['vh'] },
  lndvi: { f: 'ls', n: 'NDVI, 30 m', que: 'Vigor', t: 'indice', b: ['red', 'nir08'], r: [0, .9] }, temp: { f: 'ls', n: 'Temperatura de superficie', que: 'Medida a 100 m y entregada a 30 m', t: 'temp', b: ['lwir11'] }
};
const ARCHIVO = { blue: 'B02', green: 'B03', red: 'B04', rededge1: 'B05', rededge2: 'B06', rededge3: 'B07', nir: 'B08', nir08: 'B8A', swir16: 'B11', swir22: 'B12' }, DE20 = new Set(['rededge1', 'rededge2', 'rededge3', 'nir08', 'swir16', 'swir22']);
/* S2B_18NUJ_20261221_0_L2A vive en 18/N/UJ/2026/12/ */
MC.urlS2 = (id, banda) => { const m = /^S2._(\d{1,2})([A-Z])([A-Z]{2})_(\d{4})(\d{2})\d{2}_/.exec(id); if(!m) throw new MC.Aviso('No se reconoce la escena.'); return 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/' + [+m[1], m[2], m[3], m[4], +m[5], id, ARCHIVO[banda]].join('/') + '.tif'; };
MC.bandaS2 = async (e, banda, rej, senal) => {
  const paso = DE20.has(banda) ? 2 : 1, a = await MC.leerRaster(MC.urlS2(e.id, banda), rej, 10 * paso, null, senal);
  return MC.abrirBanda(a, paso, rej, (e.resta || 0));
};
/* De enteros a reflectancia en la rejilla de 10 m; NaN donde no hay dato */
MC.abrirBanda = (a, paso, rej, resta) => { const s = new Float32Array(rej.w * rej.h), w = rej.w / paso; for(let i = 0; i < s.length; i++){ const v = a[((i / rej.w | 0) / paso | 0) * w + ((i % rej.w) / paso | 0)]; s[i] = v ? Math.max(1, v - resta) / 1e4 : NaN; } return s; };
/* El servicio recorta y reproyecta: responde un TIFF pequeño con la banda y, al final, una máscara */
MC.recorte = async (col, id, assets, rej, senal) => {
  const u = PC + '/data/v1/item/bbox/' + [rej.x0, rej.y0, rej.x1, rej.y1].join(',') + '/' + rej.w + 'x' + rej.h + '.tif?collection=' + col + '&item=' + encodeURIComponent(id) + assets.map(a => '&assets=' + a).join('') + '&coord_crs=epsg:' + rej.epsg + '&dst_crs=epsg:' + rej.epsg + '&resampling=nearest';
  for(let i = 1; ; i++){ let r; try{ r = await fetch(u, { signal: senal }); }catch(e){ if(e.name === 'AbortError' || i >= 3) throw e.name === 'AbortError' ? e : new MC.Aviso('No hay conexión con Planetary Computer.'); }
    if(r && r.ok){ const t = await raiz.GeoTIFF.fromArrayBuffer(await r.arrayBuffer()), im = await t.getImage(), b = await im.readRasters(); return Array.from({ length: b.length }, (x, j) => b[j]); }
    if(i >= 3) throw new MC.Aviso('Planetary Computer respondió con el error ' + r.status + '.'); await new Promise(s => setTimeout(s, 900 * i)); }
};
const conMascara = (b, m, f) => Float32Array.from(b, (v, i) => m && !m[i] || !(v > 0) ? NaN : f(v));
MC.bandaS1 = async (e, banda, rej, senal) => { const r = await MC.recorte('sentinel-1-rtc', e.id, [banda], rej, senal); return conMascara(r[0], r[1], v => 10 * Math.log10(v)); };
/* Landsat: bits 1 a 4 de qa_pixel son nube extendida, cirro, nube y sombra */
MC.nubesLS = (qa, rej) => { const s = new Uint8Array(qa.length); let n = 0; for(let i = 0; i < qa.length; i++){ s[i] = qa[i] && !(qa[i] & 0b11110) ? 1 : 0; if(rej.mascara[i] && s[i]) n++; } return { claro: s, limpio: n / rej.n }; };
MC.buscarLS = async (anillo, rej, desde, hasta, avance, senal) => {
  const cuerpo = { collections: ['landsat-c2-l2'], bbox: MC.caja(anillo), datetime: desde + 'T00:00:00Z/' + hasta + 'T23:59:59Z', limit: 250, query: { 'eo:cloud_cover': { lt: 80 }, platform: { in: ['landsat-8', 'landsat-9'] } } };
  const r = await MC.pedir(PC + '/stac/v1/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: senal });
  const dias = new Map(); r.features.sort((a, b) => a.id < b.id ? -1 : 1).forEach(f => dias.set(f.properties.datetime.slice(0, 10), f.id));
  const l = await MC.enCola([...dias], 6, async ([f, id]) => { try{ const q = MC.nubesLS((await MC.recorte('landsat-c2-l2', id, ['qa_pixel'], rej, senal))[0], rej); return { id, d: MC.dia(f), claro: q.claro, limpio: q.limpio }; }catch(e){ if(e.name === 'AbortError') throw e; return null; } }, avance, senal);
  if(l.length && l.every(x => !x)) throw new MC.Aviso('No se pudieron leer las imágenes de Landsat.');
  return l.filter(x => x && x.limpio >= .6).sort((a, b) => a.d - b.d);
};
MC.bandaLS = async (e, banda, rej, senal) => { const r = await MC.recorte('landsat-c2-l2', e.id, [banda], rej, senal); return MC.abrirLS(r[0], e.claro, banda); };
MC.abrirLS = (b, claro, banda) => conMascara(b, claro, banda === 'lwir11' ? v => v * .00341802 + 149 - 273.15 : v => v * .0000275 - .2);

/* ---------- Comparación ---------- */
MC.combinar = (c, b) => c.t !== 'indice' ? b[0] : b[0].map((r, i) => { const n = b[1][i], q = (n - r) / (n + r); return Number.isFinite(q) ? Math.max(-1, Math.min(1, q)) : NaN; });
MC.percentiles = (listas, mascara) => { const v = []; for(const a of listas) for(let i = 0; i < a.length; i++) if(mascara[i] && Number.isFinite(a[i])) v.push(a[i]); if(!v.length) return [0, 1]; v.sort((x, y) => x - y); const lo = v[Math.floor(v.length * .02)], hi = v[Math.min(v.length - 1, Math.floor(v.length * .98))]; return hi > lo ? [lo, hi] : [lo - .5, lo + .5]; };
MC.mediaLote = (a, m) => { let s = 0, n = 0; for(let i = 0; i < a.length; i++) if(m[i] && Number.isFinite(a[i])){ s += a[i]; n++; } return n ? s / n : NaN; };
MC.correlacion = (a, b, m) => { let n = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; for(let i = 0; i < a.length; i++) if(m[i] && Number.isFinite(a[i]) && Number.isFinite(b[i])){ n++; x += a[i]; y += b[i]; xx += a[i] * a[i]; yy += b[i] * b[i]; xy += a[i] * b[i]; } const d = Math.sqrt((n * xx - x * x) * (n * yy - y * y)); return n > 24 && d > 1e-9 ? (n * xy - x * y) / d : NaN; };
})(typeof window === 'undefined' ? globalThis : window);

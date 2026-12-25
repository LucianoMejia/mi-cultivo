/* Mi Cultivo: consultas a servicios abiertos, sin clave. */
(function(raiz){
'use strict';
const MC = raiz.MC;
const STAC = 'https://earth-search.aws.element84.com/v1/search', PC = 'https://planetarycomputer.microsoft.com/api', pausa = ms => new Promise(r => setTimeout(r, ms));
class Aviso extends Error {}
MC.Aviso = Aviso;
async function pedir(url, op = {}, intentos = 3){
  for(let i = 1; ; i++){
    let r; try{ r = await fetch(url, op); }catch(e){ if(e.name === 'AbortError') throw e; if(i >= intentos) throw new Aviso('No hay conexión con ' + new URL(url).hostname + '.'); await pausa(600 * i); continue; }
    if(r.ok) return r.json();
    if((r.status === 429 || r.status >= 500) && i < intentos){ await pausa(1200 * i); continue; }
    let m = ''; try{ m = (await r.json()).reason || ''; }catch(e){ /* sin detalle */ }
    throw new Aviso(/limit/i.test(m) ? 'El servicio de clima alcanzó su límite de consultas. Prueba más tarde.' : new URL(url).hostname + ' respondió con el error ' + r.status + '.');
  }
}
/* Corre tareas de a `n` y avisa el avance */
async function enCola(lista, n, tarea, avance, senal){
  let i = 0, hechas = 0; const sal = [];
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => { while(i < lista.length){ if(senal && senal.aborted) throw new DOMException('Cancelado', 'AbortError'); const k = i++; sal[k] = await tarea(lista[k]); avance && avance(++hechas, lista.length); } }));
  return sal;
}

/* ---------- Sentinel-2 ---------- */
MC.buscarS2 = async (anillo, desde, hasta, senal) => {
  const items = [], c = MC.caja(anillo); let q = { collections: ['sentinel-2-l2a'], bbox: c, datetime: desde + 'T00:00:00Z/' + hasta + 'T23:59:59Z', limit: 100, query: { 'eo:cloud_cover': { lt: 90 } }, fields: { include: ['id', 'properties.datetime', 'properties.eo:cloud_cover', 'properties.proj:epsg', 'properties.grid:code', 'properties.earthsearch:boa_offset_applied', 'properties.s2:processing_baseline', 'assets.red', 'assets.nir', 'assets.scl', 'assets.visual'], exclude: ['links', 'geometry'] } };
  for(let pag = 0; pag < 12; pag++){
    const r = await pedir(STAC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(q), signal: senal }); items.push(...r.features);
    const s = (r.links || []).find(l => l.rel === 'next'); if(!s || !r.features.length) break; q = s.body && s.merge !== true ? s.body : { ...q, ...s.body };
  }
  /* Una sola cuadrícula: la que contiene todo el lote y tiene más fechas */
  const g = new Map();
  for(const f of items){ const k = f.properties['grid:code']; if(!g.has(k)) g.set(k, []); g.get(k).push(f); }
  let mejor = null;
  for(const fs of g.values()){
    const epsg = fs[0].properties['proj:epsg'], t = fs[0].assets.red['proj:transform'], r = MC.rejilla(anillo, epsg);
    if(!(r.x0 >= t[2] && r.y1 <= t[5] && r.x1 <= t[2] + 109800 && r.y0 >= t[5] - 109800)) continue;
    if(!mejor || fs.length > mejor.length) mejor = fs;
  }
  if(!mejor) return [];
  const dias = new Map(); mejor.sort((a, b) => a.id < b.id ? -1 : 1);
  for(const f of mejor) dias.set(f.properties.datetime.slice(0, 10), f);
  return [...dias.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([fecha, f]) => { const p = f.properties; return { id: f.id, d: MC.dia(fecha), epsg: p['proj:epsg'], nubes: p['eo:cloud_cover'],
    /* Desde la línea base 04.00 la reflectancia trae +1000; el catálogo casi siempre ya lo restó */
    resta: !p['earthsearch:boa_offset_applied'] && parseFloat(p['s2:processing_baseline']) >= 4 ? 1000 : 0, red: f.assets.red.href, nir: f.assets.nir.href, scl: f.assets.scl.href, visual: f.assets.visual && f.assets.visual.href }; });
};
let hilos = null;
async function leer(url, rej, res, muestras, senal){
  const G = raiz.GeoTIFF; if(!hilos && G.Pool && typeof Worker !== 'undefined') try{ hilos = new G.Pool(Math.min(4, navigator.hardwareConcurrency || 2)); }catch(e){ hilos = null; }
  for(let i = 1; ; i++) try{
    const t = await G.fromUrl(url, { allowFullFile: false }, senal), im = await t.getImage(), [ox, oy] = im.getOrigin();
    const a = Math.round((rej.x0 - ox) / res), b = Math.round((oy - rej.y1) / res);
    return await im.readRasters({ window: [a, b, a + rej.w * 10 / res, b + rej.h * 10 / res], interleave: true, signal: senal, ...(hilos && MC.usarHilos ? { pool: hilos } : {}), ...(muestras ? { samples: muestras } : {}) });
  }catch(e){ if((senal && senal.aborted) || i >= 3) throw e; await pausa(500 * i); }
}
const LIBRE = new Set([4, 5, 7]); // vegetación, suelo desnudo, sin clasificar
MC.leerEscena = async (it, rej, senal) => {
  const { w, h, mascara, n } = rej, scl = await leer(it.scl, rej, 20, null, senal), w2 = w / 2, h2 = h / 2, sucio = new Uint8Array(w2 * h2);
  for(let j = 0; j < h2; j++) for(let i = 0; i < w2; i++){ const c = scl[j * w2 + i]; if(c === 3 || (c >= 8 && c <= 10)){ for(let a = -1; a <= 1; a++) for(let b = -1; b <= 1; b++){ const y = j + a, x = i + b; if(y >= 0 && x >= 0 && y < h2 && x < w2) sucio[y * w2 + x] = 1; } } else if(!LIBRE.has(c)) sucio[j * w2 + i] = 1; }
  let ok = 0; for(let j = 0; j < h; j++) for(let i = 0; i < w; i++) if(mascara[j * w + i] && !sucio[(j >> 1) * w2 + (i >> 1)]) ok++;
  const limpio = ok / n; if(limpio < .6) return { id: it.id, d: it.d, limpio, px: null };
  const [red, nir] = await Promise.all([leer(it.red, rej, 10, null, senal), leer(it.nir, rej, 10, null, senal)]), px = new Uint8Array(w * h); let s = 0, c = 0;
  for(let i = 0; i < w * h; i++){ const y = (i / w) | 0; if(sucio[(y >> 1) * w2 + ((i % w) >> 1)] || !red[i] || !nir[i]) continue; const r = Math.max(1, red[i] - it.resta), q = Math.max(1, nir[i] - it.resta), v = (q - r) / (q + r); px[i] = MC.empacar(v); if(mascara[i]){ s += v; c++; } }
  return c ? { id: it.id, d: it.d, limpio, ndvi: s / c, px, visual: it.visual, resta: it.resta } : { id: it.id, d: it.d, limpio: 0, px: null };
};
MC.cargarS2 = async (anillo, desde, hasta, previas, avance, senal) => {
  const items = await MC.buscarS2(anillo, desde, hasta, senal); if(!items.length) return { rej: null, escenas: [] };
  const rej = MC.rejilla(anillo, items[0].epsg); if(rej.n < 25) throw new Aviso('El lote es muy pequeño para Sentinel-2: necesita al menos 0,25 ha. Usa fotos de dron.');
  const escenas = await enCola(items, 6, it => previas && previas.get(it.id) || MC.leerEscena(it, rej, senal), avance, senal);
  return { rej, escenas };
};
MC.leerRaster = leer; MC.pedir = pedir; MC.enCola = enCola;
/* Alrededores del lote a 20 m, para ver la foto completa de cada fecha y no solo el interior del lote */
MC.entorno = r => { const cx = Math.round((r.x0 + r.x1) / 40) * 20, cy = Math.round((r.y0 + r.y1) / 40) * 20, a = Math.max(3500, Math.ceil((r.w * 5 + 800) / 20) * 20), b = Math.max(2600, Math.ceil((r.h * 5 + 800) / 20) * 20); return { epsg: r.epsg, x0: cx - a, x1: cx + a, y0: cy - b, y1: cy + b, w: a / 10, h: b / 10 }; };
MC.leerEntorno = async (url, r) => {
  const t = await raiz.GeoTIFF.fromUrl(url, { allowFullFile: false }), base = await t.getImage(), [ox, oy] = base.getOrigin(), im = await t.getImage(1), res = 10 * Math.round(base.getWidth() / im.getWidth()); if(res !== 20) throw new Error('resolución');
  const a = Math.round((r.x0 - ox) / 20), b = Math.round((oy - r.y1) / 20); return im.readRasters({ window: [a, b, a + r.w, b + r.h], interleave: true, samples: [0, 1, 2] });
};
MC.leerColor = (url, rej, senal) => leer(url, rej, 10, [0, 1, 2], senal);

/* ---------- Sentinel-1 (promedio del lote por fecha, corregido por relieve) ---------- */
MC.cargarS1 = async (anillo, desde, hasta, previas, avance, senal) => {
  const u = PC + '/stac/v1/search?collections=sentinel-1-rtc&limit=250&bbox=' + MC.caja(anillo).map(v => v.toFixed(6)).join(',') + '&datetime=' + desde + 'T00:00:00Z/' + hasta + 'T23:59:59Z';
  const r = await pedir(u, { signal: senal }), g = new Map(), [cx, cy] = MC.centro(anillo);
  for(const f of r.features){ const p = f.properties; if(!f.assets.vh || !f.assets.vv) continue; const b = f.bbox; if(b && (cx < b[0] || cx > b[2] || cy < b[1] || cy > b[3])) continue; const k = p['sat:relative_orbit'] + p['sat:orbit_state']; if(!g.has(k)) g.set(k, []); g.get(k).push(f); }
  const orbita = [...g.values()].sort((a, b) => b.length - a.length)[0] || [], mejor = [...new Map(orbita.map(f => [f.properties.datetime.slice(0, 10), f])).values()]; // una sola órbita: el ángulo cambia la señal
  const cuerpo = JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...anillo, anillo[0]]] } });
  const sal = await enCola(mejor, 5, async f => {
    if(previas && previas.get(f.id)) return previas.get(f.id);
    try{ const j = await pedir(PC + '/data/v1/item/statistics?collection=sentinel-1-rtc&item=' + encodeURIComponent(f.id) + '&assets=vv&assets=vh&max_size=512', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo, signal: senal }), s = j.properties.statistics;
      const k = n => Object.keys(s).find(q => q.toLowerCase().startsWith(n)), vv = s[k('vv')], vh = s[k('vh')]; if(!(vv.mean > 0) || !(vh.mean > 0) || vv.count < 25) return null;
      const a = 10 * Math.log10(vv.mean), b = 10 * Math.log10(vh.mean); return { id: f.id, d: MC.dia(f.properties.datetime.slice(0, 10)), vv: a, vh: b, cr: b - a };
    }catch(e){ if(e.name === 'AbortError') throw e; return null; }
  }, avance, senal);
  const dias = new Map(); sal.filter(Boolean).forEach(o => dias.set(o.d, o)); return [...dias.values()].sort((a, b) => a.d - b.d);
};

/* ---------- Clima ---------- */
const VAR = '&daily=et0_fao_evapotranspiration,precipitation_sum,temperature_2m_mean&timezone=auto';
MC.leerClima = (j, pron) => j.daily.time.map((t, i) => ({ d: MC.dia(t), et0: j.daily.et0_fao_evapotranspiration[i], lluvia: j.daily.precipitation_sum[i], t: j.daily.temperature_2m_mean[i], ...(pron !== undefined && MC.dia(t) >= pron ? { pron: true } : {}) })).filter(x => x.et0 !== null && x.lluvia !== null);
MC.cargarClima = async (anillo, desde, hasta, senal) => {
  const [lon, lat] = MC.centro(anillo), hoy = MC.hoy(), q = 'latitude=' + lat.toFixed(3) + '&longitude=' + lon.toFixed(3), m = new Map(), d0 = MC.dia(desde), d1 = MC.dia(hasta);
  if(d0 < hoy - 60){ const fin = Math.min(d1, hoy - 3); (MC.leerClima(await pedir('https://archive-api.open-meteo.com/v1/archive?' + q + '&start_date=' + desde + '&end_date=' + MC.iso(fin) + VAR, { signal: senal }))).forEach(x => m.set(x.d, x)); }
  if(d1 >= hoy - 7) MC.leerClima(await pedir('https://api.open-meteo.com/v1/forecast?' + q + '&past_days=' + Math.min(92, Math.max(7, hoy - Math.max(d0, hoy - 60))) + '&forecast_days=8' + VAR, { signal: senal }), hoy).forEach(x => { if(x.d >= d0 && !m.has(x.d)) m.set(x.d, x); });
  return [...m.values()].sort((a, b) => a.d - b.d);
};

/* ---------- Caché de escenas en el navegador ---------- */
const abrirBD = () => new Promise((si, no) => { const r = indexedDB.open('mi-cultivo', 1); r.onupgradeneeded = () => r.result.createObjectStore('lotes'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
const bd = async (modo, f) => { try{ const b = await abrirBD(); return await new Promise((si, no) => { const t = b.transaction('lotes', modo), q = f(t.objectStore('lotes')); t.oncomplete = () => { b.close(); si(q.result); }; t.onerror = t.onabort = () => { b.close(); no(t.error); }; }); }catch(e){ return undefined; } };
MC.guardarDatos = (id, v) => bd('readwrite', s => s.put(v, id));
MC.traerDatos = id => bd('readonly', s => s.get(id));
MC.borrarDatos = id => bd('readwrite', s => s.delete(id));
})(typeof window === 'undefined' ? globalThis : window);

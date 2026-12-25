/* Mi Cultivo: interfaz. Los cálculos están en nucleo.js y dron.js; las consultas, en datos.js. */
(function(){
'use strict';
const MC = window.MC, L = window.L, VERSION = '1.3.2', URL_APP = 'https://lucianomejia.github.io/mi-cultivo/';
const $ = id => document.getElementById(id), num = MC.num, fecha = MC.fecha;
const EN_MARCO = window.self !== window.top; // vista previa: sin red ni descargas
const CICLO = { cana: 390, cilantro: 55, cimarron: 90, citricos: 365, papaya: 300, maracuya: 240, otro: 180 };
const VENTANA = { cana: [152, 213] }; // caña: de 5 a 7 meses, como en CaneYield
const ventana = c => VENTANA[c] || [Math.round(CICLO[c] * .4), Math.round(CICLO[c] * .7)];
const NOVEDADES = [{ v: '1.3.2', f: '25 dic 2026', l: ['En el computador también puedes ocultar la barra de fechas y capas, y el panel del lote, para ver el mapa completo.', 'Cuando salga una versión nueva te aparecerá un aviso con lo que cambió.'] }, { v: '1.3.1', f: '25 dic 2026', l: ['En el celular puedes ocultar la barra de fechas y capas con la flecha, y volver a abrirla cuando quieras.', 'El panel se baja arrastrándolo desde el título, y el mapa tiene más espacio.'] }, { v: '1.3.0', f: '25 dic 2026', l: ['En la capa Foto cambia toda la imagen del satélite con la fecha, no solo el interior del lote.', '«Resaltar cambios» ajusta los colores del NDVI a tu lote.', 'Compara dos capas, fechas o satélites con una cortina sobre el mapa: bandas de Sentinel-2, radar de Sentinel-1 y Landsat.'] }, { v: '1.2.0', f: '25 dic 2026', l: ['Reproduce la serie: mira cómo cambia tu lote imagen por imagen, detenla cuando quieras y elige la velocidad.', 'Arrastra la barra de tiempo para ir a cualquier fecha.', 'Compartir abre directamente el menú de tu dispositivo, o copia el enlace si no lo hay.', 'La imagen de tu lote está en Menú, Compartir este lote.'] }, { v: '1.1.0', f: '25 dic 2026', l: ['Instala Mi Cultivo como app en el celular o el computador.', 'Comparte tu lote como imagen, con su mapa, sus cifras y su curva de NDVI.', 'Redes y créditos en Menú, Acerca de Mi Cultivo.'] }, { v: '1.0.1', f: '25 dic 2026', l: ['Botón «Marcar lote» siempre a la vista: busca tu finca en el mapa y toca las esquinas.', 'Toca el primer punto para cerrar el lote.'] }, { v: '1.0.0', f: '25 dic 2026', l: ['Dibuja un lote y consulta su NDVI con Sentinel-2 y el radar de Sentinel-1.', 'Zonas atípicas para revisar en campo, con su ubicación.', 'Agua que gasta el cultivo y cuándo regar, con clima y pronóstico.', 'Fotos de dron: cobertura, surcos y despoblación.', 'Estimación de cosecha entrenada con tus propios registros.'] }];

/* ---------- Utilidades de interfaz ---------- */
function h(tag, p, ...hijos){ const e = document.createElement(tag); for(const k in p || {}){ const v = p[k]; if(v === undefined || v === null || v === false) continue; if(k === 'on') for(const n in v) e.addEventListener(n, v[n]); else if(k === 'class') e.className = v; else if(k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...hijos.flat().filter(x => x !== null && x !== undefined && x !== false)); return e; }
const ICO = { mas: 'M12 5v14M5 12h14', subir: 'M12 15V4M8 8l4-4 4 4M5 15v4h14v-4', bajar: 'M12 4v11M7 10l5 5 5-5M5 20h14', borrar: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13', lote: 'M4 8l9-4 7 6-4 10-9-2z', foto: 'M4 8h3l2-3h6l2 3h3v11H4zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z' };
const ico = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICO[n]); s.append(p); return s; };
const boton = (t, f, c = '', i) => h('button', { type: 'button', class: 'btn ' + c, on: { click: f } }, i ? ico(i) : null, t);
let tT; const aviso = t => { const x = $('toast'); x.textContent = t; x.classList.add('show'); clearTimeout(tT); tT = setTimeout(() => x.classList.remove('show'), 4200); };
let volverA = null, alCerrar = null;
function modal(titulo, hijos, pie, cerrar){ volverA = volverA || document.activeElement; alCerrar = cerrar || null; const m = $('modal'); m.replaceChildren(h('h2', { id: 'modalT' }, titulo), ...hijos.filter(Boolean), h('div', { class: 'pie' }, ...pie)); m.scrollTop = 0; $('modalBg').classList.add('show'); $('modalBg').setAttribute('aria-hidden', 'false'); const f = m.querySelector('[data-foco]') || m.querySelector('.pie .primary') || m.querySelector('button'); if(f) setTimeout(() => f.focus({ preventScroll: true }), 30); }
function cerrarModal(){ if(!$('modalBg').classList.contains('show')) return; $('modalBg').classList.remove('show'); $('modalBg').setAttribute('aria-hidden', 'true'); const f = alCerrar, v = volverA; alCerrar = volverA = null; if(v && v.isConnected) v.focus({ preventScroll: true }); if(f) f(); }
$('modalBg').addEventListener('pointerdown', e => { if(e.target === $('modalBg')) cerrarModal(); });
$('modal').addEventListener('keydown', e => { if(e.key !== 'Tab') return; const f = [...$('modal').querySelectorAll('button,input,select,a[href],summary')].filter(x => !x.disabled && x.offsetParent); if(!f.length) return; if(e.shiftKey && document.activeElement === f[0]){ e.preventDefault(); f[f.length - 1].focus(); } else if(!e.shiftKey && document.activeElement === f[f.length - 1]){ e.preventDefault(); f[0].focus(); } });
const campo = (id, t, control, nota) => { control.id = id; return h('label', { class: 'campo', for: id }, t, control, nota ? h('small', {}, nota) : null); };
const entrada = (p, v) => h('input', { class: 'input', value: v ?? '', autocomplete: 'off', ...p });
const lista = (op, v) => { const s = h('select', { class: 'input' }, op.map(([k, t]) => h('option', { value: k }, t))); s.value = v ?? ''; return s; };
const aNum = t => { const v = parseFloat(String(t).trim().replace(',', '.')); return Number.isFinite(v) ? v : NaN; };
async function guardarArchivo(nombre, texto, tipo){
  if(EN_MARCO){ try{ await navigator.clipboard.writeText(texto); aviso('La vista previa no descarga archivos. Copié el contenido para que lo pegues.'); }catch(e){ aviso('La vista previa no permite descargar archivos.'); } return; }
  const a = h('a', { href: URL.createObjectURL(new Blob([(tipo.includes('csv') ? '\ufeff' : '') + texto], { type: tipo })), download: nombre }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const limpio = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').toLowerCase() || 'lote';

/* ---------- Estado ---------- */
const CLAVE = 'micultivo_v1', EJ = 'ejemplo', DEMO = window.MC_DEMO, HOY_DEMO = MC.dia('2026-12-25');
const loteEjemplo = () => ({ id: EJ, nombre: 'Lote de ejemplo', cultivo: 'cana', anillo: DEMO.anillo, siembra: '', suelo: 'francoarcilloso', surco: 1.5, ef: .7, riegos: [], revisadas: {}, params: {}, ejemplo: true });
let S = { lotes: [loteEjemplo()], activo: EJ, tema: '', cosechas: [] };
let yaUsada = false; // había datos guardados: no es la primera visita
try{ const g = JSON.parse(localStorage.getItem(CLAVE)); yaUsada = !!g; if(g && Array.isArray(g.lotes)) S = { ...S, ...g }; }catch(e){ /* primer uso o modo privado */ }
const guardar = () => { try{ localStorage.setItem(CLAVE, JSON.stringify(S)); }catch(e){ aviso('Este navegador no deja guardar. Tus lotes se perderán al recargar.'); } };
const lote = () => S.lotes.find(l => l.id === S.activo) || null;
const cult = l => ({ ...MC.CULTIVOS[l.cultivo], ...l.params });
let D = null, k = -1, capa = 'ndvi', tab = 'cultivo', trabajo = null, F = null;

/* ---------- Tema ---------- */
const media = matchMedia('(prefers-color-scheme: dark)');
const ponTema = () => { const o = S.tema ? S.tema === 'dark' : media.matches; document.body.classList.toggle('dark', o); $('mTema').lastElementChild.textContent = o ? 'Modo claro' : 'Modo oscuro'; };
media.addEventListener('change', ponTema); ponTema();

/* ---------- Mapa ---------- */
const mapa = L.map('mapa', { zoomSnap: .5, zoomControl: false, attributionControl: true, doubleClickZoom: false, maxZoom: 20 });
mapa.attributionControl.setPrefix(false).setPosition('bottomleft'); mapa.setView([3.567, -76.348], 15);
L.imageOverlay('data:image/jpeg;base64,' + DEMO.fondo.jpg, DEMO.fondo.limites, { attribution: 'Contiene datos de Copernicus Sentinel', pane: 'tilePane', zIndex: 0, className: 'fondo' }).addTo(mapa);
if(!EN_MARCO) L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 20, maxNativeZoom: 18, attribution: 'Imágenes: Esri, Maxar, Earthstar Geographics' }).addTo(mapa);
const gLotes = L.layerGroup().addTo(mapa), gZonas = L.layerGroup().addTo(mapa); let raster = null, cmp = null; // cmp: comparación abierta, o null
const movil = () => innerWidth <= 760;
const margen = () => movil() ? { paddingTopLeft: [24, 78], paddingBottomRight: [24, (document.body.classList.contains('plegado') ? 78 : innerHeight * .48) + ($('dock').offsetHeight || 160) + 26] } : { paddingTopLeft: [40, 84], paddingBottomRight: [document.body.classList.contains('dibujando') || document.body.classList.contains('sin-panel') ? 40 : (innerWidth <= 1100 ? 360 : 400) + 44, 178] };
const aL = a => a.map(p => [p[1], p[0]]);
let encuadrado = true; // falso cuando la persona mueve el mapa: entonces no se recoloca solo
const verLote = () => { const l = lote(), m = margen(); if(!movil() && (cmp || document.body.classList.contains('sin-barras'))) m.paddingBottomRight[1] = $('dock').offsetHeight + 44; encuadrado = true; if(l) mapa.fitBounds(L.latLngBounds(aL(l.anillo)), { ...m, maxZoom: 18, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches }); };
function pintarLotes(){ gLotes.clearLayers(); for(const l of S.lotes){ const act = l.id === S.activo; const p = L.polygon(aL(l.anillo), { color: '#fff', weight: act ? 2.5 : 1.5, opacity: act ? 1 : .75, fill: !act, fillOpacity: .08, interactive: !act }); if(!act) p.on('click', () => activar(l.id)).bindTooltip(document.createTextNode(l.nombre).textContent.replace(/[<>&]/g, '')); p.addTo(gLotes); } }

/* Rampas: suelo claro a verde oscuro, siempre de más claro a más oscuro */
const RAMPA = [[0, [246, 234, 208]], [.2, [226, 205, 150]], [.4, [178, 196, 104]], [.6, [104, 166, 72]], [.8, [38, 120, 58]], [1, [6, 70, 44]]];
const color = t => { t = Math.max(0, Math.min(1, t)); let i = 1; while(RAMPA[i][0] < t) i++; const [a, p] = RAMPA[i - 1], [b, q] = RAMPA[i], u = (t - a) / (b - a); return p.map((v, j) => Math.round(v + (q[j] - v) * u)); };
const CSS_RAMPA = 'linear-gradient(90deg,' + RAMPA.map(([t, c]) => `rgb(${c}) ${t * 100}%`).join(',') + ')';
/* Pasa de la rejilla UTM al mapa: cada píxel de salida busca su píxel de origen */
function vistaDe(r){
  const e = [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].map(p => MC.deUTM(p[0], p[1], r.epsg)), c = MC.caja(e), z = Math.max(1, Math.min(6, Math.floor(760 / Math.max(r.w, r.h)))), W = Math.round(r.w * z), H = Math.round(r.h * z), m = new Int32Array(W * H), paso = (r.x1 - r.x0) / r.w;
  for(let j = 0; j < H; j++) for(let i = 0; i < W; i++){ const [x, y] = MC.aUTM(c[0] + (i + .5) / W * (c[2] - c[0]), c[3] - (j + .5) / H * (c[3] - c[1]), r.epsg), a = Math.floor((x - r.x0) / paso), b = Math.floor((r.y1 - y) / paso); m[j * W + i] = a < 0 || b < 0 || a >= r.w || b >= r.h ? -1 : b * r.w + a; }
  return { W, H, m, c };
}
function pintarEn({ W, H, m }, f){ // f(i) -> [r,g,b,a] o null
  const cv = h('canvas', { width: W, height: H }), g = cv.getContext('2d'), im = g.createImageData(W, H), memo = new Map();
  for(let q = 0; q < W * H; q++){ const i = m[q]; if(i < 0) continue; let v = memo.get(i); if(v === undefined){ v = f(i); memo.set(i, v); } if(v){ im.data[q * 4] = v[0]; im.data[q * 4 + 1] = v[1]; im.data[q * 4 + 2] = v[2]; im.data[q * 4 + 3] = v[3] ?? 255; } }
  g.putImageData(im, 0, 0); return cv;
}
function lienzoDe(f){
  if(!D.vista) D.vista = vistaDe(D.rej); const { W, H, c } = D.vista, cv = pintarEn(D.vista, f), g = cv.getContext('2d');
  g.globalCompositeOperation = 'destination-in'; g.beginPath(); lote().anillo.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] - c[0]) / (c[2] - c[0]) * W, (c[3] - p[1]) / (c[3] - c[1]) * H)); g.fill(); return cv;
}
const sobreMapa = (cv, op, v = D.vista) => { const c = v.c; return L.svgOverlay(cv, [[c[1], c[0]], [c[3], c[2]]], { className: 'raster', ...op }).addTo(mapa); };
/* Foto de los alrededores en la fecha elegida; tapa el mapa base, que siempre es el mismo */
let fondoFecha = null; const quitarFondo = () => { if(fondoFecha){ fondoFecha.remove(); fondoFecha = null; } };
function pintarFondo(cv){ quitarFondo(); if(cv) fondoFecha = sobreMapa(cv, { pane: 'tilePane', zIndex: 10, className: 'fondo-fecha' }, D.vistaEnt); }
function pintarRaster(f){ quitarFondo(); if(raster){ raster.remove(); raster = null; } if(D) D.lienzo = null; if(!f || !D || !D.rej) return; raster = sobreMapa(D.lienzo = lienzoDe(f), { zIndex: 5 }); }
const CAPAS = [['ndvi', 'NDVI'], ['fcv', 'Cobertura'], ['atip', 'Atípicas'], ['fallas', 'Fallas'], ['color', 'Foto']];
const esc = () => D && D.obs && D.obs[k] || null;
const analisis = () => { const e = esc(); if(!e) return null; if(!e._an) e._an = MC.anomalias(D.rej, D.obs, k); return e._an; };
const fallas = () => { const e = esc(); if(!e) return null; if(!e._fa) e._fa = MC.fallas(D.rej, D.obs.slice(0, k + 1), MC.COBERTURA); return e._fa; };
let pideColor = 0, contraste = false;
/* Mismo rango para todas las fechas: así los colores se pueden comparar entre ellas */
const rangoSerie = () => D.rango || (D.rango = MC.percentiles(D.obs.filter(o => !o.dudosa).map(o => Float32Array.from(o.px, v => v ? MC.abrir(v) : NaN)), D.rej.mascara));

let cargaFotos = null; const guion = (src, listo) => new Promise((si, no) => { const x = h('script', { src }); x.onload = () => si(listo()); x.onerror = () => { x.remove(); no(new Error(src)); }; document.head.append(x); });
const fotosEjemplo = () => cargaFotos || (cargaFotos = guion('js/demo-fotos.js?v=' + VERSION, () => window.MC_DEMO_FOTOS).catch(e => { cargaFotos = null; throw e; }));
async function pixelesJPG(b64, w, a){ const im = new Image(); im.src = 'data:image/jpeg;base64,' + b64; await im.decode(); const c = h('canvas', { width: w, height: a }), g = c.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, w, a).data; }
async function fondoDe(e, datos){
  const r = MC.entorno(datos.rej); let d, n = 3; if(e.color){ d = await pixelesJPG((await fotosEjemplo())[e.id], r.w, r.h); n = 4; } else{ await lectorTIFF(); d = await MC.leerEntorno(e.visual, r); }
  if(!datos.vistaEnt) datos.vistaEnt = vistaDe(r); return pintarEn(datos.vistaEnt, i => d[i * n] + d[i * n + 1] + d[i * n + 2] ? [d[i * n], d[i * n + 1], d[i * n + 2]] : null);
}
async function interiorDe(e, r){
  if(e.color){ const d = await pixelesJPG(e.color, r.w, r.h); return i => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; }
  await lectorTIFF(); const d = await MC.leerColor(e.visual, r); if(d.length < r.w * r.h * 3) throw new Error('corto'); return i => [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]];
}
/* Foto de una fecha: { lote, fondo }. Sin alrededores se muestra igual el lote. */
function fotoDe(e){
  const datos = D; if(!e._foto){ e._foto = Promise.all([interiorDe(e, datos.rej), fondoDe(e, datos).catch(() => null)]).then(([lote, fondo]) => e._lista = { lote, fondo }); e._foto.catch(() => { e._foto = null; }); } return e._foto;
}
async function pintarCapa(){
  if(cmp) return;
  gZonas.clearLayers(); const e = esc(), ly = $('leyenda'), turno = ++pideColor; $('dock').hidden = !e; if(!e){ pintarRaster(null); return; }
  const conFoco = $('capas').contains(document.activeElement);
  $('capas').replaceChildren(...CAPAS.map(([c, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(c === capa), class: c === capa ? 'on' : '', on: { click: () => { capa = c; pintarCapa(); } } }, t))); if(conFoco) $('capas').querySelector('.on').focus({ preventScroll: true });
  $('fecha').replaceChildren(fecha(e.d), h('small', {}, e.dudosa ? 'posible bruma' : e.limpio < .99 ? num(e.limpio * 100) + ' % visible' : 'sin nubes')); $('fPrev').disabled = k <= 0; $('fNext').disabled = k >= D.obs.length - 1; pintarTiempo(e); pintarMini();
  const muestra = c => h('em', { style: 'background:' + c }), rampa = (a, b) => [h('span', {}, a), h('i', { style: 'background:' + CSS_RAMPA }), h('span', {}, b)];
  if(capa === 'ndvi'){ const [a, b] = contraste ? rangoSerie() : [0, .9]; pintarRaster(i => e.px[i] ? color((MC.abrir(e.px[i]) - a) / (b - a)) : null); ly.replaceChildren(h('b', {}, 'NDVI'), ...rampa(num(a, a ? 2 : 0), num(b, contraste ? 2 : 1)), h('button', { type: 'button', class: 'enlace', 'aria-pressed': String(contraste), on: { click: () => { contraste = !contraste; pintarCapa(); $('leyenda').querySelector('button').focus({ preventScroll: true }); } } }, contraste ? 'Escala normal' : 'Resaltar cambios')); }
  if(capa === 'fcv'){ pintarRaster(i => e.px[i] ? color(MC.fcv(MC.abrir(e.px[i]), MC.COBERTURA)) : null); ly.replaceChildren(h('b', {}, 'Suelo cubierto'), ...rampa('0 %', '100 %')); }
  if(capa === 'atip'){ const a = analisis(); pintarRaster(i => a.marca[i] === -1 ? [226, 88, 20, 235] : a.marca[i] === 1 ? [0, 113, 227, 220] : e.px[i] ? [255, 255, 255, 40] : null); ly.replaceChildren(muestra('#E25814'), 'Por debajo', muestra('#0071E3'), 'Por encima'); a.zonas.forEach((z, i) => L.marker([z.lat, z.lon], { icon: L.divIcon({ className: 'marcaz' + (z.signo > 0 ? ' sube' : ''), html: String(i + 1) }), keyboard: false }).on('click', () => { elegirTab('cultivo'); const b = document.querySelector('[data-z="' + i + '"]'); if(b){ b.scrollIntoView({ block: 'center' }); b.focus(); } }).addTo(gZonas)); }
  if(capa === 'fallas'){ const f = fallas(); pintarRaster(i => f.marca[i] ? [226, 88, 20, 235] : e.px[i] ? [255, 255, 255, 40] : null); ly.replaceChildren(muestra('#E25814'), 'Cobertura baja repetida'); }
  if(capa === 'color'){
    const ver = f => { pintarRaster(f.lote); pintarFondo(f.fondo); ly.replaceChildren(f.fondo ? 'Foto de Sentinel-2 de esta fecha' : 'Foto de esta fecha, solo dentro del lote'); };
    if(e._lista) ver(e._lista); else{ // mientras llega, la anterior queda atenuada para que se note que no es de esta fecha
      [raster, fondoFecha].forEach(x => x && x.getElement().classList.add('vieja')); if(raster && !fondoFecha) pintarRaster(null); D.lienzo = null; ly.replaceChildren('Cargando la foto del ' + fecha(e.d) + '…');
      try{ const f = await fotoDe(e); if(turno === pideColor && capa === 'color' && !cmp) ver(f); }catch(x){ if(turno === pideColor){ pintarRaster(null); ly.replaceChildren('No se pudo traer la foto de esta fecha'); } } }
  }
}
const irFecha = i => { if(!D || !D.obs || !D.obs.length) return; k = Math.max(0, Math.min(D.obs.length - 1, i)); pintarCapa(); if(tab === 'cultivo') pintarTab(true); if(cmp) fechaComparar(D.obs[k].d); };
const saltar = i => { parar(); irFecha(i); };
$('fPrev').onclick = () => saltar(k - 1); $('fNext').onclick = () => saltar(k + 1);

/* ---------- Reproducir la serie ---------- */
const VELOCIDADES = [.5, 1, 2, 4]; let velocidad = 1, marcha = null; // marcha: la reproducción en curso, o null
const espera = ms => new Promise(si => setTimeout(si, ms));
/* La barra va en días, no en número de imagen: los meses nublados se ven como huecos */
function pintarTiempo(e){
  const o = D.obs, a = o[0].d, b = o[o.length - 1].d, r = $('tiempo'); $('barraTiempo').hidden = o.length < 2; if(o.length < 2) return;
  r.min = a; r.max = b; r.value = e.d; r.setAttribute('aria-valuetext', fecha(e.d));
  if(D.marcas !== o){ D.marcas = o; $('marcasTiempo').replaceChildren(...o.map(x => h('i', { class: x.dudosa ? 'dudosa' : '', style: 'left:' + (x.d - a) / (b - a) * 100 + '%' }))); }
}
function verMarcha(){ const si = !!marcha, b = $('playBtn'); for(const x of [b, $('miniPlay')]){ x.classList.toggle('sonando', si); x.setAttribute('aria-label', si ? 'Detener la serie' : 'Reproducir la serie'); } b.dataset.tip = si ? 'Detener|Se queda en la fecha que ves' : 'Reproducir|Recorre las imágenes en orden y omite las que tienen posible bruma'; $('fecha').setAttribute('aria-live', si ? 'off' : 'polite'); }
function parar(){ if(!marcha) return; marcha = null; verMarcha(); }
async function reproducir(){
  if(marcha){ parar(); return; } if(!D || !D.obs || D.obs.length < 2) return;
  const yo = marcha = {}, datos = D, sirve = i => i < datos.obs.length && !datos.obs[i].dudosa, sig = i => { do i++; while(i < datos.obs.length && !sirve(i)); return i; };
  const sigue = () => marcha === yo && D === datos; verMarcha(); let fallos = 0, n = sig(k); if(n >= datos.obs.length){ n = sig(-1); irFecha(n); n = sig(n); }
  while(n < datos.obs.length){
    const t = performance.now(); let lista = true; if(capa === 'color') { lista = await fotoDe(datos.obs[n]).then(() => true, () => false); if(sigue()){ const m = sig(n); if(m < datos.obs.length) fotoDe(datos.obs[m]).catch(() => {}); } } if(!sigue()) break;
    await espera(Math.max(30, 800 / velocidad - (performance.now() - t))); if(!sigue()) break;
    if(lista || capa !== 'color'){ irFecha(n); fallos = 0; } else if(++fallos === 3){ aviso('No se pudieron traer las fotos de esta serie.'); break; }
    n = sig(n);
  }
  if(marcha === yo) parar();
}
$('playBtn').onclick = reproducir;
$('velBtn').onclick = () => { velocidad = VELOCIDADES[(VELOCIDADES.indexOf(velocidad) + 1) % VELOCIDADES.length]; const t = num(velocidad, velocidad < 1 ? 1 : 0) + '×'; $('velBtn').textContent = t; $('velBtn').setAttribute('aria-label', 'Velocidad ' + t); };
$('tiempo').addEventListener('input', e => { parar(); const v = +e.target.value, i = D.obs.reduce((m, o, j) => Math.abs(o.d - v) < Math.abs(D.obs[m].d - v) ? j : m, 0); if(i !== k) irFecha(i); else pintarTiempo(D.obs[k]); });
$('tiempo').addEventListener('keydown', e => { const n = { ArrowLeft: k - 1, ArrowDown: k - 1, ArrowRight: k + 1, ArrowUp: k + 1, PageDown: k - 5, PageUp: k + 5, Home: 0, End: Infinity }[e.key]; if(n === undefined) return; e.preventDefault(); saltar(n); });
document.addEventListener('visibilitychange', () => { if(document.hidden) parar(); });

/* ---------- Comparar bandas, fechas y satélites ---------- */
const CAT = MC.CATALOGO, GRISES = [[0, [18, 18, 20]], [1, [250, 250, 250]]], AZULES = [[0, [247, 240, 224]], [.5, [122, 178, 208]], [1, [12, 58, 122]]], CALIDOS = [[0, [255, 240, 206]], [.5, [240, 146, 60]], [1, [126, 22, 24]]];
const rampaDe = c => c.t === 'temp' ? CALIDOS : c === CAT.ndmi ? AZULES : c.t === 'indice' ? RAMPA : GRISES;
const enRampa = (R, t) => { t = Math.max(0, Math.min(1, t)); let i = 1; while(R[i][0] < t) i++; const [a, p] = R[i - 1], [b, q] = R[i], u = (t - a) / (b - a); return p.map((v, j) => Math.round(v + (q[j] - v) * u)); };
const cssRampa = R => 'linear-gradient(90deg,' + R.map(([t, c]) => `rgb(${c}) ${t * 100}%`).join(',') + ')';
const valor = (c, v) => c.t === 'temp' ? num(v, 1) + ' °C' : c.t === 'db' ? num(v, 1) + ' dB' : num(v, c.t === 'banda' ? 3 : 2);
let cargaB = null; const bandasEjemplo = () => window.MC_DEMO_BANDAS ? Promise.resolve(window.MC_DEMO_BANDAS) : cargaB || (cargaB = new Promise((si, no) => { const s = h('script', { src: 'js/demo-bandas.js?v=' + VERSION }); s.onload = () => si(window.MC_DEMO_BANDAS); s.onerror = () => { cargaB = null; s.remove(); no(new MC.Aviso('No se pudieron cargar las bandas del ejemplo.')); }; document.head.append(s); }));
const bin = (t, T) => { const u = deB64(t); return new T(u.buffer); };
/* Fechas que se pueden elegir para una capa. En la vista previa, solo las que trae el ejemplo */
function fechasDe(cl){
  const f = CAT[cl].f, ej = cmp.ej; if(f === 'ls') return cmp.ls || []; const l = f === 's2' ? D.obs : D.s1 || [];
  return EN_MARCO && cl !== 'ndvi' ? l.filter(o => ej && ej[f][o.id]) : l;
}
async function prepararLandsat(avance){
  if(cmp.ls) return; const yo = cmp; let l;
  if(EN_MARCO) l = Object.entries(yo.ej.ls).map(([id, x]) => ({ id, d: x.d, limpio: x.limpio, claro: deB64(x.claro) })).sort((a, b) => a.d - b.d);
  else{ const o = D.obs, desde = MC.iso(Math.min(o[0].d, o[o.length - 1].d - 365)), hasta = MC.iso(MC.hoy()); await lectorTIFF(); l = D.landsat || await (yo.buscaLS = yo.buscaLS || MC.buscarLS(lote().anillo, D.rej, desde, hasta, avance, yo.corte.signal).finally(() => { yo.buscaLS = null; })); if(cmp === yo) D.landsat = l; }
  if(!l.length) throw new MC.Aviso('Landsat no tiene fechas despejadas en este lote.'); yo.ls = l;
}
function traerBanda(f, e, b){
  const cl = f + e.id + b; D.bandas = D.bandas || new Map(); if(D.bandas.has(cl)) return D.bandas.get(cl);
  const x = cmp.ej && cmp.ej[f][e.id], rej = D.rej, s = cmp.corte.signal; let p;
  if(x && x[b]) p = Promise.resolve(f === 's2' ? (a => MC.abrirBanda(a, a.length === rej.w * rej.h ? 1 : 2, rej, 0))(bin(x[b], Uint16Array)) : f === 's1' ? Float32Array.from(bin(x[b], Int16Array), v => v === -32768 ? NaN : v / 100) : MC.abrirLS(bin(x[b], Uint16Array), e.claro, b));
  else p = lectorTIFF().then(() => (f === 's2' ? MC.bandaS2 : f === 's1' ? MC.bandaS1 : MC.bandaLS)(e, b, rej, s));
  const mapaB = D.bandas; p = p.then(a => f === 's2' ? a.map((v, i) => e.px[i] ? v : NaN) : a); mapaB.set(cl, p); p.catch(() => mapaB.delete(cl)); return p;
}
async function traerCapa(cl, e){ const c = CAT[cl]; if(cl === 'ndvi') return [Float32Array.from(e.px, v => v ? MC.abrir(v) : NaN)]; const b = await Promise.all(c.b.map(n => traerBanda(c.f, e, n))); return c.t === 'rgb' ? b : [MC.combinar(c, b)]; }
const cercanaI = (l, d) => l.reduce((m, o, i) => m < 0 || Math.abs(o.d - d) < Math.abs(l[m].d - d) ? i : m, -1);
/* Cambia la capa o la fecha de un lado; si falla, ese lado vuelve a lo que tenía */
async function ponerLado(n, cl, d){
  const yo = cmp, L0 = yo.lados[n], turno = ++L0.turno; L0.cl = cl; L0.d = d; L0.espera = 'Cargando…'; pintarComparador();
  try{
    if(CAT[cl].f === 'ls') await prepararLandsat((a, b) => { if(cmp === yo && L0.turno === turno){ L0.espera = 'Buscando fechas despejadas, ' + a + ' de ' + b; pintarComparador(); } });
    if(cmp !== yo || L0.turno !== turno) return; const l = fechasDe(cl); if(!l.length) throw new MC.Aviso(CAT[cl].f === 's1' ? 'Este lote no tiene fechas de radar.' : 'No hay fechas para esta capa.');
    const e = l[cercanaI(l, d)], a = await traerCapa(cl, e); if(cmp !== yo || L0.turno !== turno) return; if(!a.some(x => x.some((v, i) => D.rej.mascara[i] && Number.isFinite(v)))) throw new MC.Aviso('Esa fecha no tiene datos en el lote.');
    L0.listo = { cl, e, a }; // L0.d sigue siendo la fecha pedida, para volver a ella al cambiar de satélite
  }catch(x){ if(cmp !== yo || L0.turno !== turno) return; aviso(x instanceof MC.Aviso ? x.message : 'No se pudo traer esa capa. Revisa tu conexión.'); if(L0.listo){ L0.cl = L0.listo.cl; L0.d = L0.listo.e.d; } else{ L0.espera = null; return ponerLado(n, 'ndvi', D.obs[k].d); } }
  L0.espera = null; pintarComparador(); pintarLados();
}
function pintarLados(){
  const [A, B] = cmp.lados.map(l => l.listo), igual = A && B && A.cl === B.cl, m = D.rej.mascara;
  cmp.lados.forEach((l, n) => { const x = l.listo; if(!x) return; const c = CAT[x.cl], rango = j => c.r || MC.percentiles(igual ? [A.a[j], B.a[j]] : [x.a[j]], m), R = rampaDe(c), rs = x.a.map((v, j) => rango(j)); l.rango = rs[0];
    if(l.capa) l.capa.remove(); l.capa = sobreMapa(lienzoDe(i => { if(!Number.isFinite(x.a[0][i])) return null; const t = x.a.map((v, j) => Math.max(0, Math.min(1, (v[i] - rs[j][0]) / (rs[j][1] - rs[j][0])))); return c.t === 'rgb' ? t.map(v => Math.round(v * 255)) : enRampa(R, t[0]); }), { pane: 'lado' + n }); });
  recortar(); leerComparacion();
}
/* El radar se promedia en potencia, no en decibeles, igual que en la gráfica */
const mediaDe = x => CAT[x.cl].t === 'db' ? 10 * Math.log10(MC.mediaLote(x.a[0].map(v => 10 ** (v / 10)), D.rej.mascara)) : MC.mediaLote(x.a[0], D.rej.mascara);
function leerComparacion(){
  const [A, B] = cmp.lados.map(l => l.listo), t = []; if(!A || !B) return;
  cmp.lados.forEach((l, n) => { const c = CAT[l.listo.cl], z = $('cmpEscala' + n); z.replaceChildren(...(c.t === 'rgb' ? [h('span', {}, c.que)] : [h('b', {}, valor(c, mediaDe(l.listo))), h('i', { style: 'background:' + cssRampa(rampaDe(c)) }), h('span', {}, num(l.rango[0], c.t === 'indice' ? 1 : c.t === 'banda' ? 2 : 0) + ' a ' + num(l.rango[1], c.t === 'indice' ? 1 : c.t === 'banda' ? 2 : 0))])); });
  const a = CAT[A.cl], b = CAT[B.cl], dias = Math.abs(A.e.d - B.e.d);
  if(a.t === 'rgb' || b.t === 'rgb') t.push('Arrastra la cortina para ver los mismos surcos en las dos capas.');
  else if(A.cl === B.cl){ const v = mediaDe(B) - mediaDe(A); t.push(dias ? 'De A a B el promedio cambia ' + (v > 0 ? '+' : '') + valor(a, v) + '.' : 'Es la misma capa y fecha. Cambia una de las dos.'); }
  else{ const r = MC.correlacion(A.a[0], B.a[0], D.rej.mascara); if(Number.isFinite(r)) t.push((Math.abs(r) >= .7 ? 'Muestran un patrón muy parecido' : Math.abs(r) >= .4 ? 'Coinciden en parte' : 'Muestran patrones distintos') + (r < -.4 ? ', pero al revés' : '') + ' (correlación ' + num(r, 2) + ').'); }
  if(A.cl !== B.cl && dias) t.push('Hay ' + dias + (dias === 1 ? ' día' : ' días') + ' entre las dos.'); if(a.f !== b.f){ if(a.t === 'indice' && b.t === 'indice') t.push('Son sensores distintos: compara el patrón, no el valor exacto.'); }
  $('cmpNota').textContent = t.join(' ');
}
function pintarMini(){
  const t = $('miniTexto'); $('miniPlay').hidden = !!cmp || !D || D.obs.length < 2;
  if(cmp) t.replaceChildren(...cmp.lados.map((l, n) => h('span', {}, h('b', {}, 'AB'[n]), ' ' + CAT[l.cl].n.split(',')[0]))); else{ const e = esc(); if(e) t.replaceChildren(h('span', {}, h('b', {}, (CAPAS.find(q => q[0] === capa) || [])[1]), ' ' + fecha(e.d))); }
}
function pintarComparador(){
  pintarMini();
  cmp.lados.forEach((l, n) => { const s = $('cmpCapa' + n), f = $('cmpFecha' + n);
    if(!s.options.length) for(const g in MC.FUENTES) s.append(h('optgroup', { label: MC.FUENTES[g] }, Object.entries(CAT).filter(([, c]) => c.f === g).map(([cl, c]) => h('option', { value: cl }, c.n)))); s.value = l.cl;
    const o = fechasDe(l.cl), firma = CAT[l.cl].f + o.length + (o[0] ? o[0].id : ''); if(f.dataset.firma !== firma){ f.dataset.firma = firma; f.replaceChildren(...[...o].reverse().map(e => h('option', { value: e.d }, fecha(e.d) + (e.dudosa ? ', posible bruma' : '')))); }
    f.disabled = !o.length; if(o.length) f.value = o[cercanaI(o, l.d)].d; $('cmpEscala' + n).classList.toggle('cargando', !!l.espera); if(l.espera) $('cmpEscala' + n).replaceChildren(h('span', {}, l.espera)); });
}
function recortar(){
  if(!cmp) return; const t = mapa.getSize(), x = cmp.x * t.x, a = mapa.containerPointToLayerPoint([0, 0]), b = mapa.containerPointToLayerPoint([t.x, t.y]), m = a.x + x, cor = (x0, x1) => `rect(${a.y}px,${x1}px,${b.y}px,${x0}px)`;
  mapa.getPane('lado0').style.clip = cor(a.x, m); mapa.getPane('lado1').style.clip = cor(m, b.x); $('cortina').style.left = x + 'px'; $('asaCortina').setAttribute('aria-valuenow', Math.round(cmp.x * 100));
}
/* Pone la cortina sobre el centro del lote */
const centrarCortina = () => { const p = mapa.latLngToContainerPoint(L.latLngBounds(aL(lote().anillo)).getCenter()), t = mapa.getSize(); cmp.x = Math.max(.05, Math.min(.95, p.x / t.x)); $('cortina').style.setProperty('--y', Math.max(110, Math.min(t.y * .6, p.y)) + 'px'); recortar(); };
async function comparar(){
  if(cmp){ salirComparar(); return; } if(!D || !D.obs || !D.obs.length) return; parar(); cerrarPops(); const d = D.obs[k].d;
  const yo = cmp = { lados: [{ turno: 0 }, { turno: 0 }], x: .5, corte: new AbortController(), ls: null, ej: null };
  if(raster){ raster.remove(); raster = null; } quitarFondo(); gZonas.clearLayers(); for(const n of [0, 1]) if(!mapa.getPane('lado' + n)) mapa.createPane('lado' + n).style.zIndex = 350;
  document.body.classList.add('comparando'); $('cortina').hidden = false; document.body.classList.remove('sin-barras'); if(movil()) plegar(true, true); yo.centrar = true; verLote(); centrarCortina();
  yo.lados[0].cl = 'ndvi'; yo.lados[1].cl = 'infra'; yo.lados[0].d = yo.lados[1].d = d;
  if(lote().ejemplo) yo.ej = await bandasEjemplo().catch(() => null); if(cmp !== yo) return;
  ponerLado(0, 'ndvi', d); ponerLado(1, 'infra', d); $('cmpCapa1').focus({ preventScroll: true });
}
function salirComparar(){
  if(!cmp) return; const c = cmp; cmp = null; c.corte.abort(); c.lados.forEach(l => l.capa && l.capa.remove()); document.body.classList.remove('comparando'); document.body.classList.toggle('sin-barras', !!S.sinBarras); $('cortina').hidden = true; pintarCapa();
}
/* Tocar la gráfica o cambiar de fecha mueve el lado B, o el A si B no es Sentinel-2 */
function fechaComparar(d){ const n = CAT[cmp.lados[1].cl].f === 's2' ? 1 : CAT[cmp.lados[0].cl].f === 's2' ? 0 : -1; if(n >= 0) ponerLado(n, cmp.lados[n].cl, d); }
$('compararBtn').onclick = comparar; $('cmpCerrar').onclick = () => { salirComparar(); $('compararBtn').focus({ preventScroll: true }); };
$('cmpCambiar').onclick = () => { cmp.lados.reverse(); cmp.lados.forEach(l => { if(l.capa){ l.capa.remove(); l.capa = null; } }); pintarComparador(); pintarLados(); };
for(const n of [0, 1]){ $('cmpCapa' + n).onchange = e => ponerLado(n, e.target.value, cmp.lados[n].d); $('cmpFecha' + n).onchange = e => ponerLado(n, cmp.lados[n].cl, +e.target.value); }
mapa.on('move zoom viewreset resize', recortar); mapa.on('zoomend moveend', () => { if(cmp && cmp.centrar){ cmp.centrar = false; centrarCortina(); } });
{ const a = $('asaCortina'); let en = false; a.addEventListener('pointerdown', e => { en = true; a.setPointerCapture(e.pointerId); e.preventDefault(); a.focus({ preventScroll: true }); }); a.addEventListener('pointermove', e => { if(!en || !cmp) return; cmp.centrar = false; cmp.x = Math.max(.02, Math.min(.98, e.clientX / innerWidth)); recortar(); }); a.addEventListener('pointerup', () => { en = false; }); a.addEventListener('pointercancel', () => { en = false; });
  a.addEventListener('keydown', e => { const v = { ArrowLeft: -.02, ArrowRight: .02 }[e.key]; if(!v || !cmp) return; e.preventDefault(); cmp.x = Math.max(.02, Math.min(.98, cmp.x + v)); recortar(); }); }

/* ---------- Datos del lote ---------- */
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
function datosEjemplo(){ const c0 = MC.dia(DEMO.clima.desde); return { rej: { ...DEMO.rej, mascara: deB64(DEMO.rej.mascara) }, escenas: DEMO.escenas.map(e => ({ ...e, px: deB64(e.px) })), consultadas: DEMO.consultadas, s1: DEMO.s1, clima: DEMO.clima.et0.map((v, i) => ({ d: c0 + i, et0: v, lluvia: DEMO.clima.lluvia[i], ...(c0 + i >= HOY_DEMO ? { pron: true } : {}) })), desde: '2025-10-01', hasta: '2026-12-25', hoy: HOY_DEMO }; }
/* Corte probable: caída fuerte hasta suelo casi desnudo */
const cortes = obs => { const u = obs.filter(o => !o.dudosa), r = []; for(let i = 1; i < u.length; i++) if(u[i - 1].ndvi - u[i].ndvi >= .25 && u[i].ndvi < .35) r.push(Math.round((u[i - 1].d + u[i].d) / 2)); return r; };
function armar(x){ if(!x) return null; const o = { ...x }; o.obs = MC.depurar((x.escenas || []).filter(e => e.px)); o.rec = o.obs.length >= 2 ? MC.reconstruir(o.obs, x.s1 || []) : null; o.cortes = cortes(o.obs); return o; }
async function activar(id, enfocar = true){
  parar(); salirComparar(); if(trabajo) trabajo.abort(); S.activo = id; guardar(); D = null; k = -1; F = null; pintarLotes(); pintarPanel(); pintarCapa(); if(enfocar) verLote();
  const l = lote(); if(!l) return; const g = await MC.traerDatos(id); if(S.activo !== id) return; D = armar(g || (l.ejemplo ? datosEjemplo() : null)); if(D) k = D.obs.length - 1; pintarPanel(); pintarCapa();
}
let cargaT = null; const lectorTIFF = () => window.GeoTIFF ? Promise.resolve() : cargaT || (cargaT = new Promise((si, no) => { const s = h('script', { src: 'vendor/geotiff.js?v=3.0.5' }); s.onload = si; s.onerror = () => { cargaT = null; s.remove(); no(new MC.Aviso('No se pudo cargar el lector de imágenes.')); }; document.head.append(s); }));
async function consultar(desde, hasta){
  const l = lote(); if(!l) return;
  if(EN_MARCO){ modal('La vista previa no tiene internet', [h('p', {}, 'Aquí solo se puede explorar el lote de ejemplo, que ya trae sus datos reales. Para consultar tus lotes, abre la app publicada o el archivo index.html en tu navegador.')], [boton('Entendido', cerrarModal, 'primary')]); return; }
  if(trabajo) trabajo.abort(); const mi = trabajo = new AbortController(), id = l.id, s = mi.signal; $('avance').hidden = false;
  const paso = (t, f) => { if(trabajo === mi){ $('avTexto').textContent = t; $('avBarra').style.transform = 'scaleX(' + f + ')'; } };
  try{
    paso('Buscando imágenes…', .02); await lectorTIFF();
    const firma = JSON.stringify(l.anillo), g = await MC.traerDatos(id), sirve = g && g.firma === firma, p2 = new Map((sirve ? g.escenas : []).map(e => [e.id, e])), p1 = new Map((sirve ? g.s1 : []).map(e => [e.id, e]));
    let falloR = '', falloC = ''; const [o, r, c] = await Promise.all([
      MC.cargarS2(l.anillo, desde, hasta, p2, (a, b) => paso('Imagen ' + a + ' de ' + b, .05 + .9 * a / b), s),
      MC.cargarS1(l.anillo, desde, hasta, p1, null, s).catch(e => { if(e.name === 'AbortError') throw e; falloR = e instanceof MC.Aviso ? e.message : 'No se pudo leer el radar.'; return []; }),
      MC.cargarClima(l.anillo, desde, hasta, s).catch(e => { if(e.name === 'AbortError') throw e; falloC = e instanceof MC.Aviso ? e.message : 'No se pudo leer el clima.'; return []; })]);
    const x = { firma, rej: o.rej, escenas: o.escenas, consultadas: o.escenas.length, s1: r, clima: c, desde, hasta, hoy: Math.min(MC.hoy(), MC.dia(hasta)), falloR, falloC };
    if(!S.lotes.some(q => q.id === id)) return; await MC.guardarDatos(id, x);
    if(S.activo === id){ salirComparar(); D = armar(x); k = D.obs.length - 1; pintarPanel(); pintarCapa(); if(!D.obs.length) aviso('No hubo fechas despejadas en ese periodo. Prueba con uno más largo.'); else if(falloC) aviso(falloC); }
  }catch(e){ if(e.name !== 'AbortError' && !s.aborted) aviso(e instanceof MC.Aviso ? e.message : 'No se pudieron leer las imágenes. Revisa tu conexión y vuelve a intentarlo.'); }
  finally{ if(trabajo === mi){ trabajo = null; $('avance').hidden = true; } }
}
$('avCancelar').onclick = () => { if(trabajo) trabajo.abort(); };
function pedirPeriodo(){
  const hoy = MC.hoy(), a = entrada({ type: 'date', max: MC.iso(hoy), min: '2017-01-01' }, D && D.desde || MC.iso(hoy - 365)), b = entrada({ type: 'date', max: MC.iso(hoy), min: '2017-01-01' }, MC.iso(hoy)), er = h('p', { class: 'error', hidden: true });
  modal('Consultar imágenes', [h('p', {}, 'Se leen todas las fechas de Sentinel-2 y Sentinel-1 del periodo. Las que ya tienes no se vuelven a bajar.'), h('div', { class: 'dos' }, campo('cDesde', 'Desde', a), campo('cHasta', 'Hasta', b)), h('div', { class: 'acciones' }, [6, 12, 24].map(m => boton(m + ' meses', () => { a.value = MC.iso(hoy - Math.round(m * 30.4)); b.value = MC.iso(hoy); }))), er],
    [boton('Cancelar', cerrarModal), boton('Consultar', () => { const d = MC.dia(a.value), e = MC.dia(b.value); if(!(e - d >= 20) || e - d > 1100){ er.hidden = false; er.textContent = 'Elige un periodo de entre 20 días y 3 años.'; return; } cerrarModal(); consultar(a.value, b.value); }, 'primary')]);
}
$('pActualizar').onclick = pedirPeriodo;

/* ---------- Panel ---------- */
const inicioCiclo = l => { const c = [l.siembra ? MC.dia(l.siembra) : -1, ...(D && D.cortes || [])].filter(x => x > 0); return c.length ? Math.max(...c) : null; };
function pintarPanel(){
  const l = lote(); $('panel').hidden = $('panelBtn').hidden = !l; $('panelBtnT').textContent = l ? l.nombre : ''; $('loteNombre').textContent = l ? l.nombre : 'Lotes'; if(!l) return; $('pNombre').textContent = l.nombre;
  const i = inicioCiclo(l), hoy = D && D.hoy || MC.hoy(), ed = i ? hoy - i : 0; $('pDatos').textContent = [MC.CULTIVOS[l.cultivo].n, num(MC.areaHa(l.anillo), 1) + ' ha', i ? (ed > 75 ? num(ed / 30.4, 1) + ' meses' : ed + ' días') : null].filter(Boolean).join(' · '); pintarTab();
}
function elegirTab(t){ tab = t; pintarTab(); if(movil()) plegar(false); else if(document.body.classList.contains('sin-panel')) verPanel(true); }
$('tabs').querySelectorAll('button').forEach(b => b.onclick = () => elegirTab(b.dataset.t));
$('tabs').addEventListener('keydown', e => { const B = [...$('tabs').children], i = B.indexOf(document.activeElement), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1; if(i < 0 || n < 0 || n >= B.length) return; B[n].focus(); B[n].click(); });
function pintarTab(quieto){ const c = $('cuerpo'), y = c.scrollTop; MC.ocultarTip(); $('tabs').querySelectorAll('button').forEach(b => { const o = b.dataset.t === tab; b.classList.toggle('on', o); b.setAttribute('aria-selected', String(o)); b.tabIndex = o ? 0 : -1; }); const v = { cultivo: tabCultivo, agua: tabAgua, foto: tabFoto, cosecha: tabCosecha }[tab](lote()); c.replaceChildren(...v.filter(Boolean)); c.scrollTop = quieto ? y : 0; }
const cifra = (v, u, t) => h('div', { class: 'cifra' }, h('b', {}, v, u ? h('small', {}, u) : null), h('span', {}, t));
const bloque = (t, ...x) => h('section', { class: 'bloque' }, h('h2', {}, t), ...x);
const grafica = o => { const c = h('div'); requestAnimationFrame(() => MC.grafica(c, o)); return c; };
const cercana = (a, d) => a.reduce((m, o) => !m || Math.abs(o.d - d) < Math.abs(m.d - d) ? o : m, null);
const vacio = l => [h('div', { class: 'llamado' }, h('h2', {}, 'Trae las imágenes de este lote'), h('p', {}, 'Se consultan las fechas despejadas de Sentinel-2, el radar de Sentinel-1 y el clima. No necesitas cuenta.'), h('div', { class: 'acciones' }, boton('Consultar los últimos 12 meses', () => consultar(MC.iso(MC.hoy() - 365), MC.iso(MC.hoy())), 'primary'), boton('Elegir periodo', pedirPeriodo)))];

function tabCultivo(l){
  if(!D || !D.obs.length) return [...vacio(l), D ? h('p', { class: 'nota' }, 'Se revisaron ' + D.consultadas + ' fechas y ninguna estaba despejada sobre el lote.') : null];
  const e = esc(), an = analisis(), fa = fallas(), prev = D.obs.slice(0, k).filter(o => !o.dudosa && e.d - o.d >= 5).pop(), fcv = MC.media(Array.from(e.px).filter((v, i) => v && D.rej.mascara[i]).map(v => MC.fcv(MC.abrir(v), MC.COBERTURA))), baja = an.zonas.filter(z => z.signo < 0), R = D.rec;
  const ha = baja.reduce((s, z) => s + z.ha, 0), dif = prev ? e.ndvi - prev.ndvi : 0;
  const frase = e.dudosa ? 'Esta fecha cae de golpe y se recupera enseguida: puede tener bruma. No se usa en la serie.' : prev ? (Math.abs(dif) < .03 ? 'El vigor sigue igual que el ' + fecha(prev.d) + '.' : 'El NDVI ' + (dif > 0 ? 'subió ' : 'bajó ') + num(Math.abs(dif), 2) + ' desde el ' + fecha(prev.d) + '.' + (dif < -.08 && k === D.obs.length - 1 && e.d - prev.d <= 25 ? ' Mira la capa Foto antes de preocuparte: en la última fecha puede quedar bruma sin detectar.' : '')) : 'Es la primera fecha del periodo.';
  const x = [D.obs[0].d - 4, D.obs[D.obs.length - 1].d + 4];
  const serie = R && grafica({ titulo: 'Serie de NDVI del lote', h: 190, tiempo: true, x, y: [0, 1], marcasY: [0, .25, .5, .75, 1], decY: 2, sel: e.d, lineasV: D.cortes.map(d => ({ x: d, n: 'corte' })),
    capas: [{ t: 'banda', d: R.serie.map(p => ({ x: p.d, y: p.ndvi })), err: R.rmse || 0, color: 'var(--accent)' }, { t: 'linea', d: R.serie.map(p => ({ x: p.d, y: p.ndvi })), color: 'var(--accent)', ancho: 1.5, op: .65 }, { t: 'puntos', d: D.obs.map(o => ({ x: o.d, y: o.ndvi, hueco: o.dudosa })), color: 'var(--accent)' }],
    leer: q => { const d = Math.max(D.obs[0].d, Math.min(D.obs[D.obs.length - 1].d, Math.round(q))), c = cercana(D.obs, d); return Math.abs(c.d - d) <= 2 ? { x: c.d, lineas: [fecha(c.d), 'NDVI observado ' + num(c.ndvi, 2), c.dudosa ? 'Posible bruma' : num(c.limpio * 100) + ' % despejado'] } : { x: d, lineas: [fecha(d), 'NDVI estimado ' + num(R.en(d), 2)] }; }, clic: q => saltar(D.obs.indexOf(cercana(D.obs, q))) });
  const txtR = !R || !R.rmse ? 'Hay pocas fechas para medir el error de la línea.' : 'Entre fechas el valor es estimado, con un error típico de ±' + num(R.rmse, 2) + '. ' + (!R.conRadar ? (D.falloR || 'No hay suficiente radar para apoyar la estimación.') : R.peso > 0 ? 'El radar ayudó: sin él sería ±' + num(R.rmseSolo, 2) + '.' : 'Se probó corregirla con radar y no mejoró en este lote, así que no se usa.');
  const s1 = (D.s1 || []).filter(o => o.d >= x[0] && o.d <= x[1]), vh = s1.map(o => o.vh);
  const radar = s1.length > 3 && grafica({ titulo: 'Señal de radar VH', h: 110, tiempo: true, x, y: [Math.floor(Math.min(...vh)) - .5, Math.ceil(Math.max(...vh)) + .5], marcasY: [Math.ceil(Math.min(...vh)), Math.floor(Math.max(...vh))], sel: e.d, capas: [{ t: 'linea', d: s1.map(o => ({ x: o.d, y: o.vh })), color: 'var(--ink-soft)', ancho: 1.5 }], leer: q => { const c = cercana(s1, q); return { x: c.d, lineas: [fecha(c.d), 'VH ' + num(c.vh, 1) + ' dB', 'VV ' + num(c.vv, 1) + ' dB'] }; } });
  const rev = l.revisadas || {}, clave = z => e.id + '_' + z.lat.toFixed(4) + '_' + z.lon.toFixed(4);
  const zonas = an.zonas.slice(0, 12).map((z, i) => h('li', {}, h('button', { type: 'button', class: 'zona' + (z.signo > 0 ? ' sube' : ''), 'data-z': i, on: { click: () => verZona(z, i, clave(z)) } }, h('i', {}, String(i + 1)), h('span', {}, h('b', {}, num(z.ha, 2) + ' ha ' + (z.signo < 0 ? 'por debajo' : 'por encima') + ' del lote'), h('small', {}, 'NDVI ' + (z.dif > 0 ? '+' : '−') + num(Math.abs(z.dif), 2) + (z.reciente ? ', cambio reciente' : an.previas >= 2 ? ', ya venía así' : ''))), rev[clave(z)] ? h('span', { class: 'rev' }, 'Revisada') : null)));
  return [h('div', { class: 'cifras' }, cifra(num(e.ndvi, 2), '', 'NDVI medio'), cifra(num(fcv * 100), '%', 'suelo cubierto'), cifra(num(ha, 1), 'ha', 'por revisar')), h('p', { class: 'frase' }, frase),
    R && bloque('Vigor durante el periodo', serie, h('div', { class: 'clave' }, h('span', {}, h('i', { class: 'p' }), 'Observado'), h('span', {}, h('i'), 'Estimado'), D.obs.some(o => o.dudosa) ? h('span', {}, h('i', { class: 'h' }), 'Con posible bruma') : null), h('p', { class: 'nota' }, txtR + ' Toca un punto para ver esa fecha en el mapa.')),
    radar && bloque('Radar Sentinel-1, VH en dB', radar, h('p', { class: 'nota' }, 'Ve a través de las nubes. ' + s1.length + ' fechas de la misma órbita.')),
    bloque('Zonas para revisar en campo', zonas.length ? h('ol', { class: 'zonas' }, zonas) : h('p', { class: 'nota' }, 'No hay zonas de más de 0,04 ha que se aparten del resto en esta fecha.'), h('p', { class: 'nota' }, 'Un modelo de aislamiento compara cada píxel con el lote, con sus vecinos y con su propio pasado. Señala dónde mirar, no la causa.')),
    bloque('Posibles fallas de establecimiento', h('p', { class: 'frase', style: 'margin-top:4px' }, fa.usadas < 2 ? 'Hacen falta al menos dos fechas con el cultivo ya cerrado para buscarlas.' : fa.ha < .04 ? 'No aparecen zonas con cobertura baja repetida.' : h('span', {}, h('b', {}, num(fa.ha, 2) + ' ha (' + num(fa.pct, 1) + ' %)'), ' con cobertura baja en casi todas las últimas ' + fa.usadas + ' fechas.')), h('p', { class: 'nota' }, 'Con píxeles de 10 m solo se ven fallas grandes. Para medir surco por surco usa una foto de dron.')),
    h('div', { class: 'acciones' }, boton('Serie en CSV', csvSerie, '', 'bajar'), an.zonas.length ? boton('Zonas en GeoJSON', geoZonas, '', 'bajar') : null)];
}
function verZona(z, i, clave){
  const l = lote(); capa = 'atip'; pintarCapa(); mapa.setView([z.lat, z.lon], Math.max(16, mapa.getZoom()), { animate: true }); if(!movil() && !document.body.classList.contains('sin-panel')) mapa.panBy([(innerWidth <= 1100 ? 360 : 400) / 2, 0], { animate: false });
  const coord = z.lat.toFixed(5) + ', ' + z.lon.toFixed(5), nota = entrada({ type: 'text', maxlength: 200, placeholder: 'Lo que encontraste' }, (l.revisadas || {})[clave] || '');
  modal('Zona ' + (i + 1), [h('p', {}, num(z.ha, 2) + ' ha con NDVI ' + num(Math.abs(z.dif), 2) + (z.signo < 0 ? ' por debajo' : ' por encima') + ' del resto del lote. ' + (z.reciente ? 'Respecto a su propio pasado cambió ' + num(Math.abs(z.cambio), 2) + '.' : 'No cambió mucho frente a las fechas anteriores.')), h('p', { style: 'margin-top:12px' }, 'Ubicación: ', h('a', { href: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(coord), target: '_blank', rel: 'noopener' }, coord)), campo('zNota', 'Resultado de la visita', nota, 'Se guarda en este dispositivo.')],
    [boton('Cerrar', cerrarModal), boton('Marcar revisada', () => { l.revisadas = { ...(l.revisadas || {}), [clave]: nota.value.trim() || 'Revisada' }; guardar(); cerrarModal(); pintarTab(true); }, 'primary')]);
}
const csvSerie = () => { const l = lote(), R = D.rec, m = new Map(D.obs.map(o => [o.d, o])), s = new Map((D.s1 || []).map(o => [o.d, o])), dias = [...new Set([...m.keys(), ...s.keys(), ...(R ? R.serie.filter((_, i) => i % 5 === 0).map(p => p.d) : [])])].sort((a, b) => a - b), n = v => Number.isFinite(v) ? v.toFixed(3) : ''; guardarArchivo('ndvi-' + limpio(l.nombre) + '.csv', 'fecha,ndvi_observado,ndvi_estimado,despejado,posible_bruma,vv_db,vh_db\n' + dias.map(d => { const o = m.get(d), r = s.get(d), enR = R && d >= D.obs[0].d && d <= D.obs[D.obs.length - 1].d; return [MC.iso(d), n(o && o.ndvi), n(enR ? R.en(d) : NaN), n(o && o.limpio), o ? (o.dudosa ? 'si' : 'no') : '', n(r && r.vv), n(r && r.vh)].join(','); }).join('\n'), 'text/csv'); };
const geoZonas = () => { const e = esc(), l = lote(); guardarArchivo('zonas-' + limpio(l.nombre) + '-' + MC.iso(e.d) + '.geojson', JSON.stringify({ type: 'FeatureCollection', features: analisis().zonas.map((z, i) => ({ type: 'Feature', properties: { zona: i + 1, fecha: MC.iso(e.d), tipo: z.signo < 0 ? 'por debajo' : 'por encima', ha: z.ha, diferencia_ndvi: +z.dif.toFixed(3), cambio_ndvi: +z.cambio.toFixed(3) }, geometry: { type: 'Point', coordinates: [+z.lon.toFixed(6), +z.lat.toFixed(6)] } })) }, null, 1), 'application/geo+json'); };

/* ---------- Agua ---------- */
function climaDe(l){ const m = new Map((D && D.clima || []).map(x => [x.d, x])); (l.estacion || []).forEach(x => { const b = m.get(x.d); m.set(x.d, { d: x.d, et0: x.et0 ?? (b ? b.et0 : null), lluvia: x.lluvia ?? (b ? b.lluvia : 0), propio: true }); }); return [...m.values()].filter(x => Number.isFinite(x.et0)).sort((a, b) => a.d - b.d); }
/* Cobertura diaria: la de fotos de dron manda en los 10 días alrededor de cada foto; el resto, satélite */
function coberturaDe(l){ const f = (l.fcvFotos || []).slice().sort((a, b) => a.d - b.d), sat = D && D.rec ? d => MC.fcv(D.rec.en(d), MC.COBERTURA) : null; if(!f.length && !sat) return null; return d => f.length && (!sat || f.some(q => Math.abs(q.d - d) <= 10)) ? MC.lineal(f, d, 'fcv') : sat(d); }
function tabAgua(l){
  const cl = climaDe(l), fc = coberturaDe(l); if(!cl.length || !fc) return D && D.obs.length ? [h('div', { class: 'llamado' }, h('h2', {}, 'Falta el clima'), h('p', {}, D.falloC || 'No hay datos de clima en este periodo.'), h('div', { class: 'acciones' }, boton('Volver a consultar', () => consultar(D.desde, D.hasta), 'primary'), boton('Subir datos de mi estación', () => pedirCsv(csvEstacion))))] : vacio(l);
  const c = cult(l), su = MC.SUELOS[l.suelo], hoy = D && D.hoy || MC.hoy(), B = MC.balance(cl, fc, c, su, l.riegos, l.ef || .7), dias = B.dias, atras = dias.filter(x => x.d < hoy && x.d >= hoy - 7), adel = dias.filter(x => x.pron), act = dias.filter(x => x.d <= hoy).pop() || dias[dias.length - 1], suma = (a, q) => a.reduce((s, x) => s + x[q], 0), ef = l.ef || .7;
  let cab; if(!su) cab = h('div', { class: 'llamado' }, h('h2', {}, 'Elige el suelo para saber cuándo regar'), h('p', {}, 'El gasto de agua ya está calculado. Para recomendar una lámina hace falta saber cuánta agua guarda el suelo.'), h('div', { class: 'acciones' }, Object.entries(MC.SUELOS).map(([q, s]) => boton(s.n, () => { l.suelo = q; guardar(); pintarTab(); }))));
  else{ const toca = act.dr >= B.raw, prox = adel.find(x => x.dr >= B.raw), ult = adel[adel.length - 1], neto = toca ? act.dr : prox ? prox.dr : 0;
    cab = h('div', { class: 'llamado' + (toca ? ' alerta' : '') }, h('h2', {}, toca ? 'Conviene regar ' + num(neto / ef) + ' mm' : prox ? 'Regar hacia el ' + fecha(prox.d, true) : ult ? 'Sin riego hasta el ' + fecha(ult.d, true) + ' al menos' : 'El suelo todavía tiene agua'), h('p', {}, toca || prox ? 'Son ' + num(neto) + ' mm para llenar el suelo, más las pérdidas de un riego con eficiencia de ' + num(ef * 100) + ' %.' + (prox && !toca ? ' Serían ' + num(neto / ef) + ' mm.' : ' Equivale a ' + num(neto / ef * 10 * MC.areaHa(l.anillo)) + ' m³ en el lote.') : 'Le faltan ' + num(act.dr) + ' mm y el cultivo aguanta hasta ' + num(B.raw) + ' mm.')); }
  const v = dias.slice(-Math.min(dias.length, 120)), x = [v[0].d, v[v.length - 1].d], todo = [dias[0].d, dias[dias.length - 1].d], suave = (q, i) => MC.media(v.slice(Math.max(0, i - 3), i + 4).map(p => p[q])), tope = Math.max(B.raw * 1.25, ...v.map(p => p.dr)), ll = v.map(p => p.lluvia + p.riego), tl = Math.max(20, ...ll), por = d => v.find(p => p.d === Math.max(x[0], Math.min(x[1], Math.round(d)))), en = q => { const p = por(q); return p && { x: p.d, lineas: [fecha(p.d) + (p.pron ? ' (pronóstico)' : ''), 'ETc ' + num(p.etc, 1) + ' mm, ET₀ ' + num(p.et0, 1) + ' mm', 'Lluvia ' + num(p.lluvia, 1) + ' mm' + (p.riego ? ', riego ' + num(p.riego, 1) : ''), ...(su ? ['Faltan ' + num(p.dr) + ' mm en el suelo'] : [])] }; }, red = v2 => { const p = [1, 2, 5, 10, 20, 25, 50, 100, 200].find(q => v2 / q <= 4) || 200; return Array.from({ length: Math.floor(v2 / p) + 1 }, (_, i) => i * p); }, lin = [{ x: hoy, n: 'hoy' }];
  const ks = dias.filter(p => p.d < hoy && p.d >= hoy - 30 && p.ks < .95).length;
  return [cab, h('div', { class: 'cifras', style: 'margin-top:18px' }, cifra(num(suma(atras, 'etc')), 'mm', 'gastó el cultivo en 7 días'), cifra(num(suma(atras, 'lluvia')), 'mm', 'llovió en 7 días'), cifra(num(act.kcb + act.ke, 2), '', 'Kc de hoy (Kcb ' + num(act.kcb, 2) + ')')),
    su && bloque('Agua que le falta al suelo, en mm', grafica({ titulo: 'Agotamiento de agua del suelo', h: 170, tiempo: true, x, y: [0, tope * 1.08], marcasY: red(tope), lineaH: { y: B.raw, n: 'límite para regar' }, lineasV: lin, capas: [{ t: 'linea', d: v.map(p => ({ x: p.d, y: p.dr })), color: 'var(--accent)' }], leer: en }), ks ? h('p', { class: 'nota' }, 'En los últimos 30 días hubo ' + ks + ' con falta de agua. Si regaste, anótalo abajo: el cálculo solo conoce la lluvia.') : null),
    bloque('Lluvia y riego, en mm', grafica({ titulo: 'Lluvia y riego', h: 110, tiempo: true, x, y: [0, tl], marcasY: red(tl).filter((_, i, a) => i % Math.ceil(a.length / 3) === 0), lineasV: lin, capas: [{ t: 'barras', d: v.map((p, i) => ({ x: p.d, y: ll[i] })), color: 'var(--accent)', op: .55 }], leer: en })),
    bloque('Consumo diario, en mm', grafica({ titulo: 'ETc y ET0', h: 140, tiempo: true, x, y: [0, 7], marcasY: [0, 2, 4, 6], lineasV: lin, capas: [{ t: 'linea', d: v.map((p, i) => ({ x: p.d, y: suave('et0', i) })), color: 'var(--ink-soft)', ancho: 1.5, guion: '5 4' }, { t: 'linea', d: v.map((p, i) => ({ x: p.d, y: suave('etc', i) })), color: 'var(--accent)' }], leer: en }), h('div', { class: 'clave' }, h('span', {}, h('i'), 'Cultivo (ETc)'), h('span', {}, h('i', { class: 'g' }), 'Referencia (ET₀)')), h('p', { class: 'nota' }, 'Promedio de 7 días.')),
    bloque('Curva de cobertura y Kcb', grafica({ titulo: 'Cobertura vegetal y Kcb', h: 150, tiempo: true, x: todo, y: [0, 1.25], marcasY: [0, .5, 1], decY: 1, capas: [{ t: 'linea', d: dias.map(p => ({ x: p.d, y: p.fc })), color: 'var(--ink-soft)', ancho: 1.5, guion: '5 4' }, { t: 'linea', d: dias.map(p => ({ x: p.d, y: p.kcb })), color: 'var(--accent)' }], leer: q => { const p = dias.find(z => z.d === Math.max(todo[0], Math.min(todo[1], Math.round(q)))); return p && { x: p.d, lineas: [fecha(p.d), 'Cobertura ' + num(p.fc * 100) + ' %', 'Kcb ' + num(p.kcb, 2)] }; } }), h('div', { class: 'clave' }, h('span', {}, h('i'), 'Kcb'), h('span', {}, h('i', { class: 'g' }), 'Cobertura (0 a 1)')), h('p', { class: 'nota' }, c.fuente === 'fao' ? 'Kcb de partida basado en FAO-56. Ajústalo cuando tengas mediciones locales.' : 'FAO-56 no trae ' + c.n.toLowerCase() + ': se parte de ' + c.como + '. Trátalo como aproximado hasta calibrarlo en campo.')),
    bloque('Riegos aplicados', (l.riegos || []).length ? h('ul', { class: 'filas' }, l.riegos.slice().sort((a, b) => b.d - a.d).slice(0, 8).map(r => h('li', {}, h('span', {}, fecha(r.d)), h('span', {}, num(r.mm) + ' mm'), h('button', { type: 'button', class: 'ib', 'aria-label': 'Borrar riego del ' + fecha(r.d), on: { click: () => { l.riegos = l.riegos.filter(q => q !== r); guardar(); pintarTab(true); } } }, ico('borrar'))))) : h('p', { class: 'nota' }, 'Anótalos para que el cálculo no los tome como sequía.'), h('div', { class: 'acciones' }, boton('Anotar riego', anotarRiego, '', 'mas'), boton('Datos de mi estación', () => pedirCsv(csvEstacion), '', 'subir'), boton('Balance en CSV', () => guardarArchivo('agua-' + limpio(l.nombre) + '.csv', 'fecha,et0_mm,lluvia_mm,riego_neto_mm,cobertura,kcb,ke,etc_mm,deficit_suelo_mm,pronostico\n' + dias.map(p => [MC.iso(p.d), p.et0.toFixed(2), p.lluvia.toFixed(1), p.riego.toFixed(1), p.fc.toFixed(3), p.kcb.toFixed(3), p.ke.toFixed(3), p.etc.toFixed(2), su ? p.dr.toFixed(1) : '', p.pron ? 'si' : 'no'].join(',')).join('\n'), 'text/csv'), '', 'bajar'))),
    l.estacion && l.estacion.length ? h('p', { class: 'nota' }, 'Se usan ' + l.estacion.length + ' días de tu estación. ', h('button', { type: 'button', class: 'enlace', on: { click: () => { delete l.estacion; guardar(); pintarTab(true); } } }, 'Quitar')) : null,
    h('p', { class: 'nota' }, (l.ejemplo ? 'En el ejemplo, el tipo de suelo es un supuesto. ' : '') + 'Clima estimado por modelos (Open-Meteo). Es un apoyo: confirma la humedad del suelo antes de regar.')];
}
function anotarRiego(){ const l = lote(), f = entrada({ type: 'date', max: MC.iso(MC.hoy()), 'data-foco': true }, MC.iso(D && D.hoy || MC.hoy())), m = entrada({ type: 'text', inputmode: 'decimal', placeholder: 'Por ejemplo 60' }), e = entrada({ type: 'text', inputmode: 'decimal' }, num((l.ef || .7) * 100)), er = h('p', { class: 'error', hidden: true });
  modal('Anotar riego', [h('div', { class: 'dos' }, campo('rF', 'Fecha', f), campo('rM', 'Lámina aplicada (mm)', m)), campo('rE', 'Eficiencia del riego (%)', e, 'Surcos: 50 a 65. Aspersión: 75. Goteo: 90. Vale para todos los riegos del lote.'), er], [boton('Cancelar', cerrarModal), boton('Guardar', () => { const mm = aNum(m.value), q = aNum(e.value); if(!(mm > 0 && mm <= 400) || !(q >= 20 && q <= 100) || !f.value){ er.hidden = false; er.textContent = 'Revisa la lámina (hasta 400 mm) y la eficiencia (20 a 100 %).'; return; } l.riegos = [...(l.riegos || []), { d: MC.dia(f.value), mm }]; l.ef = q / 100; guardar(); cerrarModal(); pintarTab(true); }, 'primary')]); }
/* CSV: acepta coma o punto y coma, y fechas AAAA-MM-DD o DD/MM/AAAA */
function leerCsv(t){ const fs = t.replace(/^\ufeff/, '').split(/\r?\n/).filter(x => x.trim()); if(fs.length < 2) return []; const s = [';', '\t', ','].find(q => fs[0].includes(q)) || ',', cab = fs[0].split(s).map(q => q.trim().replace(/"/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '_')); return fs.slice(1).map(f => { const v = f.split(s), o = {}; cab.forEach((q, i) => o[q] = (v[i] || '').trim().replace(/"/g, '')); return o; }); }
const leerFecha = t => { let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t || ''); if(!m){ m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(t || ''); if(m) m = [0, m[3], m[2], m[1]]; } if(!m) return NaN; return MC.dia(m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0')); };
let alCsv = null; const pedirCsv = f => { alCsv = f; $('archCsv').value = ''; $('archCsv').click(); }; $('archCsv').onchange = async e => { const a = e.target.files[0]; if(a && alCsv) alCsv(leerCsv(await a.text())); };
function csvEstacion(fs){ const l = lote(), lat = MC.centro(l.anillo)[1], n = v => v === '' || v === undefined ? undefined : aNum(v), r = []; for(const f of fs){ const d = leerFecha(f.fecha); if(!Number.isFinite(d)) continue; const mn = n(f.tmin), mx = n(f.tmax); let et0 = n(f.et0); if(!Number.isFinite(et0) && Number.isFinite(mn) && Number.isFinite(mx)) et0 = MC.hargreaves(mn, mx, lat, d); const ll = n(f.lluvia); if(et0 > 15 || ll > 600) continue; if(Number.isFinite(et0) || Number.isFinite(ll)) r.push({ d, ...(Number.isFinite(et0) ? { et0: Math.max(0, et0) } : {}), ...(Number.isFinite(ll) ? { lluvia: Math.max(0, ll) } : {}) }); }
  if(!r.length){ modal('No encontré datos de clima', [h('p', {}, 'El CSV necesita una columna fecha y al menos una de estas: et0, lluvia, o tmin y tmax. Con solo temperaturas, la ET₀ se calcula con Hargreaves.')], [boton('Entendido', cerrarModal, 'primary')]); return; } l.estacion = r; guardar(); pintarTab(); aviso('Listo: ' + r.length + ' días de tu estación.'); }

/* ---------- Foto de dron ---------- */
function abrirFoto(img, nombre, simulada){ F = { img, nombre, simulada, muestras: [], ver: 'surcos', pincel: null }; analizarFoto(); }
function analizarFoto(){ const l = lote(); F.cl = MC.clasificarFoto(F.img, F.muestras); F.su = MC.surcos(F.cl, { surco: l.surco || 1.5, hueco: l.hueco || .5 }); if(tab !== 'foto') tab = 'foto'; pintarTab(true); }
async function traerFoto(a){ if(!a) return; if(!/^image\//.test(a.type)){ aviso('Ese archivo no es una foto.'); return; } try{ const b = await createImageBitmap(a, { imageOrientation: 'from-image' }), z = Math.min(1, 1500 / Math.max(b.width, b.height)), w = Math.round(b.width * z), hh = Math.round(b.height * z), c = h('canvas', { width: w, height: hh }), g = c.getContext('2d'); g.drawImage(b, 0, 0, w, hh); b.close(); abrirFoto(g.getImageData(0, 0, w, hh), a.name); }catch(e){ aviso('No se pudo abrir la foto. Prueba con JPG o PNG.'); } }
$('archFoto').onchange = e => { traerFoto(e.target.files[0]); e.target.value = ''; };
function dibujarFoto(cv){
  const { img, cl, su } = F, g = cv.getContext('2d'); cv.width = img.width; cv.height = img.height; const im = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  if(F.ver === 'plantas') for(let i = 0; i < cl.m.length; i++){ if(cl.m[i]){ im.data[i * 4] = 20; im.data[i * 4 + 1] = 150; im.data[i * 4 + 2] = 70; } else for(let j = 0; j < 3; j++) im.data[i * 4 + j] = im.data[i * 4 + j] * .45 + 140; }
  g.putImageData(im, 0, 0); const u = img.width / 380; g.lineCap = 'round';
  if(F.ver === 'surcos' && su.ok) for(const f of su.filas){ g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = u; g.beginPath(); g.moveTo(...f.a); g.lineTo(...f.b); g.stroke(); g.strokeStyle = '#FF6A1A'; g.lineWidth = u * 4; for(const q of f.huecos){ g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); g.stroke(); } }
  for(const m of F.muestras){ g.beginPath(); g.arc(m.x, m.y, u * 5, 0, 7); g.fillStyle = m.c ? '#1FA35A' : '#B4632D'; g.fill(); g.lineWidth = u * 1.500; g.strokeStyle = '#fff'; g.stroke(); }
}
function tabFoto(l){
  const elegir = () => $('archFoto').click(), ej = () => { const s = MC.fotoSimulada(1200, 800, { semilla: 5, falla: .3 }); abrirFoto(s, 'Foto simulada', true); };
  if(!F){ const z = h('div', { class: 'soltar', on: { dragover: e => { e.preventDefault(); z.classList.add('sobre'); }, dragleave: () => z.classList.remove('sobre'), drop: e => { e.preventDefault(); z.classList.remove('sobre'); traerFoto(e.dataTransfer.files[0]); } } }, ico('foto'), h('b', {}, 'Mide cobertura y despoblación'), h('p', { class: 'nota' }, 'Sube una foto RGB tomada mirando hacia abajo. Se analiza en tu dispositivo y no se envía a ningún lado.'), h('div', { class: 'acciones', style: 'justify-content:center' }, boton('Elegir foto', elegir, 'primary', 'subir'), boton('Probar con una simulada', ej)));
    return [z, (l.fcvFotos || []).length ? bloque('Coberturas guardadas', filasFotos(l)) : null, h('p', { class: 'nota', style: 'margin-top:16px' }, 'Funciona mejor con el cultivo joven, cuando todavía se ve suelo entre surcos rectos.')]; }
  const { cl, su } = F, cv = h('canvas', { role: 'img', 'aria-label': 'Foto analizada: ' + num(cl.fcv * 100) + ' % de cobertura' }), marco = h('div', { class: 'foto' + (F.pincel !== null ? ' marcando' : '') }, cv); dibujarFoto(cv);
  cv.addEventListener('click', e => { if(F.pincel === null) return; const r = cv.getBoundingClientRect(); F.muestras.push({ x: (e.clientX - r.left) / r.width * F.img.width, y: (e.clientY - r.top) / r.height * F.img.height, c: F.pincel }); analizarFoto(); });
  const seg = h('div', { class: 'seg', style: 'margin-top:10px', role: 'radiogroup', 'aria-label': 'Vista de la foto' }, [['surcos', 'Surcos y fallas'], ['plantas', 'Plantas'], ['foto', 'Foto']].map(([q, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(F.ver === q), class: F.ver === q ? 'on' : '', on: { click: () => { F.ver = q; pintarTab(true); } } }, t)));
  const cambio = (q, a, b) => e => { const v = aNum(e.target.value); if(v >= a && v <= b){ l[q] = v; guardar(); analizarFoto(); } else{ aviso('Escribe un valor entre ' + num(a, 1) + ' y ' + num(b, 1) + ' m.'); e.target.value = num(l[q] || (q === 'surco' ? 1.5 : .5), 2); } };
  const n1 = F.muestras.filter(m => m.c).length, n0 = F.muestras.length - n1, pin = (c, t) => { const b = boton(t, () => { F.pincel = F.pincel === c ? null : c; pintarTab(true); }, F.pincel === c ? 'primary' : ''); b.setAttribute('aria-pressed', String(F.pincel === c)); return b; };
  return [su.ok ? h('div', { class: 'cifras' }, cifra(num(su.pct, 1), '%', 'despoblación'), cifra(num(cl.fcv * 100), '%', 'suelo cubierto'), cifra(num(su.vacios, su.vacios < 10 ? 1 : 0), 'm', 'sin plantas de ' + num(su.metros) + ' m')) : h('div', { class: 'cifras' }, cifra(num(cl.fcv * 100), '%', 'suelo cubierto'), cifra(num(cl.exg, 2), '', 'exceso de verde (ExG)')),
    F.simulada ? h('p', { class: 'frase' }, 'Foto simulada. Se dibujó con ' + num(F.img.real, 1) + ' % de despoblación, para que compares.') : null, marco, seg,
    h('p', { class: 'nota' }, su.ok ? su.filas.length + ' surcos y ' + su.huecos + ' fallas; la más larga mide ' + num(su.mayor, 1) + ' m. La escala sale de la distancia entre surcos: ' + num(su.cmPx, 1) + ' cm por píxel y ' + num(su.ha * 10000) + ' m² en la foto.' : 'No se distinguen surcos rectos en esta foto, así que no se mide la despoblación. La cobertura sí es válida.'),
    h('div', { class: 'dos' }, campo('fS', 'Distancia entre surcos (m)', entrada({ type: 'text', inputmode: 'decimal', on: { change: cambio('surco', .1, 10) } }, num(l.surco || 1.5, 2))), campo('fH', 'Falla desde (m)', entrada({ type: 'text', inputmode: 'decimal', on: { change: cambio('hueco', .1, 10) } }, num(l.hueco || .5, 2)))),
    bloque('¿Confundió plantas y suelo?', h('p', { class: 'nota' }, cl.entrenado ? 'Clasificada con tus ' + F.muestras.length + ' puntos. Agrega más donde se equivoque.' : F.muestras.length ? 'Faltan puntos de ' + (n1 ? 'suelo' : 'planta') + ' para entrenar el clasificador.' : 'Elige planta o suelo y toca varios puntos en la foto. Con al menos uno de cada uno, el clasificador aprende de ellos.'), h('div', { class: 'acciones' }, pin(1, 'Marcar planta'), pin(0, 'Marcar suelo'), F.muestras.length ? boton('Borrar puntos', () => { F.muestras = []; F.pincel = null; analizarFoto(); }) : null)),
    h('div', { class: 'acciones', style: 'margin-top:22px' }, F.simulada ? null : boton('Usar en el cálculo de agua', guardarFcv, 'primary'), boton('Otra foto', elegir, F.simulada ? 'primary' : '', 'subir'), boton('Cerrar foto', () => { F = null; pintarTab(); })), (l.fcvFotos || []).length ? bloque('Coberturas guardadas', filasFotos(l)) : null];
}
const filasFotos = l => h('ul', { class: 'filas' }, l.fcvFotos.map(q => h('li', {}, h('span', {}, fecha(q.d)), h('span', {}, num(q.fcv * 100) + ' %'), h('button', { type: 'button', class: 'ib', 'aria-label': 'Borrar cobertura del ' + fecha(q.d), on: { click: () => { l.fcvFotos = l.fcvFotos.filter(z => z !== q); guardar(); pintarTab(true); } } }, ico('borrar')))));
function guardarFcv(){ const l = lote(), f = entrada({ type: 'date', max: MC.iso(MC.hoy()), 'data-foco': true }, MC.iso(MC.hoy())); modal('Usar esta cobertura', [h('p', {}, 'La cobertura de ' + num(F.cl.fcv * 100) + ' % reemplaza a la del satélite en los 10 días alrededor de la foto y ajusta el Kcb.'), campo('vF', 'Fecha del vuelo', f)], [boton('Cancelar', cerrarModal), boton('Guardar', () => { if(!f.value) return; const d = MC.dia(f.value); l.fcvFotos = [...(l.fcvFotos || []).filter(q => q.d !== d), { d, fcv: F.cl.fcv }].sort((a, b) => a.d - b.d); guardar(); cerrarModal(); pintarTab(true); aviso('Guardada. Mírala en la pestaña Agua.'); }, 'primary')]); }

/* ---------- Cosecha ---------- */
const VARS = [['ndvi', 'NDVI medio'], ['ndviMax', 'NDVI máximo'], ['vh', 'radar VH']];
/* Resume la serie del lote en la ventana de edad en que mejor se relaciona con la cosecha */
function rasgos(cultivo, ini){ if(!D || !D.rec) return null; const [a, b] = ventana(cultivo), d0 = ini + a, d1 = ini + b, s = D.rec.serie.filter(p => p.d >= d0 && p.d <= d1), o = D.obs.filter(p => !p.dudosa && p.d >= d0 && p.d <= d1), r = (D.s1 || []).filter(p => p.d >= d0 && p.d <= d1); if(o.length < 2 || s.length < (b - a) * .5) return null; return { ndvi: MC.media(s.map(p => p.ndvi)), ndviMax: Math.max(...o.map(p => p.ndvi)), vh: r.length ? MC.media(r.map(p => p.vh)) : null }; }
function modeloDe(c){ const R = S.cosechas.filter(q => q.cultivo === c && Number.isFinite(q.ndvi)); if(R.length < 8) return { n: R.length, R }; const vs = VARS.map(v => v[0]).filter(v => R.every(q => Number.isFinite(q[v]))).slice(0, R.length >= 15 ? 3 : 2), X = R.map(q => vs.map(v => q[v])), y = R.map(q => q.tha), val = MC.validar(X, y, 1); return { n: R.length, R, vs, val, y, mod: MC.ridge(X, y, 1), sirve: val.rmse < val.rmseBase * .95 }; }
function tabCosecha(l){
  const c = l.cultivo, nom = MC.CULTIVOS[c].n.toLowerCase(), M = modeloDe(c), [va, vb] = ventana(c), ini = inicioCiclo(l), ra = ini ? rasgos(c, ini) : null, sim = M.R.some(q => q.simulada), out = [], vt = va > 75 ? num(va / 30.4) + ' y ' + num(vb / 30.4) + ' meses' : va + ' y ' + vb + ' días';
  if(!M.mod) out.push(h('div', { class: 'llamado' }, h('h2', {}, M.n ? 'Faltan ' + (8 - M.n) + ' cosechas para estimar' : 'Aprende de tus cosechas'), h('p', {}, 'No hay un modelo general confiable para ' + nom + '. La app entrena uno con tus registros: con 8 cosechas empieza a estimar y a medir su error.'), h('div', { class: 'acciones' }, boton('Registrar cosecha', registrar, 'primary', 'mas'), boton('Subir CSV', () => pedirCsv(csvCosechas), '', 'subir'), M.n ? null : boton('Ver con datos simulados', simular))));
  else{ const e = M.val.rmse;
    if(!M.sirve) out.push(h('div', { class: 'llamado alerta' }, h('h2', {}, 'El modelo todavía no acierta'), h('p', {}, 'Se equivoca en ±' + num(e, 1) + ' t/ha, casi lo mismo que usar el promedio (±' + num(M.val.rmseBase, 1) + '). No se muestra una estimación hasta que mejore.')));
    else if(ra && M.vs.every(v => Number.isFinite(ra[v]))){ const p = Math.max(0, M.mod.predecir(M.vs.map(v => ra[v]))), fuera = M.vs.some(v => { const q = M.R.map(z => z[v]), m = (Math.max(...q) - Math.min(...q)) * .1; return ra[v] < Math.min(...q) - m || ra[v] > Math.max(...q) + m; }); out.push(h('div', { class: 'llamado' }, h('h2', {}, num(p, p < 20 ? 1 : 0) + ' t/ha, ±' + num(e, e < 5 ? 1 : 0)), h('p', {}, 'Estimación para el ciclo que empezó el ' + fecha(ini) + ': unas ' + num(p * MC.areaHa(l.anillo)) + ' t en el lote.' + (fuera ? ' Ojo: este lote se sale de lo que el modelo ha visto.' : '')))); }
    else out.push(h('div', { class: 'llamado' }, h('h2', {}, 'Aún es pronto para estimar'), h('p', {}, ini ? 'El modelo mira el cultivo entre ' + vt + ' de edad. Este ciclo lleva ' + ((D && D.hoy || MC.hoy()) - ini) + ' días.' : 'Escribe la fecha de siembra en los datos del lote para saber la edad del cultivo.'), ini ? null : h('div', { class: 'acciones' }, boton('Datos del lote', editarLote, 'primary'))));
    const t = [...M.y, ...M.val.pred], a = Math.floor(Math.min(...t) * .95), b = Math.ceil(Math.max(...t) * 1.05), p = [a, a + (b - a) / 2, b].map(Math.round);
    out.push(bloque('Qué tan bien acierta', grafica({ titulo: 'Cosecha real y estimada', h: 210, x: [a, b], y: [a, b], marcasX: p, marcasY: p, capas: [{ t: 'linea', d: [{ x: a, y: a }, { x: b, y: b }], color: 'var(--ink-faint)', ancho: 1.5, guion: '4 4' }, { t: 'puntos', d: M.y.map((v, i) => ({ x: v, y: M.val.pred[i] })), color: 'var(--accent)', r: 4.5 }], leer: (x, y) => { let m = 0; M.y.forEach((v, i) => { if(Math.hypot(v - x, M.val.pred[i] - y) < Math.hypot(M.y[m] - x, M.val.pred[m] - y)) m = i; }); return { x: M.y[m], lineas: [M.R[m].lote || 'Cosecha ' + (m + 1), 'Real ' + num(M.y[m], 1) + ' t/ha', 'Estimada ' + num(M.val.pred[m], 1) + ' t/ha'] }; } }), h('p', { class: 'nota' }, 'Abajo la cosecha real y a la izquierda la estimada, en t/ha. Cada punto se predijo sin haberlo usado para entrenar.'), h('p', { class: 'frase', style: 'margin-top:8px' }, 'Error típico de ', h('b', {}, '±' + num(e, 1) + ' t/ha'), '; explica el ', h('b', {}, num(Math.max(0, M.val.r2) * 100) + ' %'), ' de la variación. Usa ' + M.vs.map(v => VARS.find(q => q[0] === v)[1]).join(', ').replace(/, ([^,]*)$/, ' y $1') + ' entre ' + vt + ' de edad.')));
  }
  if(sim) out.push(h('p', { class: 'nota', style: 'margin-top:14px' }, h('b', {}, 'Son datos simulados'), ', solo para mostrar cómo funciona. ', h('button', { type: 'button', class: 'enlace', on: { click: () => { S.cosechas = S.cosechas.filter(q => !q.simulada); guardar(); pintarTab(); } } }, 'Quitarlos')));
  if(M.mod) out.push(h('div', { class: 'acciones' }, boton('Registrar cosecha', registrar, '', 'mas'), boton('Subir CSV', () => pedirCsv(csvCosechas), '', 'subir')));
  const T = S.cosechas.filter(q => q.cultivo === c && !q.simulada); if(T.length) out.push(bloque('Cosechas registradas', h('ul', { class: 'filas' }, T.slice().reverse().slice(0, 40).map(q => h('li', {}, h('span', {}, q.lote || 'Sin nombre', h('small', {}, (q.fin ? fecha(q.fin) : 'sin fecha') + (Number.isFinite(q.ndvi) ? ', NDVI ' + num(q.ndvi, 2) : ', sin imágenes de su ciclo'))), h('span', {}, num(q.tha, 1) + ' t/ha'), h('button', { type: 'button', class: 'ib', 'aria-label': 'Borrar esta cosecha', on: { click: () => { S.cosechas = S.cosechas.filter(z => z !== q); guardar(); pintarTab(true); } } }, ico('borrar')))))));
  return out;
}
function registrar(){
  const l = lote(), co = D && D.cortes || [], fin0 = co.length ? co[co.length - 1] : null, ini0 = co.length > 1 ? co[co.length - 2] : l.siembra && (!fin0 || MC.dia(l.siembra) < fin0) ? MC.dia(l.siembra) : null, a = entrada({ type: 'date', max: MC.iso(MC.hoy()) }, ini0 ? MC.iso(ini0) : ''), b = entrada({ type: 'date', max: MC.iso(MC.hoy()) }, fin0 ? MC.iso(fin0) : ''), t = entrada({ type: 'text', inputmode: 'decimal', placeholder: l.cultivo === 'cana' ? 'Por ejemplo 125' : 'Por ejemplo 18', 'data-foco': true }), er = h('p', { class: 'error', hidden: true });
  modal('Registrar cosecha', [h('p', {}, 'De ' + l.nombre + '. ' + (co.length ? 'Las fechas salen de los cortes que se ven en el NDVI; corrígelas si hace falta.' : 'Los rasgos del cultivo salen de sus imágenes.')), h('div', { class: 'dos' }, campo('hA', 'Siembra o corte anterior', a), campo('hB', 'Cosecha', b)), campo('hT', 'Rendimiento (t/ha)', t), er], [boton('Cancelar', cerrarModal), boton('Guardar', () => { const v = aNum(t.value), i = MC.dia(a.value), f = MC.dia(b.value); let m = ''; if(!(v > 0 && v < 400)) m = 'Escribe el rendimiento en toneladas por hectárea.'; else if(!(f > i)) m = 'La cosecha debe ser posterior a la siembra.'; if(m){ er.hidden = false; er.textContent = m; return; } const r = rasgos(l.cultivo, i); S.cosechas.push({ cultivo: l.cultivo, lote: l.nombre, ini: i, fin: f, tha: v, ...(r || {}) }); guardar(); cerrarModal(); pintarTab(); if(!r) aviso('Guardada, pero no entra al modelo: faltan imágenes de ese ciclo. Consulta un periodo que lo cubra y regístrala de nuevo.'); }, 'primary')]);
}
function csvCosechas(fs){ const l = lote(), r = fs.map(f => ({ cultivo: l.cultivo, lote: (f.lote || '').slice(0, 60), fin: Number.isFinite(leerFecha(f.fecha || f.cosecha)) ? leerFecha(f.fecha || f.cosecha) : null, tha: aNum(f.t_ha || f.tch || f.rendimiento), ndvi: aNum(f.ndvi_medio || f.ndvi), ndviMax: aNum(f.ndvi_max), vh: aNum(f.radar_vh || f.vh) })).filter(q => q.tha > 0 && q.tha < 400 && q.ndvi > -.2 && q.ndvi <= 1).map(q => { for(const v of ['ndviMax', 'vh']) if(!Number.isFinite(q[v])) delete q[v]; return q; });
  if(!r.length){ modal('No encontré cosechas en el archivo', [h('p', {}, 'El CSV necesita las columnas t_ha y ndvi_medio. Son opcionales: lote, fecha, ndvi_max y radar_vh.')], [boton('Entendido', cerrarModal, 'primary')]); return; } S.cosechas = S.cosechas.filter(q => !(q.simulada && q.cultivo === l.cultivo)).concat(r); guardar(); pintarTab(); aviso('Listo: ' + r.length + ' cosechas de ' + MC.CULTIVOS[l.cultivo].n.toLowerCase() + '.'); }
function simular(){ const l = lote(), az = MC.azar(21), g = () => (az() + az() + az() - 1.5) * 1.15, base = l.cultivo === 'cana' ? 120 : 20; for(let i = 0; i < 16; i++){ const v = g(); S.cosechas.push({ cultivo: l.cultivo, lote: 'Simulado ' + (i + 1), tha: +(base * (1 + .16 * v + .06 * g())).toFixed(1), ndvi: .72 + .06 * v, ndviMax: .82 + .04 * v + .01 * g(), vh: -15 + .5 * v + .4 * g(), simulada: true }); } guardar(); pintarTab(); }

/* ---------- Lotes ---------- */
function menuLotes(){
  $('lotesPop').replaceChildren(h('h4', {}, 'Tus lotes'), ...S.lotes.map(l => h('button', { type: 'button', class: 'item' + (l.id === S.activo ? ' on' : ''), role: 'menuitem', on: { click: () => { cerrarPops(); activar(l.id); } } }, ico('lote'), h('span', {}, l.nombre, h('small', {}, MC.CULTIVOS[l.cultivo].n + ', ' + num(MC.areaHa(l.anillo), 1) + ' ha')))), h('hr'),
    h('button', { type: 'button', class: 'item', role: 'menuitem', on: { click: () => { cerrarPops(); dibujar(); } } }, ico('mas'), h('span', {}, 'Marcar un lote en el mapa')), h('button', { type: 'button', class: 'item', role: 'menuitem', on: { click: () => { cerrarPops(); $('archLote').click(); } } }, ico('subir'), h('span', {}, 'Importar GeoJSON o KML')),
    S.lotes.some(l => l.id === EJ) ? '' : h('button', { type: 'button', class: 'item', role: 'menuitem', on: { click: () => { S.lotes.push(loteEjemplo()); cerrarPops(); activar(EJ); } } }, ico('lote'), h('span', {}, 'Recuperar el ejemplo')));
}
let dib = null;
function dibujar(l){
  parar(); salirComparar(); if(dib) terminarDibujo(); document.body.classList.add('dibujando'); pintarRaster(null); gZonas.clearLayers(); const g = L.layerGroup().addTo(mapa); dib = { l, p: l ? l.anillo.map(q => [...q]) : [], g }; $('dibujo').hidden = false; dibujarPuntos(); if(l) verLote(); else if(EN_MARCO) aviso('En la vista previa solo se ve el mapa alrededor del ejemplo.'); }
$('marcarBtn').onclick = () => { cerrarPops(); dibujar(); };
function dibujarPuntos(){ const { p, g } = dib; g.clearLayers(); const linea = L.polygon(aL(p), { color: '#fff', weight: 2.5, fillColor: '#0071E3', fillOpacity: .22, interactive: false }).addTo(g);
  p.forEach((q, i) => L.marker([q[1], q[0]], { draggable: true, icon: L.divIcon({ className: 'vertice' }) }).on('drag', e => { p[i] = [e.latlng.lng, e.latlng.lat]; linea.setLatLngs(aL(p)); textoDib(); }).on('click', () => { if(i === 0 && !$('dibListo').disabled) $('dibListo').click(); }).addTo(g)); textoDib(); }
function textoDib(){ const { p } = dib, a = MC.areaHa(p), cruza = p.length > 3 && MC.seCruza(p); $('dibTexto').textContent = p.length < 3 ? (p.length ? 'Faltan ' + (3 - p.length) + (p.length === 2 ? ' punto' : ' puntos') : 'Mueve el mapa hasta tu finca y toca las esquinas') : cruza ? 'Los bordes se cruzan' : a > 1500 ? 'Máximo 1.500 ha' : num(a, a < 10 ? 2 : 1) + ' ha'; $('dibListo').disabled = p.length < 3 || cruza || a > 1500 || a < .01; $('dibDeshacer').disabled = !p.length; }
mapa.on('click', e => { cerrarPops(); if(!dib || dib.p.length >= 200) return; dib.p.push([+e.latlng.lng.toFixed(6), +e.latlng.lat.toFixed(6)]); dibujarPuntos(); });
function terminarDibujo(){ if(!dib) return; dib.g.remove(); dib = null; $('dibujo').hidden = true; document.body.classList.remove('dibujando'); pintarCapa(); }
$('dibDeshacer').onclick = () => { dib.p.pop(); dibujarPuntos(); }; $('dibCancelar').onclick = () => { terminarDibujo(); verLote(); };
$('dibListo').onclick = () => { const { l, p } = dib, a = p.map(q => q.map(v => +v.toFixed(6))); terminarDibujo(); if(l){ l.anillo = a; delete l.ejemplo; guardar(); MC.borrarDatos(l.id).then(() => activar(l.id)); } else fichaLote({ id: 'l' + Date.now().toString(36), nombre: 'Lote ' + (S.lotes.filter(q => q.id !== EJ).length + 1), cultivo: 'cana', anillo: a, siembra: '', suelo: '', surco: 1.5, ef: .7, riegos: [], revisadas: {}, params: {} }, true); };
const editarLote = () => fichaLote(lote(), false); $('pEditar').onclick = editarLote;
function fichaLote(l, nuevo){
  const c0 = { ...MC.CULTIVOS[l.cultivo], ...l.params }, n = entrada({ type: 'text', maxlength: 60, 'data-foco': nuevo || undefined }, l.nombre), c = lista(Object.entries(MC.CULTIVOS).map(([q, v]) => [q, v.n]), l.cultivo), s = entrada({ type: 'date', max: MC.iso(MC.hoy()) }, l.siembra), su = lista([['', 'No sé'], ...Object.entries(MC.SUELOS).map(([q, v]) => [q, v.n])], l.suelo);
  const P = [['kcbPleno', 'Kcb a cobertura plena', .3, 1.4, 2], ['altura', 'Altura (m)', .05, 15, 2], ['raiz', 'Profundidad de raíces (m)', .1, 3, 2], ['p', 'Agotamiento permitido (0 a 1)', .1, .9, 2]], ps = P.map(([q, , , , d]) => entrada({ type: 'text', inputmode: 'decimal' }, num(c0[q], d))), er = h('p', { class: 'error', hidden: true });
  c.addEventListener('change', () => P.forEach(([q, , , , d], i) => ps[i].value = num(MC.CULTIVOS[c.value][q], d)));
  const listo = () => { let m = ''; if(!n.value.trim()) m = 'Ponle un nombre al lote.'; const pr = {}; P.forEach(([q, t, a, b], i) => { const v = aNum(ps[i].value); if(!(v >= a && v <= b)) m = m || t + ': escribe un valor entre ' + num(a, 2) + ' y ' + num(b, 2) + '.'; else if(v !== MC.CULTIVOS[c.value][q]) pr[q] = v; }); if(m){ er.hidden = false; er.textContent = m; return; }
    Object.assign(l, { nombre: n.value.trim(), cultivo: c.value, siembra: s.value, suelo: su.value, params: pr }); if(nuevo) S.lotes.push(l); guardar(); alCerrar = null; cerrarModal(); if(nuevo){ activar(l.id).then(() => { if(!EN_MARCO) consultar(MC.iso(MC.hoy() - 365), MC.iso(MC.hoy())); }); } else{ pintarLotes(); pintarPanel(); } };
  modal(nuevo ? 'Nuevo lote' : 'Datos del lote', [h('p', {}, num(MC.areaHa(l.anillo), 2) + ' hectáreas' + (MC.areaHa(l.anillo) < 1 ? '. Es pequeño para el satélite (píxeles de 10 m): úsalo con fotos de dron.' : '.')), campo('eN', 'Nombre', n), h('div', { class: 'dos' }, campo('eC', 'Cultivo', c), campo('eS', 'Siembra o último corte', s)), campo('eSu', 'Suelo', su, 'Hace falta para recomendar el riego.'), h('details', { class: 'mas' }, h('summary', {}, 'Valores del cultivo'), h('div', { class: 'dos' }, P.map(([q, t], i) => campo('eP' + q, t, ps[i])))), er],
    [nuevo ? null : h('button', { type: 'button', class: 'btn danger izq', on: { click: () => borrarLote(l) } }, 'Borrar'), nuevo ? boton('Cancelar', cerrarModal) : boton('Cambiar límites', () => { cerrarModal(); dibujar(l); }), boton(nuevo ? 'Crear y consultar' : 'Guardar', listo, 'primary')].filter(Boolean), nuevo ? verLote : null);
}
function borrarLote(l){ modal('¿Borrar ' + l.nombre + '?', [h('p', {}, 'Se borran sus límites, riegos, notas e imágenes guardadas en este dispositivo. No se puede deshacer.')], [boton('Cancelar', cerrarModal), boton('Borrar', () => { S.lotes = S.lotes.filter(q => q !== l); MC.borrarDatos(l.id); cerrarModal(); activar(S.lotes[0] ? S.lotes[0].id : null); }, 'danger')]); }
$('archLote').onchange = async e => {
  const a = e.target.files[0]; e.target.value = ''; if(!a) return; let sal = [];
  try{ const t = await a.text(); if(/\.kml$/i.test(a.name) || /<kml/i.test(t.slice(0, 500))){ const x = new DOMParser().parseFromString(t, 'text/xml'); for(const p of x.getElementsByTagName('Placemark')) for(const o of p.getElementsByTagName('outerBoundaryIs')) sal.push([(p.getElementsByTagName('name')[0] || {}).textContent, o.getElementsByTagName('coordinates')[0].textContent.trim().split(/\s+/).map(q => q.split(',').slice(0, 2).map(Number))]); }
    else{ const j = JSON.parse(t), fs = j.type === 'FeatureCollection' ? j.features : [j.type === 'Feature' ? j : { geometry: j }]; for(const f of fs){ const g = f.geometry, pr = f.properties || {}, nm = pr.nombre || pr.name || pr.suerte || pr.lote; if(g && g.type === 'Polygon') sal.push([nm, g.coordinates[0]]); if(g && g.type === 'MultiPolygon') g.coordinates.forEach(q => sal.push([nm, q[0]])); } }
  }catch(x){ sal = []; }
  const ok = sal.slice(0, 50).map(([nm, r], i) => { const p = r.map(q => [+q[0], +q[1]]); if(p.length > 1 && p[0][0] === p[p.length - 1][0] && p[0][1] === p[p.length - 1][1]) p.pop(); return { nm, p, i }; }).filter(({ p }) => p.length >= 3 && p.every(q => Math.abs(q[0]) <= 180 && Math.abs(q[1]) <= 84) && MC.areaHa(p) <= 1500 && MC.areaHa(p) > .01);
  if(!ok.length){ aviso('No encontré lotes en ese archivo. Deben ser polígonos en latitud y longitud, de hasta 1.500 ha.'); return; }
  const ids = ok.map(({ nm, p, i }) => { const id = 'l' + Date.now().toString(36) + i; S.lotes.push({ id, nombre: String(nm || 'Lote ' + (i + 1)).slice(0, 60), cultivo: 'cana', anillo: p, siembra: '', suelo: '', surco: 1.5, ef: .7, riegos: [], revisadas: {}, params: {} }); return id; }); guardar(); activar(ids[0]); aviso(ok.length === 1 ? 'Lote importado. Revisa su cultivo.' : ok.length + ' lotes importados. Revisa el cultivo de cada uno.');
};

/* ---------- Barra superior ---------- */
const POPS = [['lotesBtn', 'lotesPop'], ['menuBtn', 'menuPop']];
function cerrarPops(){ for(const [b, p] of POPS){ $(p).classList.remove('show'); $(b).setAttribute('aria-expanded', 'false'); } }
for(const [b, p] of POPS) $(b).onclick = e => { e.stopPropagation(); const ab = $(p).classList.contains('show'); cerrarPops(); if(ab) return; if(p === 'lotesPop') menuLotes(); $(p).classList.add('show'); $(b).setAttribute('aria-expanded', 'true'); };
document.addEventListener('pointerdown', e => { if(!e.target.closest('.pop,#lotesBtn,#menuBtn')) cerrarPops(); });
document.addEventListener('keydown', e => { if(e.key === 'Escape'){ if($('modalBg').classList.contains('show')) cerrarModal(); else if(dib) $('dibCancelar').click(); else if(cmp && !document.querySelector('.pop.show')) salirComparar(); else cerrarPops(); return; } if(e.target.closest('input,select,textarea,[role=tablist]') || $('modalBg').classList.contains('show') || dib || e.ctrlKey || e.metaKey) return; if(e.key === ',') saltar(k - 1); if(e.key === '.') saltar(k + 1); if(e.key === ' ' && e.target === document.body){ e.preventDefault(); reproducir(); } });
$('centrarBtn').onclick = verLote;
$('ubicarBtn').onclick = () => { if(!navigator.geolocation || EN_MARCO){ aviso('La ubicación no está disponible aquí.'); return; } navigator.geolocation.getCurrentPosition(p => mapa.setView([p.coords.latitude, p.coords.longitude], 17), () => aviso('No se pudo saber dónde estás. Revisa el permiso de ubicación.'), { enableHighAccuracy: true, timeout: 12000 }); };
$('buscarBtn').onclick = () => { const q = entrada({ type: 'search', placeholder: 'Palmira, o 3.567, -76.348', 'data-foco': true }), r = h('ul', { class: 'filas' }), ir = (a, b) => { cerrarModal(); mapa.setView([a, b], 15); };
  const buscar = async () => { const t = q.value.trim(), m = /^(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)$/.exec(t); if(!t) return; if(m && Math.abs(aNum(m[1])) <= 84 && Math.abs(aNum(m[2])) <= 180){ ir(aNum(m[1]), aNum(m[2])); return; } r.replaceChildren(h('li', {}, 'Buscando…'));
    try{ const j = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=es&name=' + encodeURIComponent(t))).json(); r.replaceChildren(...((j.results || []).length ? j.results.map(x => h('li', {}, h('span', {}, x.name, h('small', {}, [x.admin1, x.country].filter(Boolean).join(', '))), boton('Ir', () => ir(x.latitude, x.longitude)))) : [h('li', {}, 'Sin resultados. Prueba con las coordenadas.')])); }catch(e){ r.replaceChildren(h('li', {}, 'La búsqueda por nombre no está disponible. Prueba con las coordenadas.')); } };
  q.addEventListener('keydown', e => { if(e.key === 'Enter') buscar(); }); modal('Buscar un lugar', [campo('bQ', 'Municipio o coordenadas', q), r], [boton('Cerrar', cerrarModal), boton('Buscar', buscar, 'primary')]); };
$('mTema').onclick = () => { S.tema = document.body.classList.contains('dark') ? 'light' : 'dark'; guardar(); ponTema(); cerrarPops(); };
/* ---------- Compartir ---------- */
const bajar = (blob, nombre) => { const a = h('a', { href: URL.createObjectURL(blob), download: nombre }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const copiarEnlace = async () => { try{ await navigator.clipboard.writeText(URL_APP); aviso('Enlace copiado'); }catch(e){ aviso('No se pudo copiar. El enlace es ' + URL_APP); } };
const cargarImg = src => new Promise((si, no) => { const i = new Image(); i.onload = () => si(i); i.onerror = no; i.src = src; });
/* Tarjeta vertical con el lote. No lleva coordenadas ni el mapa de fondo. */
async function tarjetaLote(){
  const l = lote(), e = esc(); if(!e || !D.lienzo) return null; await document.fonts.ready; const W = 1080, H = 1350, cv = h('canvas', { width: W, height: H }), g = cv.getContext('2d'), FF = 'Inter, "Segoe UI", system-ui, sans-serif';
  const T = (t, x, y, tam, peso, col, al = 'left', max) => { g.font = peso + ' ' + tam + 'px ' + FF; g.fillStyle = col; g.textAlign = al; if(max && g.measureText(t).width > max){ while(t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t = t.trimEnd() + '…'; } g.fillText(t, x, y); };
  const caja = (x, y, w, a, r) => { g.beginPath(); if(g.roundRect) g.roundRect(x, y, w, a, r); else g.rect(x, y, w, a); };
  const fo = g.createLinearGradient(0, 0, W, H); fo.addColorStop(0, '#F5F5F7'); fo.addColorStop(.55, '#FFFFFF'); fo.addColorStop(1, '#E6EFFB'); g.fillStyle = fo; g.fillRect(0, 0, W, H);
  T(l.nombre, 72, 138, 68, 700, '#1D1D1F', 'left', W - 144); T(MC.CULTIVOS[l.cultivo].n + ', ' + num(MC.areaHa(l.anillo), 1) + ' ha', 72, 196, 34, 400, '#6E6E73');
  caja(72, 240, W - 144, 620, 40); g.fillStyle = '#1C2B22'; g.fill(); const r = D.lienzo, lat = (D.vista.c[1] + D.vista.c[3]) / 2 * Math.PI / 180, pr = (D.vista.c[2] - D.vista.c[0]) * Math.cos(lat) / (D.vista.c[3] - D.vista.c[1]), ah = Math.min(540, (W - 224) / pr), aw = ah * pr; g.imageSmoothingEnabled = false; const px = (W - aw) / 2, py = 550 - ah / 2, c = D.vista.c; g.drawImage(r, px, py, aw, ah);
  g.beginPath(); l.anillo.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px + (p[0] - c[0]) / (c[2] - c[0]) * aw, py + (c[3] - p[1]) / (c[3] - c[1]) * ah)); g.closePath(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
  T((CAPAS.find(q => q[0] === capa) || [])[1] + ', ' + fecha(e.d), 104, 826, 28, 600, '#fff');
  const cob = MC.media(Array.from(e.px).filter((v, i) => v && D.rej.mascara[i]).map(v => MC.fcv(MC.abrir(v), MC.COBERTURA))), rev = analisis().zonas.filter(z => z.signo < 0).reduce((s, z) => s + z.ha, 0);
  [[num(e.ndvi, 2), 'NDVI medio'], [num(cob * 100) + ' %', 'suelo cubierto'], [num(rev, 1) + ' ha', 'por revisar']].forEach(([v, t], i) => { T(v, 72 + i * 322, 950, 60, 700, '#1D1D1F'); T(t, 72 + i * 322, 992, 28, 400, '#6E6E73'); });
  if(D.rec && D.rec.serie.length > 1){ const s = D.rec.serie, X = d => 72 + (d - s[0].d) / (s[s.length - 1].d - s[0].d) * (W - 144), Y = v => 1180 - Math.max(0, v) * 130; g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p.d), Y(p.ndvi))); g.strokeStyle = '#0071E3'; g.lineWidth = 5; g.stroke(); g.lineTo(X(s[s.length - 1].d), 1180); g.lineTo(72, 1180); g.closePath(); g.fillStyle = 'rgba(0,113,227,.12)'; g.fill(); g.beginPath(); g.arc(X(e.d), Y(D.rec.en(e.d)), 11, 0, 7); g.fillStyle = '#0071E3'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); T('NDVI, ' + fecha(s[0].d), 72, 1218, 24, 400, '#6E6E73'); T(fecha(s[s.length - 1].d), W - 72, 1218, 24, 400, '#6E6E73', 'right'); }
  try{ g.imageSmoothingEnabled = true; g.drawImage(await cargarImg('logo.svg?v=' + VERSION), 72, 1252, 56, 56); }catch(x){ /* sin logo */ } T('Mi Cultivo', 144, 1291, 32, 700, '#1D1D1F'); T('Contiene datos de Copernicus Sentinel', W - 72, 1289, 23, 400, '#6E6E73', 'right');
  return new Promise(si => cv.toBlob(si, 'image/png'));
}
/* Igual que en Mi QR: menú de compartir del sistema y, si no existe, copiar. */
async function compartirApp(){
  cerrarPops(); if(!navigator.share || EN_MARCO){ copiarEnlace(); return; }
  try{ await navigator.share({ title: 'Mi Cultivo', text: 'Mira el vigor y el agua de tus lotes desde el satélite:', url: URL_APP }); }catch(e){ if(e && e.name !== 'AbortError') aviso('No se pudo compartir'); }
}
async function compartirLote(){
  cerrarPops(); salirComparar(); const l = lote(), b = await tarjetaLote().catch(() => null); if(!b){ aviso('Este lote aún no tiene imágenes para compartir.'); return; }
  const f = new File([b], 'mi-cultivo-' + limpio(l.nombre) + '.png', { type: 'image/png' });
  if(!EN_MARCO && navigator.canShare && navigator.canShare({ files: [f] })){ try{ await navigator.share({ files: [f], title: l.nombre }); }catch(e){ if(e && e.name !== 'AbortError') aviso('No se pudo compartir la imagen'); } return; }
  try{ await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); aviso('Imagen del lote copiada'); }catch(e){ if(EN_MARCO) aviso('La vista previa no permite copiar la imagen.'); else{ bajar(b, f.name); aviso('Imagen del lote descargada'); } }
}
$('mCompartir').onclick = $('compartirBtn').onclick = compartirApp; $('mCompartirLote').onclick = compartirLote;

/* ---------- Instalar ---------- */
let instalador = null; const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const verInstalar = () => { $('instalarBtn').hidden = !instalador || instalada(); $('mInstalar').hidden = instalada() || EN_MARCO; };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalador = e; verInstalar(); });
addEventListener('appinstalled', () => { instalador = null; verInstalar(); aviso('Mi Cultivo quedó instalada'); });
async function instalar(){
  cerrarPops(); if(instalador){ const i = instalador; instalador = null; await i.prompt(); await i.userChoice; verInstalar(); return; }
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
  modal('Instalar Mi Cultivo', [h('p', {}, 'Queda con su ícono, a pantalla completa, y abre sin internet con lo último que consultaste.'), h('ol', {}, (ios ? ['Abre esta página en Safari y toca el botón Compartir.', 'Elige «Agregar a inicio».', 'Toca «Agregar».'] : android ? ['Abre el menú del navegador, arriba a la derecha.', 'Elige «Instalar app» o «Agregar a la pantalla principal».'] : ['Abre esta página en Chrome o Edge.', 'Pulsa el ícono de instalar al final de la barra de direcciones, o búscalo en el menú del navegador.']).map(t => h('li', {}, t)))], [boton('Entendido', cerrarModal, 'primary')]);
}
$('mInstalar').onclick = $('instalarBtn').onclick = instalar; verInstalar();
const listaUl = a => h('ul', {}, a.map(t => h('li', {}, t))), enl = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t);
$('mNovedades').onclick = () => { cerrarPops(); modal('Novedades', NOVEDADES.flatMap(n => [h('h3', {}, n.v + ' ', h('small', {}, n.f)), listaUl(n.l)]), [boton('Listo', cerrarModal, 'primary')]); };
$('mAcerca').onclick = () => { cerrarPops(); modal('Mi Cultivo', [h('p', {}, 'Versión ' + VERSION + ', prototipo. Hecho por ', h('strong', {}, 'José Luciano Mejía Arias'), '.'), $('tRedes').content.cloneNode(true), h('h3', {}, 'Datos'), h('p', {}, 'Contiene datos modificados de Copernicus Sentinel, servidos por ', enl('Earth Search', 'https://earth-search.aws.element84.com/v1'), ' y ', enl('Planetary Computer', 'https://planetarycomputer.microsoft.com'), '. Landsat 8 y 9, cortesía del U.S. Geological Survey. Clima de ', enl('Open-Meteo', 'https://open-meteo.com'), ' (CC BY 4.0).'), h('h3', {}, 'Privacidad'), h('p', {}, 'Tus lotes, notas y fotos se quedan en este dispositivo. Para consultar imágenes y clima se envía el contorno del lote o su ubicación a esos servicios.')], [boton('Listo', cerrarModal, 'primary')]); };
$('mMetodos').onclick = () => { cerrarPops(); modal('Cómo se calcula', [h('h3', {}, 'Vigor y cobertura'), h('p', {}, 'NDVI de Sentinel-2 a 10 m, sin nubes ni sombras. La cobertura es lineal entre un NDVI de 0,15 (suelo) y 0,85 (cubierto); son valores de partida.'), h('h3', {}, 'Fechas con nubes'), h('p', {}, 'Se interpola entre fechas despejadas y se prueba si el radar lo mejora. El error se mide ocultando cada fecha junto con las de 15 días alrededor.'), h('h3', {}, 'Zonas atípicas'), h('p', {}, 'Un bosque de aislamiento puntúa cada píxel. Se muestran grupos de 4 píxeles o más que difieren al menos 0,08 de NDVI.'), h('h3', {}, 'Agua'), h('p', {}, 'Coeficiente dual de FAO-56. El Kcb sale de la cobertura y la altura (Allen y Pereira, 2009). El balance empieza con el suelo lleno y no descuenta escorrentía.'), h('h3', {}, 'Despoblación'), h('p', {}, 'Se separan plantas y suelo por color, se buscan surcos rectos y se suman los tramos vacíos más largos que el límite que elijas.'), h('h3', {}, 'Cosecha'), h('p', {}, 'Regresión ridge con tus registros. El error se mide dejando una cosecha fuera cada vez.'), h('h3', {}, 'Lo que falta'), h('p', {}, 'Ningún resultado se ha validado en campo todavía. Úsalo para decidir dónde mirar.')], [boton('Listo', cerrarModal, 'primary')]); };

/* ---------- Celular: subir y bajar el panel ---------- */
const recolocar = () => { if(encuadrado && lote() && !dib) verLote(); };
const plegar = (si, quieto) => { document.body.classList.toggle('plegado', si); $('asa').setAttribute('aria-expanded', String(!si)); if(!quieto && movil()) recolocar(); };
/* El panel sigue al dedo desde el asa o el título y se queda arriba o abajo al soltar */
{ const cab = document.querySelector('.phead'), P = document.querySelector('.panel'), B = document.body; let g = null;
  const baja = e => { if(!movil() || e.target.closest('.ib')) return; g = { y: e.clientY, t: performance.now(), de: B.classList.contains('plegado') ? P.offsetHeight - 78 : 0, d: 0 }; e.currentTarget.setPointerCapture(e.pointerId); };
  const mueve = e => { if(!g) return; g.d = e.clientY - g.y; if(Math.abs(g.d) < 6 && !B.classList.contains('arrastrando')) return; B.classList.add('arrastrando'); B.style.setProperty('--baja', Math.max(0, Math.min(P.offsetHeight - 78, g.de + g.d)) + 'px'); };
  const suelta = e => { if(!g) return; const { d, t, de } = g, v = d / Math.max(1, performance.now() - t); g = null; B.classList.remove('arrastrando'); B.style.removeProperty('--baja'); if(e.type === 'pointercancel') return; plegar(Math.abs(d) < 6 ? !B.classList.contains('plegado') : Math.abs(v) > .4 ? v > 0 : de + d > (P.offsetHeight - 78) / 2); };
  for(const x of [$('asa'), cab]){ x.addEventListener('pointerdown', baja); x.addEventListener('pointermove', mueve); x.addEventListener('pointerup', suelta); x.addEventListener('pointercancel', suelta); }
  $('asa').addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); plegar(!B.classList.contains('plegado')); } }); }
/* Barra de fechas y capas: se reduce a una línea y se recuerda */
function verBarras(si){ document.body.classList.toggle('sin-barras', !si); if(!cmp){ S.sinBarras = !si; guardar(); } recolocar(); (si ? $(cmp ? 'cmpOcultar' : 'ocultarBtn') : $('miniVer')).focus({ preventScroll: true }); }
$('ocultarBtn').onclick = $('cmpOcultar').onclick = () => verBarras(false); $('miniVer').onclick = $('miniTexto').onclick = () => verBarras(true); $('miniPlay').onclick = reproducir;
document.body.classList.toggle('sin-barras', !!S.sinBarras);
/* En pantallas anchas el panel se guarda a la derecha; en celular se pliega hacia abajo */
function verPanel(si){ document.body.classList.toggle('sin-panel', !si); S.sinPanel = !si; guardar(); recolocar(); $(si ? 'panelOcultar' : 'panelBtn').focus({ preventScroll: true }); }
$('panelOcultar').onclick = () => verPanel(false); $('panelBtn').onclick = () => verPanel(true); document.body.classList.toggle('sin-panel', !!S.sinPanel); if(S.sinPanel) recolocar();
mapa.on('dragstart', () => { encuadrado = false; }); for(const t of ['wheel', 'dblclick']) mapa.getContainer().addEventListener(t, () => { encuadrado = false; }, { passive: true }); mapa.getContainer().addEventListener('touchstart', e => { if(e.touches.length > 1) encuadrado = false; }, { passive: true });

/* ---------- Ayuda al pasar el mouse ---------- */
if(matchMedia('(hover:hover) and (pointer:fine)').matches){ let t; const c = $('tipcard'); document.addEventListener('pointerover', e => { const b = e.target.closest('[data-tip]'); clearTimeout(t); if(!b){ c.classList.remove('show'); return; } t = setTimeout(() => { const [a, p] = b.dataset.tip.split('|'); c.children[0].textContent = a; c.children[1].textContent = p || ''; const r = b.getBoundingClientRect(); c.style.left = Math.max(8, Math.min(innerWidth - 228, r.left + r.width / 2 - 110)) + 'px'; c.style.top = (r.top > innerHeight / 2 ? r.top - c.offsetHeight - 10 : r.bottom + 10) + 'px'; c.classList.add('show'); }, 450); }); document.addEventListener('pointerdown', () => { clearTimeout(t); c.classList.remove('show'); }); }

addEventListener('resize', () => { mapa.invalidateSize(); recolocar(); });
if(!lote() && S.lotes[0]) S.activo = S.lotes[0].id;
activar(S.activo);

/* ---------- Avisos de versión, como en Mi QR ---------- */
const VISTA = 'micultivo_version_vista', cmpVer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for(let i = 0; i < 3; i++) if((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
let relojWn = 0;
function cerrarAviso(){ clearTimeout(relojWn); $('avisoV').classList.remove('show'); }
function abrirAviso(titulo, sub, hijos, accion){
  clearTimeout(relojWn); const x = $('avisoV'), t = $('avisoAbrir'); x.classList.remove('abierto'); t.setAttribute('aria-expanded', 'false'); $('avisoTitulo').replaceChildren(titulo, h('small', {}, sub)); $('avisoLista').replaceChildren(...hijos); x.classList.toggle('con-lista', hijos.length > 0); $('avisoAccion').hidden = !accion; $('avisoAccion').onclick = accion || null; t.disabled = !hijos.length; x.classList.add('show');
}
$('avisoAbrir').onclick = () => { clearTimeout(relojWn); $('avisoAbrir').setAttribute('aria-expanded', String($('avisoV').classList.toggle('abierto'))); }; $('avisoCerrar').onclick = cerrarAviso;
{ let vista = null; try{ vista = localStorage.getItem(VISTA); localStorage.setItem(VISTA, VERSION); }catch(e){ vista = VERSION; }
  if(vista !== VERSION && (vista || yaUsada)){ const n = vista ? NOVEDADES.filter(q => cmpVer(q.v, vista) > 0).slice(0, 6) : [NOVEDADES[0]];
    if(n.length) setTimeout(() => { abrirAviso('¡Mi Cultivo se actualizó!', (n.length > 1 ? n.length + ' actualizaciones' : 'Versión ' + VERSION) + ' · ver novedades', n.flatMap(q => [n.length > 1 ? h('h3', {}, 'Versión ' + q.v) : null, h('ul', {}, q.l.map(t => h('li', {}, t)))]).filter(Boolean)); relojWn = setTimeout(cerrarAviso, 20000); }, 600); } }
/* Si sale una versión nueva con la app abierta, se ofrece recargar; nunca recarga sola */
if('serviceWorker' in navigator && !EN_MARCO && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
  reg.addEventListener('updatefound', () => { const n = reg.installing, habia = !!navigator.serviceWorker.controller; if(n && habia) n.addEventListener('statechange', () => { if(n.state === 'activated') abrirAviso('Hay una versión nueva', 'Tus lotes y registros se conservan', [], () => location.reload()); }); });
  let ultima = Date.now(); const mirar = () => { if(document.hidden || Date.now() - ultima < 10 * 60e3) return; ultima = Date.now(); reg.update().catch(() => {}); }; document.addEventListener('visibilitychange', mirar); setInterval(mirar, 15 * 60e3);
}).catch(() => {});
})();

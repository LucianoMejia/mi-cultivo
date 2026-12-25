# Mi Cultivo

Plataforma web de agricultura de precisión: dibujas un lote y ves su vigor, las zonas que conviene revisar, el agua que necesita y una estimación de cosecha. Prototipo 1.3.0.

Para abrirla, haz doble clic en `index.html` o publícala en GitHub Pages. No necesita servidor, claves ni compilación.

| Función | Datos | Archivo |
|---|---|---|
| NDVI, cobertura, zonas atípicas, posibles fallas | Sentinel-2 L2A (Earth Search) | `js/datos.js`, `js/nucleo.js` |
| Reconstrucción en fechas con nubes | Sentinel-1 RTC (Planetary Computer) | `js/nucleo.js` |
| Comparar bandas, fechas y satélites | Sentinel-2, Sentinel-1 y Landsat 8 y 9 (Planetary Computer) | `js/bandas.js` |
| ET₀, lluvia y pronóstico; ETc, Kcb y balance hídrico | Open-Meteo o CSV de una estación | `js/nucleo.js` |
| Cobertura, surcos y despoblación | Foto RGB de dron, procesada en el dispositivo | `js/dron.js` |
| Estimación de cosecha | Registros propios (mínimo 8) | `js/nucleo.js`, `js/app.js` |

## Archivos CSV

- **Estación:** `fecha` y al menos `et0`, `lluvia`, o `tmin` y `tmax`.
- **Cosechas:** `t_ha` y `ndvi_medio`; opcionales `lote`, `fecha`, `ndvi_max` y `radar_vh`.

## Límites

- Ningún resultado se ha validado en campo.
- La detección de surcos se probó solo con fotos simuladas. Supone surcos rectos y paralelos.
- Los Kcb son valores de partida. Cilantro, cimarrón, papaya y maracuyá usan un cultivo parecido.
- La última fecha puede tener bruma que la máscara de nubes no detecta.
- Sentinel-2 y Landsat no dan el mismo NDVI: el 1 nov 2026 el lote de ejemplo dio 0,20 y 0,33. Compara patrones, no valores.
- Open-Meteo es gratuito solo para uso no comercial.

El lote de ejemplo contiene datos modificados de Copernicus Sentinel (2025-2026), Landsat 8 y 9 (cortesía del U.S. Geological Survey) y clima de Open-Meteo (CC BY 4.0). Leaflet (BSD-2) y geotiff.js (MIT) van en `vendor/`.

'use strict';
// El dibujo del mapa: calles, agua, parques, casas y nuestros íconos. La app solo le pasa los datos.
{
const INK = '#10201a', STATE = { red: '#d5301f', yellow: '#f2b10c', green: '#12894a' }, SHOP = '#1d3a30', GUIDE = '#1b56e8';
const ROOT = new URL('.', document.baseURI).href; // sirve en la raíz de un dominio o dentro de una carpeta
maplibregl.setWorkerUrl(`${ROOT}vendor/maplibre-gl-csp-worker.js`);
const empty = { type: 'FeatureCollection', features: [] };
const tiles = (kind, minzoom, maxzoom) => ({ type: 'vector', tiles: [`${globalThis.ELEKA_LOCAL ? 'eleka://' : `${ROOT}api/base/`}${kind}/{z}/{x}/{y}`], minzoom, maxzoom });
const zoom = (...stops) => ['interpolate', ['exponential', 1.6], ['zoom'], ...stops];
const kind = (...k) => ['in', ['get', 'k'], ['literal', k]];
// Ancho de una calle según su importancia, en cada zoom.
const width = (a, b, c) => zoom(11, a, 14, b, 20, c);
const line = (id, k, w, color, extra = {}) => ({ id, type: 'line', source: 'roads', 'source-layer': 'segment', filter: kind(...k), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': w }, ...extra });
const casing = '#d3dbcf';
const style = {
  version: 8, glyphs: `${ROOT}fonts/{fontstack}/{range}.pbf`,
  sources: {
    roads: { ...tiles('roads', 8, 14), attribution: '© OpenStreetMap, Overture, Microsoft, Google' }, land: tiles('land', 5, 13), names: tiles('names', 5, 12),
    ...Object.fromEntries(['houses', 'mark', 'chosen', 'track', 'shops', 'pins', 'route', 'stops', 'acc'].map(n => [n, { type: 'geojson', data: empty }])),
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#eaefe6' } },
    { id: 'cover', type: 'fill', source: 'land', 'source-layer': 'land_cover', paint: { 'fill-color': '#dcead2' } },
    { id: 'park', type: 'fill', source: 'land', 'source-layer': 'land_use', paint: { 'fill-color': '#cfe5c2' } },
    { id: 'water', type: 'fill', source: 'land', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#b3d8e6' } },
    { id: 'river', type: 'line', source: 'land', 'source-layer': 'water', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#b3d8e6', 'line-width': zoom(12, 1, 18, 5) } },
    line('r9', [9], zoom(8, .4, 13, 1.2), '#c3cdbf', { maxzoom: 14 }),
    line('r7', [7], zoom(16, 1, 20, 4), '#dfe4da', { minzoom: 16 }),
    line('c5', [5, 6], width(.6, 3, 40), casing, { minzoom: 13 }),
    line('c3', [3, 4], width(1.6, 6, 58), casing, { minzoom: 11 }),
    line('c1', [1, 2], width(2.6, 8.5, 74), '#dcc48d', { minzoom: 8 }),
    line('r5', [5, 6], width(.3, 1.8, 37), '#fff', { minzoom: 13 }),
    line('r3', [3, 4], width(1, 4.6, 55), '#fff', { minzoom: 11 }),
    line('r1', [1, 2], width(1.8, 7, 70), '#fbe7b6', { minzoom: 8 }),
    { id: 'houses', type: 'fill', source: 'houses', minzoom: 16, paint: { 'fill-color': '#fffaf0', 'fill-outline-color': '#fffaf0' } },
    { id: 'houses-l', type: 'line', source: 'houses', minzoom: 16, layout: { 'line-join': 'round' }, paint: { 'line-color': '#a9ad99', 'line-width': zoom(16, .5, 20, 1.8) } },
    { id: 'track', type: 'line', source: 'track', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1f5eff', 'line-width': zoom(12, 3, 18, 16), 'line-opacity': .24 } },
    { id: 'mark', type: 'fill', source: 'mark', minzoom: 16, paint: { 'fill-color': ['get', 'c'], 'fill-opacity': .9 } },
    { id: 'mark-l', type: 'line', source: 'mark', minzoom: 16, layout: { 'line-join': 'round' }, paint: { 'line-color': ['get', 'l'], 'line-width': zoom(16, 1, 20, 3) } },
    { id: 'chosen', type: 'fill', source: 'chosen', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': ['get', 'o'] } },
    { id: 'chosen-l', type: 'line', source: 'chosen', layout: { 'line-join': 'round' }, paint: { 'line-color': '#1f5eff', 'line-width': 4 } },
    { id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': GUIDE, 'line-width': 4, 'line-dasharray': [.1, 1.8] } },
    { id: 'acc', type: 'fill', source: 'acc', paint: { 'fill-color': '#1f5eff', 'fill-opacity': .12 } },
    { id: 'street', type: 'symbol', source: 'roads', 'source-layer': 'segment', minzoom: 14, filter: ['all', ['has', 'n'], ['step', ['zoom'], kind(1, 2, 3), 15.5, kind(1, 2, 3, 4), 16, true]],
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-field': ['get', 'n'], 'text-font': ['medium'], 'text-size': zoom(14, 11, 20, 15), 'text-max-angle': 35 }, paint: { 'text-color': '#46564c', 'text-halo-color': '#fff', 'text-halo-width': 1.6 } },
    { id: 'shops', type: 'symbol', source: 'shops', minzoom: 12.5, layout: { 'icon-image': ['concat', 'shop-', ['get', 'r'], ['case', ['get', 'hot'], '-hot', '']], 'icon-size': zoom(12.5, .5, 15, .8, 18, 1.05), 'icon-padding': 1, 'symbol-sort-key': ['get', 'o'],
      'text-field': ['step', ['zoom'], '', 17, ['get', 'n']], 'text-font': ['medium'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-optional': true, 'text-max-width': 8 }, paint: { 'text-color': INK, 'text-halo-color': '#fff', 'text-halo-width': 1.6 } },
    { id: 'mark-t', type: 'symbol', source: 'mark', minzoom: 17.3, filter: ['has', 'n'], layout: { 'icon-image': ['concat', 'state-', ['get', 's']], 'icon-size': .62, 'text-field': ['get', 'n'], 'text-font': ['medium'], 'text-size': 12.5, 'text-max-width': 7, 'text-anchor': 'top', 'text-offset': [0, .85], 'icon-allow-overlap': true, 'text-optional': true }, paint: { 'text-color': INK, 'text-halo-color': '#fff', 'text-halo-width': 1.8 } },
    { id: 'pins', type: 'symbol', source: 'pins', maxzoom: 16, layout: { 'icon-image': ['concat', 'state-', ['get', 's']], 'icon-size': zoom(9, .5, 15, .95), 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'o'] } },
    { id: 'pins-near', type: 'symbol', source: 'pins', minzoom: 16, filter: ['!', ['get', 'box']], layout: { 'icon-image': ['concat', 'state-', ['get', 's']], 'icon-allow-overlap': true } },
    { id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-radius': ['case', ['get', 'next'], 16, 12], 'circle-color': ['case', ['get', 'next'], GUIDE, '#fff'], 'circle-stroke-color': ['case', ['get', 'next'], '#fff', GUIDE], 'circle-stroke-width': 2.5, 'circle-opacity': ['case', ['get', 'done'], .55, 1] } },
    { id: 'stops-t', type: 'symbol', source: 'stops', layout: { 'text-field': ['get', 't'], 'text-font': ['medium'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': ['case', ['get', 'next'], '#fff', INK] } },
    { id: 'names', type: 'symbol', source: 'names', 'source-layer': 'division', maxzoom: 14.5, filter: ['step', ['zoom'], kind(1), 9.5, kind(1, 2), 12.5, true],
      layout: { 'text-field': ['get', 'n'], 'text-font': ['medium'], 'text-size': ['match', ['get', 'k'], 1, 18, 2, 14, 12], 'text-max-width': 8, 'symbol-sort-key': ['get', 'k'] }, paint: { 'text-color': '#33443a', 'text-halo-color': '#f4f7f1', 'text-halo-width': 2 } },
  ],
};

// Íconos propios: un círculo con el dibujo del rubro o del resultado adentro.
const svg = (name, color, w = 2.2) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
async function badge(name, fill, ink, edge) {
  const R = 3, size = 34, c = Object.assign(document.createElement('canvas'), { width: size * R, height: size * R }), g = c.getContext('2d'), img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg(name, ink, 2.4).replace('<svg ', '<svg width="51" height="51" '))}`; await img.decode();
  g.scale(R, R); g.beginPath(); g.arc(17, 17, 14.5, 0, 7); g.fillStyle = fill; g.shadowColor = '#10201a55'; g.shadowBlur = 4; g.shadowOffsetY = 3; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 2; g.strokeStyle = edge; g.stroke(); g.drawImage(img, 8.5, 8.5, 17, 17);
  return g.getImageData(0, 0, c.width, c.height);
}

globalThis.crearMapa = (view) => {
  const map = new maplibregl.Map({ container: 'map', style, center: view ? [view.c.lng, view.c.lat] : [-78.4, -9.4], zoom: view?.z ?? 5.2, minZoom: 4, maxZoom: 21, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false, fadeDuration: 120 });
  map.touchZoomRotate.disableRotation(); map.keyboard.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
  const waiting = {}; let ready = false;
  map.put = (name, features) => { waiting[name] = { type: 'FeatureCollection', features }; if (ready) map.getSource(name).setData(waiting[name]); };
  map.once('style.load', () => {
    ready = true; for (const n in waiting) map.getSource(n).setData(waiting[n]);
    const add = (id, ...a) => badge(...a).then(d => map.hasImage(id) || map.addImage(id, d, { pixelRatio: 3 })).catch(() => {});
    for (const r of RUBROS) { add(`shop-${r.key}`, r.icon, '#fff', SHOP, SHOP); add(`shop-${r.key}-hot`, r.icon, SHOP, '#fff', '#fff'); }
    add('state-red', 'x', STATE.red, '#fff', '#fff'); add('state-yellow', 'star', STATE.yellow, INK, '#fff'); add('state-green', 'check', STATE.green, '#fff', '#fff');
    document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  });
  map.on('styleimagemissing', () => {});
  map.on('error', e => { if (!/40[14]|50[0-9]|Failed to fetch|NetworkError|Load failed/.test(e.error?.message + e.error?.status)) console.error(e.error); });
  // Modo calle: bordes y colores más fuertes para verse con sol.
  map.contrast = on => {
    if (!ready) return map.once('style.load', () => map.contrast(on));
    for (const [layer, prop, normal, strong] of [['bg', 'background-color', '#eaefe6', '#d3dccd'], ['houses', 'fill-color', '#fffaf0', '#ffffff'], ['houses-l', 'line-color', '#a9ad99', '#4d5a50'], ['houses-l', 'line-width', zoom(16, .5, 20, 1.8), zoom(16, 1, 20, 3)], ['mark', 'fill-opacity', .9, 1], ['mark-l', 'line-width', zoom(16, 1, 20, 3), zoom(16, 2, 20, 5)]]) map.setPaintProperty(layer, prop, on ? strong : normal);
  };
  // Al entrar con la clave se vuelven a pedir las partes que el servidor había negado.
  map.reloadBase = () => { for (const n of ['roads', 'land', 'names']) if (!globalThis.ELEKA_LOCAL) map.getSource(n)?.setTiles([`${style.sources[n].tiles[0]}?t=${Date.now()}`]); };
  return map;
};
Object.assign(globalThis, { STATE_COLOR: STATE, iconSvg: svg });
}

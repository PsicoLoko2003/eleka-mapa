'use strict';
{
const $ = id => document.getElementById(id);
const LOCAL = !!globalThis.ELEKA_LOCAL; // versión de prueba sin servidor: todo queda en este celular
const STATUS = { red: ['No interesado', 'x'], yellow: ['Interesado', 'star'], green: ['Compró', 'check'] };
const REASONS = ['Muy caro', 'Ya tiene sistema', 'No lo necesita', 'No estaba el dueño', 'Volver más adelante'];
const USES = ['Cuaderno o agenda', 'Solo WhatsApp', 'Excel', 'Otro sistema', 'Nada'];
const TYPES = [...RUBROS.map(r => r.name), 'Otro'];
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

// Crea elementos con textContent, nunca HTML: los textos los escriben otras personas.
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
};
// Acepta "mitienda.com" sin https:// y rechaza todo lo que no sea una página web.
const toLink = s => {
  s = s.trim(); if (!s) return '';
  try { const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `https://${s}`); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch { return null; }
};
const webLink = u => toLink(u) ? el('a', { href: u, target: '_blank', rel: 'noopener', textContent: u.replace(/^https?:\/\/(www\.)?|\/$/g, '') }) : u;
const field = (label, input) => el('label', {}, label, input);
// Dictado del propio navegador. Si no lo tiene, el botón no aparece.
const dictate = input => {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition; if (!Speech) return null;
  let on = null, heard = false, base = '';
  const b = btn('mic', 'Hablar', { className: 'btn wide', onclick: () => {
    if (on) { heard = false; on.stop(); return; }
    const start = () => {
      on = new Speech(); on.lang = 'es-PE'; on.interimResults = true; heard = false; base = input.value.trim();
      on.onresult = e => { heard = true; const said = [...e.results].map(r => r[0].transcript).join(' ').trim(); input.value = `${base}${base && said ? ' ' : ''}${said}`.slice(0, input.maxLength > 0 ? input.maxLength : 2000); input.dispatchEvent(new Event('input', { bubbles: true })); };
      on.onerror = e => { heard = false; if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Activa el permiso del micrófono para esta página.'); else if (e.error === 'network') toast('El dictado necesita internet.'); };
      on.onend = () => { if (heard && b.isConnected) return start(); on = null; b.classList.remove('live'); b.lastChild.textContent = 'Hablar'; }; // después de una pausa sigue escuchando
      on.start(); b.classList.add('live'); b.lastChild.textContent = 'Escuchando… toca para terminar';
    };
    try { start(); } catch { on = null; toast('No se pudo usar el micrófono.'); }
  } });
  return b;
};
const dot = s => el('i', { className: `dot ${s}` });
const fmt = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const toLocal = t => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const icon = name => { const s = document.createElement('span'); s.className = 'ic'; s.innerHTML = iconSvg(name, 'currentColor'); return s; }; // solo dibujos propios de icons.js
const btn = (ic, text, props = {}) => el(props.href ? 'a' : 'button', { className: 'btn', ...(props.href ? { target: '_blank', rel: 'noopener' } : { type: 'button' }), ...props }, icon(ic), text);
const chip = (text, on, onclick) => { const b = el('button', { type: 'button', className: 'chip', textContent: text, onclick }); b.setAttribute('aria-pressed', !!on); return b; };
// Grupo de opciones donde solo una queda elegida.
const choice = (label, options, value, onPick) => {
  const box = el('div', { className: 'chips', role: 'group', 'aria-label': label });
  for (const [v, text] of options) box.append(chip(text, v === value, e => { for (const x of box.children) x.setAttribute('aria-pressed', x === e.currentTarget); onPick(v); }));
  return box;
};
let toastTimer;
const toast = (m, action, go) => {
  $('toast').replaceChildren(el('span', { textContent: m }), ...(action ? [el('button', { textContent: action, onclick: () => { $('toast').hidden = true; go(); } })] : []));
  $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, action ? 8000 : 4000);
};

/* ---------- datos y sincronización ---------- */
let data = { boxes: [], moves: [], demos: [], edits: [], sales: [], config: [], ...load('data', { rev: 0, places: [], notes: [], tracks: [] }) };
let outbox = load('outbox', []);
let edits = 0, flushing = false, offline = false;
const store = name => window.caches?.open(name).catch(() => null);

async function call(method, url, body) {
  const blob = body instanceof Blob;
  const r = await fetch(url, { method, headers: body && !blob ? { 'Content-Type': 'application/json' } : {}, body: blob ? body : body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Error del servidor'), { code: r.status });
  return j;
}
function mutate(method, kind, id, body) {
  edits++;
  const i = data[kind].findIndex(x => x.id === id), old = data[kind][i];
  if (kind === 'places' && body && (!old || old.status !== body.status || (old.reason || '') !== (body.reason || '')))
    data.moves.push({ place_id: id, status: body.status, reason: body.reason || '', author: data.user, at: Date.now() });
  if (method === 'DELETE' && kind === 'edits') store('fotos').then(c => c?.delete(`local/${id}`));
  if (method === 'DELETE') { if (i >= 0) data[kind].splice(i, 1); if (kind === 'places') data.moves = data.moves.filter(m => m.place_id !== id); }
  else if (i >= 0) data[kind][i] = { ...old, ...body };
  else data[kind].unshift({ id, author: data.user, created_by: data.user, ...body });
  // Un recorrido se envía completo cada vez: basta con conservar el último envío pendiente.
  if (kind === 'tracks') outbox = outbox.filter((o, n) => (n === 0 && flushing) || o.id !== id);
  queue({ method, url: `api/${kind}/${id}`, id, body });
}
function queue(o) {
  outbox.push(o);
  const ok = save('outbox', outbox); save('data', data);
  if (!ok) toast('El celular no tiene espacio para guardar sin conexión. No cierres la app.');
  render(); sync();
}
async function sync() {
  if (flushing) return;
  flushing = true;
  try {
    while (outbox.length) {
      const o = outbox[0];
      try {
        const photo = o.photo && await (await (await store('fotos'))?.match(`local/${o.id}`))?.blob();
        if (!o.photo || photo) await call(o.method, o.url, photo || o.body);
        if (o.photo && !LOCAL && !outbox.slice(1).some(x => x.photo && x.id === o.id)) (await store('fotos'))?.delete(`local/${o.id}`);
      } catch (e) {
        if (!e.code || e.code >= 500 || e.code === 401) throw e;
        toast(`No se guardó un cambio: ${e.message}`); data.rev = 0;
      }
      outbox.shift(); save('outbox', outbox);
    }
    const mark = edits, d = await call('GET', `api/data?rev=${data.rev}`);
    if (!d.same && mark === edits) { data = { demos: [], edits: [], sales: [], config: [], ...d }; save('data', data); render(); }
    offline = false; $('login').hidden = true; loadHouses();
  } catch (e) {
    if (e.code === 401) $('login').hidden = false; else offline = true;
  }
  flushing = false;
  showSync();
  if (outbox.length && !offline && $('login').hidden) sync();
}
const showSync = () => {
  const t = offline ? `Sin conexión${outbox.length ? ` · ${outbox.length} por enviar` : ''}` : outbox.length ? 'Guardando…'
    : loading ? 'Cargando casas…' : map.isStyleLoaded() !== undefined && !map.areTilesLoaded() && $('sheet').hidden ? 'Cargando mapa…' : placing || pending || !$('sheet').hidden ? '' : map.getZoom() < Z_HOUSE && map.getZoom() > 11 ? 'Acércate para ver las casas' : '';
  $('sync').hidden = !t; $('sync').textContent = t;
};
setInterval(sync, 30000);
addEventListener('online', sync);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); if (track) keepAwake(); } });

$('f-login').onsubmit = async e => {
  e.preventDefault(); $('l-err').textContent = '';
  try { await call('POST', 'api/login', { name: $('l-name').value, code: $('l-code').value }); $('l-code').value = ''; data.rev = 0; map.reloadBase(); await sync(); refreshShops(); if (!view) zones(); }
  catch (x) { $('l-err').textContent = x.code ? x.message : 'No hay conexión con el servidor'; }
};

/* ---------- mapa ---------- */
const view = load('view', null), Z_HOUSE = 16; // desde este zoom se ven las casas; más lejos, solo los íconos
const map = crearMapa(view);
const dist = (a, b) => { // metros en línea recta
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(x));
};
const at2 = ([lat, lng]) => ({ lat, lng });
const meters = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
const xy = (p, z) => { const n = 2 ** z; return [Math.floor((p.lng + 180) / 360 * n), Math.floor((1 - Math.asinh(Math.tan(p.lat * Math.PI / 180)) / Math.PI) / 2 * n)]; };
const poly = (shape, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: [[...shape, shape[0]].map(([a, b]) => [b, a])] } });
const spot = (p, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } });
const path = (pts, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: pts.map(([a, b]) => [b, a]) } });
const go = (p, zoom) => map.easeTo({ center: [p.lng, p.lat], zoom, duration: 450 });
// Centra un punto en la parte del mapa que el panel no tapa.
const showPoint = (p, minZoom) => map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), minZoom), duration: 450, offset: [0, innerWidth < 760 ? -innerHeight * .24 : 0] });
const cityOf = p => { let best = ['Otra zona', '', 40000]; for (const [city, name, lat, lng] of ZONAS) { const d = dist(p, { lat, lng }); if (d < best[2]) best = [city, name, d]; } return best; };

/* ---------- casas del mapa ---------- */
const houses = new Map(); // "x/y" → { list, shops }
let loading = 0, drawTimer;
const drawHouses = () => { clearTimeout(drawTimer); drawTimer = setTimeout(() => {
  const known = new Set(data.boxes.map(b => b.id)); // si alguien ya corrigió el cuadro, manda lo que guardó
  map.put('houses', [...houses.values()].flatMap(h => h.list || []).flatMap(h => h.parts > 1 && !known.has(h.id) ? partsOf(h).map(s => poly(s)) : [poly(h.shape)]));
}, 60); };

async function fetchTile(kind, key) {
  const url = `api/${kind}/${key}`, cache = await store('casas-4');
  const old = await cache?.match(url); if (old) return old.json(); // las casas ya vistas funcionan sin internet
  const r = await fetch(url); if (!r.ok) throw new Error(r.status);
  if (cache) { await cache.put(url, r.clone()).catch(() => {}); const keys = await cache.keys(); if (keys.length > 400) cache.delete(keys[0]); }
  return r.json();
}
function loadHouses() {
  const want = new Set();
  if (map.getZoom() >= Z_HOUSE) {
    const b = map.getBounds(), a = xy(b.getNorthWest(), 16), z = xy(b.getSouthEast(), 16);
    for (let x = a[0]; x <= z[0]; x++) for (let y = a[1]; y <= z[1]; y++) want.add(`${x}/${y}`);
  }
  let gone = false;
  for (const [k, h] of houses) if (!want.has(k) && h.list) { houses.delete(k); gone = true; }
  if (gone && want.size) drawHouses();
  for (const k of want) if (!houses.has(k)) {
    houses.set(k, {}); loading++;
    fetchTile('houses', k).then(({ h, p }) => {
      const list = h.map(([id, n]) => {
        const shape = []; let s = 90, w = 180, t = -90, e = -180;
        for (let i = 0; i < n.length; i += 2) { const a = n[i] / 1e6, b = n[i + 1] / 1e6; shape.push([a, b]); s = Math.min(s, a); t = Math.max(t, a); w = Math.min(w, b); e = Math.max(e, b); }
        return { id: id.startsWith('g-') ? id : `b-${id}`, shape, s, t, w, e };
      });
      const shops = p.map(toShop); for (const h of list) autoCut(h, shops);
      houses.set(k, { list, shops }); drawHouses();
    }, () => houses.delete(k)).finally(() => { loading--; showSync(); });
  }
  showSync();
}

// Geometría en metros alrededor de un punto: suficiente para el tamaño de una casa.
const flat = (o, shape) => { const k = 111320, c = Math.cos(o[0] * Math.PI / 180); return shape.map(([a, b]) => [(b - o[1]) * k * c, (a - o[0]) * k]); };
const unflat = (o, pts) => { const k = 111320, c = Math.cos(o[0] * Math.PI / 180); return pts.map(([x, y]) => [+(o[0] + y / k).toFixed(7), +(o[1] + x / k / c).toFixed(7)]); };
const spin = (pts, a) => pts.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const range = (pts, i) => [Math.min(...pts.map(p => p[i])), Math.max(...pts.map(p => p[i]))];
// Ángulo de la casa: el del rectángulo más pequeño que la contiene, con el lado largo en horizontal.
function angleOf(pts) {
  let best = [Infinity, 0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], a = Math.atan2(q[1] - p[1], q[0] - p[0]), r = spin(pts, -a);
    const [x0, x1] = range(r, 0), [y0, y1] = range(r, 1), w = x1 - x0, h = y1 - y0;
    if (w * h < best[0] - 1e-6) best = [w * h, w >= h ? a : a + Math.PI / 2];
  });
  return best[1];
}
// Recorta un polígono y conserva el lado donde s·x ≤ s·at. Con k=1 corta a lo alto en vez de a lo ancho.
const cut = (pts, at, s, k = 0) => pts.flatMap((p, i) => {
  const q = pts[(i + 1) % pts.length], a = s * (p[k] - at) <= 0, b = s * (q[k] - at) <= 0, o = 1 - k;
  const t = (at - p[k]) / (q[k] - p[k]), mid = []; mid[k] = at; mid[o] = p[o] + t * (q[o] - p[o]);
  return [...(a ? [p] : []), ...(a !== b ? [mid] : [])];
});
const area = pts => Math.abs(pts.reduce((r, p, i) => { const q = pts[(i + 1) % pts.length]; return r + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
// turn: 1 corta en el otro sentido, 2 pone las casas en dos filas, espalda con espalda. 3 es todo junto.
const partCache = new Map();
function partsOf(box) {
  if (box.parts <= 1) return [box.shape];
  const turn = box.turn | 0, key = JSON.stringify([box.shape, box.parts, turn]);
  if (!partCache.has(key)) {
    const o = box.shape[0], m = flat(o, box.shape), a = angleOf(m) + (turn & 1 ? Math.PI / 2 : 0), r = spin(m, -a), [x0, x1] = range(r, 0), [y0, y1] = range(r, 1);
    const rows = turn & 2 ? 2 : 1, cols = Math.ceil(box.parts / rows), w = (x1 - x0) / cols, out = [];
    for (let i = 0; i < cols; i++) {
      const strip = cut(cut(r, x0 + i * w, -1), x0 + (i + 1) * w, 1), n = Math.min(rows, box.parts - i * rows);
      if (n === 1) out.push(strip); else out.push(cut(strip, (y0 + y1) / 2, 1, 1), cut(strip, (y0 + y1) / 2, -1, 1));
    }
    partCache.set(key, out.map(p => unflat(o, spin(p, a))));
  }
  return partCache.get(key);
}
// Un cuadro muy grande casi siempre son varias casas pegadas: se corta en frentes de unos 8 metros.
// Los locales grandes de verdad (mercados, colegios, hospitales) y las formas raras quedan enteros.
const WHOLE = /mercado|colegio|\bi\.? ?e\.? |universidad|instituto|hospital|clinica|iglesia|parroquia|templo|municipal|comisaria|mall|centro comercial|plaza|metro\b|tottus|makro|sodimac|promart|maestro|ripley|saga|grifo|estadio|coliseo|complejo|almacen|deposito|fabrica|planta|industri|hotel|hostal|cine/;
function autoCut(h, shops) {
  const o = h.shape[0], m = flat(o, h.shape), size = area(m); if (size < 300) return;
  const r = spin(m, -angleOf(m)), [x0, x1] = range(r, 0), [y0, y1] = range(r, 1), long = x1 - x0, deep = y1 - y0; if (size < long * deep * .65 || deep > 50) return; // más de 50 m de fondo suele ser una fábrica
  if (shops.some(s => (['hospital', 'hotel', 'colegio', 'canchas'].includes(s.rubro) || WHOLE.test(plainText(s.name))) && inside(s, h.shape))) return;
  const cols = Math.round(long / 8);
  for (const rows of deep >= 30 ? [2] : deep >= 24 ? [2, 1] : [1]) {
    const parts = cols * rows, turn = rows === 2 ? 2 : 0; if (parts < 2 || parts > 40) continue;
    if (partsOf({ shape: h.shape, parts, turn }).every(p => p.length > 2 && area(flat(o, p)) > 25)) return Object.assign(h, { parts, turn });
  }
}
const center = shape => { const [a, b] = range(shape, 0), [c, d] = range(shape, 1); return { lat: +((a + b) / 2).toFixed(6), lng: +((c + d) / 2).toFixed(6) }; };
const inside = ({ lat, lng }, s) => s.reduce((r, [a, b], i) => { const [c, d] = s[(i || s.length) - 1]; return (a > lat) !== (c > lat) && lng < (d - b) * (lat - a) / (c - a) + b ? !r : r; }, false);
const boxOf = p => p.box && data.boxes.find(b => b.id === p.box);
const alive = () => data.places.filter(p => !p.gone); // los que ya no existen conservan su historial, pero salen del mapa y de los avisos
const inBox = id => data.places.filter(p => p.box === id);
const toShop = ([src, name, lat, lng, rubro, phone, web, social, address, email, more]) => { const [tipo, hace] = queEs(more?.k || '', name, rubro); return correct({ src, name, lat, lng, rubro, phone, web, social, address, email, tipo, hace, ...(more && { more }) }); };
// Lo que corrigió el equipo se pone encima de los datos públicos. "raw" guarda los originales para poder volver a ellos.
const EDITABLE = ['name', 'tipo', 'hace', 'rubro', 'phone', 'web', 'social', 'address'], editOf = src => src && data.edits.find(e => e.id === src);
function correct(s) {
  const e = editOf(s.src); if (!e && !s.raw) return s;
  s.raw ||= Object.fromEntries(EDITABLE.map(k => [k, s[k]])); for (const k of EDITABLE) s[k] = e ? e[k] || '' : s.raw[k];
  s.gone = !!e?.gone; if (!e) delete s.raw; return s;
}
// Arma la ficha de un negocio solo con lo que guardó el equipo.
const shopOf = e => ({ ...Object.fromEntries(EDITABLE.map(k => [k, e[k] || ''])), src: e.id, lat: e.lat, lng: e.lng, email: '', own: !!e.own, gone: !!e.gone });
let corrected = '', ownShops = []; // ownShops: los que agregó el equipo porque no estaban en los datos públicos
function applyEdits() {
  const now = JSON.stringify(data.edits); if (now === corrected) return; corrected = now;
  ownShops = data.edits.filter(e => e.own).map(shopOf);
  for (const l of [...shopsAll.values(), ...[...houses.values()].map(h => h.shops || []), route?.stops || []]) l.forEach(correct);
  if (route) save('route', route);
}
const highlight = (shape, color = '#1f5eff') => map.put('chosen', [poly(shape, { c: color, o: .5 })]);
const street = p => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat},${p.lng}`;
const satellite = p => `https://www.google.com/maps/@?api=1&map_action=map&center=${p.lat},${p.lng}&zoom=20&basemap=satellite`;
const directions = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
// Enlaces a Google para comprobar a ojo cuántas casas hay. Reciben una función porque el punto puede moverse.
const looks = at => [['person-standing', 'Street View', street], ['satellite', 'Satélite', satellite]].map(([ic, text, url]) => {
  const a = btn(ic, text, { href: url(at()) }); a.addEventListener('click', () => { a.href = url(at()); }); return a;
});

function find(at) {
  for (const box of data.boxes) { const part = partsOf(box).findIndex(s => inside(at, s)); if (part >= 0) return { box, part }; }
  for (const { list } of houses.values()) for (const h of list || [])
    if (at.lat >= h.s && at.lat <= h.t && at.lng >= h.w && at.lng <= h.e && inside(at, h.shape)) { const box = { id: h.id, shape: h.shape, parts: h.parts || 1, turn: h.turn || 0, custom: 0 }; return { box, part: Math.max(0, partsOf(box).findIndex(s => inside(at, s))) }; }
  return null;
}
const plain = plainText;
// Negocios públicos cerca de un punto; si se escribe un nombre, busca más lejos.
const suggest = (at, text) => [...[...houses.values()].flatMap(h => h.shops || []), ...ownShops].filter(s => !s.gone).map(s => [dist(at, s), s])
  .filter(([d, s]) => text.trim().length > 1 ? d < 400 && plain(s.name).includes(plain(text.trim())) : d < 40).sort((a, b) => a[0] - b[0]).slice(0, 5);
let dirty = false; // hay texto sin guardar en el panel
const leave = () => !dirty || confirm('¿Descartar lo que escribiste?');
const hits = (e, layers) => map.getLayer(layers[0]) ? map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers }) : [];
map.on('click', e => {
  const at = { lat: e.lngLat.lat, lng: e.lngLat.lng };
  if (placing) return placing(at);
  if (!leave()) return;
  if (!pending) {
    const pin = hits(e, ['pins', 'pins-near'])[0]; if (pin) return openPlace(pin.properties.id);
    const stop = hits(e, ['stops'])[0], shop = stop || hits(e, ['shops'])[0], s = shop && shopBy(shop.properties.id); if (s) return openShop(s);
  }
  if (map.getZoom() < Z_HOUSE) return pending ? undefined : close();
  const hit = find(at);
  if (hit && map.getZoom() < 17) return go(at, 18.3); // muy pequeño para acertar con el dedo
  if (hit) return choose(hit.box, hit.part);
  close();
  if (loading) return toast('Todavía se están cargando las casas de esta parte.');
  sheet('Aquí no hay cuadradito', el('p', { textContent: 'El mapa no tiene una casa dibujada en este punto.' }), el('button', { className: 'main wide', textContent: 'Poner un cuadradito aquí', onclick: () => place(at) }));
});
map.on('moveend', () => {
  const c = map.getCenter(), z = map.getZoom(); save('view', { c: { lat: c.lat, lng: c.lng }, z });
  loadHouses(); showZone(); if (z > 12) refreshShops();
});
map.on('idle', () => showSync());
let recent = load('lugares', []); // últimos lugares elegidos
const showZone = () => { let [city, name] = cityOf(map.getCenter()); const last = recent[0]; if (last && dist(last, map.getCenter()) < 1500) name = last.name; $('zone-name').textContent = map.getZoom() < 9.5 || !name ? 'Elegir zona' : map.getZoom() < 12 ? city : name; };

function choose(box, part) {
  const here = inBox(box.id).filter(p => p.part === part && !p.gone); // si el negocio anterior cerró, la casa queda libre para otro
  if (here.length === 1) return openPlace(here[0].id);
  if (!here.length) return form({ ...center(partsOf(box)[part]), box: box.id, part }, box);
  close(); sheet('Negocios en este cuadradito', ...here.map(p => item(p, STATUS[p.status][0])));
}

// Divide un cuadro cuando el mapa juntó varias casas o cuando hay varios negocios adentro.
function divide(box) {
  close(); setFollow(false);
  const used = Math.max(0, ...inBox(box.id).map(p => p.part + 1)), min = Math.max(1, used);
  let parts = Math.max(box.parts, 2), turn = box.turn | 0;
  const n = el('b'), show = () => { n.textContent = parts; map.put('chosen', partsOf({ ...box, parts, turn }).filter(s => s.length > 2).map(s => poly(s, { c: '#1f5eff', o: .16 }))); };
  showPoint(center(box.shape), 19); show();
  const step = d => () => { const v = parts + d; if (v > 40) return; if (v < min) return used > 1 ? toast('Las otras partes ya tienen negocios marcados.') : 0; parts = v; show(); };
  sheet('Dividir cuadro', el('p', { textContent: '¿Cuántas casas o negocios hay aquí? Puedes contarlos en Street View o Satélite.' }),
    el('div', { className: 'step' }, el('button', { className: 'btn', textContent: '−', 'aria-label': 'Menos', onclick: step(-1) }), n, el('button', { className: 'btn', textContent: '+', 'aria-label': 'Más', onclick: step(1) })),
    el('div', { className: 'row' }, el('button', { className: 'btn', textContent: 'Cortar en el otro sentido', onclick: () => { turn ^= 1; show(); } }), el('button', { className: 'btn', textContent: 'Una o dos filas', onclick: () => { turn ^= 2; show(); } }), ...looks(() => center(box.shape))),
    el('button', { className: 'main wide', textContent: 'Guardar división', onclick: () => {
      const next = { shape: box.shape, parts, turn, custom: box.custom }, shapes = partsOf(next), moved = inBox(box.id);
      if (shapes.some(s => s.length < 3)) return toast('Con esa forma alguna parte queda vacía. Prueba otro número o el otro sentido.');
      mutate('PUT', 'boxes', box.id, next);
      for (const p of moved) mutate('PUT', 'places', p.id, { ...fields(p), ...center(shapes[p.part]) });
      close(); toast('Listo. Ahora toca la parte que quieres marcar.');
    } }));
}

// Pone un cuadradito donde el mapa no tiene ninguno, alineado con la casa más cercana.
let placing = null;
function place(at) {
  close(); setFollow(false);
  let near = null, best = 80, w = 8, a = 0;
  for (const { list } of houses.values()) for (const h of list || []) { const d = dist(at, { lat: (h.s + h.t) / 2, lng: (h.w + h.e) / 2 }); if (d < best) { best = d; near = h; } }
  if (near) a = angleOf(flat(near.shape[0], near.shape));
  const shape = () => unflat([at.lat, at.lng], spin([[-w / 2, -w * .6], [w / 2, -w * .6], [w / 2, w * .6], [-w / 2, w * .6]], a));
  const show = () => highlight(shape());
  const b = (textContent, f) => el('button', { className: 'btn', textContent, onclick: () => { f(); show(); } });
  showPoint(at, 19); show();
  sheet('Nuevo cuadradito', el('p', { textContent: 'Toca el mapa para moverlo.' }),
    el('div', { className: 'row' }, b('Más chico', () => w = Math.max(3, w - 1.5)), b('Más grande', () => w = Math.min(60, w + 1.5)), b('Girar', () => a += Math.PI / 12)),
    el('div', { className: 'row' }, ...looks(() => at)),
    el('button', { className: 'main wide', textContent: 'Usar este cuadradito', onclick: () => choose({ id: newId(), shape: shape(), parts: 1, turn: 0, custom: 1 }, 0) }));
  placing = p => { at = p; show(); };
}

let filters = load('filters', { red: true, yellow: true, green: true }), showTracks = load('showTracks', true);
// Si el GPS se detuvo y reapareció lejos, no se une con una línea: esa parte no se recorrió.
const segments = pts => pts.reduce((out, p, i) => { if (i && dist(at2(pts[i - 1]), at2(p)) <= 150) out.at(-1).push(p); else out.push([p]); return out; }, []);
const length = pts => segments(pts).reduce((s, g) => s + g.slice(1).reduce((a, p, i) => a + dist(at2(g[i]), at2(p)), 0), 0);

function render() {
  applyEdits();
  const known = new Map(data.boxes.map(b => [b.id, b])), byBox = new Map();
  for (const p of alive()) if (p.box) byBox.set(p.box, [...(byBox.get(p.box) || []), p]);
  map.put('mark', data.boxes.flatMap(box => partsOf(box).map((shape, i) => {
    const p = byBox.get(box.id)?.find(x => x.part === i && filters[x.status]);
    return (p || box.parts > 1 || box.custom) && poly(shape, p ? { c: STATE_COLOR[p.status], l: '#10201a', n: p.name, s: p.status } : { c: '#fffaf0', l: '#8b907c' });
  })).filter(Boolean));
  map.put('pins', alive().filter(p => filters[p.status]).map(p => spot(p, { id: p.id, s: p.status, box: known.has(p.box), o: p.status === 'green' ? 3 : p.status === 'yellow' ? 2 : 1 })));
  map.put('track', showTracks ? data.tracks.flatMap(t => segments(t.points)).filter(s => s.length > 1).map(s => path(s)) : []);
  for (const b of $('filters').children) {
    const n = alive().filter(p => p.status === b.dataset.s).length;
    b.setAttribute('aria-pressed', !!filters[b.dataset.s]); b.querySelector('b').textContent = n; b.setAttribute('aria-label', `${STATUS[b.dataset.s][0]}: ${n}`);
  }
  const due = alive().filter(p => p.remind_at && p.remind_at <= Date.now()).length + toWrite().length;
  $('badge').hidden = !due; $('badge').textContent = due;
  $('b-track').classList.toggle('rec', !!track); $('b-track').setAttribute('aria-label', track ? 'Detener recorrido' : 'Grabar recorrido');
  drawHouses(); drawShops(); drawRoute(); showSync();
}
for (const [s, [name, ic]] of Object.entries(STATUS)) $('filters').append(el('button', { 'data-s': s, title: name, className: s }, icon(ic), el('b', { textContent: 0 })));
$('filters').onclick = e => {
  const s = e.target.closest('button')?.dataset.s; if (!s) return;
  filters[s] = !filters[s]; save('filters', filters); render(); toast(`${STATUS[s][0]}: ${filters[s] ? 'se ven en el mapa' : 'ocultos'}`);
};

/* ---------- GPS ---------- */
let me = null, meMark, watchId = null, follow = false, waiting = [];
const gpsError = e => {
  if (e.code !== 1 && me && Date.now() - me.t < 3e5) return waiting.splice(0).forEach(w => w(me)); // quieto: vale la última posición
  waiting.splice(0).forEach(w => w(null));
  if (e.code === 1) { navigator.geolocation.clearWatch(watchId); watchId = null; }
  toast(e.code === 1 ? 'Activa el permiso de ubicación para esta página en tu navegador.' : 'No se encontró señal de GPS. Prueba al aire libre.');
};
function startGps() {
  if (!navigator.geolocation || !isSecureContext) { toast('El GPS necesita que la página abra con https.'); waiting.splice(0).forEach(w => w(null)); return; }
  if (watchId === null) watchId = navigator.geolocation.watchPosition(onPos, gpsError, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
}
function onPos({ coords: c }) {
  me = { lat: c.latitude, lng: c.longitude, acc: c.accuracy, t: Date.now() };
  meMark ||= new maplibregl.Marker({ element: el('div', { className: 'me' }) }).setLngLat(me).addTo(map);
  meMark.setLngLat(me);
  map.put('acc', me.acc > 12 ? [poly(unflat([me.lat, me.lng], Array.from({ length: 40 }, (_, i) => [Math.cos(i * Math.PI / 20) * me.acc, Math.sin(i * Math.PI / 20) * me.acc])))] : []);
  if (follow) go(me, Math.max(map.getZoom(), 17));
  waiting.splice(0).forEach(w => w(me));
  if (track && me.acc <= 40) {
    const p = [+me.lat.toFixed(6), +me.lng.toFixed(6)], last = track.points.at(-1);
    if (!last || dist(at2(last), me) >= 10) {
      track.points.push(p); save('track', track);
      if (track.points.length % 5 === 1) pushTrack();
    }
  }
}
// Pide la posición en el momento: estando quieto, el seguimiento puede pasar minutos sin avisar.
const position = () => me && Date.now() - me.t < 15000 ? Promise.resolve(me) : new Promise(r => {
  waiting.push(r); startGps();
  if (me) setTimeout(r, 2000, me); // sin novedades del GPS, seguimos donde estábamos
  if (watchId !== null) navigator.geolocation.getCurrentPosition(onPos, gpsError, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
});
const setFollow = on => { follow = on; $('gps').classList.toggle('on', on); };
$('gps').append(icon('locate-fixed'));
$('gps').onclick = async () => { setFollow(true); const p = await position(); if (p) go(p, Math.max(map.getZoom(), 17)); else setFollow(false); };
map.on('dragstart', () => setFollow(false));

/* ---------- recorrido ---------- */
let track = load('track', null), lock;
const keepAwake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
const pushTrack = () => mutate('PUT', 'tracks', track.id, { at: track.at, points: [...track.points] });
$('b-track').append(icon('spline'));
$('b-track').onclick = () => {
  if (track) {
    const done = track;
    if (done.points.length > 1) pushTrack();
    track = null; save('track', null); lock?.release(); lock = null; render();
    return toast(done.points.length > 1 ? `Recorrido guardado: ${meters(length(done.points))}` : 'Recorrido muy corto, no se guardó');
  }
  track = { id: newId(), at: Date.now(), points: [] }; save('track', track);
  startGps(); setFollow(true); keepAwake(); render();
  toast('Grabando por dónde pasas. Deja la pantalla encendida y la app abierta.');
};
if (track) { startGps(); keepAwake(); }

/* ---------- capas y zonas ---------- */
$('b-layers').append(icon('layers'));
$('b-layers').onclick = () => {
  if (!leave()) return; close();
  const toggle = (text, sub, on, set) => { const i = el('input', { type: 'checkbox', checked: on, onchange: () => { set(i.checked); render(); } }); return el('label', { className: 'switch' }, el('span', {}, el('strong', { textContent: text }), el('small', { textContent: sub })), i); };
  sheet('Qué se ve en el mapa',
    toggle('Modo calle', 'Más contraste para el sol y botones grandes', street1, setStreet),
    toggle('Negocios por visitar', 'Cada ícono es un rubro', pros.on, v => { pros.on = v; save('pros', pros); if (v) refreshShops(); }),
    toggle('Por dónde ya pasamos', 'Recorridos grabados con GPS', showTracks, v => { showTracks = v; save('showTracks', v); }),
    ...Object.entries(STATUS).map(([s, [name]]) => toggle(name, 'Locales marcados', filters[s], v => { filters[s] = v; save('filters', filters); })));
};
$('zone').append(icon('chevron-down'));
$('zone').onclick = () => { if (leave()) zones(); };
// Departamento, provincia, distrito y barrio. lugares.json: [[departamento, [[provincia, [[distrito, lat, lng, [[barrio, lat, lng], …]]]]]]]
let placesJob = null;
const loadPlaces = () => placesJob ||= fetch('lugares.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { placesJob = null; throw e; });
const flyTo = (name, lat, lng, z, trail) => {
  recent = [{ name, lat, lng, z, trail }, ...recent.filter(r => r.name !== name || r.trail !== trail)].slice(0, 6); save('lugares', recent);
  close(); setFollow(false); map.jumpTo({ center: [lng, lat], zoom: z }); $('zone-name').textContent = name; refreshShops();
};
async function zones(path = []) {
  close();
  const q = el('input', { type: 'search', placeholder: 'Buscar distrito, provincia o barrio', 'aria-label': 'Buscar lugar' }), out = el('div', {}, el('p', { className: 'muted', textContent: 'Cargando lugares…' }));
  sheet('¿Dónde vas a trabajar?', q, out);
  let all; try { all = await loadPlaces(); } catch { return out.replaceChildren(el('p', { textContent: 'No se pudo cargar la lista de lugares. Revisa tu conexión.' }), btn('search', 'Reintentar', { onclick: () => zones(path) })); }
  const row = (name, sub, onclick, more = true) => el('button', { className: 'item place-row', onclick }, el('span', {}, el('strong', { textContent: name }), sub && el('small', { textContent: sub })), more ? icon('chevron-right') : icon('map-pin'));
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`, top = () => { $('s-body').scrollTop = 0; };
  const go = p => { path = p; q.value = ''; show(); top(); };
  const crumbs = () => el('div', { className: 'crumbs' }, ...['Perú', ...path].flatMap((n, i, l) => [...(i ? [el('span', { textContent: '›', ariaHidden: 'true' })] : []), i === l.length - 1 ? el('b', { textContent: n }) : el('button', { textContent: n, onclick: () => go(path.slice(0, i)) })]));
  const show = () => {
    if (plain(q.value).trim()) return find();
    const [dn, pn, tn] = path, d = all.find(x => x[0] === dn), p = d?.[1].find(x => x[0] === pn), t = p?.[1].find(x => x[0] === tn);
    if (t) return out.replaceChildren(crumbs(), el('button', { className: 'main wide', onclick: () => flyTo(t[0], t[1], t[2], 14.5, `${pn}, ${dn}`) }, icon('map-pin'), `Ir a todo ${t[0]}`), el('h3', { textContent: 'Barrios y urbanizaciones' }), ...t[3].map(b => row(b[0], '', () => flyTo(b[0], b[1], b[2], 16.3, `${t[0]}, ${pn}`), false)));
    if (p) return out.replaceChildren(crumbs(), el('h3', { textContent: 'Elige el distrito' }), ...p[1].map(t => row(t[0], t[3] ? count(t[3].length, 'barrio', 'barrios') : '', () => t[3] ? go([dn, pn, t[0]]) : flyTo(t[0], t[1], t[2], 14.5, `${pn}, ${dn}`), !!t[3])));
    if (d) return out.replaceChildren(crumbs(), el('h3', { textContent: 'Elige la provincia' }), ...d[1].map(p => row(p[0], count(p[1].length, 'distrito', 'distritos'), () => go([dn, p[0]]))));
    out.replaceChildren(btn('locate-fixed', 'Cerca de mí', { className: 'btn wide', onclick: () => { close(); $('gps').click(); } }),
      ...(recent.length ? [el('h3', { textContent: 'Últimos lugares' }), el('div', { className: 'chips' }, ...recent.map(r => chip(r.name, false, () => flyTo(r.name, r.lat, r.lng, r.z, r.trail))))] : []),
      el('h3', { textContent: 'Elige el departamento' }), ...all.map(d => row(d[0], count(d[1].length, 'provincia', 'provincias'), () => d[1].length === 1 ? go([d[0], d[1][0][0]]) : go([d[0]]))));
  };
  // La búsqueda mira los cuatro niveles; primero lo que empieza igual.
  const find = () => {
    const w = plain(q.value).trim(), hits = [], from = map.getCenter(), add = (level, name, sub, act, more, lat, lng) => { const n = plain(name), at = n.indexOf(w); if (at >= 0) hits.push([(n === w ? 0 : at === 0 ? 1 : / $|\(/.test(n[at - 1] || '') ? 2 : 3) * 10 + level, name, sub, act, more, dist(from, { lat, lng })]); };
    for (const [dn, ps] of all) { add(2, dn, 'Departamento', () => go([dn]), true, ps[0][1][0][1], ps[0][1][0][2]); for (const [pn, ds] of ps) { add(1, pn, `Provincia de ${dn}`, () => go([dn, pn]), true, ds[0][1], ds[0][2]); for (const t of ds) { add(0, t[0], `Distrito de ${pn}, ${dn}`, () => flyTo(t[0], t[1], t[2], 14.5, `${pn}, ${dn}`), false, t[1], t[2]); for (const b of t[3] || []) add(3, b[0], `Barrio en ${t[0]}, ${pn}`, () => flyTo(b[0], b[1], b[2], 16.3, `${t[0]}, ${pn}`), false, b[1], b[2]); } } }
    hits.sort((a, b) => a[0] - b[0] || a[5] - b[5]); // a igual parecido, primero lo que queda cerca
    out.replaceChildren(...(hits.length ? hits.slice(0, 40).map(h => row(h[1], h[2], h[3], h[4])) : [el('p', { className: 'muted', textContent: 'No encontré ese lugar. Prueba con el distrito.' })]));
  };
  q.oninput = show; show();
}

/* ---------- prospectos: negocios de nuestros rubros que faltan visitar ---------- */
const shopsAll = new Map();
let pros = { on: true, rubro: '', web: '', sort: 'best', ...load('pros', {}) }; if (!pros.v) Object.assign(pros, { rubro: '', v: 2 }); // el equipo visita todos los rubros
// Negocios cargados alrededor, más los que agregó el equipo cerca; sin los que ya no existen.
const allShops = () => { const c = map.getCenter(); return [...[...shopsAll.values()].flat(), ...ownShops.filter(s => dist(s, c) < 12000)].filter(s => !s.gone); };
const shopBy = id => { const mine = ownShops.find(x => x.src === id); if (mine) return mine; for (const l of shopsAll.values()) { const s = l.find(x => x.src === id); if (s) return s; } return route?.stops.find(x => x.src === id); };
const webState = s => s.web ? ['web', 'Con web'] : s.social ? ['soc', 'Solo redes'] : ['none', 'Sin web conocida'];
const rubroBy = key => RUBROS.find(r => r.key === key);
// Qué tan buen prospecto es, hasta 75. Redes sin web vale más: está activo y le falta justo lo que vendemos.
const fit = s => ({ soc: 40, none: 28, web: 8 })[webState(s)[0]] + (mobile(s.phone) ? 20 : s.phone ? 8 : 0) + (rubroBy(s.rubro)?.beauty ? 15 : 0) - ({ empresa: 6, turismo: 6, otros: 12, institucion: 22 }[s.rubro] || 0);
const grade = s => { const f = fit(s); return f >= 68 ? ['hot', 'Prioridad alta'] : f >= 45 ? ['mid', 'Prioridad media'] : ['low', 'Prioridad baja']; };
// Junta los sectores de alrededor (unos 7 km). Lo ya descargado también funciona sin internet.
async function loadShops() {
  const c = xy(map.getCenter(), 14), jobs = [];
  for (let x = c[0] - 1; x <= c[0] + 1; x++) for (let y = c[1] - 1; y <= c[1] + 1; y++) {
    const k = `${x}/${y}`; if (!shopsAll.has(k)) jobs.push(fetchTile('shops', k).then(r => shopsAll.set(k, r.map(toShop))));
  }
  const bad = (await Promise.allSettled(jobs)).filter(r => r.status === 'rejected').length;
  if (bad && !offline && $('login').hidden) toast('Faltó cargar una parte de los negocios. Revisa tu conexión.');
  if (shopsAll.size > 40) for (const k of [...shopsAll.keys()].slice(0, shopsAll.size - 30)) shopsAll.delete(k);
  return jobs.length;
}
let shopTimer;
const refreshShops = () => { clearTimeout(shopTimer); shopTimer = setTimeout(() => pros.on && $('login').hidden && map.getZoom() > 12 && loadShops().then(n => n && drawShops()), 250); };
const isRubro = (s, r) => r === 'belleza' ? !!rubroBy(s.rubro)?.beauty : !r || s.rubro === r;
const base = () => { const c = map.getCenter(); return me && dist(me, c) < 15000 ? me : { lat: c.lat, lng: c.lng }; }; // si miras otra ciudad, ordena desde ahí
const seen = () => new Set(data.places.map(p => p.src).filter(Boolean));
function prospects() {
  const done = seen(), from = base();
  const rows = allShops().filter(s => isRubro(s, pros.rubro) && (!pros.web || webState(s)[0] === pros.web));
  const value = ([d, s]) => fit(s) - Math.min(d, 6000) / 100;
  return { done: rows.filter(s => done.has(s.src)).length, rows: rows.filter(s => !done.has(s.src)).map(s => [dist(from, s), s]).sort(pros.sort === 'near' ? (a, b) => a[0] - b[0] : (a, b) => value(b) - value(a)) };
}
let pending = null; // prospecto que espera que se toque su casa
function drawShops() {
  if (pending) return map.put('shops', [spot(pending, { id: '', r: pending.rubro || 'tienda', hot: true, n: pending.name, o: 0 })]);
  map.put('shops', pros.on ? prospects().rows.map(([, s]) => spot(s, { id: s.src, r: s.rubro, hot: grade(s)[0] === 'hot', n: s.name, o: -fit(s) })) : []);
}
const shopRow = (s, d, extra) => el('button', { className: 'item', onclick: () => openShop(s) }, el('i', { className: `rub ${grade(s)[0]}` }, icon(rubroBy(s.rubro)?.icon || 'store')),
  el('span', {}, el('strong', { textContent: s.name }), el('small', { textContent: extra || [s.tipo, demoOf(s) && 'Demo lista', webState(s)[1], mobile(s.phone) ? 'con celular' : s.phone ? 'con teléfono' : '', s.address].filter(Boolean).join(' · ') })), el('small', { textContent: meters(d) }));
const rubroSelect = (value, id) => { const opt = (value, textContent) => el('option', { value, textContent }); const r = el('select', { id, 'aria-label': 'Rubro' }, opt('', 'Todos los rubros'), opt('belleza', 'Belleza y mascotas'), ...RUBROS.map(x => opt(x.key, x.name))); r.value = value; return r; };
$('b-pros').onclick = async () => {
  if (!tab('b-pros')) return;
  pros.on = true; save('pros', pros);
  const r = rubroSelect(pros.rubro, 'pros-rubro');
  const w = el('select', { id: 'pros-web', 'aria-label': 'Web' }, ...[['', 'Con o sin web'], ['soc', 'Solo redes'], ['none', 'Sin web conocida'], ['web', 'Con web']].map(([value, textContent]) => el('option', { value, textContent })));
  w.value = pros.web;
  const q = el('input', { type: 'search', placeholder: 'Buscar por nombre o por lo que hace', 'aria-label': 'Buscar negocio' }); q.oninput = () => list();
  const out = el('div', {}, el('p', { className: 'muted', textContent: 'Buscando negocios de esta zona…' }));
  const list = () => {
    const all = prospects(), done = all.done, words = plain(q.value).split(/\s+/).filter(Boolean), rows = words.length ? all.rows.filter(([, s]) => { const t = plain(`${s.name} ${s.tipo} ${s.hace} ${s.address}`); return words.every(x => t.includes(x)); }) : all.rows;
    out.replaceChildren(el('p', { className: 'count' }, el('strong', { textContent: rows.length.toLocaleString('es-PE') }), ` por visitar${done ? `, ${done} ya visitados` : ''}`),
      ...rows.slice(0, 60).map(([d, s]) => shopRow(s, d)),
      ...(rows.length > 60 ? [el('p', { className: 'muted', textContent: `Aquí van los 60 primeros. En el mapa están todos.` })] : rows.length ? [] : [el('p', { className: 'muted', textContent: 'No hay negocios así en esta zona. Prueba otro rubro o cambia de distrito.' })]),
      btn('plus', 'Agregar un negocio que falta', { className: 'btn wide', onclick: () => leave() && addShop(rows.length ? '' : q.value.trim()) }));
    drawShops();
  };
  r.onchange = w.onchange = () => { pros.rubro = r.value; pros.web = w.value; save('pros', pros); list(); };
  sheet('Por visitar', el('button', { className: 'btn wide place', onclick: () => leave() && zones() }, icon('map-pin'), el('span', { textContent: $('zone-name').textContent }), icon('chevron-down')), q, el('div', { className: 'two' }, r, w), choice('Ordenar', [['best', 'Mejores primero'], ['near', 'Más cerca']], pros.sort, v => { pros.sort = v; save('pros', pros); list(); }), out);
  await loadShops(); if (out.isConnected) list();
};

// Mensaje según el kit de venta: problema y demo, sin precios ni promesas de más clientes.
function pitch(p, missing = [], link = demoOf(p) && demoLink(demoOf(p))) {
  const r = rubroBy(p.rubro), own = demoOf(p);
  return [`Hola${p.contact ? ` ${p.contact}` : ''}, soy ${data.user} de ELEKA.`,
    missing.length ? `Revisé la web de ${p.name} y vi algunos puntos por mejorar:\n${missing.map(x => `• ${x}`).join('\n')}` : '',
    r?.beauty ? `Tenemos un sistema para negocios como ${p.name}: web propia, reservas en línea a cualquier hora y la agenda de todo el equipo en el celular.` : r ? `Le puede servir ${r.offer}.` : 'Hacemos páginas web y sistemas para negocios.',
    own ? `Le preparé una demostración con ${own.logo ? 'su logo' : 'el nombre de su negocio'}: ${link}` : `Puede ver una demo aquí: ${r?.demo || 'https://service.eleka.me/sistemas/'}`, own ? '¿Se la puedo explicar en 5 minutos?' : '¿Le puedo mostrar cómo quedaría para su negocio?'].filter(Boolean).join('\n\n');
}
// Solo celulares de Perú: 9 dígitos que empiezan en 9, con o sin 51.
const mobile = t => { const n = (t || '').replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, ''); return /^9\d{8}$/.test(n) ? `51${n}` : ''; };
const whatsapp = (p, text, label) => mobile(p.phone) && btn('whatsapp', label, { href: `https://wa.me/${mobile(p.phone)}?text=${encodeURIComponent(text)}` });
function offerBox(p) {
  const r = rubroBy(p.rubro), own = demoOf(p);
  return el('div', { className: 'offer' }, el('h3', { textContent: 'Qué ofrecer' }), el('p', { textContent: r?.offer || 'Sistemas y páginas web de ELEKA' }),
    own ? demoCard(p, own) : r?.beauty && el('button', { className: 'main wide', onclick: () => leave() && demoSheet(p) }, icon('presentation'), 'Preparar su demo'),
    el('div', { className: 'row' }, btn('play', r?.beauty ? 'Demo general' : 'Abrir demo', { href: r?.demo || 'https://service.eleka.me/sistemas/' })), scriptBox(p));
}
// Redes y contacto del negocio. Lo que se conoce se abre directo; lo que falta se busca con su nombre y su zona.
function contactBox(p, part = 'all') {
  const shop = p.src && p.src !== p.id ? shopBy(p.src) : null, [city, zone] = cityOf(p), where = [...new Set([zone, city === 'Otra zona' ? '' : city])].filter(Boolean).join(' ');
  const urls = [p.social, p.web, p.website, shop?.social, shop?.web, ...(shop?.more?.l || []), ...(p.more?.l || []), ...(p.scan?.social || []), ...(webNotes[p.web]?.social || [])].map(u => u && toLink(u)).filter(Boolean), known = host => urls.find(u => new RegExp(`(^|\\.)${host}\\.com$`).test(new URL(u).hostname));
  const name = `${p.name} ${where}`, google = host => `https://www.google.com/search?q=${encodeURIComponent(`${name} site:${host}.com`)}`, phone = p.phone || shop?.phone || urls.map(u => /wa\.me\/(\d+)/.exec(u)?.[1]).find(Boolean) || '', email = p.email || shop?.email || '', own = p.created_by, text = pitch({ ...p, rubro: p.rubro });
  const tile = (ic, label, href, small, props = {}) => el(href ? 'a' : 'button', { className: `tile${small ? '' : ' on'}`, ...(href ? { href, ...(/^https/.test(href) && { target: '_blank', rel: 'noopener' }) } : { type: 'button' }), ...props }, icon(ic), el('span', { textContent: label }), small && el('small', { textContent: small }));
  const net = (ic, label, search) => { const u = known(ic); return tile(ic, label, u || search, u ? '' : 'Buscar'); };
  const need = (ic, label, what, input) => tile(ic, label, '', own ? 'Agregar' : 'No tiene', { onclick: () => {
    if (!own) return toast(`No tiene ${what} público. Búscalo en sus redes o en Google.`);
    if (!leave()) return; form(current(p)); const i = $('s-body').querySelector(`input[type=${input}]`); i.closest('details').open = true; i.scrollIntoView({ block: 'center' }); i.focus();
  } });
  const box = el('div', { className: 'contact' },
    el('h3', { textContent: 'Infórmate antes de entrar' }), el('div', { className: 'tiles' }, net('facebook', 'Facebook', google('facebook')), net('instagram', 'Instagram', google('instagram')), net('tiktok', 'TikTok', `https://www.tiktok.com/search?q=${encodeURIComponent(name)}`),
      tile('google', 'Opiniones', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.address || shop?.address, where].filter(Boolean).join(', '))}`)),
    ...(part === 'all' ? [el('h3', { textContent: 'Escríbele' }), el('div', { className: 'tiles' },
      mobile(phone) ? tile('whatsapp', 'WhatsApp', `https://wa.me/${mobile(phone)}?text=${encodeURIComponent(text)}`) : need('whatsapp', 'WhatsApp', 'celular', 'tel'),
      phone ? tile('phone', 'Llamar', `tel:${phone.replace(/[^\d+]/g, '')}`) : need('phone', 'Llamar', 'teléfono', 'tel'),
      email ? tile('mail', 'Correo', `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent(`Una demostración para ${p.name}`)}&body=${encodeURIComponent(text)}`) : need('mail', 'Correo', 'correo', 'email'),
      tile('copy', 'Copiar mensaje', '', '', { onclick: () => navigator.clipboard.writeText(text).then(() => toast('Mensaje copiado. Pégalo en su Instagram, Facebook o TikTok.'), () => toast('No se pudo copiar')) }))] : []));
  // Con la demo ya preparada, el enlace del mensaje lleva su logo.
  const d = demoOf(p); if (LOCAL && d?.logo && !links.has(linkKey(d))) prepareLink(d).then(() => links.has(linkKey(d)) && box.isConnected && box.replaceWith(contactBox(p, part)), () => {});
  return box;
}
function openShop(s) {
  close(); setFollow(false); showPoint(s, 17);
  const [k, label] = webState(s), check = !LOCAL && s.web && webCheck(s), facts = el('div', {}, factsBox(s)), about = el('div', {}, aboutBox(s)), [g, gl] = grade(s), r = route?.stops.some(x => x.src === s.src);
  sheet(s.name, el('p', { className: 'pills' }, el('span', { className: `pill ${g}`, textContent: gl }), el('span', { className: `pill ${k}`, textContent: label }), el('span', { className: 'pill', textContent: rubroBy(s.rubro)?.name || 'Otro' })),
    s.gone && el('div', { className: 'back late' }, el('span', { textContent: `${editOf(s.src)?.author || 'El equipo'} avisó que ya no existe` }), el('button', { className: 'btn', textContent: 'Sí existe', onclick: () => setGone(s, false) })), about,
    !s.gone && el('button', { className: 'main wide', onclick: () => { setPending(s); close(); go(s, 18.6); } }, icon('map-pin'), 'Marcar su casa'),
    el('div', { className: 'row' }, btn('navigation', 'Cómo llegar', { href: directions(s) }), ...looks(() => s),
      route && !r && !seen().has(s.src) && btn('route', 'Sumar a mi ruta', { onclick: () => { route.stops.push(s); setRoute(route); toast('Agregado al final de tu ruta'); openShop(s); } }),
      !s.gone && btn('circle-slash', 'Ya no existe', { onclick: () => setGone(s, true) })),
    editOf(s.src) && photoBox(s.src, s.name), contactBox(s), !s.gone && sellBox(s), facts, offerBox(s), check, iaBox(s),
    el('p', { className: 'muted', textContent: s.own ? 'Este negocio lo agregó el equipo.' : 'Datos públicos: pueden estar desactualizados y el punto puede estar corrido unos metros.' }));
  if (check) check.addEventListener('leida', () => { facts.replaceChildren(factsBox(s)); about.replaceChildren(aboutBox(s)); });
}
// "Ya no existe" lo quita del mapa y de las listas de todos. Se puede deshacer.
const tidy = (s, k) => /^(web|social)$/.test(k) ? toLink(s[k] || '') || '' : (s[k] || '').slice(0, { name: 120, tipo: 80, hace: 200, phone: 40, address: 160 }[k]); // los datos públicos pueden venir más largos o con enlaces rotos
const editBody = s => ({ ...Object.fromEntries(EDITABLE.map(k => [k, tidy(s, k)])), lat: s.lat, lng: s.lng, gone: s.gone ? 1 : 0, own: s.own ? 1 : 0, author: data.user, at: Date.now() });
function setGone(s, gone) {
  const same = !gone && !s.own && !editOf(s.src)?.photo && s.raw && EDITABLE.every(k => tidy(s.raw, k) === tidy(s, k)); // sin nada más corregido, vuelve a los datos públicos
  if (same) mutate('DELETE', 'edits', s.src); else mutate('PUT', 'edits', s.src, { ...editBody(s), gone: gone ? 1 : 0 });
  if (!gone) { openShop(shopBy(s.src) || { ...s, gone: false }); return toast('Volvió al mapa'); }
  close(); toast(`${s.name.slice(0, 40)} ya no sale en el mapa`, 'Deshacer', () => setGone(shopBy(s.src) || correct({ ...s }), false));
}
const setPending = s => { pending = s; $('pending').hidden = !s; $('pending').replaceChildren(...(s ? [el('span', { textContent: `Toca la casa de ${s.name.slice(0, 40)}` }), icon('x')] : [])); drawShops(); showSync(); };
$('pending').setAttribute('title', 'Cancelar'); $('pending').onclick = () => setPending(null);

/* ---------- hoy: ruta y pendientes ---------- */
let route = load('route', null);
const setRoute = r => { route = r; save('route', r); drawRoute(); };
const stopState = () => { const done = seen(); return route.stops.map(s => ({ s, done: done.has(s.src), skip: s.gone || route.skip.includes(s.src) })); };
const nextStop = () => route && stopState().find(x => !x.done && !x.skip)?.s;
function drawRoute() {
  if (!route) { map.put('route', []); return map.put('stops', []); }
  const st = stopState(), n = nextStop();
  map.put('route', [path([[route.from.lat, route.from.lng], ...route.stops.map(s => [s.lat, s.lng])])]);
  map.put('stops', st.map((x, i) => spot(x.s, { id: x.s.src, t: x.done ? '✓' : String(i + 1), next: x.s === n, done: x.done || x.skip })));
}
const walk = (from, stops) => stops.reduce(([sum, p], s) => [sum + dist(p, s), s], [0, from])[0];
// Elige buenos prospectos que queden juntos y los ordena para dar menos vueltas.
function plan(from, n, moto, rubro) {
  const reach = moto ? 7000 : 1500, per = moto ? 45 : 9, done = seen();
  const pool = allShops().filter(s => isRubro(s, rubro) && !done.has(s.src)).map(s => ({ s, d: dist(from, s), f: fit(s) })).filter(x => x.d < reach);
  let stops = [], at = from;
  while (stops.length < n && pool.length) {
    let bi = 0, bv = -Infinity;
    pool.forEach((x, i) => { const v = x.f - dist(at, x.s) / per - x.d / per / 4; if (v > bv) { bv = v; bi = i; } });
    at = pool[bi].s; stops.push(at); pool.splice(bi, 1);
  }
  // Si dar vuelta un tramo acorta el camino, se da vuelta.
  for (let better = true, k = 0; better && k < 40; k++) {
    better = false;
    for (let i = 0; i < stops.length - 1; i++) for (let j = i + 1; j < stops.length; j++) {
      const t = [...stops.slice(0, i), ...stops.slice(i, j + 1).reverse(), ...stops.slice(j + 1)];
      if (walk(from, t) < walk(from, stops) - 1) { stops = t; better = true; }
    }
  }
  return stops;
}
const fitRoute = () => { setFollow(false); const b = new maplibregl.LngLatBounds(); for (const p of [route.from, ...route.stops]) b.extend([p.lng, p.lat]); map.fitBounds(b, { padding: { top: 110, left: 40, right: 70, bottom: innerWidth < 760 ? innerHeight * .5 : 60 }, maxZoom: 16.5, duration: 600 }); };
function planner() {
  const o = { n: 10, moto: false, rubro: '', ...load('plan', {}) }; if (!o.v) Object.assign(o, { rubro: '', v: 2 });
  const sel = rubroSelect(o.rubro, 'plan-rubro'), where = me && dist(me, map.getCenter()) < 15000 ? 'Sale desde donde estás.' : `Sale desde el centro del mapa: ${$('zone-name').textContent}.`;
  const b = el('button', { className: 'main wide', onclick: async () => {
    b.disabled = true; b.lastChild.textContent = 'Buscando los mejores…'; o.rubro = sel.value; save('plan', o);
    await loadShops(); const from = base(), stops = plan(from, o.n, o.moto, o.rubro);
    b.disabled = false; b.lastChild.textContent = 'Armar mi ruta';
    if (!stops.length) return toast('No hay negocios de ese rubro cerca. Cambia de rubro o de zona.');
    setRoute({ from: { lat: from.lat, lng: from.lng }, stops, skip: [], moto: o.moto, at: Date.now() });
    if (b.isConnected) { today(); fitRoute(); }
  } }, icon('route'), 'Armar mi ruta');
  return el('section', {}, el('h3', { textContent: 'Arma tu ruta' }), el('p', { className: 'muted', textContent: `Elige los mejores prospectos que quedan juntos. ${where}` }),
    el('div', { className: 'f' }, el('span', { textContent: '¿Cómo vas?' }), choice('Cómo vas', [[false, 'A pie'], [true, 'En moto']], o.moto, v => { o.moto = v; })),
    el('div', { className: 'f' }, el('span', { textContent: 'Visitas' }), choice('Visitas', [[6, '6'], [10, '10'], [15, '15'], [20, '20']], o.n, v => { o.n = v; })), sel, b);
}
function routeBox() {
  const st = stopState(), n = nextStop(), done = st.filter(x => x.done).length, from = me || route.from;
  return el('section', {}, el('div', { className: 'head' }, el('h3', { textContent: `Tu ruta: ${done} de ${st.length} visitas` }), el('small', { className: 'muted', textContent: `${meters(walk(route.from, route.stops))} en línea recta` })),
    el('div', { className: 'steps', 'aria-hidden': 'true' }, ...st.map(x => el('i', { className: x.done ? 'done' : x.skip ? 'skip' : x.s === n ? 'now' : '' }))),
    n ? el('div', { className: 'next' }, el('button', { className: 'who', onclick: () => openShop(n) }, el('i', { className: `rub ${grade(n)[0]}` }, icon(rubroBy(n.rubro)?.icon || 'store')), el('span', {}, el('strong', { textContent: n.name }), el('small', { textContent: [n.address, `a ${meters(dist(from, n))}`].filter(Boolean).join(' · ') }))),
      el('div', { className: 'row' }, btn('navigation', 'Cómo llegar', { href: directions(n) }), btn('skip-forward', 'Saltar', { onclick: () => { route.skip.push(n.src); setRoute(route); today(); } })),
      contactBox(n, 'info'),
      demoOf(n) ? demoCard(n, demoOf(n)) : canDemo(n) && btn('presentation', 'Preparar su demo antes de llegar', { className: 'btn wide', onclick: () => demoSheet(n) }), scriptBox(n),
      el('button', { className: 'main wide', onclick: () => { setPending(n); close(); go(n, 18.6); } }, icon('map-pin'), 'Ya llegué, marcar su casa')) : el('p', { textContent: 'Terminaste tu ruta. ¡Buen trabajo!' }), routeDemos(),
    el('details', {}, el('summary', { textContent: 'Ver todas las paradas' }), ...st.map(({ s, done, skip }, i) => shopRow(s, dist(from, s), `${i + 1}. ${done ? 'Visitado' : skip ? 'Saltado' : 'Pendiente'}${demoOf(s) ? ' · Demo lista' : ''}${s.address ? ` · ${s.address}` : ''}`))),
    btn('x', n ? 'Terminar ruta' : 'Armar otra ruta', { className: 'btn wide', onclick: () => { if (n && !confirm('¿Terminar esta ruta? Las visitas guardadas no se borran.')) return; setRoute(null); today(); } }));
}
function today() {
  close(); active('b-hoy');
  const rows = alive().filter(p => p.remind_at).sort((a, b) => a.remind_at - b.remind_at), end = new Date().setHours(23, 59, 59, 999);
  const due = rows.filter(p => p.remind_at <= end), later = rows.filter(p => p.remind_at > end), on = 'Notification' in window && Notification.permission === 'granted';
  const list = l => l.map(p => item(p, fmt(p.remind_at), p.remind_at <= Date.now()));
  const write = toWrite(), hot = data.demos.filter(d => d.author === data.user && d.seen_at > Date.now() - 2 * 864e5).sort((a, b) => b.seen_at - a.seen_at);
  sheet('Hoy', goalBox(), hot.length ? el('section', {}, el('h3', { textContent: 'Vieron su demo' }), ...hot.slice(0, 6).map(d => { const b = el('button', { className: 'who demo-card', onclick: () => openDemoOf(d) }, logoView(d), el('span', {}, el('strong', { textContent: d.name }), el('small', { textContent: `${d.views === 1 ? '1 vez' : `${d.views} veces`}, la última ${fmt(d.seen_at)}` })), icon('chevron-right')); paintDemo(b, d); return b; })) : null,
    write.length ? el('section', {}, el('h3', { textContent: 'Toca escribirles' }), ...write.slice(0, 15).map(([p, n]) => el('div', { className: 'write' }, item(p, `Mensaje ${n.step} de ${SEGUIR.length}`), writeBtn(p, n.step, today, true)))) : null,
    toDeliver().length ? el('section', {}, el('h3', { textContent: 'Por entregar' }), ...toDeliver().slice(0, 5).map(saleRow)) : null,
    due.length ? el('section', {}, el('h3', { textContent: 'Toca volver' }), ...list(due)) : null, route ? routeBox() : planner(),
    later.length ? el('section', {}, el('h3', { textContent: 'Próximas vueltas' }), ...list(later)) : null,
    !LOCAL && !on && btn('bell', 'Avisarme cuando toque volver', { className: 'btn wide', onclick: enablePush }));
}
$('b-hoy').onclick = () => { if (tab('b-hoy')) { today(); if (route) fitRoute(); } };

// Abre el negocio de una demo: el local visitado, el prospecto o la demo sola.
function openDemoOf(d) { const p = data.places.find(x => x.id === d.place_id || (d.src && x.src === d.src)), s = !p && d.src && shopBy(d.src); if (p) openPlace(p.id); else if (s) openShop(s); else demoReady({ name: d.name, rubro: d.rubro, src: d.src, lat: map.getCenter().lat, lng: map.getCenter().lng }, d.id); }
// Avance del día contra la meta, y el botón para verse bien en la calle.
let goal = load('meta', 10), street1 = load('calle', false);
const setStreet = on => { street1 = on; save('calle', on); document.body.classList.toggle('calle', on); map.contrast(on); };
const todayVisits = () => { const from = new Date().setHours(0, 0, 0, 0); return new Set([...data.moves, ...data.notes.filter(n => !esSeguimiento(n.text))].filter(x => x.at >= from && x.author === data.user && !x.place_id.startsWith('ejemplo-')).map(x => x.place_id)).size; };
function goalBox() {
  const n = todayVisits(), sun = el('button', { className: 'btn sun', onclick: () => { setStreet(!street1); sun.setAttribute('aria-pressed', street1); toast(street1 ? 'Modo calle: más contraste y botones grandes' : 'Modo normal'); } }, icon('sun'), 'Modo calle'); sun.setAttribute('aria-pressed', street1);
  const edit = el('div', { hidden: true }, choice('Meta del día', [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], goal, v => { goal = v; save('meta', v); today(); }));
  return el('section', { className: 'goal' }, el('div', { className: 'head' }, el('button', { className: 'plain', onclick: () => { edit.hidden = !edit.hidden; } }, el('strong', { textContent: `${n} de ${goal}` }), el('small', { textContent: n >= goal ? 'visitas. ¡Meta cumplida!' : 'visitas hoy. Cambiar meta' })), sun),
    el('div', { className: 'bar2', role: 'img', 'aria-label': `${n} de ${goal} visitas` }, el('i', { style: `width:${Math.min(100, n / goal * 100)}%` })), edit);
}

/* ---------- panel ---------- */
const active = id => { for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.id === id); };
// Tocar de nuevo la pestaña abierta la cierra. Devuelve si hay que abrirla.
function tab(id) { const same = $(id).hasAttribute('aria-current') && !$('sheet').hidden; if (!leave()) return false; close(); if (!same) active(id); return !same; }
function sheet(title, ...kids) {
  if ($('toast').querySelector('button')) $('toast').hidden = true; // al abrir otra pantalla, el aviso con botón ya cumplió
  $('s-title').textContent = title; $('s-body').replaceChildren(...kids.filter(Boolean)); $('sheet').hidden = false; $('sheet').classList.remove('full'); $('sheet').style.transform = ''; $('s-body').scrollTop = 0; showSync();
}
const close = () => { $('sheet').hidden = true; $('sheet').style.transform = ''; $('s-body').replaceChildren(); map.put('chosen', []); placing = null; dirty = false; active(); showSync(); };
$('s-body').addEventListener('input', e => { if (e.target.type !== 'search' && e.target.closest('form')) dirty = true; });
$('s-close').append(icon('x')); $('s-close').onclick = () => leave() && close();
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden && leave()) close(); });
// El panel se arrastra desde arriba: mientras hay dedo lo sigue 1 a 1; al soltar decide por distancia o por impulso.
{
  const top = document.querySelector('.top'), box = $('sheet'); let y0 = null, dy = 0, base = 0, last = [0, 0], speed = 0;
  const shift = () => new DOMMatrix(getComputedStyle(box).transform).m42;
  const move = y => { box.style.transform = `translateY(${y}px)`; };
  // Cambia de tamaño sin saltos: parte de donde está y se desliza hasta su nuevo lugar.
  const resize = full => {
    const from = box.getBoundingClientRect().top; box.classList.add('drag'); box.style.transform = ''; box.classList.toggle('full', full);
    move(from - box.getBoundingClientRect().top); box.offsetWidth; box.classList.remove('drag'); box.style.transform = '';
  };
  top.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || innerWidth >= 760) return;
    base = shift(); y0 = e.clientY; dy = speed = 0; last = [e.clientY, e.timeStamp]; box.classList.add('drag'); move(base); top.setPointerCapture(e.pointerId);
  });
  top.addEventListener('pointermove', e => {
    if (y0 === null) return; dy = e.clientY - y0;
    if (e.timeStamp > last[1]) speed = (e.clientY - last[0]) / (e.timeStamp - last[1]);
    last = [e.clientY, e.timeStamp]; const y = base + dy, full = box.classList.contains('full'); move(y < 0 ? y * (full ? .15 : .6) : y);
  });
  const end = e => {
    if (y0 === null) return; y0 = null; box.classList.remove('drag');
    const full = box.classList.contains('full'), tap = Math.abs(dy) < 4 && e.type === 'pointerup', flick = Math.abs(speed) > .35 && e.timeStamp - last[1] < 80 ? Math.sign(speed) : 0, h = box.offsetHeight;
    if (tap) return resize(!full);
    if (dy < 0 && (flick < 0 || dy < -50)) return full ? move(0) : resize(true);
    if (dy > 0 && (flick > 0 || dy > h * .35)) {
      if (full && dy < h * .6) return resize(false);
      if (leave()) { move(h + 40); return setTimeout(() => y0 === null && box.style.transform.includes(String(h + 40)) && close(), 240); }
    }
    box.style.transform = '';
  };
  top.addEventListener('pointerup', end); top.addEventListener('pointercancel', end);
}

// Color de la visita y, si dijo que no, el motivo.
const colors = (value, reason, onPick) => {
  const box = el('div', { className: 'colors', role: 'group', 'aria-label': 'Resultado' }), why = el('div', { className: 'why' });
  let s = value, r = reason || '';
  const paint = () => {
    for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.s === s);
    why.replaceChildren(...(s === 'red' ? [el('p', { textContent: '¿Por qué no?' }), choice('Motivo', REASONS.map(x => [x, x]), r, v => { r = v; onPick(s, r); })] : []));
  };
  for (const [k, [name, ic]] of Object.entries(STATUS)) box.append(el('button', { type: 'button', 'data-s': k, className: k, onclick: () => { s = k; if (k !== 'red') r = ''; paint(); onPick(s, r); } }, icon(ic), name));
  paint(); return el('div', {}, box, why);
};

/* ---------- demo con el logo del negocio ---------- */
const demoOf = p => data.demos.find(d => (p.src && d.src === p.src) || (p.id && d.place_id === p.id));
// La dirección propia solo se reparte cuando el servidor ya la confirmó, para no mandar la de otro negocio. /d/ID siempre funciona.
const slugOf = d => d.slug || VENTA.libre(d.name, s => data.demos.some(x => x !== d && x.id !== d.id && x.slug === s)), ownAddress = d => `${slugOf(d)}.${data.demoDomain || VENTA.DOMINIO}`;
const demoHere = d => new URL(LOCAL ? `demo.html#${demoPack(d)}` : `d/${d.id}`, document.baseURI).href;
const demoUrl = d => !LOCAL && data.demoDomain && d.slug && !outbox.some(o => o.id === d.id) ? `https://${ownAddress(d)}` : demoHere(d);
const logoBlob = async d => d.logo ? (await (await store('demos'))?.match(`api/demo/${d.id}/logo`))?.blob() : null;
// Sin servidor el logo viaja dentro del enlace y del QR, reducido hasta que quepa.
const links = new Map(), linkKey = d => [d.id, d.logo, d.name, d.color, d.accent, d.rubro, JSON.stringify(d.extra || {})].join(), demoLink = d => links.get(linkKey(d))?.send || demoUrl(d);
async function prepareLink(d) {
  if (!LOCAL || !d.logo || links.has(linkKey(d))) return;
  const b = await logoBlob(d); if (!b) return; const img = await createImageBitmap(b);
  const draw = size => { const c = el('canvas', { width: size, height: size }), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, size, size); return [c, g]; };
  // El logo se ve en un círculo: las esquinas quedan lisas para no gastar espacio en lo que no se ve.
  const small = (size, q) => {
    const [c, g] = draw(size), im = g.getImageData(0, 0, size, size), px = im.data, h = (size - 1) / 2, sum = [0, 0, 0], out = []; let n = 0;
    for (let i = 0; i < px.length; i += 4) { const far = Math.hypot(i / 4 % size - h, (i / 4 / size | 0) - h); if (far > h + .7) out.push(i); else if (far > h - 2) { n++; for (let k = 0; k < 3; k++) sum[k] += px[i + k]; } }
    for (const i of out) for (let k = 0; k < 3; k++) px[i + k] = sum[k] / n;
    g.putImageData(im, 0, 0); return demoCore(c.toDataURL('image/webp', q));
  };
  const link = hash => new URL(`demo.html#${hash}`, document.baseURI).href, base = demoDigits(d).length / 2.41;
  const best = (max, sizes) => { for (const [s, q] of sizes) { const x = small(s, q); if (x && x.length <= max) return x; } return null; };
  const mail = best(750, [[128, .3], [112, .3], [96, .3], [96, .15], [80, .1], [64, .05], [48, .02]]), code = best(620 - base, [[80, .2], [80, .12], [72, .08], [64, .08], [64, .04], [56, .04], [48, .04], [48, .01], [40, .01]]);
  links.set(linkKey(d), { send: link(demoPack(d, mail && demoWebp(mail))), qr: code && [link('n'), demoDigits(d, code)], open: link(demoPack(d, draw(200)[0].toDataURL('image/webp', .85))) }); // en este celular se abre con el logo nítido
}
const logoView = d => {
  const box = el('span', { className: 'logo' }, demoInitials(d.name));
  if (d.logo) logoBlob(d).then(b => { const i = el('img', { alt: '', src: b ? URL.createObjectURL(b) : `api/demo/${d.id}/logo?v=${d.logo}` }); i.onload = () => box.replaceChildren(i); });
  return box;
};
const paintDemo = (box, d) => { for (const [k, v] of Object.entries(demoTema(d))) if (typeof v === 'string') box.style.setProperty(`--d-${k}`, v); };
// Resumen de una demo ya preparada, en la ficha y en la ruta.
function demoCard(p, d) {
  const b = el('button', { className: 'who demo-card', onclick: () => leave() && demoReady(p, d.id) }, logoView(d), el('span', {}, el('strong', { textContent: 'Su demo está lista' }), el('small', { textContent: d.views ? `La abrieron ${d.views} ${d.views === 1 ? 'vez' : 'veces'}, la última ${fmt(d.seen_at)}` : 'Ábrela cuando entres al local' })), icon('chevron-right'));
  paintDemo(b, d); return b;
}
// Recorte redondo del logo: se arrastra con un dedo y se agranda con dos o con la barra.
function cropper(img, onChange) {
  const N = 288, c = el('canvas', { width: N, height: N, className: 'crop' }), g = c.getContext('2d', { willReadFrequently: true }), w = img.width, h = img.height;
  const probe = el('canvas', { width: 40, height: 40 }).getContext('2d'); probe.drawImage(img, 0, 0, 40, 40);
  let clear = 0, sum = 0, n = 0; const px = probe.getImageData(0, 0, 40, 40).data;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 60) clear++; else { sum += px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; n++; }
  const paper = clear > 60 && n && sum / n > 190 ? '#1c1c1c' : '#ffffff'; // un logo blanco sin fondo necesita fondo oscuro
  const whole = N / Math.max(w, h), cover = N / Math.min(w, h), wide = w / h > 1.25 || clear > 60, min = whole * .7, max = cover * 6;
  let k = wide ? whole * .86 : cover, x = (N - w * k) / 2, y = h / w > 1.4 ? 0 : (N - h * k) / 2;
  const range = el('input', { type: 'range', min: 0, max: 100, step: 1, 'aria-label': 'Tamaño del logo', className: 'zoom' }); range.value = Math.log(k / min) / Math.log(max / min) * 100;
  let timer; const draw = () => { g.fillStyle = paper; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, w * k, h * k); clearTimeout(timer); timer = setTimeout(() => onChange(c), 120); };
  const zoomTo = (v, cx = N / 2, cy = N / 2) => { v = Math.min(max, Math.max(min, v)); x = cx - (cx - x) * v / k; y = cy - (cy - y) * v / k; k = v; draw(); };
  range.oninput = () => zoomTo(min * (max / min) ** (range.value / 100));
  const fingers = new Map(), at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * N / r.width, (e.clientY - r.top) * N / r.height]; };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); };
  c.onpointermove = e => {
    if (!fingers.has(e.pointerId)) return; const old = [...fingers.values()], now = at(e), was = fingers.get(e.pointerId); fingers.set(e.pointerId, now);
    if (old.length === 1) { x += now[0] - was[0]; y += now[1] - was[1]; return draw(); }
    const [a, b] = [...fingers.values()], gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; zoomTo(k * gap(a, b) / gap(old[0], old[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); range.value = Math.log(k / min) / Math.log(max / min) * 100;
  };
  c.onpointerup = c.onpointercancel = e => fingers.delete(e.pointerId);
  draw();
  return { view: el('div', { className: 'cropper' }, c, el('label', {}, 'Tamaño', range)), blob: () => new Promise((ok, no) => { const o = el('canvas', { width: 256, height: 256 }); o.getContext('2d').drawImage(c, 0, 0, 256, 256); o.toBlob(b => b ? ok(b) : no(new Error('logo')), 'image/webp', .86); }) };
}
// Colores que más se repiten en el logo; los vivos valen más que los grises.
function colorsOf(canvas) {
  const o = el('canvas', { width: 48, height: 48 }), g = o.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, 48, 48);
  const px = g.getImageData(0, 0, 48, 48).data, bins = new Map();
  for (let i = 0; i < px.length; i += 4) {
    const n = i / 4; if (Math.hypot(n % 48 - 23.5, (n / 48 | 0) - 23.5) > 23) continue;
    const c = [px[i], px[i + 1], px[i + 2]], hi = Math.max(...c), lo = Math.min(...c), key = c.map(v => v >> 5).join(); if (lo > 232) continue;
    const b = bins.get(key) || { n: 0, w: 0, c: [0, 0, 0] }; b.n++; b.w += .35 + 2.2 * (hi - lo) / 255; b.c = b.c.map((v, j) => v + c[j]); bins.set(key, b);
  }
  const out = [];
  for (const b of [...bins.values()].filter(b => b.n > 18).sort((p, q) => q.w - p.w)) { const c = b.c.map(v => Math.round(v / b.n)); if (out.every(o => Math.hypot(...o.map((v, j) => v - c[j])) > 70)) out.push(c); if (out.length === 4) break; }
  return out.map(c => `#${c.map(v => v.toString(16).padStart(2, '0')).join('')}`);
}
async function saveDemo(d, blob) {
  if (LOCAL && !d.slug) d.slug = slugOf(d);
  const cache = await store('demos'), { id, ...body } = d; if (blob) body.logo = d.logo = Date.now();
  await cache?.put(`api/demo/${id}`, new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } }));
  if (blob) { await cache?.put(`api/demo/${id}/logo`, new Response(blob, { headers: { 'Content-Type': blob.type } })); await stash(id, blob); }
  if (!d.logo) await cache?.delete(`api/demo/${id}/logo`);
  mutate('PUT', 'demos', id, body); if (blob) sendImage(id, `api/logos/${id}`); // seguidos, para que lleguen juntos
}
// Prepara la demo de un negocio sin preguntar nada: su nombre y, si su web muestra un logo, el logo y sus colores.
async function quickDemo(s) {
  const d = { id: newId().slice(0, 12), src: s.src || null, place_id: s.created_by ? s.id : null, name: s.name.slice(0, 80), rubro: s.rubro, color: '', accent: '', logo: null }; let blob = null;
  if (!LOCAL && s.web) try {
    const { logos } = await readWeb(s.web);
    if (logos[0]) { const crop = cropper(await readImage(logos[0]), () => {}), c = crop.view.querySelector('canvas'), [a, b] = colorsOf(c); blob = await crop.blob(); d.color = a || ''; d.accent = b || ''; }
  } catch {}
  await saveDemo(d, blob);
}
const canDemo = s => !!rubroBy(s.rubro)?.beauty;
// Todas las demos de la ruta de una vez. Las webs de los demás negocios también se leen, para tener su ficha lista.
function routeDemos() {
  const left = () => route.stops.filter(s => canDemo(s) && !demoOf(s)), n = left().length;
  const b = btn('presentation', n === 1 ? 'Preparar la demo que falta' : `Preparar las ${n} demos de la ruta`, { className: 'btn wide', onclick: async () => {
    b.disabled = true; const all = left(); let i = 0;
    for (const s of all) { if (!route) return; b.lastChild.textContent = `Preparando ${++i} de ${all.length}…`; await quickDemo(s).catch(() => {}); }
    if (!LOCAL) for (const s of route.stops) if (s.web && !webNotes[s.web]) { b.lastChild.textContent = `Revisando la web de ${s.name.slice(0, 24)}…`; await readWeb(s.web).catch(() => {}); }
    if (b.isConnected) demoList();
  } });
  return n ? b : route.stops.some(canDemo) ? btn('presentation', 'Ver las demos de la ruta', { className: 'btn wide', onclick: demoList }) : null;
}
function demoList() {
  close(); active('b-hoy');
  const rows = route.stops.filter(canDemo).map(s => [s, demoOf(s)]), no = rows.filter(([, d]) => !d?.logo).length;
  sheet('Demos de tu ruta', el('p', { textContent: no ? `Todas llevan su nombre. ${no === 1 ? 'A una le falta el logo: tócala' : `A ${no} les falta el logo: toca cada una`} y agrégalo.` : 'Todas tienen su logo.' }),
    ...rows.map(([s, d]) => { const b = el('button', { className: 'who demo-card', onclick: () => d?.logo ? demoReady(s, d.id) : demoSheet(s) }, d ? logoView(d) : el('span', { className: 'logo' }, '?'), el('span', {}, el('strong', { textContent: s.name }), el('small', { textContent: !d ? 'Sin demo' : d.logo ? 'Lista, con su logo' : 'Agregar su logo' })), icon(d?.logo ? 'chevron-right' : 'image-plus')); if (d) paintDemo(b, d); return b; }),
    el('button', { className: 'main wide', onclick: () => today() }, 'Volver a mi ruta'));
}

/* ---------- seguimiento de los interesados ---------- */
const nextWrite = p => { const own = x => x.place_id === p.id; return seguimiento(p, data.notes.filter(own), data.moves.filter(own)); };
const rubroOfPlace = p => p.rubro || RUBROS.find(r => r.name === p.category)?.key;
function followText(p, step) {
  const own = demoOf(p), link = own ? demoLink(own) : rubroBy(rubroOfPlace(p))?.demo || 'https://service.eleka.me/sistemas/', hi = `Hola${p.contact ? ` ${p.contact}` : ''}, soy ${data.user} de ELEKA.`;
  return (step === 1 ? [`${hi} Gracias por recibirme en ${p.name}.`, `Aquí tiene la demostración${own ? (own.logo ? ' con su logo' : ' con el nombre de su negocio') : ''}, para que la vea con calma: ${link}`, '¿Qué le pareció? Si tiene alguna duda, se la explico.']
    : [`${hi} ¿Pudo ver la demostración que le envié${own ? ` de ${p.name}` : ''}? ${link}`, 'Si quiere, paso por su local y la vemos juntos en 5 minutos. Y si prefiere que le escriba más adelante, me dice cuándo.']).join('\n\n');
}
// Un toque abre WhatsApp (o el correo) con el mensaje escrito y lo anota en el historial.
function writeBtn(p, step, after, short) {
  const text = followText(p, step), num = mobile(p.phone), way = num ? 'WhatsApp' : p.email ? 'correo' : '';
  if (!way) return btn('phone', short ? 'Agregar celular' : 'Agregar su celular', { onclick: () => { if (!leave()) return; form(current(p)); const i = $('s-body').querySelector('input[type=tel]'); i.closest('details').open = true; i.scrollIntoView({ block: 'center' }); i.focus(); } });
  return btn(num ? 'whatsapp' : 'mail', short ? 'Enviar' : 'Enviar mensaje', { href: num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : `mailto:${encodeURIComponent(p.email).replace('%40', '@')}?subject=${encodeURIComponent(`La demostración de ${p.name}`)}&body=${encodeURIComponent(text)}`, onclick: () => {
    const id = newId(); mutate('PUT', 'notes', id, { place_id: p.id, text: `Seguimiento ${step} enviado por ${way}`, status: p.status, at: Date.now() });
    setTimeout(() => { after(); toast('Anotado como enviado', 'No lo envié', () => { mutate('DELETE', 'notes', id); after(); }); }, 300);
  } });
}
const daysTo = t => { const d = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); return d <= 0 ? 'hoy' : d === 1 ? 'mañana' : `el ${new Date(t).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric' })}`; };
function followCard(p) {
  const n = !p.gone && nextWrite(p); if (!n) return null;
  const d = demoOf(p); if (LOCAL && d?.logo && !links.has(linkKey(d))) prepareLink(d).then(() => { const c = $('s-body').querySelector('.follow'); if (links.has(linkKey(d)) && c) c.replaceWith(followCard(p)); }, () => {});
  return el('div', { className: 'follow' }, el('p', {}, el('b', { textContent: n.due <= Date.now() ? 'Toca escribirle hoy' : `Toca escribirle ${daysTo(n.due)}` }), el('small', { textContent: `Mensaje ${n.step} de ${SEGUIR.length}` })),
    el('div', { className: 'row' }, writeBtn(p, n.step, () => openPlace(p.id)), btn('x', 'No seguir', { onclick: () => { addNote(p.id, 'Seguimiento terminado', p.status); openPlace(p.id); } })));
}
const toWrite = () => alive().filter(p => p.created_by === data.user && !p.id.startsWith('ejemplo-')).map(p => [p, nextWrite(p)]).filter(([, n]) => n && n.due <= Date.now()).sort((a, b) => a[1].due - b[1].due);

let shared = null; // imagen que llegó con "Compartir" desde otra app
function demoSheet(p) {
  close(); setFollow(false); save('draft', p); $('toast').hidden = true;
  const old = demoOf(p), d = { id: old?.id || newId().slice(0, 12), src: p.src || null, place_id: p.id || old?.place_id || null, name: old?.name || p.name, rubro: old?.rubro || (DEMOS[p.rubro] ? p.rubro : 'salon'), ...(LOCAL && old?.slug && { slug: old.slug }), color: old?.color || '', accent: old?.accent || '', logo: old?.logo || null, extra: old?.extra || {} };
  let crop = null, picked = !!old?.color;
  const logo = logoView(d), title = el('strong'), small = el('small'), say = el('p'), prev = el('div', { className: 'dprev', 'aria-hidden': 'true' }, el('div', { className: 'dhead' }, logo, el('span', {}, title, small)), say, el('b', { textContent: 'Reservar mi cita' }));
  const paint = () => { paintDemo(prev, d); prev.classList.toggle('dark', demoTema(d).dark); title.textContent = d.name; small.textContent = rubroBy(d.rubro).name; say.replaceChildren(`${DEMOS[d.rubro][0]} `, el('em', { textContent: DEMOS[d.rubro][1] })); if (!crop && !d.logo) logo.textContent = demoInitials(d.name); };
  const swatches = el('div', { className: 'sw', role: 'group', 'aria-label': 'Color' });
  const palette = (mine = []) => {
    const own = mine.map(c => [c, mine.find(x => x !== c) || '']), all = [...own, ['', ''], ...[['#1c1c1c', '#d8b26a'], ['#8f1d1d', '#e9c9a8'], ['#1f3f7a', '#7fb2ff'], ['#7a2e6b', '#e29ac0']]].slice(0, 7);
    if (mine.length && !picked) [d.color, d.accent] = own[0];
    swatches.replaceChildren(...all.map(([c, a]) => { const t = demoTema({ ...d, color: c, accent: a }), b = el('button', { type: 'button', 'aria-label': c ? `Color ${c}` : 'Color de ELEKA para este rubro', style: `background:linear-gradient(135deg,${t.dark ? t.bg : t.btn} 60%,${t.accent} 60%)`, onclick: () => { picked = true; d.color = c; d.accent = a; palette(mine); } }); b.setAttribute('aria-pressed', d.color === c && d.accent === a); return b; }));
    paint();
  };
  const spotFor = el('div');
  const use = async src => {
    try {
      const img = src instanceof Blob ? await createImageBitmap(src).catch(() => readImage(URL.createObjectURL(src))) : await readImage(src);
      crop = cropper(img, c => { const i = el('img', { alt: '', src: c.toDataURL('image/webp', .8) }); logo.replaceChildren(i); palette(colorsOf(c)); });
      dirty = true; spotFor.replaceChildren(crop.view, btn('trash-2', 'Quitar logo', { onclick: () => { crop = null; d.logo = null; dirty = true; spotFor.replaceChildren(); palette(); } }));
      spotFor.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch { toast('No se pudo leer esa imagen. Prueba con una captura de pantalla.'); }
  };
  const file = el('input', { type: 'file', accept: 'image/*', className: 'file', onchange: () => { const f = file.files[0]; file.value = ''; if (f) use(f); } });
  const paste = navigator.clipboard?.read && btn('clipboard-paste', 'Pegar', { onclick: async () => {
    try { for (const it of await navigator.clipboard.read()) { const t = it.types.find(t => t.startsWith('image/')); if (t) return use(await it.getType(t)); } toast('No hay una imagen copiada.'); } catch { toast('Tu navegador no dejó pegar. Usa "Elegir imagen".'); }
  } });
  const social = p.social || '', net = /instagram/i.test(social) ? 'Instagram' : /facebook/i.test(social) ? 'Facebook' : '', finds = el('div');
  const profile = u => { const n = /instagram/i.test(u) ? 'Instagram' : 'Facebook'; return btn('globe', `Abrir su ${n}`, { href: u }); };
  const name = el('input', { maxLength: 80, value: d.name, oninput: () => { d.name = name.value.trim() || p.name; paint(); } });
  const rub = el('select', {}, ...RUBROS.filter(r => DEMOS[r.key]).map(r => el('option', { value: r.key, textContent: r.name }))); rub.value = d.rubro; rub.onchange = () => { d.rubro = rub.value; const { l1, l2, srv, staff, ...rest } = d.extra; d.extra = rest; dirty = true; palette(crop ? mineNow() : []); };
  const mineNow = () => colorsOf(crop.view.querySelector('canvas'));
  const f = el('form', { onsubmit: async e => {
    e.preventDefault(); const b = f.querySelector('.main'); b.disabled = true;
    try {
      const blob = crop && await crop.blob(); dirty = false; save('draft', null); await saveDemo(d, blob);
      demoReady(p, d.id);
    } catch { b.disabled = false; toast('No se pudo guardar la demo. Inténtalo de nuevo.'); }
  } }, prev, spotFor,
    el('h3', { textContent: 'Su logo' }), finds,
    el('p', { className: 'muted', textContent: net ? `Abre su ${net}, guarda su foto de perfil o haz una captura, y elígela aquí.` : 'Elige una foto de su letrero o su logo. Si no tiene, la demo usa sus iniciales.' }),
    el('div', { className: 'row' }, net && profile(social), el('label', { className: 'btn' }, icon('image-plus'), 'Elegir imagen', file), paste),
    el('h3', { textContent: 'Color' }), swatches, field('Nombre en la demo', name), field('Rubro', rub),
    el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: 'Guardar demo' })));
  sheet('Preparar su demo', f); $('sheet').classList.add('full');
  palette(old?.color ? [old.color, old.accent].filter(Boolean) : []);
  if (shared) { use(shared); shared = null; }
  else if (!old?.logo && p.web && !LOCAL) {
    finds.append(el('p', { className: 'muted', textContent: 'Buscando el logo en su web…' }));
    readWeb(p.web).then(r => {
      if (!finds.isConnected) return;
      finds.replaceChildren(...(r.logos.length ? [el('p', { className: 'muted', textContent: 'Encontré esto en su web:' }), el('div', { className: 'finds' }, ...r.logos.map((u, i) => el('button', { type: 'button', 'aria-label': `Imagen ${i + 1} de su web`, onclick: () => use(u) }, el('img', { src: u, alt: '' }))))] : [el('p', { className: 'muted', textContent: 'Su web no muestra un logo que se pueda usar.' })]), ...(!net && r.social?.length ? [el('div', { className: 'row' }, profile(r.social[0]))] : []));
      if (r.logos.length && !crop) use(r.logos[0]);
    }, () => finds.replaceChildren(el('p', { className: 'muted', textContent: 'No se pudo leer su web. Elige la imagen a mano.' })));
  }
}
const readImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { if (!i.naturalWidth) { i.width = i.height = 512; } ok(i); }; i.onerror = no; i.src = src; });
function qr(text, digits) {
  const q = qrcode(0, digits ? 'L' : 'M'); q.addData(text); if (digits) q.addData(digits, 'Numeric'); q.make(); const n = q.getModuleCount(); let path = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', `-3 -3 ${n + 6} ${n + 6}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Código QR de la demo'); s.setAttribute('shape-rendering', 'crispEdges'); p.setAttribute('d', path); s.append(p); return s;
}
async function demoReady(p, id) {
  close(); const d = data.demos.find(x => x.id === id); if (!d) return; await prepareLink(d).catch(() => {});
  const link = demoLink(d), code = links.get(linkKey(d))?.qr || (LOCAL && Object.keys(d.extra || {}).length ? [new URL('demo.html#n', document.baseURI).href, demoDigits(d)] : null), wait = !LOCAL && outbox.some(o => o.id === id), msg = pitch(p, [], link);
  sheet(d.name, demoCardStatic(d), wait && offline ? el('p', { className: 'muted', textContent: 'En tu celular ya funciona. El enlace y el QR se activan cuando tengas conexión.' }) : null,
    el('a', { className: 'main wide', href: links.get(linkKey(d))?.open || demoHere(d), target: '_blank', rel: 'noopener' }, icon('presentation'), 'Abrir la demo'),
    el('div', { className: 'row' }, whatsapp(p, msg, 'Enviar por WhatsApp'), btn('share-2', 'Compartir', { onclick: () => navigator.share ? navigator.share({ title: d.name, text: msg }).catch(() => {}) : navigator.clipboard.writeText(link).then(() => toast('Enlace copiado')) }), btn('pencil', 'Cambiar textos', { onclick: () => demoEdit(p, id) }), btn('brush', 'Logo y color', { onclick: () => demoSheet(p) })),
    addressBox(p, d),
    el('div', { className: `qr${code ? ' big' : ''}` }, code ? qr(...code) : qr(demoUrl(d)), el('p', { textContent: 'Que lo escanee con su celular' }), code ? el('small', { className: 'muted', textContent: 'Sube el brillo de tu pantalla para que lo lea rápido.' }) : LOCAL && d.logo ? el('small', { className: 'muted', textContent: 'Este navegador no pudo poner el logo en el QR. Para mandarlo con logo usa Compartir desde Chrome.' }) : null),
    btn('trash-2', 'Borrar demo', { className: 'btn danger wide', onclick: async () => { if (!confirm(`¿Borrar la demo de ${d.name}? Su enlace dejará de funcionar.`)) return; mutate('DELETE', 'demos', id); const c = await store('demos'); c?.delete(`api/demo/${id}`); c?.delete(`api/demo/${id}/logo`); close(); toast('Demo borrada'); } }));
  $('sheet').classList.add('full');
  // Recién guardada: cuando el servidor confirma su dirección, el enlace y el QR se actualizan solos.
  if (!LOCAL && data.demoDomain && demoUrl(d) === demoHere(d)) { const mark = $('s-body').firstChild, t = setInterval(() => { const now = data.demos.find(x => x.id === id); if (!mark.isConnected || !now) return clearInterval(t); if (demoUrl(now) !== demoHere(now) && !dirty) { clearInterval(t); demoReady(p, id); } }, 700); }
}
// Su dirección propia: se copia, se cambia, y dice claro si ya funciona.
function addressBox(p, d) {
  const live = !LOCAL && data.demoDomain, box = el('div', { className: 'web address' }), taken = s => data.demos.some(x => x.id !== d.id && slugOf(x) === s);
  const show = () => box.replaceChildren(el('h3', { textContent: 'Su dirección' }), el('p', { className: 'addr', textContent: ownAddress(d) }),
    live ? '' : el('p', { className: 'muted', textContent: 'Reservada. Se abre cuando el sistema esté en tu servidor con eleka.me conectado. Por ahora usa el enlace o el QR.' }),
    el('div', { className: 'row' }, live ? btn('copy', 'Copiar', { onclick: () => navigator.clipboard.writeText(demoUrl(d)).then(() => toast('Dirección copiada'), () => toast('No se pudo copiar')) }) : '', btn('pencil', 'Cambiar dirección', { onclick: edit })));
  const edit = () => {
    const i = el('input', { value: slugOf(d), maxLength: 30, autocapitalize: 'none', autocomplete: 'off', spellcheck: false }), hint = el('p', { className: 'muted' });
    const check = () => { const s = VENTA.direccion(i.value), bad = !VENTA.esDireccion(s) ? 'Usa de 3 a 30 letras o números. Algunos nombres están reservados.' : taken(s) ? 'Esa ya la usa otro negocio.' : ''; hint.textContent = bad || `Quedará: ${s}.${data.demoDomain || VENTA.DOMINIO}`; return bad ? '' : s; };
    i.oninput = check; check();
    box.replaceChildren(el('h3', { textContent: 'Su dirección' }), el('form', { onsubmit: e => {
      e.preventDefault(); const s = check(); if (!s) return; dirty = false; if (s === slugOf(d)) return show();
      if (live && !confirm('La dirección anterior dejará de abrir. ¿Cambiarla?')) return show();
      const { views, seen_at, author, at, id, slug, pide, ...body } = d, was = ownAddress(d); mutate('PUT', 'demos', id, LOCAL ? { ...body, slug: s } : { ...body, pide: s });
      const v = saleOf(p); if (v?.dominio === was) saveSale(p, { dominio: `${s}.${VENTA.DOMINIO}` }); demoReady(p, id);
    } }, field('Escribe el nombre', i), hint, el('button', { className: 'main wide', textContent: 'Guardar dirección' })));
  };
  show(); return box;
}
const demoCardStatic = d => { const b = el('div', { className: 'demo-card flat' }, logoView(d), el('span', {}, el('strong', { textContent: 'Demo lista' }), el('small', { textContent: d.views ? `La abrieron ${d.views} ${d.views === 1 ? 'vez' : 'veces'}, la última ${fmt(d.seen_at)}` : LOCAL ? rubroBy(d.rubro).name : 'Todavía no la han abierto' }))); paintDemo(b, d); return b; };

/* ---------- fotos ---------- */
async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = el('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('foto')), 'image/jpeg', .74));
}
async function stash(id, blob) { // la imagen espera en el celular hasta que haya conexión
  const c = await store('fotos'); if (!c) { toast('Este navegador no puede guardar fotos.'); return false; }
  await c.put(`local/${id}`, new Response(blob, { headers: { 'Content-Type': blob.type } })); return true;
}
const sendImage = (id, url) => { edits++; queue({ method: 'PUT', url, id, photo: 1 }); };
async function savePhoto(id, blob) {
  if (!await stash(id, blob)) return;
  const p = data.places.find(x => x.id === id) || editOf(id) || data.sales.find(x => x.id === id); if (p) p.photo = Date.now();
  sendImage(id, `api/photos/${id}`);
}
const picker = (text, onPick) => {
  const input = el('input', { type: 'file', accept: 'image/*', capture: 'environment', className: 'file', onchange: async () => {
    const f = input.files[0]; if (!f) return; input.value = '';
    try { await onPick(await shrink(f)); } catch { toast('No se pudo leer esa foto. Prueba con otra.'); }
  } });
  return el('label', { className: 'btn' }, icon('camera'), text, input);
};
// id: el local visitado o el negocio corregido o agregado. extra: de dónde tomar la foto si todavía no tiene una propia.
function photoBox(id, name, extra) {
  const box = el('div', { className: 'photo' }), add = text => picker(text, async b => { await savePhoto(id, b); show(); toast('Foto guardada'); });
  const show = async () => {
    const c = await store('fotos'); let found = null;
    for (const k of [id, extra].filter(Boolean)) { const at = (data.places.find(x => x.id === k) || editOf(k))?.photo, local = await (await c?.match(`local/${k}`))?.blob(); if (at || local) { found = local ? URL.createObjectURL(local) : `api/photos/${k}?v=${at}`; break; } }
    if (!found) return box.replaceChildren(add('Foto de la fachada'));
    const img = el('img', { alt: `Fachada de ${name}`, src: found });
    img.onerror = () => img.replaceWith(el('p', { className: 'muted', textContent: 'La foto se verá cuando haya conexión.' }));
    box.replaceChildren(img, add('Cambiar foto'));
  };
  show(); return box;
}

const dayAt = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.getTime(); };
// box: el cuadro de un negocio nuevo; al editar no se pasa.
function form(p, box, toAbout) {
  close(); setFollow(false);
  let status = p.status, reason = p.reason || '', photo = null, src = p.src || null;
  const own = box || boxOf(p), shape = own ? partsOf(own)[p.part] || own.shape : null;
  if (shape) { showPoint(p, 18.3); highlight(shape, STATE_COLOR[status]); }
  const name = el('input', { maxLength: 120, value: p.name || '', placeholder: 'Ej. Barbería San José' });
  const cat = el('select', {}, ...['', ...new Set([...TYPES, p.category].filter(Boolean))].map(t => el('option', { value: t, textContent: t || 'Sin especificar' })));
  cat.value = p.category || '';
  const contact = el('input', { maxLength: 80, value: p.contact || '', placeholder: '¿Con quién hablaste?' });
  const phone = el('input', { type: 'tel', maxLength: 40, value: p.phone || '' });
  const rem = el('input', { type: 'datetime-local', value: p.remind_at ? toLocal(p.remind_at) : '', 'aria-label': 'Fecha y hora para volver' });
  const site = el('input', { inputMode: 'url', autocapitalize: 'none', maxLength: 500, value: p.website || '', placeholder: 'mitienda.com o su Facebook' });
  const made = el('textarea', { autocapitalize: 'none', value: (p.links || []).join('\n'), placeholder: 'Un enlace por línea' });
  const address = el('input', { maxLength: 160, value: p.address || '', placeholder: 'Ej. San José 245' });
  const note = el('textarea', { maxLength: 2000, placeholder: '¿Qué te dijeron?' });
  const email = el('input', { type: 'email', maxLength: 120, value: p.email || '' });
  const about = el('input', { maxLength: 200, value: p.about || '', placeholder: 'Ej. Funeraria de mascotas' });
  const uses = el('select', {}, ...['', ...new Set([...USES, p.uses].filter(Boolean))].map(t => el('option', { value: t, textContent: t || 'No sé todavía' }))); uses.value = p.uses || '';
  const ideas = el('div');
  const offer = () => {
    const rows = suggest(p, name.value);
    ideas.replaceChildren(...(rows.length ? [el('p', { className: 'muted', textContent: '¿Es uno de estos? Tócalo y se llenan los datos.' }),
      ...rows.map(([d, s]) => el('button', { type: 'button', className: 'item', onclick: () => {
        fill(s); ideas.replaceChildren(el('p', { className: 'muted', textContent: `Datos públicos de "${s.name}" copiados. Confírmalos en el local.` }));
      } }, el('i', { className: 'rub low' }, icon(rubroBy(s.rubro)?.icon || 'store')), el('span', {}, el('strong', { textContent: s.name }), el('small', { textContent: [s.address, s.phone && 'con teléfono', webState(s)[1].toLowerCase()].filter(Boolean).join(' · ') })), el('small', { textContent: meters(d) })))] : []));
  };
  if (box) { name.addEventListener('input', offer); offer(); }
  const fill = s => {
    name.value = s.name; cat.value = rubroBy(s.rubro)?.name || 'Otro'; phone.value = s.phone; email.value = s.email;
    site.value = toLink(s.web || s.social) || ''; address.value = s.address; src = s.src; dirty = true;
    const e = editOf(s.src); if (e) about.value = [e.tipo, e.hace].filter(Boolean).join('. ').slice(0, 200);
  };
  const when = choice('Volver', [[0, 'No'], [1, 'Mañana'], [3, 'En 3 días'], [7, 'En 1 semana'], ['x', 'Otra fecha']], p.remind_at ? 'x' : 0, v => { rem.hidden = v !== 'x'; rem.value = v === 0 ? '' : v === 'x' ? rem.value || toLocal(dayAt(1)) : toLocal(dayAt(v)); dirty = true; });
  rem.hidden = !p.remind_at;
  const saved = box && data.boxes.some(b => b.id === box.id);
  const preview = el('div', { className: 'photo' }), shoot = text => picker(text, b => { photo = b; dirty = true; preview.replaceChildren(el('img', { alt: 'Foto de la fachada', src: URL.createObjectURL(b) }), shoot('Cambiar foto')); });
  preview.append(shoot('Foto de la fachada'));
  const f = el('form', { noValidate: true },
    colors(status, reason, (s, r) => {
      status = s; dirty = true; if (shape) highlight(shape, STATE_COLOR[s]);
      if (r && r !== reason && /dueño|adelante/.test(r) && !rem.value) when.children[r.includes('dueño') ? 1 : 3].click(); // conviene volver
      reason = r;
    }),
    cutNote(box), field('Nombre del local', name), field('Qué es o qué hace', about), box && ideas, field('Rubro', cat), box && field('Notas', note), box && dictate(note), box && preview,
    el('div', { className: 'f' }, el('span', { textContent: '¿Cuándo vuelvo?' }), when, rem),
    el('details', { open: !box }, el('summary', { textContent: 'Contacto, sistema y web' }), field('Dueño o persona de contacto', contact), field('¿Qué usa hoy para organizarse?', uses), field('Teléfono', phone), field('Dirección y número', address), field('Correo', email),
      field('Web actual del local', site), field('Webs que le hicimos', made)),
    box && el('details', {}, el('summary', { textContent: '¿El cuadro no coincide con la casa?' }), el('div', { className: 'row' }, btn('layers', 'Dividir cuadro', { onclick: () => leave() && divide(box) }), ...looks(() => p),
      saved && !inBox(box.id).length && btn('trash-2', box.custom ? 'Quitar cuadradito' : 'Quitar división', { className: 'btn danger', onclick: () => { mutate('DELETE', 'boxes', box.id); close(); } }))),
    el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: 'Guardar' })));
  f.onsubmit = async e => {
    e.preventDefault();
    if (!status) { $('s-body').scrollTop = 0; return toast('Elige un color: rojo, amarillo o verde.'); }
    const website = toLink(site.value), links = made.value.split(/\s+/).filter(Boolean).map(toLink);
    const show = (m, i) => { toast(m); i.closest('details').open = true; i.focus(); };
    if (website === null) return show('Revisa la web del local: no parece una dirección válida.', site);
    if (links.includes(null) || links.length > 20) return show('Revisa los enlaces: uno por línea, máximo 20.', made);
    const id = p.id || newId(), now = p.id ? current(p) : p;
    const body = { name: name.value.trim() || cat.value || 'Sin nombre', status, reason, lat: now.lat, lng: now.lng, box: now.box || null, part: now.part ?? 0,
      website, links, ...(website !== (p.website || '') && { scan: null }), category: cat.value, contact: contact.value.trim(), phone: phone.value.trim(), address: address.value.trim(), email: email.value.trim(), uses: uses.value, about: about.value.trim(), src, gone: p.gone ? 1 : 0,
      remind_at: rem.value ? new Date(rem.value).getTime() : null, created_at: p.created_at || Date.now() };
    if (box && !saved) mutate('PUT', 'boxes', box.id, { shape: box.shape, parts: box.parts, turn: box.turn, custom: box.custom });
    mutate('PUT', 'places', id, body);
    if (note.value.trim()) addNote(id, note.value.trim(), status);
    if (!LOCAL && body.remind_at && 'Notification' in window && Notification.permission === 'default') enablePush();
    const inRoute = route?.stops.some(s => s.src === src);
    setPending(null); close(); go(now, Math.max(map.getZoom(), 17.6)); splash(now, status);
    const n = inRoute && nextStop();
    if (n) toast(`Guardado. Sigue: ${n.name}, a ${meters(dist(now, n))}`, 'Ver', () => { today(); showPoint(n, 16.5); }); else toast(inRoute ? 'Guardado. ¡Terminaste tu ruta!' : 'Local guardado');
    if (photo) await savePhoto(id, photo);
  };
  if (box && pending) { fill(pending); ideas.replaceChildren(); dirty = false; }
  sheet(box ? 'Marcar este local' : 'Editar local', f);
  if (toAbout) { about.scrollIntoView({ block: 'center' }); about.focus(); }
}
// La app cortó un cuadro grande: se puede cambiar o volver a unir antes de marcar.
const cutNote = box => box?.parts > 1 && !inBox(box.id).length && el('div', { className: 'cutnote' }, el('p', { textContent: `Este cuadro grande está cortado en ${box.parts} casas.` }), el('div', { className: 'row' },
  btn('layers', 'Cambiar', { onclick: () => leave() && divide(box) }),
  btn('store', 'Es un solo local', { onclick: () => { if (!leave()) return; const one = { ...box, parts: 1, turn: 0 }; mutate('PUT', 'boxes', box.id, { shape: box.shape, parts: 1, turn: 0, custom: box.custom }); choose(one, 0); } })));
// La casa recién pintada lanza una onda de su color.
const splash = (p, status) => { const e = el('div', { className: `splash ${status}` }, el('i')), m = new maplibregl.Marker({ element: e }).setLngLat(p).addTo(map); setTimeout(() => m.remove(), 1100); navigator.vibrate?.(25); };

const addNote = (place_id, text, status) => mutate('PUT', 'notes', newId(), { place_id, text, status, at: Date.now() });
const fields = p => ({ name: p.name, status: p.status, reason: p.reason || '', lat: p.lat, lng: p.lng, category: p.category, contact: p.contact, phone: p.phone, address: p.address || '', email: p.email || '', src: p.src || null, remind_at: p.remind_at, created_at: p.created_at, box: p.box || null, part: p.part ?? 0, website: p.website || '', links: p.links || [], uses: p.uses || '', about: p.about || '', gone: p.gone ? 1 : 0 });
const current = p => data.places.find(x => x.id === p.id) || p;

const webView = s => [
  s.partial && el('p', { className: 'muted', textContent: 'Esta web muestra poco contenido al analizarla. Confirma los resultados abriéndola.' }),
  s.missing.length && el('strong', { textContent: 'Puedes ofrecerle' }), s.missing.length && el('ul', {}, ...s.missing.map(t => el('li', { textContent: t }))),
  s.has.length && el('p', { className: 'muted', textContent: `Ya tiene: ${s.has.join(', ')}.` }),
].filter(Boolean);
const copyPitch = (p, missing) => btn('list-checks', 'Copiar propuesta', { onclick: () => navigator.clipboard.writeText(pitch(p, missing.slice(0, 4))).then(() => toast('Propuesta copiada. Revísala antes de enviarla.'), () => toast('No se pudo copiar')) });
// Lee la web de un negocio una sola vez por sesión: sirve para la ficha, la propuesta y para sacar su logo.
const websRead = new Map(), webNotes = load('webs', {}); // webNotes: lo último que se supo de cada web, sin las imágenes
const readWeb = u => {
  if (!websRead.has(u)) {
    const job = call('GET', `api/web?u=${encodeURIComponent(u)}`); websRead.set(u, job);
    job.then(({ logos, ...r }) => { webNotes[u] = { ...r, at: Date.now() }; const all = Object.entries(webNotes).sort((p, q) => q[1].at - p[1].at); for (const [k] of all.slice(80)) delete webNotes[k]; save('webs', webNotes); }, () => websRead.delete(u));
  }
  return websRead.get(u);
};
function webCheck(s) {
  const box = el('div', { className: 'web' }), show = r => box.replaceChildren(el('h3', { textContent: 'Su página web' }), ...webView(r), ...(r.missing.length ? [el('div', { className: 'row' }, copyPitch(s, r.missing))] : []));
  const run = async () => {
    if (!webNotes[s.web]) box.replaceChildren(el('h3', { textContent: 'Su página web' }), el('p', { className: 'muted', textContent: 'Revisando qué tiene y qué le falta…' }));
    try { const r = await readWeb(s.web); show(r); box.dispatchEvent(new Event('leida')); }
    catch (e) { if (!webNotes[s.web]) box.replaceChildren(el('h3', { textContent: 'Su página web' }), el('p', { textContent: e.code ? e.message : 'No hay conexión para revisarla.' }), btn('search', 'Reintentar', { onclick: run })); }
  };
  if (webNotes[s.web]) show(webNotes[s.web]);
  run(); return box;
}

/* ---------- lo que se sabe del negocio antes de entrar ---------- */
// Qué es y qué hace: lo que anotó el equipo, lo que dice su propia web y el tipo que traen los datos públicos.
function aboutBox(p) {
  const shop = p.created_by ? p.src && shopBy(p.src) : p, web = [p.web, p.website, shop?.web].find(u => u && webNotes[u]?.about), said = (web && webNotes[web].about) || p.scan?.about || '';
  const e = editOf(p.src), [tipo, hace] = shop ? [shop.tipo, shop.hace] : e ? [e.tipo, e.hace] : p.created_by ? queEs('', p.name, p.rubro) : ['', ''], own = p.about || '';
  const fix = el('button', { className: 'btn fix', onclick: () => { if (!leave()) return; if (!p.created_by) return correctForm(p); form(current(p), null, true); } }, icon('pencil'), tipo || own ? 'Corregir' : 'Escribir qué es');
  return el('div', { className: 'about' }, el('div', { className: 'head' }, el('strong', { textContent: own || tipo || 'No sabemos qué hace' }), fix), !own && hace && el('p', { textContent: hace }),
    said && said !== own ? el('p', {}, el('span', { className: 'muted', textContent: 'Su web dice: ' }), said) : null,
    !tipo && !own && !said ? el('p', { textContent: e?.own ? 'Anota a qué se dedica para que el equipo lo sepa.' : 'Los datos públicos no lo dicen. Míralo en Opiniones, aquí abajo, antes de entrar.' }) : null,
    e && !own && !e.gone ? el('p', { className: 'muted', textContent: `${e.own ? 'Agregado' : 'Corregido'} por ${e.author}, ${fmt(e.at)}` }) : null);
}
// Un negocio que falta en el mapa: se agrega para visitarlo después.
function addShop(name = '') { const c = map.getCenter(), at = me && dist(me, c) < 400 ? me : c; correctForm({ src: newId(), lat: at.lat, lng: at.lng, name, own: true }, true); }
// Corrige un negocio sin marcarlo como visitado. Los que agregó el equipo también se pueden mover o borrar.
function correctForm(s, fresh) {
  close(); setFollow(false); showPoint(s, fresh ? 18 : 17);
  let at = { lat: s.lat, lng: s.lng }; const spotAt = p => { at = { lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }; highlight(unflat([at.lat, at.lng], [[-4, -4], [4, -4], [4, 4], [-4, 4]])); };
  if (s.own) { spotAt(s); placing = p => { dirty = true; spotAt(p); near(); }; }
  const input = (value, maxLength, placeholder = '', props = {}) => el('input', { value: value || '', maxLength, placeholder, ...props });
  const tipo = input(s.tipo, 80, 'Ej. Funeraria de mascotas'), hace = el('textarea', { maxLength: 200, value: /^(Lo deducimos|El dato no dice)/.test(s.hace) ? '' : s.hace || '', placeholder: 'Ej. Crema mascotas y entrega las cenizas' }), name = input(s.name, 120);
  const rubro = el('select', {}, ...RUBROS.map(x => el('option', { value: x.key, textContent: x.name }))); rubro.value = s.rubro || 'otros';
  const phone = input(s.phone, 40, 'Ej. 987 654 321', { type: 'tel' }), web = input(s.web, 500, 'mitienda.com', { inputMode: 'url', autocapitalize: 'none' }), social = input(s.social, 500, 'Su Facebook, Instagram o TikTok', { inputMode: 'url', autocapitalize: 'none' }), address = input(s.address, 160, 'Ej. San José 245');
  // Antes de agregar, avisa si ya hay uno parecido al lado.
  const twins = el('div'), near = () => { if (!fresh) return; const rows = name.value.trim().length > 2 ? suggest(at, name.value) : []; twins.replaceChildren(...(rows.length ? [el('p', { className: 'muted', textContent: '¿Es uno de estos? Ya está en el mapa.' }), ...rows.map(([d, x]) => shopRow(x, d))] : [])); };
  if (fresh) name.addEventListener('input', near);
  const where = s.own && el('div', {}, el('p', { textContent: 'Toca el mapa para poner el punto en su lugar.' }), btn('locate-fixed', 'Estoy aquí, usar mi ubicación', { type: 'button', className: 'btn wide', onclick: async () => { const p = await position(); if (!p || !twins.isConnected) return; spotAt(p); showPoint(at, 18); near(); } }));
  let photo = null; const shot = fresh || !editOf(s.src) ? el('div', { className: 'photo' }) : photoBox(s.src, s.name);
  const shoot = text => picker(text, b => { photo = b; dirty = true; shot.replaceChildren(el('img', { alt: 'Foto de la fachada', src: URL.createObjectURL(b) }), shoot('Cambiar foto')); }); if (!shot.childNodes.length && (fresh || !editOf(s.src))) shot.append(shoot('Foto de la fachada'));
  const f = el('form', { noValidate: true }, where, ...(fresh ? [field('Nombre', name), twins, shot] : []), field('Qué es', tipo), field('Qué hace', hace), field('Rubro', rubro), !fresh && field('Nombre', name), !fresh && shot, field('Teléfono o celular', phone), field('Página web', web), field('Red social', social), field('Dirección', address),
    !fresh && s.own && btn('trash-2', 'Borrar este negocio', { type: 'button', className: 'btn wide danger', onclick: () => { if (!confirm(`¿Borrar "${s.name}"?`)) return; if (route) { route.stops = route.stops.filter(x => x.src !== s.src); setRoute(route); } mutate('DELETE', 'edits', s.src); close(); toast('Negocio borrado'); } }),
    !s.own && editOf(s.src) && btn('history', 'Volver a los datos públicos', { type: 'button', className: 'btn wide', onclick: () => { if (!confirm('¿Quitar la corrección y volver a los datos públicos?')) return; dirty = false; mutate('DELETE', 'edits', s.src); openShop(shopBy(s.src) || s); toast('Volvieron los datos públicos'); } }),
    el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: fresh ? 'Agregar negocio' : 'Guardar corrección' })));
  f.onsubmit = async e => {
    e.preventDefault();
    if (!name.value.trim()) { toast('Escribe el nombre del negocio.'); return name.focus(); }
    const w = toLink(web.value), n = toLink(social.value); if (w === null || n === null) { toast('Ese enlace no parece una dirección válida.'); return (w === null ? web : social).focus(); }
    dirty = false; mutate('PUT', 'edits', s.src, { name: name.value.trim(), tipo: tipo.value.trim(), hace: hace.value.trim(), rubro: rubro.value, phone: phone.value.trim(), web: w, social: n, address: address.value.trim(), ...at, gone: s.gone ? 1 : 0, own: s.own ? 1 : 0, author: data.user, at: Date.now() });
    if (photo) await savePhoto(s.src, photo);
    openShop(shopBy(s.src) || correct(s)); toast(fresh ? 'Agregado. Ya sale en Por visitar' : LOCAL ? 'Corrección guardada en este celular' : 'Corregido para todo el equipo');
  };
  sheet(fresh ? 'Agregar negocio' : 'Corregir datos', f); if (s.name) near(); if (!s.own) tipo.focus({ preventScroll: true });
}
// p puede ser un negocio público o un local ya visitado. Lo que falta sale como lista de preguntas.
function factsBox(p) {
  const shop = p.src && p.created_by ? shopBy(p.src) : p, more = shop?.more || {}, web = [p.web, p.website, shop?.web].find(u => u && toLink(u) && !/(facebook|instagram|tiktok)\.com/i.test(u)), w = (web && webNotes[web]) || p.scan || {};
  const tel = n => el('a', { href: `tel:${n.replace(/[^\d+]/g, '')}`, textContent: n }), mail = m => el('a', { href: `mailto:${m}`, textContent: m }), many = (list, make) => { const u = [...new Set(list.filter(Boolean))]; return u.length && u.flatMap((x, i) => [...(i ? [el('br')] : []), make(x)]); };
  const digits = n => (n || '').replace(/\D/g, '').replace(/^51(?=\d{9}$)/, ''), phones = [p.phone, shop?.phone, ...(more.t || []), ...(w.phones || [])].filter((n, i, l) => digits(n).length > 5 && l.findIndex(m => digits(m) === digits(n)) === i);
  const nets = [p.social, p.website !== web && p.website, shop?.social, ...(more.l || []), ...(w.social || [])].filter(u => u && toLink(u) && u !== web), who = p.contact || '', system = p.uses || (w.uses || []).join(', ');
  const rows = [['Dirección', p.address || shop?.address], ['Dueño o contacto', who], ['Teléfono', many(phones, tel)], ['Correo', many([p.email, shop?.email, ...(more.m || []), ...(w.emails || [])], mail)], ['Web', web && [webLink(web)]], ['Redes', many(nets, u => { const a = webLink(u), n = ['Facebook', 'Instagram', 'TikTok', 'WhatsApp'].find(n => u.toLowerCase().includes(n.toLowerCase())) || (/wa\.me/i.test(u) && 'WhatsApp'); if (n) a.textContent = n; return a; })],
    ['Horario', w.hours], ['Sistema que usa', system], ['Cobra con', (w.pays || []).join(', ')], ['Empresa', [w.firm, w.ruc && `RUC ${w.ruc}`].filter(Boolean).join(', ')]].filter(([, v]) => v);
  const ask = [!who && 'nombre del dueño', !system && 'qué sistema usa', !w.hours && 'horario', !phones.some(mobile) && 'celular'].filter(Boolean);
  return el('div', { className: 'facts' }, el('h3', { textContent: 'Lo que sabemos' }), rows.length ? el('dl', {}, ...rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', {}, ...(Array.isArray(v) ? v : [v]))])) : null,
    ask.length ? el('p', { className: 'ask' }, el('b', { textContent: 'Por averiguar: ' }), `${ask.join(', ')}.`) : null);
}
// Guion corto para entrar, según el rubro, y respuestas a lo que suelen decir.
function scriptBox(p) {
  const g = guion(p.rubro);
  return el('details', { className: 'script' }, el('summary', { textContent: 'Qué decir al entrar' }), el('p', { className: 'say', textContent: `Hola, soy ${data.user} de ELEKA. ${g.abre}` }),
    el('h4', { textContent: 'Pregúntale' }), el('ul', {}, ...g.preguntas.map(t => el('li', { textContent: t }))), el('h4', { textContent: 'Muéstrale' }), el('p', { textContent: demoOf(p) ? `Abre la demo de ${p.name} y deja que haga una reserva con su propio celular.` : g.muestra }),
    el('h4', { textContent: 'Si te dice…' }), ...RESPUESTAS.map(([q, a]) => el('details', {}, el('summary', { textContent: q }), el('p', { textContent: a }))));
}
// Resumen con IA: solo cuando el servidor tiene una clave, y solo si la persona lo pide, porque cada uno cuesta.
function iaBox(p) {
  if (!data.ia) return null;
  const box = el('div', { className: 'web ia' }), show = o => box.replaceChildren(el('h3', { textContent: 'Resumen con IA' }), el('p', { textContent: o.resumen }), ...[['Usa hoy', o.sistema], ['A cargo', o.contacto]].filter(x => x[1]).map(([k, v]) => el('p', {}, el('b', { textContent: `${k}: ` }), v)),
    o.abrir && el('p', { className: 'say', textContent: o.abrir }), ...[['Ofrécele', o.oportunidades], ['Pregúntale', o.preguntas]].filter(x => x[1].length).flatMap(([k, l]) => [el('h4', { textContent: k }), el('ul', {}, ...l.map(t => el('li', { textContent: t })))]), ...(o.cuidado ? [el('p', {}, el('b', { textContent: 'Cuidado: ' }), o.cuidado)] : []), el('p', { className: 'muted', textContent: 'Lo escribió una IA con datos públicos. Confírmalo en el local.' }));
  const b = btn('sparkles', 'Resumir con IA', { className: 'btn wide', onclick: async () => {
    b.disabled = true; b.lastChild.textContent = 'Leyendo su información…'; const shop = p.src && p.created_by ? shopBy(p.src) : p, web = [p.web, p.website, shop?.web].find(u => u && toLink(u) && !/(facebook|instagram|tiktok)\.com/i.test(u)) || '';
    try { show(await call('POST', 'api/brief', { name: p.name, rubro: p.rubro, tipo: shop?.tipo || p.tipo || '', src: p.src || '', address: p.address || '', web, social: p.social || shop?.social || '' })); }
    catch (e) { toast(e.code ? e.message : 'No hay conexión'); b.disabled = false; b.lastChild.textContent = 'Resumir con IA'; }
  } });
  box.append(el('h3', { textContent: 'Resumen con IA' }), el('p', { textContent: 'Lee su información y te dice por dónde empezar.' }), b); return box;
}
function webBox(p) {
  const s = p.scan;
  const box = el('div', { className: 'web' }, el('h3', { textContent: 'Página web' }));
  if (!p.website) box.append(el('p', { textContent: 'Sin web registrada. Si no tiene, puedes ofrecerle una.' }), el('button', { className: 'btn', textContent: 'Agregar web', onclick: () => form(current(p)) }));
  else {
    const go = el('button', { className: 'btn', textContent: s ? 'Volver a analizar' : 'Analizar web', hidden: LOCAL });
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Analizando…';
      try {
        await sync(); // el servidor necesita tener la web guardada antes de analizarla
        if (outbox.length) throw new Error('Necesitas conexión para analizar la web');
        await call('POST', `api/scan/${p.id}`); await sync();
        // Solo se vuelve a dibujar si la ficha sigue abierta y sin un comentario a medio escribir.
        const nuevo = go.isConnected && webBox(current(p)); if (nuevo) box.replaceWith(nuevo);
      } catch (e) { toast(e.code || e.message.startsWith('Necesitas') ? e.message : 'No hay conexión'); go.disabled = false; go.textContent = 'Reintentar análisis'; }
    };
    box.append(el('p', {}, webLink(p.website)));
    if (s) {
      box.append(...webView(s));
      box.append(el('p', { className: 'muted', textContent: `Análisis automático de la portada, ${fmt(s.at)}` }));
    }
    const row = el('div', { className: 'row' }, go);
    if (s?.missing.length) row.append(copyPitch({ ...p, rubro: RUBROS.find(r => r.name === p.category)?.key }, s.missing));
    box.append(row);
  }
  if (p.links?.length) box.append(el('h3', { textContent: 'Webs que le he creado', style: 'margin-top:14px' }), ...p.links.map(u => el('p', {}, webLink(u))));
  return box;
}

// Un local visitado que cerró: sale del mapa, de los avisos y del seguimiento, y conserva fotos, comentarios y resultados.
function closePlace(id, gone) {
  const old = data.places.find(x => x.id === id); if (!old) return;
  const before = fields(old), note = newId();
  mutate('PUT', 'places', id, { ...before, gone: gone ? 1 : 0, ...(gone && { remind_at: null }) });
  mutate('PUT', 'notes', note, { place_id: id, text: gone ? 'Ya no existe' : 'Sí existe, sigue atendiendo', status: old.status, at: Date.now() });
  if (!gone) { openPlace(id); return toast('Volvió al mapa'); }
  close(); toast('Salió del mapa. Su historial sigue en Visitados', 'Deshacer', () => { mutate('PUT', 'places', id, before); mutate('DELETE', 'notes', note); openPlace(id); });
}
function openPlace(id) {
  const p = data.places.find(x => x.id === id); if (!p) return;
  close(); setFollow(false); showPoint(p, 17.6);
  const box = boxOf(p); if (box && !p.gone) highlight(partsOf(box)[p.part] || box.shape, STATE_COLOR[p.status]);
  let status = p.status;
  const text = el('textarea', { required: true, maxLength: 2000, placeholder: '¿Qué pasó en esta visita?' });
  const f = el('form', {}, colors(status, p.reason, (s, r) => {
    status = s; const cur = data.places.find(x => x.id === id); if (cur) mutate('PUT', 'places', id, { ...fields(cur), status: s, reason: r });
    if (box) highlight(partsOf(box)[p.part] || box.shape, STATE_COLOR[s]);
  }), field('Comentario', text), dictate(text), el('button', { className: 'main wide', textContent: 'Guardar comentario' }));
  f.onsubmit = e => { e.preventDefault(); if (text.value.trim()) { addNote(id, text.value.trim(), status); openPlace(id); } };
  const notes = data.notes.filter(n => n.place_id === id).sort((a, b) => b.at - a.at), rubro = RUBROS.find(r => r.name === p.category)?.key;
  sheet(p.name,
    el('p', { className: 'muted', textContent: [p.category, p.contact, p.address].filter(Boolean).join(' · ') || 'Sin más datos' }),
    p.gone ? el('div', { className: 'back late' }, el('span', { textContent: 'Ya no existe' }), el('button', { className: 'btn', textContent: 'Sí existe', onclick: () => closePlace(id, false) })) : null,
    p.remind_at && el('div', { className: `back${p.remind_at <= Date.now() ? ' late' : ''}` }, el('span', { textContent: `Volver: ${fmt(p.remind_at)}` }),
      el('button', { className: 'btn', textContent: 'Ya volví', onclick: () => { mutate('PUT', 'places', id, { ...fields(data.places.find(x => x.id === id) || p), remind_at: null }); openPlace(id); } })),
    el('div', { className: 'row' }, btn('navigation', 'Cómo llegar', { href: directions(p) }), btn('pencil', 'Editar', { onclick: () => leave() && form(current(p)) })),
    aboutBox({ ...p, rubro }), followCard({ ...p, rubro }), !p.gone && sellBox({ ...p, rubro }), contactBox({ ...p, rubro }),
    f, el('h3', { textContent: 'Historial' }),
    ...(notes.length ? notes.map(n => el('div', { className: 'note' }, el('small', {}, dot(n.status), `${n.author}, ${fmt(n.at)}`), n.text)) : [el('p', { className: 'muted', textContent: `Lo marcó ${p.created_by}, ${fmt(p.created_at)}. Todavía no hay comentarios.` })]),
    factsBox({ ...p, rubro }), photoBox(p.id, p.name, p.src), offerBox({ ...p, rubro, web: /(facebook|instagram|tiktok)\.com/i.test(p.website) ? '' : p.website, social: /(facebook|instagram|tiktok)\.com/i.test(p.website) ? p.website : '' }), webBox(p), iaBox({ ...p, rubro }),
    el('div', { className: 'row' }, ...looks(() => p), box && btn('layers', 'Dividir cuadro', { onclick: () => leave() && divide(box) }),
      !p.gone && btn('circle-slash', 'Ya no existe', { onclick: () => leave() && closePlace(id, true) }),
      btn('trash-2', 'Borrar', { className: 'btn danger', onclick: () => { if (confirm(`¿Borrar "${p.name}", su foto y sus comentarios?`)) { mutate('DELETE', 'places', id); close(); } } })));
}

const item = (p, sub, late) => el('button', { className: 'item', onclick: () => openPlace(p.id) }, el('i', { className: `rub ${p.status}` }, icon(STATUS[p.status][1])),
  el('span', {}, el('strong', { textContent: p.name }), el('small', { textContent: sub, className: late ? 'late' : '' })),
  el('small', { textContent: me ? meters(dist(me, p)) : '' }));

$('b-list').onclick = () => {
  if (!tab('b-list')) return;
  let state = ''; const cities = [...new Set(data.places.map(p => cityOf(p)[0]))].sort();
  const q = el('input', { type: 'search', placeholder: 'Nombre, rubro, contacto o vendedor', 'aria-label': 'Buscar' }), out = el('div');
  const only = el('select', { 'aria-label': 'Más filtros' }, ...[['', 'Todos los locales'], ...cities.map(c => [`en ${c}`, `Solo ${c}`]), ['mio', 'Los que marqué yo'], ['none', 'Sin página web'], ['todo', 'Con mejoras para ofrecer'], ['demo', 'Con demo preparada'], ['gone', 'Los que ya no existen'], ['mine', 'Con webs que hicimos']].map(([value, textContent]) => el('option', { value, textContent })));
  const pass = { '': () => true, ...Object.fromEntries(cities.map(c => [`en ${c}`, p => cityOf(p)[0] === c])), mio: p => p.created_by === data.user, none: p => !p.website, todo: p => p.scan?.missing.length, mine: p => p.links?.length, demo: p => demoOf(p), gone: p => p.gone };
  const paintList = () => {
    const rows = data.places.filter(p => (!state || p.status === state) && pass[only.value](p) && plain([p.name, p.category, p.contact, p.phone, p.address, p.created_by].join(' ')).includes(plain(q.value)))
      .sort((a, b) => (a.gone || 0) - (b.gone || 0) || (me ? dist(me, a) - dist(me, b) : b.created_at - a.created_at));
    out.replaceChildren(...(rows.length ? rows.slice(0, 200).map(p => item(p, [p.gone && 'Ya no existe', p.reason || STATUS[p.status][0], p.category, p.created_by].filter(Boolean).join(' · '))) : [el('p', { className: 'muted', textContent: data.places.length ? 'Ningún local coincide.' : 'Aún no hay locales. Acércate en el mapa y toca el cuadradito de una tienda.' })]));
    if (rows.length > 200) out.append(el('p', { className: 'muted', textContent: `Se muestran 200 de ${rows.length}. Usa el buscador.` }));
  };
  q.oninput = only.onchange = paintList; paintList();
  sheet('Visitados', q, choice('Resultado', [['', 'Todos'], ...Object.entries(STATUS).map(([k, [n]]) => [k, n])], '', v => { state = v; paintList(); }), only, out);
};

/* ---------- equipo ---------- */
const monday = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7 + n * 7); return d.getTime(); };
// Una visita es un local y un día con un cambio de color o un comentario. El resultado es el último de la semana.
function week(n) {
  const from = monday(n), to = monday(n + 1), byId = new Map(data.places.map(p => [p.id, p])), visits = new Map(), last = new Map(), days = Array(7).fill(0);
  for (const x of [...data.moves, ...data.notes.filter(n => !esSeguimiento(n.text))].filter(x => x.at >= from && x.at < to && byId.has(x.place_id)).sort((a, b) => a.at - b.at)) {
    const day = (new Date(x.at).getDay() + 6) % 7, k = `${x.author}|${x.place_id}|${day}`;
    if (!visits.has(k)) { visits.set(k, x); days[day]++; }
    if ('reason' in x) last.set(x.place_id, x);
  }
  const group = key => {
    const out = {}, row = k => out[k] ||= { visits: 0, yellow: 0, green: 0, red: 0 };
    for (const x of visits.values()) row(key(x)).visits++;
    for (const x of last.values()) row(key(x))[x.status]++;
    return Object.entries(out).sort((a, b) => b[1].green - a[1].green || b[1].visits - a[1].visits);
  };
  const why = {}; for (const x of last.values()) if (x.status === 'red' && x.reason) why[x.reason] = (why[x.reason] || 0) + 1;
  return { from, to, days, people: group(x => x.author), cities: group(x => cityOf(byId.get(x.place_id))[0]), why: Object.entries(why).sort((a, b) => b[1] - a[1]), total: visits.size };
}
// Copia de los datos en un archivo, con fotos y logos. Sirve para pasar lo de la versión de prueba al servidor.
async function backup() {
  const out = { app: 'mapa-visitas', at: Date.now(), places: data.places, notes: data.notes, boxes: data.boxes, tracks: data.tracks, demos: data.demos, edits: data.edits, sales: data.sales, config: data.config, images: {} }, c = await store('fotos'), k = await store('demos');
  const read = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
  for (const p of [...data.places, ...data.edits, ...data.sales].filter(p => p.photo)) { const b = await (await c?.match(`local/${p.id}`) || await fetch(`api/photos/${p.id}`).then(r => r.ok ? r : null, () => null))?.blob(); if (b) out.images[p.id] = await read(b); }
  for (const d of data.demos.filter(d => d.logo)) { const b = await (await k?.match(`api/demo/${d.id}/logo`) || await fetch(`api/demo/${d.id}/logo`).then(r => r.ok ? r : null, () => null))?.blob(); if (b) out.images[d.id] = await read(b); }
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })), download: `visitas-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); toast('Copia guardada en tus descargas');
}
async function restore(file) {
  try {
    const b = JSON.parse(await file.text()); if (b.app !== 'mapa-visitas') throw 0;
    if (!confirm(`Se agregarán ${b.places.length} locales y ${b.demos.length} demos a tu cuenta. ¿Continuar?`)) return;
    const image = id => { const m = /^data:(image\/\w+);base64,(.+)$/.exec(b.images[id] || ''); return m && new Blob([Uint8Array.from(atob(m[2]), c => c.charCodeAt(0))], { type: m[1] }); };
    for (const x of b.boxes) mutate('PUT', 'boxes', x.id, { shape: x.shape, parts: x.parts, turn: x.turn, custom: x.custom });
    for (const p of b.places) { mutate('PUT', 'places', p.id, fields(p)); const i = image(p.id); if (i) await savePhoto(p.id, i); }
    for (const n of b.notes) mutate('PUT', 'notes', n.id, { place_id: n.place_id, text: n.text, status: n.status, at: n.at });
    for (const t of b.tracks) mutate('PUT', 'tracks', t.id, { at: t.at, points: t.points });
    for (const { id, ...d } of b.demos) { const i = image(id); if (i) { await (await store('demos'))?.put(`api/demo/${id}/logo`, new Response(i)); await stash(id, i); } mutate('PUT', 'demos', id, d); if (i) sendImage(id, `api/logos/${id}`); }
    for (const { id, ...e } of b.edits || []) { mutate('PUT', 'edits', id, e); const i = image(id); if (i) await savePhoto(id, i); }
    for (const { id, ...e } of b.sales || []) { mutate('PUT', 'sales', id, e); const i = image(id); if (i) await savePhoto(id, i); }
    const theirs = (b.config || []).find(x => x.id === PRECIOS); if (theirs && !Object.keys(precios().items || {}).length) mutate('PUT', 'config', PRECIOS, VENTA.limpiarPrecios(theirs)); // no pisa los precios que ya tenga el equipo
    toast(`Listo: ${b.places.length} locales cargados`);
  } catch { toast('Ese archivo no es una copia del mapa de visitas.'); }
}
function team(n) {
  close(); active('b-mas');
  const w = week(n), d = t => new Date(t).toLocaleDateString('es', { day: 'numeric', month: 'short' }), top = Math.max(1, ...w.days), names = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], long = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const table = (first, rows) => el('table', {}, el('thead', {}, el('tr', {}, ...[first, 'Visitas', 'Interés', 'Ventas'].map(t => el('th', { textContent: t, scope: 'col' })))),
    el('tbody', {}, ...rows.map(([k, r]) => el('tr', {}, el('th', { textContent: k, scope: 'row' }), ...[r.visits, r.yellow, r.green].map(v => el('td', { textContent: v }))))));
  const km = data.tracks.filter(t => t.at >= w.from && t.at < w.to).reduce((s, t) => s + length(t.points), 0), most = w.why[0]?.[1] || 1;
  sheet('Resultados del equipo', backBtn(),
    el('div', { className: 'weeks' }, el('button', { 'aria-label': 'Semana anterior', onclick: () => team(n - 1) }, icon('chevron-left')), el('strong', { textContent: n === 0 ? 'Esta semana' : n === -1 ? 'Semana pasada' : `${d(w.from)} al ${d(w.to - 1)}` }), el('button', { 'aria-label': 'Semana siguiente', disabled: n === 0, onclick: () => team(n + 1) }, icon('chevron-right'))),
    ...(w.total ? [table('Vendedor', w.people), w.cities.length > 1 ? table('Ciudad', w.cities) : null,
      el('h3', { textContent: 'Visitas por día' }),
      el('div', { className: 'days', role: 'img', 'aria-label': w.days.map((v, i) => `${long[i]} ${v}`).join(', ') }, ...w.days.map((v, i) => el('div', { title: `${long[i]}: ${v}` }, el('small', { textContent: v || '' }), el('i', { style: `height:${v / top * 74}px` }), el('span', { textContent: names[i] })))),
      ...(w.why.length ? [el('h3', { textContent: 'Por qué dijeron que no' }), ...w.why.map(([k, v]) => el('div', { className: 'why-row' }, el('span', { textContent: k }), el('b', { textContent: v }), el('i', { style: `width:${v / most * 100}%` })))] : []),
      km > 0 && el('p', { className: 'muted', textContent: `Recorrido con GPS: ${meters(km)}` })] : [el('p', { className: 'muted', textContent: 'Todavía no hay visitas en esta semana.' })]));
}

/* ---------- vender ahí mismo: demo al gusto, cuánto pierde, antes y después, precio, dominio y pago ---------- */
const { SISTEMAS, MODOS, MEDIOS, TAREAS, TLDS, extrasDe, nombreDe, cotizar, soles, rango, cash, sistemaDe } = VENTA;
const PRECIOS = 'precios-eleka', precios = () => data.config.find(x => x.id === PRECIOS) || {};
const saleOf = p => data.sales.find(s => (p.src && s.src === p.src) || (p.id && s.place_id === p.id));
const placeOf = p => data.places.find(x => (p.created_by && x.id === p.id) || (p.src && x.src === p.src));
// Lo que ya se conversó con este negocio, o una hoja nueva que solo se guarda cuando se cambia algo.
const draftOf = p => saleOf(p) || { id: null, ...VENTA.limpiarVenta({ src: p.src, place_id: p.created_by ? p.id : null, name: p.name, rubro: p.rubro, phone: p.phone, system: sistemaDe(p.rubro) }) };
function saveSale(p, patch) {
  const old = saleOf(p), id = old?.id || newId(), place = placeOf(p);
  mutate('PUT', 'sales', id, { ...VENTA.limpiarVenta({ ...draftOf(p), name: p.name, phone: p.phone || old?.phone, place_id: place?.id || old?.place_id || null, ...patch }), at: old?.at || Date.now() });
  return id;
}
const conEleka = s => [VENTA.DOMINIO, data.demoDomain].some(x => x && (s.dominio || '').endsWith(`.${x}`)), tareaDe = (s, [k, name]) => k === 'dominio' && conEleka(s) ? 'Su dirección de ELEKA funcionando' : name;
const domainText = s => conEleka(s) ? `Su dirección será ${s.dominio}, sin comprar dominio.` : `El dominio${s.dominio ? ` (${s.dominio})` : ''} se compra aparte y queda a su nombre.`;
const listo = s => TAREAS.filter(t => s.listo.includes(t[0])).length;
const dayText = t => new Date(t).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' });
const totals = s => cotizar(precios(), s.system, s.extras, s.mode);
const priceText = s => { const { total, once } = totals(s); return total ? `${rango(total)} ${MODOS[s.mode][1]}${once ? `, más ${rango(once)} una sola vez` : ''}` : ''; };
const pickImage = (text, onPick, props = {}) => {
  const input = el('input', { type: 'file', accept: 'image/*', className: 'file', onchange: async () => { const f = input.files[0]; input.value = ''; if (f) try { await onPick(await shrink(f)); } catch { toast('No se pudo leer esa imagen. Prueba con otra.'); } } });
  return el('label', { className: 'btn', ...props }, icon('image-plus'), text, input);
};
const number = (value, props = {}) => el('input', { type: 'number', inputMode: 'decimal', min: 0, step: 'any', value: value ?? '', ...props });
const backTo = (text, go) => el('button', { className: 'btn return', type: 'button', onclick: () => leave() && go() }, icon('chevron-left'), text);
const sellPage = (p, title, ...kids) => { close(); setFollow(false); sheet(title, backTo(p.name.slice(0, 40), () => sell(p)), ...kids); $('sheet').classList.add('full'); };

// La lista de pasos. El dueño puede estar mirando: aquí no salen notas internas.
function sell(p) {
  close(); setFollow(false); const s = draftOf(p), d = demoOf(p), beauty = rubroBy(p.rubro)?.beauty, sold = s.status === 'vendido', price = priceText(s);
  const row = (ic, title, sub, onclick, done) => el('button', { className: 'item', onclick }, el('i', { className: `rub ${done ? 'green' : 'low'}` }, icon(done ? 'check' : ic)), el('span', {}, el('strong', { textContent: title }), el('small', { textContent: sub })), icon('chevron-right'));
  const missing = TAREAS.length - listo(s), place = placeOf(p);
  sheet(p.name,
    backTo('Volver a su ficha', () => place ? openPlace(place.id) : shopBy(p.src) ? openShop(shopBy(p.src)) : close()),
    sold && el('div', { className: 'soldbox' }, el('strong', { textContent: 'Vendido' }), el('p', { textContent: [nombreDe(precios(), s.system), s.acordado != null && `${soles(s.acordado)} ${MODOS[s.mode][1]}`, s.entrega && `entrega el ${dayText(s.entrega)}`].filter(Boolean).join(', ') })),
    sold && place?.status !== 'green' && el('div', { className: 'back' }, el('span', { textContent: 'Falta pintar su casa de verde' }), el('button', { className: 'btn', textContent: 'Marcar su casa', onclick: () => { const shop = shopBy(p.src); if (shop) { setPending(shop); close(); go(shop, 18.6); } } })),
    sold && row('list-checks', 'Lo que falta para entregar', missing ? `${listo(s)} de ${TAREAS.length} listas` : 'Todo listo', () => checklist(p), !missing),
    beauty ? row('presentation', d ? 'Su demo, a su gusto' : 'Preparar su demo', d ? 'Cambia textos, servicios y horario con el dueño' : 'Con su nombre, su logo y sus colores', () => d ? demoEdit(p, d.id) : demoSheet(p), !!d) : row('play', 'Mostrar una demo', rubroBy(p.rubro)?.offer || 'Sistemas y páginas web de ELEKA', () => open(rubroBy(p.rubro)?.demo || 'https://service.eleka.me/sistemas/', '_blank', 'noopener')),
    beauty && d && row('sparkles', 'Mejorar con IA', data.ia ? 'Pide un cambio hablando y míralo al momento' : 'Falta conectar la IA', () => improve(p, d.id)),
    row('calculator', 'Cuánto pierde hoy', s.pierde && s.ticket ? `Cerca de ${soles(Math.round(perMonth(s)))} al mes` : 'Con los números del dueño', () => losses(p), !!(s.pierde && s.ticket)),
    row('eye', 'Antes y después', 'Lo que tiene hoy y lo que tendría', () => compare(p), Object.keys(s.hoy).length > 0),
    row('hand-coins', 'Precio', price || 'Mensual, anual o pago único', () => quote(p), !!saleOf(p) && !!price),
    row('globe', 'Su dominio', s.dominio || 'Mira si el nombre está libre', () => domains(p), !!s.dominio),
    el('button', { className: 'main wide', onclick: () => accept(p) }, icon('check'), sold ? 'Cambiar datos del pago' : 'Aceptó: guardar el pago'),
    saleOf(p) && btn('trash-2', sold ? 'Borrar esta venta' : 'Borrar esta cotización', { className: 'btn danger wide', onclick: () => { if (!confirm(`¿Borrar lo guardado de ${p.name}${sold ? ' y la captura del pago' : ''}?`)) return; const id = saleOf(p).id; mutate('DELETE', 'sales', id); store('fotos').then(c => { c?.delete(`local/${id}`); }); sell(p); toast('Borrado'); } }));
}
function sellBox(p) {
  const s = saleOf(p), sold = s?.status === 'vendido';
  return el('button', { className: `who sellbox${sold ? ' sold' : ''}`, onclick: () => leave() && sell(p) }, el('i', { className: `rub ${sold ? 'green' : 'low'}` }, icon('hand-coins')), el('span', {}, el('strong', { textContent: sold ? 'Vendido' : 'Vender ahora' }), el('small', { textContent: sold ? `${listo(s)} de ${TAREAS.length} pasos listos para entregar` : s ? priceText(s) || 'Sigue donde se quedaron' : 'Precio, dominio, antes y después, y pago' })), icon('chevron-right'));
}

/* cuánto pierde */
const perMonth = s => s.pierde * s.ticket * 52 / 12;
function losses(p) {
  const s = draftOf(p), beauty = rubroBy(p.rubro)?.beauty, out = el('div', { className: 'bigsum', 'aria-live': 'polite' });
  const a = number(s.pierde, { max: 9999 }), b = number(s.ticket, { max: 1e6 });
  const paint = () => {
    const x = { pierde: cash(a.value), ticket: cash(b.value) }; out.hidden = !(x.pierde && x.ticket); if (out.hidden) return;
    const m = perMonth(x), { total } = cotizar(precios(), s.system, s.extras, 'mes'), need = total && Math.ceil(total[1] / x.ticket);
    out.replaceChildren(el('p', { textContent: 'Hoy deja de ganar cerca de' }), el('strong', { textContent: `${soles(Math.round(m))} al mes` }), el('p', { textContent: `${soles(Math.round(m * 12))} al año` }), need ? el('p', { className: 'need', textContent: `Con ${need} ${need === 1 ? 'cliente recuperado' : 'clientes recuperados'} al mes ya paga el sistema.` }) : '', el('small', { textContent: 'Es un cálculo con los números que dio el dueño, no una promesa.' }));
  };
  a.oninput = b.oninput = paint;
  sellPage(p, 'Cuánto pierde hoy', el('form', { onsubmit: e => { e.preventDefault(); dirty = false; saveSale(p, { pierde: a.value, ticket: b.value }); sell(p); } },
    field(beauty ? '¿Cuántas citas pierde por semana? Llamadas sin contestar, gente que no llega' : '¿Cuántos clientes o ventas pierde por semana?', a), field('¿Cuánto paga cada cliente, más o menos? (S/)', b), out, el('button', { className: 'main wide', textContent: 'Guardar' })));
  paint();
}

/* antes y después */
function compare(p) {
  const s = draftOf(p), d = demoOf(p), sys = SISTEMAS.find(x => x.key === s.system), place = placeOf(p), shop = p.src ? shopBy(p.src) : null, key = `local/antes-${p.src || p.id}`;
  const web = [p.website, p.web, shop?.web].map(u => u && toLink(u)).find(u => u && !/(facebook|instagram|tiktok)\.com/i.test(u)), scan = place?.scan || webNotes[web];
  const before = el('div', { className: 'shot' }), after = el('div', { className: 'shot' });
  const paintBefore = async () => {
    const c = await store('fotos'), b = await (await c?.match(key))?.blob(), pick = pickImage(b ? 'Cambiar captura' : 'Poner captura', async x => { await c?.put(key, new Response(x)); paintBefore(); });
    before.replaceChildren(b ? el('img', { alt: 'Cómo se ve su negocio hoy', src: URL.createObjectURL(b) }) : el('p', { textContent: web ? 'Haz una captura de su web y ponla aquí' : 'Hoy no tiene página web. Puedes poner una captura de su Facebook' }), pick);
  };
  paintBefore();
  if (d) demoFrame(d).then(f => after.replaceChildren(f)); else after.append(el('p', { textContent: rubroBy(p.rubro)?.beauty ? 'Prepara su demo para verla aquí' : 'Ábrele la demo para que la vea' }));
  const rows = el('div', { className: 'versus' }), all = [...sys.includes, ...s.extras.map(k => nombreDe(precios(), k)).filter(Boolean)];
  const paint = () => {
    const hoy = draftOf(p).hoy;
    rows.replaceChildren(el('div', { className: 'vh' }, el('span'), el('b', { textContent: 'Hoy' }), el('b', { textContent: 'Con ELEKA' })), ...all.map(t => {
      const b = el('button', { type: 'button', className: hoy[t] ? 'yes' : 'no', onclick: () => { saveSale(p, { hoy: { ...draftOf(p).hoy, [t]: !hoy[t] } }); paint(); } }, icon(hoy[t] ? 'check' : 'x')); b.setAttribute('aria-pressed', !!hoy[t]); b.setAttribute('aria-label', `${t}: hoy ${hoy[t] ? 'sí' : 'no'} lo tiene`);
      return el('div', {}, el('span', { textContent: t }), b, el('i', { className: 'yes' }, icon('check')));
    }));
  };
  paint();
  sellPage(p, 'Antes y después', el('div', { className: 'shots' }, el('figure', {}, el('figcaption', { textContent: 'Hoy' }), before), el('figure', {}, el('figcaption', { textContent: 'Con ELEKA' }), after)),
    el('div', { className: 'row' }, web && btn('globe', 'Abrir su web', { href: web }), d ? btn('presentation', 'Abrir su demo', { href: links.get(linkKey(d))?.open || demoHere(d) }) : btn('play', 'Abrir demo', { href: rubroBy(p.rubro)?.demo || 'https://service.eleka.me/sistemas/' })),
    el('p', { className: 'muted', textContent: 'Pregúntale y toca lo que ya tiene hoy.' }), rows,
    scan?.missing?.length ? el('div', { className: 'web' }, el('h3', { textContent: 'A su web le falta' }), el('ul', {}, ...scan.missing.map(t => el('li', { textContent: t })))) : null,
    el('button', { className: 'main wide', onclick: () => quote(p) }, 'Ver el precio'));
}
// La demo de verdad en chico. Los datos van en la dirección, así se ve aunque todavía no se haya publicado.
async function demoFrame(d) {
  let logo; const b = await logoBlob(d).catch(() => null) || (d.logo && !LOCAL && await fetch(`api/demo/${d.id}/logo`).then(r => r.ok ? r.blob() : null, () => null));
  if (b) try { const img = await createImageBitmap(b), c = el('canvas', { width: 160, height: 160 }); c.getContext('2d').drawImage(img, 0, 0, 160, 160); logo = c.toDataURL('image/webp', .8); } catch {}
  const src = x => new URL(`demo.html#${demoPack(x, logo)}`, document.baseURI).href, f = el('iframe', { title: `Demo de ${d.name}`, src: src(d), tabIndex: -1 }), box = el('div', { className: 'frame' }, f);
  new ResizeObserver(() => { const k = Math.min(1, box.clientWidth / 390) || 1; f.style.cssText = `width:${box.clientWidth / k}px;height:${box.clientHeight / k}px;transform:scale(${k})`; }).observe(box);
  box.show = x => { f.src = src(x); }; return box;
}

/* precio */
function quote(p) {
  const s = structuredClone(draftOf(p)); s.total = s.once = null; const c = precios(), out = el('div');
  const keep = () => { const { total, once } = totals(s); saveSale(p, { system: s.system, extras: s.extras, mode: s.mode, total, once }); };
  const paint = () => {
    const sys = SISTEMAS.find(x => x.key === s.system), t = totals(s);
    const modes = el('div', { className: 'modes', role: 'group', 'aria-label': 'Forma de pago' }, ...Object.entries(MODOS).map(([k, [name, unit]]) => { const q = cotizar(c, s.system, s.extras, k), b = el('button', { type: 'button', onclick: () => { s.mode = k; keep(); paint(); } }, el('span', { textContent: name }), el('strong', { textContent: q.total ? rango(q.total).replace(/^entre /, '').replace(' y S/ ', ' a ') : 'Por confirmar' }), el('small', { textContent: unit })); b.setAttribute('aria-pressed', s.mode === k); return b; }));
    const dias = c.dias && (c.dias[0] === c.dias[1] ? `en ${c.dias[0]} días` : `entre ${c.dias[0]} y ${c.dias[1]} días`), first = t.total && c.adelanto ? t.total.map((n, i) => Math.round((n + (t.once?.[i] || 0)) * c.adelanto / 100)) : null;
    out.replaceChildren(modes,
      t.once ? el('p', { textContent: `Además, una sola vez: ${rango(t.once)}` }) : '', t.total && t.falta.length ? el('p', { className: 'muted', textContent: `Por confirmar: ${t.falta.join(', ')}` }) : '',
      el('div', { className: 'web' }, el('h3', { textContent: 'Incluye' }), el('ul', { className: 'inc' }, ...[...sys.includes, ...s.extras.map(k => nombreDe(c, k)), 'Hosting incluido por ELEKA'].filter(Boolean).map(x => el('li', {}, icon('check'), x))), el('p', { textContent: domainText(s) }), dias ? el('p', { textContent: `Entrega ${dias}.` }) : '', first ? el('p', { textContent: `Para empezar: ${rango(first)}.` }) : ''),
      el('div', { className: 'row' }, whatsapp({ ...p, phone: p.phone || s.phone }, quoteText(p, s), 'Enviar por WhatsApp') || '', btn('copy', 'Copiar', { onclick: () => navigator.clipboard.writeText(quoteText(p, s)).then(() => toast('Cotización copiada'), () => toast('No se pudo copiar')) }), btn('globe', 'Ver su dominio', { onclick: () => domains(p) })),
      el('button', { className: 'main wide', onclick: () => { keep(); accept(p); } }, icon('check'), 'Aceptó: guardar el pago'));
  };
  const sel = el('select', { onchange: () => { s.system = sel.value; keep(); paint(); } }, ...SISTEMAS.map(x => el('option', { value: x.key, textContent: /^(web|reservas|medida)$/.test(x.key) ? x.name : `${x.name}, ${rubroBy(x.key).name.toLowerCase()}` }))); sel.value = s.system;
  const extras = el('div', { className: 'chips', role: 'group', 'aria-label': 'Extras' }, ...extrasDe(c).map(x => { const b = chip(x.name, s.extras.includes(x.key), () => { s.extras = s.extras.includes(x.key) ? s.extras.filter(k => k !== x.key) : [...s.extras, x.key]; b.setAttribute('aria-pressed', s.extras.includes(x.key)); keep(); paint(); }); return b; }));
  sellPage(p, 'Precio', field('Sistema', sel), el('h3', { textContent: '¿Quiere algo más?' }), extras, out); paint();
}
function quoteText(p, s) {
  const c = precios(), { total, once } = totals(s), sys = SISTEMAS.find(x => x.key === s.system);
  return [`Hola${p.contact ? ` ${p.contact}` : ''}, soy ${data.user} de ELEKA. Le paso lo que conversamos para ${p.name}.`,
    `${sys.name}\n${[...sys.includes, ...s.extras.map(k => nombreDe(c, k)).filter(Boolean), 'Hosting incluido'].map(x => `• ${x}`).join('\n')}`,
    total ? `Precio aproximado, ${MODOS[s.mode][0].toLowerCase()}: ${rango(total)} ${MODOS[s.mode][1]}.${once ? ` Más ${rango(once)} una sola vez.` : ''}` : 'Le confirmo el precio en breve.',
    domainText(s), demoOf(p) ? `Su demostración: ${demoLink(demoOf(p))}` : ''].filter(Boolean).join('\n\n');
}

/* dominio */
const STATE_DOMAIN = { libre: ['Libre', 'hot'], parece: ['Parece libre', 'mid'], ocupado: ['Ocupado', 'none'], duda: ['No se pudo revisar', ''] };
function domains(p) {
  const s = draftOf(p), city = cityOf(p)[0], names = VENTA.nombresWeb(p.name, city === 'Otra zona' ? '' : city), input = el('input', { value: names[0] || '', maxLength: 60, autocapitalize: 'none', autocomplete: 'off', spellcheck: false, placeholder: 'nombredelnegocio' }), out = el('div', { 'aria-live': 'polite' }); let turn = 0;
  const line = d => {
    const pill = el('span', { className: 'pill', textContent: 'Buscando…' }), tld = TLDS.find(t => d.endsWith(`.${t}`) && d.split('.').length === t.split('.').length + 1), cost = precios().dominios?.[tld], pick = el('div', { className: 'row', hidden: true }), row = el('div', { className: 'dom' }, el('div', {}, el('strong', { textContent: d }), pill), cost != null && el('small', { className: 'muted cost', textContent: `Cerca de ${soles(cost)} al año` }), pick);
    row.check = async me => {
      const r = await VENTA.revisarDominio(d).catch(() => 'duda'); if (me !== turn || !row.isConnected) return r;
      const [text, cls] = STATE_DOMAIN[r]; pill.textContent = text; pill.className = `pill ${cls}`;
      if (r === 'ocupado') row.querySelector('.cost')?.remove(); else { pick.hidden = false; pick.append(btn('check', 'Elegir', { onclick: () => { saveSale(p, { dominio: d }); toast(`${d} quedó anotado`); domains(p); } }), btn('globe', 'Precio en Namecheap', { href: VENTA.comprarDominio(d) })); }
      return r;
    };
    return row;
  };
  const search = async () => {
    const me = ++turn, q = VENTA.limpiarDominio(input.value); if (q.length < 2) return toast('Escribe un nombre de al menos 2 letras');
    if (!navigator.onLine) return out.replaceChildren(el('p', { className: 'muted', textContent: 'Sin internet no se puede revisar. Prueba cuando tengas conexión.' }));
    const whole = q.includes('.') && /^[a-z0-9-]+(\.[a-z]{2,}){1,2}$/.test(q), base = q.split('.')[0].replace(/^-+|-+$/g, ''); if (!base) return toast('Ese nombre no sirve para un dominio');
    const first = [...new Set([...(whole ? [q] : []), ...TLDS.map(t => `${base}.${t}`)])].map(line), others = names.filter(n => n !== base).slice(0, 4).map(n => line(`${n}.com`));
    out.replaceChildren(...first, ...(others.length ? [el('h3', { textContent: 'Otras ideas' }), ...others] : []), el('p', { className: 'muted', textContent: '"Parece libre" quiere decir que nadie lo está usando. Confírmalo en Namecheap antes de prometerlo.' }));
    const got = await Promise.all([...first, ...others].map(r => r.check(me))); if (me === turn && got.every(x => x === 'duda')) toast('No se pudo revisar. Mira tu conexión e inténtalo de nuevo.');
  };
  const d = demoOf(p), free = d ? ownAddress(d) : /\.eleka\.me$/.test(s.dominio) ? s.dominio : `${VENTA.libre(p.name, x => data.demos.some(y => slugOf(y) === x) || data.sales.some(v => v.id !== s.id && v.dominio === `${x}.${VENTA.DOMINIO}`))}.${VENTA.DOMINIO}`;
  sellPage(p, 'Su dominio', s.dominio ? el('div', { className: 'back' }, el('span', { textContent: `Elegido: ${s.dominio}` }), el('button', { className: 'btn', textContent: 'Quitar', onclick: () => { saveSale(p, { dominio: '' }); domains(p); } })) : null,
    el('p', { textContent: 'El dominio es la dirección de su web. Lo compra el dueño y queda a su nombre.' }),
    el('form', { onsubmit: e => { e.preventDefault(); dirty = false; search(); } }, field('Nombre', input), el('button', { className: 'main wide' }, icon('search'), 'Buscar')), out,
    s.dominio === free ? null : el('div', { className: 'web address' }, el('h3', { textContent: '¿No quiere comprar dominio?' }), el('p', { textContent: 'Puede usar una dirección de ELEKA, sin pagar dominio:' }), el('p', { className: 'addr', textContent: free }), btn('check', 'Usar esta dirección', { className: 'btn wide', onclick: () => { saveSale(p, { dominio: free }); toast(`${free} quedó anotada`); domains(p); } })));
}

/* aceptó: datos del pago y captura */
function accept(p) {
  const s = draftOf(p), t = totals(s), c = precios(), fixed = t.total && t.total[0] === t.total[1] ? t.total[0] : null, first = fixed != null && c.adelanto ? Math.round((fixed + (t.once?.[1] || 0)) * c.adelanto / 100) : null;
  let mode = s.mode, medio = s.medio || 'Yape', shot = null, had = false;
  const total = number(s.acordado ?? fixed, { required: true }), paid = number(s.pagado ?? first), due = el('input', { type: 'date', value: s.entrega ? toLocal(s.entrega).slice(0, 10) : c.dias ? toLocal(Date.now() + c.dias[1] * 864e5).slice(0, 10) : '' }), view = el('div', { className: 'photo' });
  const pick = text => pickImage(text, b => { shot = b; dirty = true; show(); });
  const show = async () => {
    const b = shot || (s.id && await (await (await store('fotos'))?.match(`local/${s.id}`))?.blob()), src = b ? URL.createObjectURL(b) : s.photo && !LOCAL ? `api/photos/${s.id}?v=${s.photo}` : ''; had = !!src;
    if (!src) return view.replaceChildren(pick('Poner la captura del pago'));
    const img = el('img', { alt: `Captura del pago de ${p.name}`, src }); img.onerror = () => img.replaceWith(el('p', { className: 'muted', textContent: 'La captura se verá cuando haya conexión.' })); view.replaceChildren(img, pick('Cambiar captura'));
  };
  show();
  const f = el('form', { onsubmit: async e => {
    e.preventDefault(); const money = cash(paid.value), agreed = cash(total.value); if (agreed == null) return toast('Revisa el precio acordado');
    if (money && !had && medio !== 'Efectivo' && !confirm('Todavía no pusiste la captura del pago. ¿Guardar sin captura?')) return;
    f.querySelector('.main').disabled = true; dirty = false; const was = s.status, when = due.value ? new Date(`${due.value}T12:00`).getTime() : null;
    const id = saveSale(p, { status: 'vendido', acordado: agreed, pagado: money, medio, mode, total: t.total, once: t.once, entrega: when, listo: s.listo }); if (shot) await savePhoto(id, shot);
    const place = placeOf(p);
    if (place && was !== 'vendido') {
      mutate('PUT', 'places', place.id, { ...fields(place), status: 'green', reason: '', remind_at: null });
      mutate('PUT', 'notes', newId(), { place_id: place.id, text: `Compró ${nombreDe(c, s.system)}: ${soles(agreed)} ${MODOS[mode][1]}.${money ? ` Pagó ${soles(money)} con ${medio}.` : ''}`, status: 'green', at: Date.now() });
    }
    sell(p); toast(was === 'vendido' ? 'Datos guardados' : `¡Venta guardada! ${p.name.slice(0, 40)}`);
  } }, field('Precio acordado (S/)', total), choice('Forma de pago', Object.entries(MODOS).map(([k, v]) => [k, v[0]]), mode, v => { mode = v; dirty = true; }),
    field('¿Cuánto pagó ahora? (S/)', paid), choice('Medio', MEDIOS.map(x => [x, x]), medio, v => { medio = v; dirty = true; }), view, el('p', { className: 'muted', textContent: 'Mira en tu Yape, Plin o banco que el pago llegó de verdad. Una captura sola se puede falsificar.' }),
    field('Fecha de entrega', due), el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: 'Guardar venta' })));
  sellPage(p, 'Aceptó', f);
}

/* lo que falta para entregar */
function checklist(p) {
  const bar = el('i'), head = el('strong'), ask = el('div');
  const FROM_CLIENT = ['logo', 'fotos', 'textos', 'dominio', 'accesos'];
  const paint = () => {
    const s = draftOf(p), n = listo(s), left = TAREAS.filter(t => FROM_CLIENT.includes(t[0]) && !(t[0] === 'dominio' && conEleka(s)) && !s.listo.includes(t[0])); bar.style.width = `${n / TAREAS.length * 100}%`; head.textContent = n === TAREAS.length ? 'Todo listo' : `${n} de ${TAREAS.length} listas`;
    const text = `Hola${p.contact ? ` ${p.contact}` : ''}, soy ${data.user} de ELEKA. Para avanzar con el sistema de ${p.name} me falta:\n${left.map(t => `• ${t[1].replace('comprado por el cliente', 'comprado a su nombre')}`).join('\n')}\n\nMe lo puede mandar por aquí. ¡Gracias!`;
    ask.replaceChildren(...(left.length ? [el('div', { className: 'row' }, whatsapp({ ...p, phone: p.phone || s.phone }, text, 'Pedírselo por WhatsApp') || '', btn('copy', 'Copiar lo que falta', { onclick: () => navigator.clipboard.writeText(text).then(() => toast('Mensaje copiado'), () => toast('No se pudo copiar')) }))] : []));
  };
  const s = draftOf(p);
  sellPage(p, 'Lo que falta', el('div', { className: 'goal' }, head, el('div', { className: 'bar2' }, bar)), s.entrega ? el('p', { className: s.entrega < Date.now() && listo(s) < TAREAS.length ? 'late' : 'muted', textContent: `Entrega: ${dayText(s.entrega)}` }) : null,
    ...TAREAS.map(([k, name]) => { const i = el('input', { type: 'checkbox', checked: s.listo.includes(k), onchange: () => { const now = draftOf(p).listo.filter(x => x !== k); saveSale(p, { listo: i.checked ? [...now, k] : now }); paint(); } }); return el('label', { className: 'tick task' }, i, tareaDe(s, [k, name])); }), ask);
  paint();
}

/* demo al gusto del dueño */
const HOURS = Array.from({ length: 49 }, (_, i) => i * 30), hourText = m => m === 1440 ? '12:00 de la noche' : `${Math.floor((m + 660) % 720 / 60) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'a. m.' : 'p. m.'}`;
function demoEdit(p, id) {
  const saved = data.demos.find(x => x.id === id); if (!saved) return sell(p);
  const base = DEMOS[saved.rubro], d = structuredClone(saved); d.extra = demoExtra(d.extra); let frame = null, timer; const stage = el('div', { className: 'stage' }), form2 = el('div');
  demoFrame(d).then(f => { frame = f; stage.replaceChildren(f); });
  const change = () => { dirty = true; clearTimeout(timer); timer = setTimeout(() => frame?.show({ ...d, extra: demoExtra(d.extra) }), 600); };
  const paint = () => {
    const x = d.extra, put = (k, v) => { if (v) x[k] = v; else delete x[k]; change(); };
    const text = (k, label, max, ph = '', tag = 'input') => { const i = el(tag, { maxLength: max, value: x[k] || '', placeholder: ph, oninput: () => put(k, i.value) }); return field(label, i); };
    const l1 = el('input', { maxLength: 44, value: x.l1 || base[0] }), l2 = el('input', { maxLength: 44, value: x.l1 ? x.l2 || '' : base[1] }); l1.oninput = l2.oninput = () => { x.l1 = l1.value || base[0]; x.l2 = l2.value; change(); };
    const list = el('div'), rows = (x.srv || base.slice(6)).map(r => [...r]);
    const store2 = () => { x.srv = rows.filter(r => r[0].trim()); if (!x.srv.length) delete x.srv; change(); };
    const draw = () => list.replaceChildren(...rows.map((r, i) => { const n = el('input', { maxLength: 40, value: r[0], 'aria-label': `Servicio ${i + 1}`, oninput: () => { r[0] = n.value; store2(); } }), m = number(r[1], { min: 5, max: 480, 'aria-label': `Minutos del servicio ${i + 1}`, oninput: () => { r[1] = m.value; store2(); } }); return el('div', { className: 'srvrow' }, n, m, el('small', { textContent: 'min' }), el('button', { type: 'button', 'aria-label': `Quitar servicio ${i + 1}`, onclick: () => { rows.splice(i, 1); store2(); draw(); } }, icon('x'))); }), rows.length < 10 ? btn('plus', 'Agregar servicio', { onclick: () => { rows.push(['', 30]); draw(); list.querySelectorAll('input')[rows.length * 2 - 2].focus(); } }) : '');
    draw();
    const time = (value, from, to) => { const s = el('select', {}, ...HOURS.filter(m => m >= from && m <= to).map(m => el('option', { value: m, textContent: hourText(m) }))); s.value = value; return s; };
    const a = time(x.open ?? 600, 0, 1380), b = time(x.shut ?? 1200, 60, 1440); a.onchange = b.onchange = () => { if (+b.value - +a.value < 60) return toast('La hora de cierre debe ser después de abrir'); x.open = +a.value; x.shut = +b.value; change(); };
    const staff = el('input', { maxLength: 110, value: (x.staff || []).join(', '), placeholder: 'Ana, Luis', oninput: () => { const v = staff.value.split(',').map(t => t.trim()).filter(Boolean); if (v.length) x.staff = v; else delete x.staff; change(); } });
    const home = el('input', { type: 'checkbox', checked: !!x.home, onchange: () => put('home', home.checked) });
    form2.replaceChildren(el('h3', { textContent: 'Portada' }), field('Frase grande', l1), field('Segunda línea', l2), text('promo', 'Aviso de arriba', 100, 'Martes: corte y barba'), el('h3', { textContent: 'Servicios' }), list,
      el('h3', { textContent: 'Horario' }), el('div', { className: 'two' }, field('Abre', a), field('Cierra', b)), field('Quiénes atienden, separados por comas', staff), text('about', 'Sobre el negocio', 280, 'Qué hace y qué lo hace especial', 'textarea'), text('dir', 'Dirección', 100), el('label', { className: 'tick' }, home, 'También atiende a domicilio'));
  };
  sellPage(p, 'Su demo, a su gusto', stage, el('form', { onsubmit: async e => {
    e.preventDefault(); const b = e.target.querySelector('.save .main'); b.disabled = true;
    try { d.extra = demoExtra(d.extra); dirty = false; const { views, seen_at, author, at, pide, ...body } = d; if (!LOCAL) delete body.slug; await saveDemo(body); demoReady(p, id); toast(LOCAL ? 'Guardado. Su enlace nuevo ya tiene los cambios' : 'Publicado. Su enlace ya muestra los cambios'); } catch { b.disabled = false; toast('No se pudo guardar. Inténtalo de nuevo.'); }
  } },
  form2, el('div', { className: 'row' }, btn('sparkles', 'Mejorar con IA', { onclick: () => leave() && improve(p, id) }), btn('brush', 'Logo y color', { onclick: () => leave() && demoSheet(p) }), btn('history', 'Volver a la original', { onclick: () => { d.extra = {}; paint(); change(); } })), el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: LOCAL ? 'Guardar cambios' : 'Publicar' }))));
  paint();
}

/* mejorar con IA: se pide, se mira y recién ahí se publica */
const IDEAS = [['Mejorar los textos', 'Mejora la frase de la portada y los textos para que suenen claros, cercanos y propios de este negocio. No cambies los servicios ni el horario.'], ['Sugerir servicios', 'Agrega servicios típicos de este rubro en el Perú que falten, con su duración normal. Deja los que ya están.'], ['Contar qué hace', 'Escribe una descripción corta del negocio usando solo lo que se sabe de él.'], ['Aviso para atraer clientes', 'Escribe un aviso corto para la parte de arriba que invite a reservar, sin inventar descuentos ni promociones.'], ['Más elegante', 'Haz que los textos y los colores se vean más elegantes y sobrios.'], ['Más alegre', 'Haz que los textos y los colores se vean más alegres y jóvenes.']];
function improve(p, id) {
  const saved = data.demos.find(x => x.id === id); if (!saved) return sell(p);
  let d = structuredClone(saved), frame = null, back = []; const stage = el('div', { className: 'stage' }), said = el('div', { 'aria-live': 'polite' }); d.extra = demoExtra(d.extra);
  demoFrame(d).then(f => { frame = f; stage.replaceChildren(f); });
  const wish = el('textarea', { maxLength: 800, disabled: !data.ia, 'aria-label': 'Qué quiere cambiar', placeholder: 'Ejemplo: agrega manicure de 40 minutos, abrimos de 9 a 9 y ponlo en verde' });
  const run = el('button', { type: 'button', className: 'main wide', disabled: !data.ia, onclick: () => ask(wish.value.trim()) }, icon('sparkles'), 'Mejorar');
  const undo = btn('history', 'Deshacer', { hidden: true, onclick: () => { d = back.pop(); undo.hidden = !back.length; dirty = !!back.length; publish.disabled = !back.length; said.replaceChildren(); frame?.show(d); } }), publish = el('button', { className: 'main wide', disabled: true, textContent: 'Publicar' });
  const chips = el('div', { className: 'chips' }, ...IDEAS.map(([name, text]) => el('button', { type: 'button', className: 'chip', disabled: !data.ia, textContent: name, onclick: () => ask(text) })));
  const busy = on => { for (const b of [run, wish, publish, undo, ...chips.children]) b.disabled = on; run.lastChild.textContent = on ? 'La IA está trabajando…' : 'Mejorar'; if (!on) publish.disabled = !back.length; };
  const ask = async pedido => {
    if (!pedido) return toast('Escribe o dicta qué quiere cambiar'); busy(true);
    try {
      const r = await call('POST', 'api/cambiar', { name: d.name, rubro: d.rubro, color: d.color || '', accent: d.accent || '', extra: demoExtra(d.extra), pedido }); if (!stage.isConnected) return;
      back.push(structuredClone(d)); d.extra = r.extra; if (r.color) { d.color = r.color; d.accent = r.accent; } wish.value = ''; undo.hidden = false; dirty = true; frame?.show(d);
      said.replaceChildren(el('p', {}, el('b', { textContent: 'Cambió: ' }), r.hecho), r.falta ? el('p', {}, el('b', { textContent: 'Falta: ' }), r.falta) : ''); $('s-body').scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { toast(e.code ? e.message : 'No hay conexión. Inténtalo de nuevo.'); }
    busy(false);
  };
  sellPage(p, 'Mejorar con IA', data.ia ? null : el('div', { className: 'cutnote' }, el('p', { textContent: LOCAL ? 'Falta conectar la IA. Funciona en el sistema de tu laptop o servidor, con una clave.' : 'Falta conectar la IA. Pon la clave en el archivo .env y vuelve a abrir el sistema.' }), el('div', { className: 'row' }, btn('pencil', 'Cambiar a mano', { onclick: () => demoEdit(p, id) }))),
    stage, said, el('form', { onsubmit: async e => {
      e.preventDefault(); publish.disabled = true;
      try { dirty = false; const { views, seen_at, author, at, pide, slug, ...body } = d; await saveDemo(body); demoReady(p, id); toast('Publicado. Su enlace ya muestra los cambios'); } catch { publish.disabled = false; toast('No se pudo guardar. Inténtalo de nuevo.'); }
    } }, undo, el('h3', { textContent: 'Ideas rápidas' }), chips, el('h3', { textContent: 'O pide lo que quiera' }), wish, data.ia ? dictate(wish) : null, run, el('p', { className: 'muted', textContent: 'Nada se publica hasta que toques Publicar.' }), el('div', { className: 'save' }, publish)));
}

/* precios del equipo y lista de ventas */
function priceEditor() {
  close(); active('b-mas'); const c = structuredClone(precios()); c.items ||= {}; c.mios ||= []; c.dominios ||= {};
  const say = k => { const q = VENTA.limpiarPrecios({ items: { [k]: c.items[k] }, mios: c.mios }).items[k]; return q ? Object.entries(q).map(([m, r]) => `${MODOS[m][0]}: ${rango(r)}`).join(', ') : 'Sin precio'; };
  const row = (x, mine) => {
    const small = el('small', { textContent: say(x.key) }), put = (m, i, v) => { const r = (c.items[x.key] ||= {}); (r[m] ||= ['', ''])[i] = v; small.textContent = say(x.key); };
    const box = el('details', { className: 'price' }, el('summary', {}, el('span', {}, x.name, small)), ...Object.entries(MODOS).map(([m, [name]]) => el('div', { className: 'range' }, el('span', { textContent: name }), ...['Desde', 'Hasta'].map((t, i) => { const n = number(c.items[x.key]?.[m]?.[i], { placeholder: t, 'aria-label': `${x.name}, ${name}, ${t.toLowerCase()}`, oninput: () => put(m, i, n.value) }); return n; }))),
      mine ? btn('trash-2', 'Quitar este extra', { onclick: () => { c.mios = c.mios.filter(y => y.key !== x.key); delete c.items[x.key]; dirty = true; box.remove(); } }) : null); return box;
  };
  const mine = el('div', {}, ...c.mios.map(x => row(x, true))), name = el('input', { maxLength: 60, placeholder: 'Nombre del extra' }), adv = number(c.adelanto, { max: 100 }), days = [0, 1].map(i => number(c.dias?.[i], { max: 365, placeholder: ['Desde', 'Hasta'][i], 'aria-label': `Días de entrega, ${['desde', 'hasta'][i]}` })), doms = TLDS.map(t => [t, number(c.dominios[t], { 'aria-label': `Precio al año de .${t}` })]);
  sheet('Precios', backBtn(), el('p', { className: 'muted', textContent: `En soles. Si pones "desde" y "hasta" se muestra como aproximado; si pones uno solo, es precio fijo. Lo que dejes vacío sale "Por confirmar".${LOCAL ? '' : ' Los ve y los usa todo el equipo.'}` }),
    el('form', { onsubmit: e => { e.preventDefault(); dirty = false; mutate('PUT', 'config', PRECIOS, VENTA.limpiarPrecios({ ...c, adelanto: adv.value, dias: days.map(x => x.value), dominios: Object.fromEntries(doms.map(([t, i]) => [t, i.value])) })); menu(); toast('Precios guardados'); } },
      el('h3', { textContent: 'Sistemas' }), ...SISTEMAS.map(x => row(x)), el('h3', { textContent: 'Extras' }), ...extrasDe({}).map(x => row(x)), mine,
      el('div', { className: 'addx' }, name, btn('plus', 'Agregar', { onclick: () => { const t = name.value.trim(); if (!t) return name.focus(); const x = { key: `y-${newId().slice(0, 8)}`, name: t }; c.mios.push(x); name.value = ''; dirty = true; mine.append(row(x, true)); mine.lastChild.open = true; } })),
      el('h3', { textContent: 'Para cerrar' }), field('Adelanto para empezar (%)', adv), el('div', { className: 'f' }, 'Días de entrega', el('div', { className: 'two' }, ...days)),
      el('h3', { textContent: 'Dominios, precio al año' }), el('p', { className: 'muted', textContent: 'Lo paga el cliente. Copia aquí lo que te cobra Namecheap.' }), ...doms.map(([t, i]) => el('div', { className: 'range one' }, el('span', { textContent: `.${t}` }), i)),
      el('div', { className: 'save' }, el('button', { className: 'main wide', textContent: 'Guardar precios' }))));
}
const saleShop = s => data.places.find(x => x.id === s.place_id || (s.src && x.src === s.src)) || shopBy(s.src) || { name: s.name, rubro: s.rubro, src: s.src, id: s.place_id, phone: s.phone, lat: map.getCenter().lat, lng: map.getCenter().lng };
const openSale = s => { const p = saleShop(s); sell({ ...p, rubro: p.rubro || RUBROS.find(r => r.name === p.category)?.key || s.rubro }); };
const saleRow = s => { const sold = s.status === 'vendido', late = sold && s.entrega && s.entrega < Date.now() && listo(s) < TAREAS.length; return el('button', { className: 'item', onclick: () => openSale(s) }, el('i', { className: `rub ${sold ? 'green' : 'yellow'}` }, icon(sold ? 'check' : 'hand-coins')), el('span', {}, el('strong', { textContent: s.name }), el('small', { className: late ? 'late' : '', textContent: sold ? [`${listo(s)} de ${TAREAS.length} listas`, s.entrega && `entrega ${new Date(s.entrega).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}`, s.author].filter(Boolean).join(', ') : [priceText(s) || nombreDe(precios(), s.system), s.author].filter(Boolean).join(', ') })), icon('chevron-right')); };
const toDeliver = () => data.sales.filter(s => s.status === 'vendido' && listo(s) < TAREAS.length).sort((a, b) => (a.entrega || 9e15) - (b.entrega || 9e15));
function allSales() {
  close(); active('b-mas'); const open1 = toDeliver(), done = data.sales.filter(s => s.status === 'vendido' && !open1.includes(s)), talk = data.sales.filter(s => s.status !== 'vendido').sort((a, b) => b.at - a.at), part = (t, l) => l.length ? el('section', {}, el('h3', { textContent: t }), ...l.map(saleRow)) : null;
  sheet('Cotizaciones y ventas', backBtn(), part('Por entregar', open1), part('En conversación', talk), part('Entregadas', done), data.sales.length ? null : el('p', { className: 'muted', textContent: 'Todavía no hay ninguna. En la ficha de un negocio toca "Vender ahora".' }));
}

/* ---------- más: todo lo que no es de cada visita ---------- */
$('b-mas').onclick = () => { if (tab('b-mas')) menu(); };
const backBtn = () => el('button', { className: 'btn return', onclick: menu }, icon('chevron-left'), 'Volver al menú');
function menu() {
  close(); active('b-mas');
  const row = (ic, title, sub, onclick) => el('button', { className: 'item', onclick }, el('i', { className: 'rub low' }, icon(ic)), el('span', {}, el('strong', { textContent: title }), el('small', { textContent: sub })), icon('chevron-right'));
  const w = week(0), many = (n, one, more, none) => n ? `${n} ${n === 1 ? one : more}` : none;
  sheet('Más',
    row('map-pin', 'Cambiar de lugar', `Ahora: ${$('zone-name').textContent}`, () => zones()),
    row('users', 'Resultados del equipo', many(w.total, 'visita esta semana', 'visitas esta semana', 'Sin visitas esta semana'), () => team(0)),
    row('hand-coins', 'Cotizaciones y ventas', many(data.sales.length, 'negocio', 'negocios', 'Todavía ninguna'), allSales),
    row('calculator', 'Precios', Object.keys(precios().items || {}).length ? 'Cambiar los precios del equipo' : 'Falta ponerlos', priceEditor),
    row('presentation', 'Demos preparadas', many(data.demos.length, 'demo', 'demos', 'Todavía ninguna'), allDemos),
    row('plus', 'Agregar negocio', 'Uno que no sale en el mapa', () => addShop()),
    row('pencil', 'Negocios corregidos y nuevos', many(data.edits.length, 'cambio del equipo', 'cambios del equipo', 'Todavía ninguno'), allEdits),
    row('layers', 'Qué se ve en el mapa', 'Negocios, recorridos y modo calle', () => $('b-layers').click()),
    row('route', track ? 'Detener recorrido' : 'Grabar recorrido', track ? 'Está grabando por dónde pasas' : 'Guarda con GPS por dónde pasas', () => { close(); $('b-track').click(); }),
    el('h3', { textContent: 'Datos y sesión' }), LOCAL && el('p', { className: 'muted', textContent: 'Versión de prueba: tus visitas se guardan solo en este celular y nadie más las ve. Guarda una copia para pasarlas al sistema definitivo.' }),
    el('div', { className: 'row' }, btn('download', 'Guardar copia', { onclick: backup }), !LOCAL && el('label', { className: 'btn' }, icon('clipboard-paste'), 'Cargar copia', el('input', { type: 'file', accept: '.json,application/json', className: 'file', onchange: e => e.target.files[0] && restore(e.target.files[0]) })),
      !LOCAL && btn('download', 'Todo en Excel', { href: 'api/export.csv', target: '_self', download: 'visitas.csv' }), !LOCAL && btn('download', 'Solo interesados', { href: 'api/export.csv?solo=interesados', target: '_self', download: 'interesados.csv' }),
      LOCAL && data.places.some(p => p.id.startsWith('ejemplo-')) && btn('trash-2', 'Quitar ejemplos', { onclick: () => { for (const p of data.places.filter(p => p.id.startsWith('ejemplo-'))) { mutate('DELETE', 'places', p.id); if (p.box && !inBox(p.box).length) mutate('DELETE', 'boxes', p.box); } menu(); toast('Listo, solo quedan tus visitas'); } }),
      btn('log-out', `Salir (${data.user || ''})`, { onclick: async () => {
        if (LOCAL && !confirm('Al salir se borran las visitas de este celular. ¿Ya guardaste una copia?')) return;
        if (outbox.length || track) return toast('Primero detén el recorrido y espera a que se envíen los cambios.');
        try { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); await s?.unsubscribe(); await call('POST', 'api/logout'); localStorage.clear(); location.reload(); } catch { toast('No hay conexión. Inténtalo de nuevo.'); }
      } })));
}
function allDemos() {
  close(); active('b-mas'); const rows = [...data.demos].sort((a, b) => b.at - a.at);
  sheet('Demos preparadas', backBtn(), ...(rows.length ? rows.slice(0, 100).map(d => { const b = el('button', { className: 'who demo-card', onclick: () => openDemoOf(d) }, logoView(d), el('span', {}, el('strong', { textContent: d.name }), el('small', { textContent: [rubroBy(d.rubro)?.name, d.views ? `la vieron ${d.views === 1 ? '1 vez' : `${d.views} veces`}` : ''].filter(Boolean).join(' · ') })), icon('chevron-right')); paintDemo(b, d); return b; }) : [el('p', { className: 'muted', textContent: 'Abre un negocio de belleza o mascotas y toca "Preparar su demo".' })]));
}
function allEdits() {
  close(); active('b-mas'); const rows = [...data.edits].sort((a, b) => b.at - a.at);
  sheet('Negocios corregidos y nuevos', backBtn(), ...(rows.length ? rows.map(e => el('button', { className: 'item', onclick: () => openShop(shopBy(e.id) || shopOf(e)) }, el('i', { className: 'rub low' }, icon(rubroBy(e.rubro)?.icon || 'store')),
    el('span', {}, el('strong', { textContent: e.name }), el('small', { textContent: [e.gone ? 'Ya no existe' : e.own ? 'Agregado' : 'Corregido', e.tipo, `${e.author}, ${fmt(e.at)}`].filter(Boolean).join(' · ') })), icon('chevron-right'))) : [el('p', { className: 'muted', textContent: 'Cuando la descripción de un negocio esté mal, abre su ficha y toca "Corregir".' })]));
}

$('b-add').onclick = async () => {
  if (!leave()) return;
  close(); toast('Buscando tu ubicación…');
  const p = await position(); if (!p) return;
  setFollow(false); go(p, 18.6); toast('Toca el cuadradito de la tienda.');
};
for (const b of document.querySelectorAll('nav button')) b.prepend(icon(b.dataset.icon));

/* ---------- notificaciones ---------- */
async function enablePush() {
  if (!('Notification' in window) || !navigator.serviceWorker || !window.PushManager)
    return toast('En iPhone: Compartir → Agregar a inicio, abre la app desde ese ícono y vuelve a intentarlo.');
  try {
    if (await Notification.requestPermission() !== 'granted') return toast('Las notificaciones están bloqueadas en tu navegador.');
    await subscribe(); toast('Notificaciones activadas');
  } catch { toast('No se pudieron activar las notificaciones. Inténtalo con conexión.'); }
}
async function subscribe() {
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(data.pushKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await call('POST', 'api/subs', s.toJSON());
}
navigator.serviceWorker?.register('sw.js').catch(() => {});
navigator.serviceWorker?.addEventListener('message', e => land(e.data));
// A dónde lleva cada aviso.
function land(id) {
  if (!leave()) return; if (id === 'hoy') return today();
  if (id.startsWith('demo-')) { const d = data.demos.find(d => d.id === id.slice(5)); return d && openDemoOf(d); }
  openPlace(id);
}

// La imagen que se compartió desde Facebook, Instagram o la galería entra directo a la demo que se estaba preparando.
async function receive() {
  history.replaceState(null, '', location.pathname);
  const c = await store('demos'), f = await (await c?.match('compartido'))?.blob(); if (!f) return; c.delete('compartido'); shared = f;
  const p = load('draft', null); if (p) return demoSheet(p);
  toast('Imagen recibida. Abre un negocio y toca "Preparar su demo".');
}

render(); showZone(); if (street1) setStreet(true);
sync().then(() => {
  if (!$('login').hidden) return;
  refreshShops(); if (!view) zones();
  if (location.hash.length > 1) land(location.hash.slice(1));
  if (location.search.includes('compartido')) receive();
  if (data.pushKey && 'Notification' in window && Notification.permission === 'granted') subscribe().catch(() => {});
});
navigator.permissions?.query({ name: 'geolocation' }).then(p => p.state === 'granted' && startGps()).catch(() => {});
}

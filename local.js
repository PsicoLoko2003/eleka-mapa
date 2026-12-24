'use strict';
// Versión de prueba para GitHub Pages: hace de servidor dentro del celular. Las visitas se guardan solo aquí.
globalThis.ELEKA_LOCAL = true;
{
  const ROOT = new URL('.', document.baseURI), real = globalThis.fetch.bind(globalThis), worker = new Worker(new URL('sectores.js', ROOT)), waiting = new Map(); let n = 0, examples = null;
  worker.onmessage = ({ data: [id, out, error] }) => { const [ok, no] = waiting.get(id); waiting.delete(id); error ? no(new Error(error)) : ok(out); };
  const ask = (...a) => new Promise((ok, no) => { waiting.set(++n, [ok, no]); worker.postMessage([n, ...a]); });
  maplibregl.addProtocol('eleka', async ({ url }) => { const [kind, z, x, y] = url.slice(8).split('/'); return { data: await ask('base', kind, +z, +x, +y) }; });
  const json = (o, status = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
  const stored = () => { try { return JSON.parse(localStorage.getItem('data')); } catch { return null; } };

  // Las visitas de ejemplo son inventadas y están en casas donde no hay un negocio conocido.
  async function seed(user) {
    const s = await (await real(new URL('ejemplos.json', ROOT))).json(), day = 864e5, now = Date.now(), out = { places: [], boxes: [], notes: [], moves: [], tracks: [], demos: [] };
    s.forEach((e, i) => {
      const id = `ejemplo-${String(i + 1).padStart(3, '0')}`, author = i % 3 ? user : 'Compañero de ejemplo', at = now - e.days * day - i * 6e5, category = RUBROS.find(r => r.key === e.rubro).name;
      out.boxes.push({ id: e.box, shape: e.shape, parts: 1, turn: 0, custom: 0 });
      out.places.push({ id, name: `Ejemplo ${i + 1}: ${category}`, status: e.status, reason: e.reason || '', lat: e.at[0], lng: e.at[1], category, contact: '', phone: '', email: '', address: '', src: null, website: '', links: [], scan: null, box: e.box, part: 0, photo: null, remind_at: e.back ? now + e.back * day : null, created_by: author, created_at: at });
      out.moves.push({ place_id: id, status: e.status, reason: e.reason || '', author, at });
      if (e.note) out.notes.push({ id: `${id}-nota`, place_id: id, text: e.note, status: e.status, author, at });
    });
    return out;
  }
  async function api(method, path, q, body) {
    const user = localStorage.getItem('usuario');
    if (path === 'login') {
      const name = String(JSON.parse(body).name || '').trim().slice(0, 40); if (!name) return json({ error: 'Escribe tu nombre' }, 400);
      if (document.getElementById('l-examples')?.checked) examples = await seed(name).catch(() => null);
      localStorage.setItem('usuario', name); navigator.storage?.persist?.().catch(() => {});
      return json({ user: name });
    }
    if (!user) return json({ error: 'Escribe tu nombre' }, 401);
    const m = /^(houses|shops)\/(\d+)\/(\d+)$/.exec(path); if (m) return json(await ask(m[1], +m[2], +m[3]));
    if (path === 'data') {
      if (q.get('rev') === '1' && !examples) return json({ same: true });
      const old = stored() || {}, all = { places: [], boxes: [], notes: [], moves: [], tracks: [], demos: [], edits: [], sales: [], config: [], ...old, rev: 1, user };
      if (examples) { for (const k in examples) all[k] = [...examples[k], ...all[k].filter(x => !examples[k].some(e => e.id && e.id === x.id))]; examples = null; }
      return json(all);
    }
    if (path === 'logout') { for (const k of ['fotos', 'demos']) await caches.delete(k); return json({ ok: 1 }); }
    if (method === 'PUT' || method === 'DELETE') return json({ ok: 1 }); // la app ya lo guardó en el celular
    return json({ error: 'No existe' }, 404);
  }
  globalThis.fetch = async (input, o = {}) => {
    const u = new URL(typeof input === 'string' ? input : input.url ?? input, ROOT), base = `${ROOT.pathname}api/`;
    if (u.origin !== location.origin || !u.pathname.startsWith(base)) return real(input, o);
    return api(o.method || 'GET', u.pathname.slice(base.length), u.searchParams, o.body);
  };
}

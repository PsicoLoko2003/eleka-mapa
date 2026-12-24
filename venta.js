// Vender en la visita: sistemas, precios, cotización, ventas y dominios. Lo usan el servidor (para validar) y la app.
// Los precios no están aquí: los llena el equipo en Más, Precios.
{
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const SISTEMAS = [
    { key: 'web', name: 'Página web', includes: ['Página web propia', 'Se ve bien en el celular', 'Botón de WhatsApp', 'Dirección y horario a la vista'] },
    { key: 'reservas', name: 'Web con reservas', includes: ['Página web propia', 'Reservas en línea a cualquier hora', 'Agenda del equipo en el celular'] },
    { key: 'medida', name: 'Sistema a medida', includes: ['Hecho para su forma de trabajar', 'Se usa en celular y computadora'] },
    ...RUBROS.filter(r => r.offer.includes(':')).map(r => { const [name, what] = r.offer.split(':'); return { key: r.key, name, includes: what.split(/,| y (?=[a-záéíóú ]+$)/).map(x => cap(x.trim())).filter(Boolean) }; }),
  ];
  const EXTRAS = [['chatbot', 'Chatbot de WhatsApp'], ['correo', 'Correo con su dominio'], ['carga', 'Carga de productos o clientes'], ['logo', 'Diseño de logo'], ['fotos', 'Fotos del local'], ['clases', 'Capacitación extra']].map(([key, name]) => ({ key: `x-${key}`, name }));
  const MODOS = { mes: ['Mensual', 'al mes'], anual: ['Anual', 'al año'], unico: ['Pago único', 'una sola vez'] };
  const MEDIOS = ['Yape', 'Plin', 'Transferencia', 'Efectivo'];
  const TAREAS = [['logo', 'Logo en buena calidad'], ['fotos', 'Fotos del local y del trabajo'], ['textos', 'Servicios, horarios y textos'], ['dominio', 'Dominio comprado por el cliente'], ['accesos', 'Accesos a sus redes o web actual'], ['armado', 'Sistema armado y revisado'], ['clase', 'Le enseñamos a usarlo'], ['publicado', 'Publicado y entregado']];
  const TLDS = ['com', 'pe', 'com.pe', 'net'];

  const cash = v => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 1e7 ? Math.round(n * 100) / 100 : null; };
  const text = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
  // Un rango puede venir con un solo lado: entonces es un precio fijo.
  const range = v => { if (!Array.isArray(v)) return null; let [a, b] = v.map(cash); a ??= b; b ??= a; return a == null ? null : a <= b ? [a, b] : [b, a]; };
  const known = new Set([...SISTEMAS, ...EXTRAS].map(x => x.key));
  const limpiarPrecios = o => {
    const items = {}, mine = (Array.isArray(o?.mios) ? o.mios : []).slice(0, 20).map(x => ({ key: /^y-[\w-]{4,20}$/.test(x?.key) ? x.key : '', name: text(x?.name, 60) })).filter(x => x.key && x.name);
    const keys = new Set([...known, ...mine.map(x => x.key)]);
    for (const [k, v] of Object.entries(o?.items || {})) if (keys.has(k)) { const row = {}; for (const m of Object.keys(MODOS)) { const r = range(v?.[m]); if (r) row[m] = r; } if (Object.keys(row).length) items[k] = row; }
    const adelanto = cash(o?.adelanto), dias = range(o?.dias), dominios = {}; for (const t of TLDS) { const n = cash(o?.dominios?.[t]); if (n != null) dominios[t] = n; }
    return { items, mios: mine, adelanto: adelanto == null ? null : Math.min(100, adelanto), dias: dias && dias.map(n => Math.min(365, Math.round(n))), dominios };
  };
  const extrasDe = c => [...EXTRAS, ...(c?.mios || [])];
  const nombreDe = (c, key) => [...SISTEMAS, ...extrasDe(c)].find(x => x.key === key)?.name || '';
  // Suma lo elegido en la forma de pago pedida. Un extra que solo tiene pago único se cobra aparte, una vez.
  const cotizar = (c, system, extras, mode) => {
    const sum = [0, 0], once = [0, 0], falta = []; let any = false;
    for (const k of [system, ...extras]) {
      const row = c?.items?.[k], r = row?.[mode], u = k !== system && mode !== 'unico' && row?.unico;
      if (r) { any = true; sum[0] += r[0]; sum[1] += r[1]; } else if (u) { once[0] += u[0]; once[1] += u[1]; } else falta.push(nombreDe(c, k));
    }
    return { total: any ? sum : null, once: once[1] ? once : null, falta };
  };
  const soles = n => `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const rango = r => r[0] === r[1] ? soles(r[0]) : `entre ${soles(r[0])} y ${soles(r[1])}`;
  const limpiarVenta = o => {
    const si = o?.hoy && typeof o.hoy === 'object' ? Object.fromEntries(Object.entries(o.hoy).filter(([, v]) => typeof v === 'boolean').slice(0, 20).map(([k, v]) => [k.slice(0, 80), v])) : {};
    const pair = v => range(v), d = Number(o?.entrega);
    return {
      src: text(o?.src, 64) || null, place_id: text(o?.place_id, 64) || null, name: text(o?.name, 120), rubro: text(o?.rubro, 20), phone: text(o?.phone, 40),
      system: SISTEMAS.some(x => x.key === o?.system) ? o.system : 'web', extras: (Array.isArray(o?.extras) ? o.extras : []).filter(x => typeof x === 'string' && x.length < 30).slice(0, 30), mode: Object.hasOwn(MODOS, o?.mode) ? o.mode : 'mes',
      total: pair(o?.total), once: pair(o?.once), hoy: si, pierde: cash(o?.pierde), ticket: cash(o?.ticket), dominio: text(o?.dominio, 80),
      status: o?.status === 'vendido' ? 'vendido' : 'cotizado', acordado: cash(o?.acordado), pagado: cash(o?.pagado), medio: MEDIOS.includes(o?.medio) ? o.medio : '', entrega: Number.isFinite(d) && d > 0 && d < 8e12 ? d : null,
      listo: (Array.isArray(o?.listo) ? o.listo : []).filter(k => TAREAS.some(t => t[0] === k)),
    };
  };
  const ascii = s => plainText(s).replace(/&/g, ' y ').replace(/[^a-z0-9 ]/g, ' ').trim();
  // Nombres posibles para su dominio, del más corto al más descriptivo.
  const nombresWeb = (name, city = '') => {
    const words = ascii(name.replace(/\./g, '')).split(/\s+/).filter(w => !/^(sac|eirl|srl|sa|the|el|la|los|las|de|del)$/.test(w)), all = words.join('').slice(0, 40), brief = words.slice(0, 2).join('').slice(0, 40), place = ascii(city).replace(/ /g, '');
    return [...new Set([all, brief, `${all}peru`, place && `${brief}${place}`, words.slice(0, 3).join('-')].filter(x => x && x.length > 2 && x.length < 50))];
  };
  // Dirección propia de cada demo: donpepe.eleka.me. Los nombres reservados son de ELEKA o se prestan a engaños.
  const DOMINIO = 'eleka.me', RESERVADOS = new Set('www app mapa service servicio servicios api admin panel crm mail correo webmail smtp imap pop ftp ns ns1 ns2 cdn static demo demos blog tienda soporte ayuda login cuenta cuentas pago pagos banco eleka test dev cpanel autodiscover autoconfig'.split(' '));
  const direccion = s => ascii(String(s || '').replace(/\./g, '')).replace(/ /g, '').slice(0, 30);
  const esDireccion = s => typeof s === 'string' && /^[a-z0-9]{3,34}$/.test(s) && !RESERVADOS.has(s);
  // Primera dirección que no esté usada: donpepe, donpepe2, donpepe3…
  const libre = (name, used) => { let base = direccion(name); if (!esDireccion(base)) base = `${base}web`; if (!esDireccion(base)) base = 'negocio'; for (let n = 1; ; n++) { const s = n === 1 ? base : `${base}${n}`; if (esDireccion(s) && !used(s)) return s; } };
  const limpiarDominio = s => { const t = plainText(s).trim().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '').replace(/[^a-z0-9.-]/g, ''); return t; };
  // "ocupado" es seguro. "libre" es seguro en .com y .net; en los demás dice "parece", porque solo se mira si está en uso.
  const revisarDominio = async d => {
    const get = (u, ms = 9000) => fetch(u, { signal: AbortSignal.timeout(ms), credentials: 'omit' }), tld = /\.(com|net)$/.exec(d)?.[1];
    if (tld) try { const r = await get(`https://rdap.verisign.com/${tld}/v1/domain/${d}`); if (r.status === 200) return 'ocupado'; if (r.status === 404) return 'libre'; } catch {}
    const r = await get(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=NS`); if (!r.ok) throw new Error('dns');
    const j = await r.json(); if (j.Status === 0) return 'ocupado'; if (j.Status === 3) return 'parece'; throw new Error('dns');
  };
  Object.assign(globalThis, { VENTA: { SISTEMAS, MODOS, MEDIOS, TAREAS, TLDS, extrasDe, nombreDe, cotizar, soles, rango, cash, limpiarPrecios, limpiarVenta, nombresWeb, DOMINIO, direccion, esDireccion, libre, limpiarDominio, revisarDominio,
    sistemaDe: key => { const r = RUBROS.find(x => x.key === key); return r?.beauty ? 'reservas' : SISTEMAS.some(s => s.key === key) ? key : key === 'hospital' ? 'medida' : 'web'; },
    comprarDominio: d => `https://www.namecheap.com/domains/registration/results/?domain=${encodeURIComponent(d)}`,
  } });
}

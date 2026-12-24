// Demo personalizada: textos por rubro, colores a partir del logo y armado del enlace. La usan la app y la página demo.html.
// Fotos y frases son de las demos de service.eleka.me. No lleva precios: los servicios y horarios son de ejemplo.
{
  // rubro: [frase, segunda línea, quién atiende, color, segundo color, fondo oscuro, [servicio, minutos]…]
  const D = {
    barberia: ['Tu corte, con tu barbero', 'y a tu hora.', 'Barbero', '#14382b', '#f0c078', 1, ['Corte clásico', 45], ['Corte + barba', 50], ['Perfilado de barba', 20], ['Corte niño', 30], ['Diseño de cejas', 15]],
    unas: ['Elige tus uñas', 'y reserva tu hora.', 'Manicurista', '#6b2a4e', '#c4668a', 0, ['Manicure clásica', 40], ['Manicure en gel', 60], ['Perlado', 60], ['Pedicure spa', 60]],
    cejas: ['Una mirada', 'que habla por ti.', 'Especialista', '#43365a', '#8a6fa8', 0, ['Diseño de cejas', 20], ['Laminado de cejas', 45], ['Lifting de pestañas', 60]],
    laser: ['Depilación láser,', 'a tu ritmo.', 'Especialista', '#284f52', '#3f8a8c', 0, ['Axilas', 20], ['Rostro', 25], ['Piernas', 50], ['Zona a elegir', 30]],
    masajes: ['Suelta el día.', 'Respira.', 'Terapeuta', '#234a49', '#4d8f86', 0, ['Masaje relajante', 60], ['Masaje terapéutico', 60], ['Reflexología', 45], ['Masaje deportivo', 60]],
    maquillaje: ['El evento empieza', 'con tu mejor versión.', 'Especialista', '#6a3049', '#b45f7d', 0, ['Maquillaje social', 75], ['Maquillaje de novia', 120], ['Peinado con ondas', 60], ['Prueba de maquillaje', 45]],
    podologia: ['Cuida tus pies,', 'paso a paso.', 'Especialista', '#2c4a59', '#4c86a0', 0, ['Evaluación podológica', 40], ['Cuidado de uñas', 45], ['Cuidado de durezas', 45], ['Reflexología podal', 30]],
    tatuajes: ['Tu idea, hecha tinta', 'a tu ritmo.', 'Artista', '#2b2523', '#d9a07c', 1, ['Sesión breve', 60], ['Sesión estándar', 120], ['Sesión extendida', 180]],
    estetica: ['Una pausa', 'para tu piel.', 'Especialista', '#5c3531', '#b0705f', 0, ['Limpieza facial profunda', 60], ['Diseño de cejas', 20], ['Lifting de pestañas', 60], ['Radiofrecuencia facial', 45]],
    spa: ['Baja el ritmo.', 'Vuelve a ti.', 'Terapeuta', '#264a40', '#558f7b', 0, ['Masaje relajante', 60], ['Masaje descontracturante', 60], ['Facial hidratante', 45], ['Piedras calientes', 75]],
    salon: ['Tu estilo,', 'a tu manera.', 'Estilista', '#5a3c22', '#b5762f', 0, ['Corte de dama', 45], ['Brushing', 40], ['Tinte de raíz', 90], ['Mechas o balayage', 150], ['Peinado para evento', 60]],
    mascotas: ['Baño y corte', 'a su medida.', 'Groomer', '#3d4d32', '#7c9950', 0, ['Baño pequeño', 60], ['Baño mediano', 75], ['Baño grande', 90], ['Baño y corte', 105]],
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = c => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const light = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  // Acerca un color al blanco o al negro hasta que se lea bien sobre el fondo.
  const until = (c, to, bg, min) => { for (let t = 0; t <= 1; t += .05) { const m = mix(c, to, t); if (contrast(m, bg) >= min) return m; } return to; };
  const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
  const tema = d => {
    const base = D[d.rubro] || D.salon, dark = !!base[5], color = isHex(d.color) ? d.color : base[3], second = isHex(d.accent) ? d.accent : isHex(d.color) ? d.color : base[4];
    if (dark) { const bg = until(color, '#000000', '#fbf6ea', 11), accent = until(second, '#ffffff', bg, 6.5); return { dark, bg, ink: '#fbf6ea', soft: mix('#fbf6ea', bg, .25), accent, line: mix(bg, '#ffffff', .2), btn: accent, btnInk: until(bg, '#000000', accent, 6), pbtn: bg, pbtnInk: '#fbf6ea', paper: '#fbf7ee', paperInk: until(color, '#000000', '#fbf7ee', 9), paperAccent: until(second, '#000000', '#fbf7ee', 4.6) }; }
    const clear = light(color) > .32; // un amarillo o un celeste no sirven para escribir: quedan de fondo y el texto va casi negro
    const bg = mix(color, '#ffffff', clear ? .82 : .9), ink = clear ? mix(color, '#141414', .9) : until(color, '#000000', bg, 9), btn = clear ? color : until(color, '#000000', '#ffffff', 7), btnInk = clear ? ink : '#ffffff', accent = until(second, '#000000', bg, 4.6);
    return { dark, bg, ink, soft: until(mix(ink, bg, .3), '#000000', bg, 5), accent, line: mix(color, '#ffffff', .72), btn, btnInk, pbtn: btn, pbtnInk: btnInk, paper: mix(color, '#ffffff', .965), paperInk: ink, paperAccent: accent };
  };
  const initials = name => { const w = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(x => x && !/^(de|la|el|los|las|del|y|barberia|barber|shop|salon|spa|nails|studio)$/i.test(plainText(x))); return ((w[0]?.[0] || name[0] || '?') + (w[1]?.[0] || '')).toUpperCase(); };
  const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  // El navegador agrega a cada webp un perfil de color de 480 bytes, más que el propio logo: aquí se queda solo la imagen.
  const bytesOf = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0)), chars = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return s; };
  const core = u => {
    if (!u.startsWith('data:image/webp')) return null;
    const b = bytesOf(u), v = new DataView(b.buffer);
    for (let i = 12; i + 8 <= b.length;) { const n = v.getUint32(i + 4, true); if (chars(b.subarray(i, i + 4)) === 'VP8 ') return b.slice(i + 8, i + 8 + n); i += 8 + n + (n & 1); }
    return null;
  };
  const webp = b => { const n = b.length + (b.length & 1), o = new Uint8Array(20 + n), v = new DataView(o.buffer); o.set([82, 73, 70, 70]); v.setUint32(4, 12 + n, true); o.set([87, 69, 66, 80, 86, 80, 56, 32], 8); v.setUint32(16, b.length, true); o.set(b, 20); return `data:image/webp;base64,${btoa(chars(o))}`; };
  // Lo que se cambió para este negocio. Solo se guarda lo que tenga; el resto sale del rubro.
  const demoExtra = o => {
    const out = {}, t = (k, max) => { const v = typeof o?.[k] === 'string' ? o[k].replace(/\s+/g, ' ').trim().slice(0, max) : ''; if (v) out[k] = v; };
    t('l1', 44); t('l2', 44); t('about', 280); t('dir', 100); t('promo', 100);
    const srv = (Array.isArray(o?.srv) ? o.srv : []).filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].trim()).slice(0, 10).map(([n, m]) => [n.trim().slice(0, 40), Math.min(480, Math.max(5, Math.round(Number(m)) || 30))]); if (srv.length) out.srv = srv;
    const staff = (Array.isArray(o?.staff) ? o.staff : []).filter(x => typeof x === 'string' && x.trim()).slice(0, 4).map(x => x.trim().slice(0, 24)); if (staff.length) out.staff = [...new Set(staff)];
    const a = Math.round(Number(o?.open)), b = Math.round(Number(o?.shut)); if (o?.open != null && o?.shut != null && a >= 0 && b <= 1440 && b - a >= 60) { out.open = a - a % 30; out.shut = b - b % 30; }
    if (o?.home === true) out.home = true;
    return out;
  };
  const facts = d => { const x = demoExtra(d.extra); return JSON.stringify([d.name, d.rubro, d.color || '', d.accent || '', ...(Object.keys(x).length ? [x] : [])]); };
  // Un QR guarda números casi sin desperdicio. Por eso la demo viaja como un solo número: datos, un cero y el logo.
  const digits = (d, logo) => { let h = '0x1'; for (const x of [...new TextEncoder().encode(facts(d)), 0, ...(logo || [])]) h += x.toString(16).padStart(2, '0'); return BigInt(h).toString(); };
  const fromDigits = s => { const h = BigInt(s).toString(16).slice(1), b = Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), z = b.indexOf(0); return [JSON.parse(new TextDecoder().decode(b.subarray(0, z))), z + 1 < b.length ? webp(b.slice(z + 1)) : '']; };
  Object.assign(globalThis, {
    demoCore: core, demoWebp: webp, demoDigits: digits,
    DEMOS: D, demoExtra, demoTema: tema, demoInitials: initials, isHex,
    ELEKA_WHATSAPP: '51904753738', // número público de service.eleka.me
    // La versión sin servidor lleva los datos dentro del enlace.
    demoPack: (d, logo) => b64(facts(d)) + (logo ? `.${logo.replace(/^data:image\/(\w+);base64,/, '$1.').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}` : ''),
    demoUnpack: s => {
      try {
        let parts, logo;
        if (/^n\d{20,6000}$/.test(s)) [parts, logo] = fromDigits(s.slice(1));
        else { const [text, type, image] = s.split('.'); parts = JSON.parse(unb64(text)); logo = image ? `data:image/${type};base64,${image.replace(/-/g, '+').replace(/_/g, '/')}` : ''; }
        const [name, rubro, color, accent, extra] = parts;
        return typeof name === 'string' && name && Object.hasOwn(D, rubro) ? { name: name.slice(0, 80), rubro, color, accent, extra: demoExtra(extra), logo: /^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(logo) ? logo : '' } : null;
      } catch { return null; }
    },
  });
}

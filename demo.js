'use strict';
// Página que ve el cliente: su negocio con el sistema de reservas de ELEKA. Todo pasa en este celular, no se reserva nada de verdad.
(async () => {
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const icon = (name, w = 2) => { const s = el('span', { className: 'ic' }); s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`; return s; };

const id = document.querySelector('meta[name=demo]')?.content || /\/d\/([\w-]{8,64})$/.exec(location.pathname)?.[1];
let d = null;
if (id) {
  try { const r = await fetch(`api/demo/${id}`); if (r.ok) { d = await r.json(); if (d.logo) d.logo = `api/demo/${id}/logo?v=${d.logo}`; } } catch {}
  if (!d && window.caches) try { // sin internet: la copia que guardó la app en el celular del vendedor
    const c = await caches.open('demos'), r = await c.match(`api/demo/${id}`), l = await c.match(`api/demo/${id}/logo`);
    if (r) { d = await r.json(); d.logo = l ? URL.createObjectURL(await l.blob()) : ''; }
  } catch {}
} else d = demoUnpack(location.hash.slice(1));
if (!d || !DEMOS[d.rubro]) { $('strip').remove(); $('who').remove(); return $('page').append(el('div', { className: 'gone' }, el('h1', { textContent: 'Esta demostración ya no está disponible' }), el('p', { textContent: 'Pídele un enlace nuevo a la persona de ELEKA que te visitó.' }))); }

const base = DEMOS[d.rubro], x = demoExtra(d.extra), role = base[2], services = x.srv || base.slice(6), [line1, line2] = x.l1 ? [x.l1, x.l2 || ''] : base, rubro = RUBROS.find(r => r.key === d.rubro), t = demoTema(d);
for (const [k, v] of Object.entries(t)) if (typeof v === 'string') document.documentElement.style.setProperty(`--${k}`, v);
document.body.classList.toggle('dark', t.dark);
document.title = `${d.name}, demostración de ELEKA`;
$('want').href = `https://wa.me/${ELEKA_WHATSAPP}?text=${encodeURIComponent(`Hola ELEKA, vi la demostración de ${d.name} y quiero el sistema de reservas.`)}`;

const logo = cls => { const box = el('span', { className: `logo ${cls || ''}` }, d.logo ? el('img', { src: d.logo, alt: '' }) : demoInitials(d.name)); box.querySelector('img')?.addEventListener('error', () => box.replaceChildren(demoInitials(d.name))); return box; };
const day = n => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() + n); return x; };
const dayName = n => n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : day(n).toLocaleDateString('es-PE', { weekday: 'long' }).replace(/^./, c => c.toUpperCase());
const longDay = n => (n < 2 ? `${dayName(n).toLowerCase()}, ` : '') + day(n).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const clock = m => `${Math.floor((m + 660) % 720 / 60) + 1}:${String(m % 60).padStart(2, '0')} ${m < 720 ? 'a. m.' : 'p. m.'}`.replace(/ /g, '\u00a0');
const staff = x.staff || [`${role} 1`, `${role} 2`];

// Agenda de ejemplo: horas ocupadas fijas por día, siempre las mismas.
const OPEN = x.open ?? 600, SHUT = x.shut ?? 1200, bookings = [];
for (let n = 0; n < 7; n++) staff.forEach((s, w) => { let m = OPEN + 30 * ((n + w) % 3); for (let i = 0; i < 4; i++) { const [name, min] = services[(n + w + i) % services.length]; if (m + min > SHUT) break; bookings.push({ n, s, m, min, name, who: `Cliente de ejemplo ${i * 2 + w + 1}` }); m += Math.ceil(min / 30) * 30 + 30 * (1 + (n + i + w) % 3); } });
const nowM = () => { const x = new Date(); return x.getHours() * 60 + x.getMinutes(); };
const free = (n, s, m, min) => m + min <= SHUT && (n > 0 || m > nowM() + 15) && !bookings.some(b => b.n === n && b.s === s && m < b.m + b.min && b.m < m + min);
const slots = (n, min, s) => { const out = []; for (let m = OPEN; m < SHUT; m += 30) { if (n === 0 && m <= nowM()) continue; const w = (s ? [s] : staff).find(x => free(n, x, m, min)); out.push([m, w]); } return out; };
const first = min => { for (let n = 0; n < 7; n++) { const s = slots(n, min).find(x => x[1]); if (s) return [n, s[0]]; } return [1, OPEN]; };

function client() {
  const [n, m] = first(services[0][1]), cta = el('button', { className: 'cta', onclick: () => book() }, 'Reservar mi cita', icon('chevron-right', 2.4));
  $('page').replaceChildren(
    el('header', {}, logo(), el('div', {}, el('strong', { textContent: d.name }), el('small', { textContent: rubro.name }))), x.promo ? el('p', { className: 'promo', textContent: x.promo }) : '',
    el('section', { className: 'hero' }, el('div', { className: 'photo' }, el('img', { src: `demo/${d.rubro}.webp`, alt: `Foto de ejemplo: ${rubro.name.toLowerCase()}` })),
      el('div', { className: 'say' }, el('h1', {}, `${line1} `, el('em', { textContent: line2 })), el('p', { className: 'next' }, `${services[0][0]}, ${services[0][1]} min. `, el('b', { textContent: `Libre ${dayName(n).toLowerCase()} a las ${clock(m)}` })), cta)),
    el('section', { className: 'list' }, el('h2', { textContent: 'Elige tu servicio' }), ...services.map(([name, min]) => el('button', { className: 'srv', onclick: () => book([name, min]) }, el('span', { textContent: name }), el('small', { textContent: `${min} min` }), icon('chevron-right')))),
    x.about || x.dir || x.home || x.open != null ? el('section', { className: 'list info' }, el('h2', { textContent: 'Sobre nosotros' }), x.about && el('p', { textContent: x.about }), x.open != null && el('p', {}, el('b', { textContent: 'Horario: ' }), `${clock(OPEN)} a ${clock(SHUT)}`), x.dir && el('p', {}, el('b', { textContent: 'Dirección: ' }), x.dir), x.home && el('p', {}, el('b', { textContent: 'También vamos a tu casa.' }))) : '',
    foot());
}
const foot = () => el('footer', {}, el('p', { textContent: `Demostración preparada por ELEKA para ${d.name}. No es su página oficial. Servicios, horarios, clientes y fotos son de ejemplo.` }), el('a', { href: $('want').href, target: '_blank', rel: 'noopener', textContent: 'Lo quiero para mi negocio' }));

function book(service) {
  const box = $('book'), s = { service, staff: '', n: null, m: null }; let seen = 0;
  const pick = (list, on, cls = '') => el('div', { className: `picks ${cls}` }, ...list.map(([label, value, off, sub]) => { const b = el('button', { disabled: !!off, onclick: () => { on(value); paint(); } }, label, sub && el('small', { textContent: sub })); return b; }));
  const step = (title, ...kids) => { box.replaceChildren(el('div', { className: 'b-top' }, seen++ && s.service ? el('button', { className: 'round', 'aria-label': 'Volver', onclick: back }, icon('chevron-left')) : el('span'), el('h2', { id: 'b-title', textContent: title }), el('button', { className: 'round', 'aria-label': 'Cerrar', onclick: () => box.close() }, icon('x'))), ...kids); };
  const back = () => { if (s.m !== null) s.m = null; else if (s.staffDone) s.staffDone = false; else s.service = null; paint(); };
  const paint = () => {
    if (!s.service) return step('¿Qué te hacemos?', pick(services.map(x => [x[0], x, false, `${x[1]} min`]), v => { s.service = v; }, 'one'));
    if (!s.staffDone) return step('¿Con quién?', pick([['Cualquiera', '', false, 'El primero que esté libre'], ...staff.map(x => [x, x])], v => { s.staff = v; s.staffDone = true; s.n = first(s.service[1])[0]; }, 'one'));
    if (s.m === null) {
      const list = slots(s.n, s.service[1], s.staff), some = list.some(x => x[1]);
      return step('Elige tu hora', el('div', { className: 'days', role: 'group', 'aria-label': 'Día' }, ...Array.from({ length: 7 }, (_, n) => { const b = el('button', { onclick: () => { s.n = n; paint(); } }, el('small', { textContent: n === 0 ? 'Hoy' : day(n).toLocaleDateString('es-PE', { weekday: 'short' }).slice(0, 3) }), String(day(n).getDate())); b.setAttribute('aria-pressed', n === s.n); return b; })),
        some ? pick(list.map(([m, w]) => [clock(m), m, !w]), v => { s.m = v; }, 'hours') : el('p', { className: 'none', textContent: 'Ese día ya no hay horas libres. Prueba otro día.' }));
    }
    const name = el('input', { maxLength: 60, autocomplete: 'name', placeholder: 'Escribe tu nombre', 'aria-label': 'Tu nombre' });
    const f = el('form', { onsubmit: e => { e.preventDefault(); const w = s.staff || slots(s.n, s.service[1]).find(x => x[0] === s.m)[1]; const b = { n: s.n, s: w, m: s.m, min: s.service[1], name: s.service[0], who: name.value.trim() || 'Tu primer cliente', fresh: true }; bookings.push(b); done(b); } },
      el('dl', {}, ...[['Servicio', s.service[0]], ['Con', s.staff || 'El primero que esté libre'], ['Día', longDay(s.n)], ['Hora', clock(s.m)]].flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])), name, el('button', { className: 'cta', textContent: 'Confirmar reserva' }));
    step('Confirma tu cita', f);
  };
  const done = b => {
    box.replaceChildren(el('div', { className: 'ok' }, el('span', { className: 'tick' }, icon('check', 3)), el('h2', { id: 'b-title', textContent: 'Tu cita está lista' }), el('p', { textContent: `${b.name} con ${b.s}, ${longDay(b.n)} a las ${clock(b.m)}` }),
      el('button', { className: 'cta', onclick: () => { box.close(); owner(b); } }, `Ver cómo le llega a ${d.name}`), el('button', { className: 'plain', textContent: 'Seguir viendo', onclick: () => box.close() })));
  };
  paint(); if (!box.open) box.showModal();
}
$('book').addEventListener('click', e => { if (e.target === $('book')) $('book').close(); });

function owner(fresh) {
  set('v-owner'); let n = fresh?.n ?? bookings.findLast(b => b.fresh)?.n ?? 0;
  const out = el('div');
  const paint = () => {
    const rows = bookings.filter(b => b.n === n).sort((a, b) => a.m - b.m);
    out.replaceChildren(el('div', { className: 'days own', role: 'group', 'aria-label': 'Día' }, ...Array.from({ length: 7 }, (_, i) => { const b = el('button', { onclick: () => { n = i; paint(); } }, el('small', { textContent: i === 0 ? 'Hoy' : day(i).toLocaleDateString('es-PE', { weekday: 'short' }).slice(0, 3) }), String(day(i).getDate())); b.setAttribute('aria-pressed', i === n); return b; })),
      el('p', { className: 'sum' }, el('b', { textContent: `${rows.length} citas` }), ` ${longDay(n)}`),
      ...rows.map(b => el('article', { className: b.fresh ? 'fresh' : '' }, el('time', { textContent: clock(b.m) }), el('div', {}, el('strong', { textContent: b.who }), el('small', { textContent: `${b.name}, ${b.min} min, con ${b.s}` })), b.fresh && el('em', { textContent: 'Nueva' }))));
  };
  paint();
  $('page').replaceChildren(el('header', {}, logo(), el('div', {}, el('strong', { textContent: d.name }), el('small', { textContent: 'Agenda del equipo' }))),
    fresh ? el('div', { className: 'ping', role: 'status' }, icon('bell'), el('span', {}, el('b', { textContent: 'Nueva reserva' }), `${fresh.who}: ${fresh.name}, ${clock(fresh.m)}`)) : null,
    el('section', { className: 'agenda' }, out, !bookings.some(b => b.fresh) && el('button', { className: 'plain', textContent: 'Haz una reserva de prueba y mírala llegar aquí', onclick: () => { set('v-client'); client(); book(); } })), foot());
  scrollTo(0, 0);
}
const set = v => { for (const b of $('who').children) b.setAttribute('aria-pressed', b.id === v); };
$('v-client').onclick = () => { set('v-client'); client(); scrollTo(0, 0); };
$('v-owner').onclick = () => owner();
client(); document.body.classList.add('ready');
addEventListener('hashchange', () => location.reload()); // la vista previa de la app cambia la dirección
})();

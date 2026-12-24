// Cuándo toca escribirle a un interesado. Lo usan la app y el servidor.
{
  const DAY = 864e5, PERU = 5 * 36e5; // Perú no cambia de hora
  const nine = (t, days) => Math.floor((t - PERU) / DAY) * DAY + PERU + days * DAY + 9 * 36e5; // 9 de la mañana, tantos días después
  globalThis.SEGUIR = [2, 7]; // días después de la última visita
  globalThis.esSeguimiento = text => /^Seguimiento (\d|terminado)/.test(text);
  // notes y moves son solo los de ese local. Devuelve qué mensaje sigue y desde cuándo, o null.
  globalThis.seguimiento = (p, notes, moves) => {
    if (p.status !== 'yellow') return null;
    const at = Math.max(p.created_at, ...moves.filter(m => m.status === 'yellow').map(m => m.at), ...notes.filter(n => !esSeguimiento(n.text)).map(n => n.at));
    const sent = notes.filter(n => n.at >= at && esSeguimiento(n.text)); if (sent.some(n => n.text.startsWith('Seguimiento terminado'))) return null;
    const step = sent.length + 1; if (step > SEGUIR.length) return null;
    const due = nine(at, SEGUIR[step - 1]);
    return { step, due: p.remind_at ? Math.max(due, nine(p.remind_at, 1)) : due }; // si quedaron en volver, primero la visita
  };
}

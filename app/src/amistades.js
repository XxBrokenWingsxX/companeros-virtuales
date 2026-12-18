// Amistades entre compas (4.11): la cercanía (0..1) que ya se guarda en vida.amistad['idA|idB'] ahora tiene niveles con nombre.
const NIVELES = [
  { nivel: 0, desde: 0, nombre: 'Se están conociendo', emoji: '👋' },
  { nivel: 1, desde: 0.12, nombre: 'Amigos', emoji: '💛' },
  { nivel: 2, desde: 0.4, nombre: 'Mejores amigos', emoji: '💞' },
  { nivel: 3, desde: 0.75, nombre: 'Inseparables', emoji: '💖' },
];
function nivelDe(v) { let n = NIVELES[0]; for (const x of NIVELES) if ((Number(v) || 0) >= x.desde) n = x; return n; }
// parejas conocidas, de más a menos cariño. nombres: { id: 'Capi' }; solo cuenta a los compas que existen
function parejas(amistad, nombres) {
  const r = [];
  for (const [k, v] of Object.entries(amistad || {})) {
    const [a, b] = k.split('|');
    if (!nombres[a] || !nombres[b] || !(v > 0)) continue;
    r.push({ a, b, nombreA: nombres[a], nombreB: nombres[b], valor: Math.min(1, v), ...nivelDe(v) });
  }
  return r.sort((x, y) => y.valor - x.valor);
}
// cuántas parejas hay en cada nivel (para los logros)
function conteos(amistad, nombres) {
  const c = { amigos: 0, mejores: 0, inseparables: 0 };
  for (const p of parejas(amistad, nombres)) { if (p.nivel >= 1) c.amigos++; if (p.nivel >= 2) c.mejores++; if (p.nivel >= 3) c.inseparables++; }
  return c;
}
module.exports = { NIVELES, nivelDe, parejas, conteos };

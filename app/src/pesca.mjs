// Pesca tranquila: lógica PURA (sin Electron ni pantalla; Norma 3). Datos en app/pesca.json; dibujo en renderer/puzles.js.
// Todo lo que sorteia recibe `rng` (por defecto Math.random) para poder probarlo con números fijos.
const entre = (a, b, rng) => a + rng() * (b - a);
const limita = (n, a, b) => Math.max(a, Math.min(b, n));

// errores del contrato de los datos: [] si todo cuadra
export function validar(d) {
  const e = [], ids = new Set();
  if (!(d?.lanzamientos >= 1)) e.push('lanzamientos debe ser 1 o más');
  if (!Array.isArray(d?.espera) || d.espera[0] <= 0 || d.espera[1] < d.espera[0]) e.push('espera: [mínimo, máximo] en segundos');
  if (!(d?.ventanaPica > 0.5)) e.push('ventanaPica debe ser mayor a 0.5 s (si no, no da tiempo de tocar)');
  const c = d?.carrete || {};
  if (!(c.vuelta > 0.5 && c.zonaMin > 0 && c.zonaMax >= c.zonaMin && c.zonaMax < 1)) e.push('carrete mal configurado');
  for (const p of d?.peces || []) {
    if (ids.has(p.id)) e.push('pez repetido: ' + p.id); ids.add(p.id);
    if (!(p.rareza > 0)) e.push(`${p.id}: rareza > 0`);
    if (!(p.dificultad >= 0 && p.dificultad <= 1)) e.push(`${p.id}: dificultad entre 0 y 1`);
  }
  if (!(d?.peces || []).some((p) => !p.noche && p.puntos > 0)) e.push('debe haber peces de día');
  const pr = d?.premio || [];
  if (!pr.length || pr[0][0] !== 0 || pr.some((x, i) => i && (x[0] <= pr[i - 1][0] || x[1] < pr[i - 1][1]))) e.push('premio: [[0,0], …] con puntos y galletas crecientes');
  if (pr.some((x) => x[1] > 4)) e.push('premio: la base no pasa de 4 (la economía lo duplica: hasta +8 🍪)');
  return e;
}

// ¿es de noche para los peces? (de 8 pm a 6 am). `hora` = 0..23
export const esNoche = (hora) => hora >= 20 || hora < 6;

// sortea el pez que pica: los de noche solo salen de noche; más difícil = más raro
export function elegirPez(d, { hora = 12 } = {}, rng = Math.random) {
  const noche = esNoche(hora), lista = d.peces.filter((p) => !p.noche || noche);
  const total = lista.reduce((s, p) => s + p.rareza * (p.noche ? 1.6 : 1), 0);
  let r = rng() * total;
  for (const p of lista) { r -= p.rareza * (p.noche ? 1.6 : 1); if (r <= 0) return p; }
  return lista[lista.length - 1];
}

// cuánto se espera a que pique (segundos)
export const esperar = (d, rng = Math.random) => entre(d.espera[0], d.espera[1], rng);

// la zona buena del carrete (0..1): más ancha con peces fáciles
export function zonaCarrete(d, pez, rng = Math.random) {
  const { zonaMin, zonaMax } = d.carrete, ancho = zonaMax - (zonaMax - zonaMin) * (pez?.dificultad || 0);
  return { inicio: entre(0.05, 0.95 - ancho, rng), ancho };
}

// vaivén del marcador: posición 0..1 en el tiempo t (triangular); los peces difíciles tiran más rápido
export function marcador(d, pez, t) {
  const vuelta = d.carrete.vuelta * (1 - 0.35 * (pez?.dificultad || 0)), k = (t / vuelta) % 2;
  return k < 1 ? k : 2 - k;
}
export const acierta = (pos, zona) => pos >= zona.inicio && pos <= zona.inicio + zona.ancho;

// galletas base (0..4) según los puntos juntados; el pago real lo decide la economía (casa.js 'puzle')
export function baseDePremio(d, puntos) { let b = 0; for (const [p, base] of d.premio) if (puntos >= p) b = base; return limita(b, 0, 4); }

// el libro de peces (vida.pesca): { peces: { id: cuántos }, mejor: puntos }. Devuelve el libro nuevo y si el pez era nuevo.
export function registrar(libro, pez) {
  const peces = { ...(libro?.peces || {}) }, nuevo = !peces[pez.id];
  peces[pez.id] = (peces[pez.id] || 0) + 1;
  return { libro: { ...libro, peces }, nuevo };
}
export const mejorar = (libro, puntos) => ({ ...libro, mejor: Math.max(libro?.mejor || 0, puntos) });
export const completo = (d, libro) => d.peces.filter((p) => libro?.peces?.[p.id]).length;

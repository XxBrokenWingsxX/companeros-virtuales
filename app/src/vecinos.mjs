// Cuartos vecinos de la casita (4.20.0, puro: sin Electron ni pantalla).
// Plano: cuarto/catalogo.json → cuartos[id].plano = { col, fila }. Ritmo de las fotos: catalogo.json → vecinos.
// Lo usa cuarto/cuarto.js para decidir qué cuarto se asoma por la puerta, cuándo se vuelve a tomar su foto viva
// y por dónde cruzan los compas. Cualquier zona nueva solo necesita su `plano` para entrar aquí.

const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];   // derecha, izquierda, abajo, arriba (orden de preferencia)
const distancia = (p, q) => Math.abs(p.col - q.col) + Math.abs(p.fila - q.fila);

// Cuartos pegados en el plano (arriba, abajo, a los lados), solo los que pasan `abierto(id)`.
export function vecinosDe(cuartos, id, abierto = () => true) {
  const p = cuartos?.[id]?.plano; if (!p) return [];
  const out = [];
  for (const [dx, dy] of LADOS) for (const [k, c] of Object.entries(cuartos)) {
    if (k !== id && c.plano && c.plano.col === p.col + dx && c.plano.fila === p.fila + dy && abierto(k)) out.push({ id: k, dx, dy });
  }
  return out;
}

// Qué cuarto se ve por la puerta: el que acabas de dejar si queda pegado; si no, el vecino abierto más cercano;
// si no hay vecinos abiertos, el cuarto abierto más cercano del plano (la puerta lleva a cualquiera). null si no hay ninguno.
export function asomo(cuartos, id, { abierto = () => true, anterior = null } = {}) {
  const p = cuartos?.[id]?.plano; if (!p) return null;
  const vec = vecinosDe(cuartos, id, abierto);
  if (anterior && vec.some((v) => v.id === anterior)) return anterior;
  if (vec.length) return vec[0].id;
  const resto = Object.entries(cuartos).filter(([k, c]) => k !== id && c.plano && abierto(k)).sort((a, b) => distancia(p, a[1].plano) - distancia(p, b[1].plano));
  return resto[0]?.[0] || null;
}

// Ritmo de la foto viva según el modo. `casaCompleta` refresca seguido y guarda más fotos (pesa más).
export const RITMO = { normal: { cadaMs: 20000, minMs: 1500, maxFotos: 2, ancho: 192, alto: 352 }, casaCompleta: { cadaMs: 1000, minMs: 250, maxFotos: 6, ancho: 256, alto: 480 } };
export function ritmo(cfg, casaCompleta) { const base = RITMO[casaCompleta ? 'casaCompleta' : 'normal']; return { ...base, ...(cfg?.[casaCompleta ? 'casaCompleta' : 'normal'] || {}) }; }

// ¿Toca volver a tomar la foto? foto = { t, version } o nada. `version` cambia cuando cambia lo que hay en ese cuarto
// (muebles, compas que entran o salen, día/noche). `vivo` = hay alguien despierto ahí (se mueve aunque la versión no cambie).
export function debeRefrescar(foto, ahora, r, version, vivo = false) {
  if (!foto) return true;
  const edad = ahora - foto.t;
  if (edad < r.minMs) return false;
  if (foto.version !== version) return true;
  return vivo && edad >= r.cadaMs;
}

// Fotos que sobran (las menos usadas), sin tocar las de `guardar`. fotos: Map id → { usada }.
export function sobrantes(fotos, max, guardar = new Set()) {
  const lista = [...fotos.entries()].filter(([id]) => !guardar.has(id)).sort((a, b) => a[1].usada - b[1].usada);
  const libres = Math.max(0, max - guardar.size);
  return lista.slice(0, Math.max(0, lista.length - libres)).map(([id]) => id);
}

// Puntos para cruzar la puerta a la vista: `frente` es donde se para el compa antes de entrar
// y `tras` queda detrás de la pared (la pared lo tapa: se ve que entra por la puerta). puerta = { lado:'fondo', x } | { lado:'izq', z }.
export const PARED = { fondo: -3.5, izq: -5.0 };
export function puntosPuerta(p, hondo = 1.0) {
  if (p?.lado === 'izq') return { frente: { x: PARED.izq + 0.7, z: p.z || 0 }, tras: { x: PARED.izq - hondo, z: p.z || 0 } };
  const x = Number.isFinite(p?.x) ? p.x : 3.3;
  return { frente: { x, z: PARED.fondo + 0.6 }, tras: { x, z: PARED.fondo - hondo } };
}

// Ruta de un cuarto a otro: sin cruce a la vista sale por la puerta y aparece en la otra (como antes);
// con cruce, entra por la puerta, cambia de cuarto detrás de la pared y sale por la puerta de allá.
// Devuelve pasos con { x, z } y, en el que cambia de cuarto, { cambia }.
export function rutaCruce(de, a, puertaDe, cruce = true) {
  if (de === a) return [];
  const p = puntosPuerta(puertaDe(de)), q = puntosPuerta(puertaDe(a));
  if (!cruce) return [{ ...p.frente }, { cambia: a, ...q.frente }];
  return [{ ...p.frente }, { ...p.tras, cruzando: true }, { cambia: a, ...q.tras, cruzando: true }, { ...q.frente }];
}

// Huella de lo que se ve en un cuarto (para saber si la foto quedó vieja).
export function versionCuarto(estado, id, compas = [], noche = false) {
  const ps = (estado?.piezas || []).filter((m) => m.cuarto === id).map((m) => [m.id, m.tipo, m.x, m.z, m.y, m.rot, m.esc, m.lado, m.apagada ? 1 : 0].join(':'));
  const c = estado?.cuartos?.[id] || {};
  return [noche ? 'n' : 'd', c.papel, c.piso, JSON.stringify(c.puerta || null), ps.join(','), compas.slice().sort().join(',')].join('|');
}

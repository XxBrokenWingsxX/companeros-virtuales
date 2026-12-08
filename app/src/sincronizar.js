// Sincronizar el progreso con otra compu (PC <-> Android) por la red de casa. Sin Electron, sin disco: solo decide qué responder.
// El cel manda su progreso con { t: 'progreso-sync', vida, base } y la PC contesta { t: 'progreso-datos', vida, base }.
// La PC es quien mezcla (así el resultado es el mismo de siempre) y recuerda la última base por cada cel.
const { mezclar } = require('./mezcla-progreso');

// solo viaja lo que importa del progreso; el diario y las fotos NO se sincronizan
const PARTES = ['galletas', 'amistad', 'juegos', 'casa'];
const recortar = (vida) => { const o = {}; for (const k of PARTES) if (vida?.[k] !== undefined) o[k] = JSON.parse(JSON.stringify(vida[k])); return o; };

function atender(vidaPC, m, baseGuardada) {
  if (!m || m.t !== 'progreso-sync' || !m.vida || typeof m.vida !== 'object') return { error: 'mensaje de sincronización inválido' };
  const base = baseGuardada || null;               // la base la guarda la PC por cada cel (si no hay, es la primera vez)
  const { vida, resumen } = mezclar(recortar(vidaPC), recortar(m.vida), base, { preferir: 'local' });
  const mezclado = recortar(vida);
  return { vidaNueva: mezclado, base: mezclado, resumen, respuesta: { t: 'progreso-datos', vida: mezclado, resumen } };
}
module.exports = { atender, recortar, PARTES };

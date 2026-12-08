// Sincronizar el progreso con otra compu (PC <-> Android) por la red de casa. Sin Electron, sin disco: solo decide qué responder.
// El cel manda su progreso con { t: 'progreso-sync', vida, base } y la PC contesta { t: 'progreso-datos', vida, base }.
// La PC es quien mezcla (así el resultado es el mismo de siempre) y recuerda la última base por cada cel.
const { mezclar } = require('./mezcla-progreso');
const { piezas: PIEZAS } = require('../cuarto/catalogo.json');
const SABE = 480;   // hasta qué muebles conoce esta versión (campo "nueva" del catálogo); el cel lo manda en su mensaje

// solo viaja lo que importa del progreso; el diario y las fotos NO se sincronizan
const PARTES = ['galletas', 'amistad', 'juegos', 'casa'];
const recortar = (vida) => { const o = {}; for (const k of PARTES) if (vida?.[k] !== undefined) o[k] = JSON.parse(JSON.stringify(vida[k])); return o; };

function atender(vidaPC, m, baseGuardada) {
  if (!m || m.t !== 'progreso-sync' || !m.vida || typeof m.vida !== 'object') return { error: 'mensaje de sincronización inválido' };
  const base = baseGuardada || null;               // la base la guarda la PC por cada cel (si no hay, es la primera vez)
  const { vida, resumen } = mezclar(recortar(vidaPC), recortar(m.vida), base, { preferir: 'local' });
  const mezclado = recortar(vida);
  // un cel sin actualizar truena al dibujar muebles que no conoce: esos se quedan solo en la PC (y fuera de la base, para no darlos por vendidos)
  const cel = recortar(mezclado);
  if (cel.casa?.piezas) cel.casa.piezas = cel.casa.piezas.filter((p) => !(PIEZAS[p.tipo]?.nueva > (m.sabe || 0)));
  return { vidaNueva: mezclado, base: cel, resumen, respuesta: { t: 'progreso-datos', vida: cel, resumen } };
}
module.exports = { atender, recortar, PARTES, SABE };

// Zona Sala de recuerdos (4.23, cv nuevo zona). Lógica PURA: sin Electron ni pantalla (Norma 3).
// Cuarto fijo "recuerdos" del catálogo; sus objetos están en zonas.json → zonas.recuerdos.objetos.
// Junta lo que la casita dibuja: insignia del buzón (sinLeer) y brillo de la cajita (hayRecuerdo). Los recuerdos salen de src/recuerdos.js.
const { recuerdosDelDia } = require('./recuerdos');

// fuentes = { fotos, diario, buzon, dias } (ya leídas); activo = ajuste casa.salaRecuerdos
function estado(fuentes = {}, hoy = new Date(), activo = true) {
  const sinLeer = (fuentes.buzon || []).filter((e) => e && e.leido === false).length;
  if (!activo) return { sinLeer, hayRecuerdo: false, recuerdos: [] };
  const recuerdos = recuerdosDelDia(fuentes, hoy);
  return { sinLeer, hayRecuerdo: recuerdos.length > 0, recuerdos };
}
module.exports = { estado };

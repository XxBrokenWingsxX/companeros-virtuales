// Zona Cuarto de la compu: pegamento puro entre main y la casita (Norma 3: sin Electron ni pantalla).
// Reglas y textos: src/cuarto-compu.js + cuarto-compu.json. Objetos: zonas.json → zonas.cuartocompu.
const cc = require('./cuarto-compu');

// lo que la casita recibe en estado.zonas.datos.cuartocompu: insignia (n) y brillos de los objetos
function estado(diag = { problemas: [] }, reparto = []) {
  const ids = new Set(diag.problemas.map((p) => p.id)), a = cc.aviso(diag.problemas);
  return { n: a.n, mal: a.foquito, pilaBaja: ids.has('pila'), calor: ids.has('gpu') || ids.has('cpu'), texto: a.texto, frases: cc.CFG.frases, emojis: cc.CFG.emojis, problemas: diag.problemas.map(({ id, lugar, texto, pregunta, accion }) => ({ id, lugar, texto, pregunta, accion })), reparto };
}
module.exports = { estado };

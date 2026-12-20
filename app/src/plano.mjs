// Plano de la casita (puro: sin Electron ni pantalla). Datos: cuarto/catalogo.json → cuartos[id].plano = { col, fila }.
// Dice hacia dónde queda un cuarto respecto a otro, para que la cámara se deslice hacia allá.
const sign = (n) => (n > 0) - (n < 0);

// { dx, dy } con -1/0/1: dx>0 = el cuarto destino queda a la derecha, dy>0 = abajo. Sin plano o mismo cuarto: { 0, 0 }.
function direccion(cuartos, de, a) {
  const p = cuartos?.[de]?.plano, q = cuartos?.[a]?.plano;
  if (!p || !q || de === a) return { dx: 0, dy: 0 };
  const dx = q.col - p.col, dy = q.fila - p.fila;
  // si hay más distancia a un lado que al otro, manda ese eje (la cámara se mueve en una sola dirección)
  return Math.abs(dx) >= Math.abs(dy) ? { dx: sign(dx), dy: 0 } : { dx: 0, dy: sign(dy) };
}
export { direccion };

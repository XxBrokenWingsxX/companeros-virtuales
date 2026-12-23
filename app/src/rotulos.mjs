// Letreros flotantes de las zonas en pantalla chica: lógica pura (sin three ni pantalla).
// Recibe rectángulos en píxeles de pantalla (centro x,y y tamaño w,h) y devuelve cuánto subir cada letrero (px; negativo = bajar)
// para que no se encimen entre sí, ni con los controles fijos (bloqueos), ni se salgan de la pantalla.
const choca = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1;
export function acomodar(items, { alto = Infinity, bloqueos = [], paso = 4 } = {}) {
  const sube = items.map(() => 0), orden = items.map((_, i) => i).sort((a, b) => items[b].y - items[a].y);   // de abajo hacia arriba
  const puestos = [...bloqueos];
  for (const i of orden) {
    const it = items[i];
    const cabe = (d) => { const r = { ...it, y: it.y - d }; return r.y - r.h / 2 >= 0 && r.y + r.h / 2 <= alto && !puestos.some((p) => choca(p, r)); };
    let hallado = null;
    for (let n = 0; n <= 400 && hallado === null; n++) { const d = Math.ceil(n / 2) * paso * (n % 2 ? 1 : -1); if (cabe(d)) hallado = d; }   // 0, +4, -4, +8, -8…
    sube[i] = hallado ?? 0;
    puestos.push({ x: it.x, y: it.y - sube[i], w: it.w, h: it.h });
  }
  return sube;
}
// ¿se encima algún par? (para pruebas y para cv android-ui)
export function encimados(rects) {
  const mal = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (choca(rects[i], rects[j])) mal.push([i, j]);
  return mal;
}

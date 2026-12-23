// Letreros flotantes de las zonas en pantalla chica: lógica pura (sin three ni pantalla).
// Recibe rectángulos en píxeles de pantalla y devuelve cuánto subir cada uno (px) para que no se encimen.
// items: [{ x, y, w, h }] (centro). Devuelve un arreglo de subidas (px, >= 0) en el mismo orden.
export function acomodar(items, { alto = Infinity, paso = 4 } = {}) {
  const sube = items.map(() => 0), orden = items.map((_, i) => i).sort((a, b) => items[b].y - items[a].y);   // de abajo hacia arriba
  const puestos = [];
  for (const i of orden) {
    const it = items[i];
    for (let n = 0; n < 200; n++) {
      const y = it.y - sube[i];
      const choca = puestos.find((p) => Math.abs(p.x - it.x) < (p.w + it.w) / 2 - 1 && Math.abs(p.y - y) < (p.h + it.h) / 2 - 1);
      if (!choca) break;
      sube[i] += Math.max(paso, (choca.y - y) + (choca.h + it.h) / 2 - 1 > 0 ? Math.ceil((choca.h + it.h) / 2 - Math.abs(choca.y - y)) : paso);
    }
    puestos.push({ x: it.x, y: it.y - sube[i], w: it.w, h: it.h });
  }
  return sube;
}
// ¿se encima algún par? (para pruebas y para cv android-ui)
export function encimados(rects) {
  const mal = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 1) mal.push([i, j]);
  }
  return mal;
}


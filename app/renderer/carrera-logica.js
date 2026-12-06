// Lógica pura de la carrera (sin pantalla): así se puede simular miles de veces en una prueba de node.
// Justicia: todos salen del MISMO punto (centro) y llegan al MISMO punto, con la misma regla de velocidad
// (sin importar el tamaño ni la especie). Antes los grandes (Tibu) salían de salida + w/2 y ganaban ~90%.
export const SALIDA_CENTRO = 200;
export const nuevaVel = () => 90 + Math.random() * 120;
export const nuevoEmpujon = () => 0.4 + Math.random() * 0.5;
// Simula una carrera completa; devuelve el índice del ganador.
export function simular(n, meta = 1200, dt = 1 / 60, azar = Math.random) {
  const x = Array(n).fill(SALIDA_CENTRO), vel = x.map(() => 90 + azar() * 120), emp = x.map(() => 0.4 + azar() * 0.5);
  for (let t = 0; t < 120; t += dt) {
    for (let i = 0; i < n; i++) {
      emp[i] -= dt; if (emp[i] <= 0) { emp[i] = 0.4 + azar() * 0.5; vel[i] = 90 + azar() * 120; }
      x[i] += vel[i] * dt;
    }
    const g = x.findIndex((v) => v >= meta); if (g >= 0) return g;
  }
  return 0;
}

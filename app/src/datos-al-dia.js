// Pone al día los ajustes guardados por una versión anterior (3.x, 4.x). Lógica pura, sin Electron ni disco:
// main.js la llama al arrancar y las pruebas la usan con datos de versiones viejas (pruebas/datos-viejos).
// Devuelve true si cambió algo (entonces main guarda).
const habitat = require('./habitat');
const ZONAS = require('./zonas');
const { nuevaMascota } = require('./ajustes');

function datosAlDia(A) {
  // ajustes nuevos de versiones posteriores
  A.gaming = { activo: true, energia: true, prioridad: true, onedrive: true, sincronizadores: true, saludo: true, lol: true, juegos: [], ...(A.gaming || {}) };
  let cambio = false;
  // 3.4.0: lo que había elegido antes (batería, CPU, estirarse) pasa a las opciones nuevas, una sola vez
  if (habitat.migrar(A)) cambio = true;
  if (ZONAS.migrarMundo(A)) cambio = true;
  // mascotas nuevas que salieron después de instalar (como Serpi): aparecen apagaditas en la lista
  for (const k of ['serpi', 'mailo']) if (!A.mascotas.some((m) => m.kind === k)) { A.mascotas.push(nuevaMascota(k, { activo: false })); cambio = true; }
  return cambio;
}

module.exports = { datosAlDia };

// Cola de salida: lo que mandamos a otra compu y todavía no confirmó que recibió (porque estaba suspendida o apagada).
// Se guarda en salida.json, se reintenta cuando se reconecta y se tira a los 3 días. Puro: sin Electron ni red.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MAX = 50, VIDA_MS = 3 * 24 * 3600 * 1000;

function crearCola({ carpeta, ahora = Date.now, log = () => {} }) {
  const archivo = path.join(carpeta, 'salida.json');
  const leer = () => { try { const l = JSON.parse(fs.readFileSync(archivo, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; } };
  const vivos = () => leer().filter((e) => ahora() - e.t < VIDA_MS);
  const escribir = (l) => { try { fs.writeFileSync(archivo, JSON.stringify(l.slice(-MAX))); } catch (e) { log('cola de salida', e.message); } };
  return {
    // guarda `obj` para `para` con una clave nueva y devuelve lo que hay que mandar (obj + clave)
    encolar(para, obj) {
      const clave = crypto.randomUUID();
      escribir([...vivos(), { clave, para, t: ahora(), obj: { ...obj, clave } }]);
      return { ...obj, clave };
    },
    pendientesDe: (para) => vivos().filter((e) => e.para === para).map((e) => e.obj),
    // la otra compu dijo "recibido": se saca de la cola
    confirmar(clave) { const l = leer(), n = l.filter((e) => e.clave !== clave); if (n.length !== l.length) escribir(n); return n.length !== l.length; },
    cuantos: () => vivos().length,
  };
}
module.exports = { crearCola, MAX, VIDA_MS };

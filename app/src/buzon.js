// Buzón: lo que te mandaron (cartas, archivos, cartitas) queda guardado por si no lo viste. Solo en la compu. Apagable: avisos.buzon
// 4.14: cada cosa trae id y "leido"; una `clave` repetida no se guarda dos veces; se puede pedir "lo nuevo desde tal hora".
// Puro: solo lee y escribe buzon.json (nada de Electron ni de pantalla).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MAX = 300;

function crearBuzon({ carpeta, activo, log = () => {} }) {
  const archivo = path.join(carpeta, 'buzon.json');
  // lo guardado por versiones viejas no trae "leido": se da por visto (para no llenar el contador de golpe)
  const lista = () => { try { const l = JSON.parse(fs.readFileSync(archivo, 'utf8')); return Array.isArray(l) ? l.map((e) => ({ ...e, id: e.id || String(e.t), leido: e.leido === false ? false : true })) : []; } catch { return []; } };
  const escribir = (l) => { try { fs.writeFileSync(archivo, JSON.stringify(l.slice(0, MAX))); } catch (e) { log('buzón', e.message); } };
  return {
    lista: () => (activo() ? lista() : []),
    // devuelve lo guardado, o null si estaba apagado o ya lo teníamos (misma clave)
    guardar(tipo, de, texto, clave) {
      if (!activo()) return null;
      const l = lista();
      if (clave && l.some((e) => e.clave === clave)) return null;
      const e = { id: crypto.randomUUID(), tipo, de: String(de || ''), texto: String(texto || '').slice(0, 500), t: Date.now(), leido: false, ...(clave ? { clave: String(clave).slice(0, 64) } : {}) };
      escribir([e, ...l]);
      return e;
    },
    noLeidos: () => (activo() ? lista().filter((e) => !e.leido) : []),
    // sin ids: todo. Devuelve cuántos cambió.
    marcarLeidos(ids) {
      if (!activo()) return 0;
      const l = lista(); let n = 0;
      for (const e of l) if (!e.leido && (!ids || ids.includes(e.id))) { e.leido = true; n++; }
      if (n) escribir(l);
      return n;
    },
    // lo que llegó después de la hora `t` y sigue sin leer: { n, de: [nombres sin repetir] }
    resumenDesde(t) {
      const nuevos = this.noLeidos().filter((e) => e.t > t);
      return { n: nuevos.length, de: [...new Set(nuevos.map((e) => e.de).filter(Boolean))] };
    },
  };
}
module.exports = { crearBuzon, MAX };

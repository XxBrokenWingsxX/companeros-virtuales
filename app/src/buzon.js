// Buzón: lo que te mandaron (cartas, archivos, cartitas) queda guardado por si no lo viste. Solo en la compu. Apagable: avisos.buzon
const fs = require('fs'), path = require('path');
const MAX = 100;

function crearBuzon({ carpeta, activo, log = () => {} }) {
  const archivo = path.join(carpeta, 'buzon.json');
  const lista = () => { try { const l = JSON.parse(fs.readFileSync(archivo, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; } };
  return {
    lista: () => (activo() ? lista() : []),
    guardar(tipo, de, texto) {
      if (!activo()) return;
      try { fs.writeFileSync(archivo, JSON.stringify([{ tipo, de: String(de || ''), texto: String(texto || '').slice(0, 500), t: Date.now() }, ...lista()].slice(0, MAX))); } catch (e) { log('buzón', e.message); }
    },
  };
}
module.exports = { crearBuzon, MAX };

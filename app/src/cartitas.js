// Cartitas sorpresa: una vez al día un compa trae una cartita escrita por alguien que te quiere.
// El texto vive SOLO en la compu (carpeta de datos/cartitas.json), nunca en el repo ni en el instalador.
//   cartitas.json  →  ["texto", ...]  o  [{ "texto": "...", "fecha": "MM-DD" }, ...]   (con fecha = ese día del año, tiene prioridad)
const fs = require('fs'), path = require('path');

const hoyISO = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const limpiar = (l) => (Array.isArray(l) ? l : []).map((c) => (typeof c === 'string' ? { texto: c } : c)).filter((c) => c && typeof c.texto === 'string' && c.texto.trim()).map((c) => ({ texto: c.texto.trim().slice(0, 300), fecha: /^\d\d-\d\d$/.test(c.fecha || '') ? c.fecha : '' }));

function leer(archivo) {
  try { return limpiar(JSON.parse(fs.readFileSync(archivo, 'utf8'))); } catch { return []; }
}

const MAX_CARTAS = 60;   // caben holgadas en un solo mensaje de la red
// cartitas que llegan de la compu emparejada: se limpian y reemplazan las que hubiera; si no trae ninguna válida, no se toca nada
function recibir(carpeta, lista) {
  const l = limpiar(lista).slice(0, MAX_CARTAS);
  if (l.length) fs.writeFileSync(path.join(carpeta, 'cartitas.json'), JSON.stringify(l, null, 2));
  return l.length;
}

// elige la cartita de hoy (una sola por día): las de fecha el día que toca; las demás, en orden y sin repetir hasta acabar
function elegir(cartas, estado, ahora = new Date()) {
  const hoy = hoyISO(ahora);
  if (!cartas.length || estado.dia === hoy) return null;
  const mmdd = hoy.slice(5);
  let c = cartas.find((x) => x.fecha === mmdd);
  if (!c) {
    const libres = cartas.filter((x) => !x.fecha);
    if (!libres.length) return null;
    const i = (estado.siguiente || 0) % libres.length;
    c = libres[i]; estado.siguiente = i + 1;
  }
  estado.dia = hoy;
  return c.texto;
}

function crearCartitas({ carpeta, activo, avisar, log = () => {} }) {
  const archivo = path.join(carpeta, 'cartitas.json'), estadoF = path.join(carpeta, 'cartitas-estado.json');
  return {
    revisar(ahora = new Date()) {
      if (!activo()) return null;
      const cartas = leer(archivo);
      if (!cartas.length) return null;
      let estado = {}; try { estado = JSON.parse(fs.readFileSync(estadoF, 'utf8')); } catch {}
      const t = elegir(cartas, estado, ahora);
      if (!t) return null;
      try { fs.writeFileSync(estadoF, JSON.stringify(estado)); } catch (e) { log('cartitas estado', e.message); }
      avisar({ tipo: 'cartita', texto: '💌 ' + t });
      return t;
    },
  };
}
module.exports = { crearCartitas, elegir, leer, recibir, hoyISO, MAX_CARTAS };

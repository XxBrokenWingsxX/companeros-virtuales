// Compa mensajero (S11). Lógica PURA: sin Electron ni pantalla (Norma 3). Datos: app/mensajero.json.
// Las cartas que llegan de otra compu ya quedan guardadas en el buzón al instante (nunca se pierden). Aquí solo se decide
// QUÉ cartas lleva un compa caminando, QUIÉN las lleva y por qué pasos; el 3D (cuarto/mensajero.js) solo los camina.
// Estado: mensajero.json de la carpeta de datos = ids ya entregadas (solo en esta compu). Apagable: casa.mensajero.
const fs = require('fs'), path = require('path');
const MAX_ENTREGADAS = 300;

const lugarDe = (m) => (m?.activo ? 'escritorio' : (m?.enCasa ?? m?.activo) ? 'casa' : 'guardado');
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h; };

function validar(datos, zonas) {
  const e = [];
  if (!Array.isArray(datos?.tipos) || !datos.tipos.length) e.push('sin tipos de carta');
  if (!(datos?.maxPorViaje >= 1)) e.push('maxPorViaje debe ser 1 o más');
  // los destinos son preferencias en orden (la sala de recuerdos puede no existir todavía): basta con que exista uno
  if (!destino(datos, zonas)) e.push('ningún destino existe en zonas.json');
  return e;
}

// frente a un objeto de zona, donde se para quien lo usa
function posFrente(o) {
  if (o.lado === 'izq') return [-3.3, o.z ?? 0];
  if (o.lado === 'der') return [3.3, o.z ?? 0];
  if (o.lado === 'fondo') return [o.x ?? 0, -2.4];
  return [o.x ?? 0, (o.z ?? 0) + 0.9];
}

// el primer destino de la lista que existe en las zonas: { zona, cuarto, objeto, pos } o null
function destino(datos, zonas) {
  for (const d of datos?.destinos || []) {
    const z = zonas?.zonas?.[d.zona], o = (z?.objetos || []).find((x) => x.id === d.objeto);
    if (z && o) return { zona: d.zona, cuarto: z.cuarto, objeto: d.objeto, pos: posFrente(o) };
  }
  return null;
}

// cartas sin leer de otra compu que todavía nadie llevó (las más viejas primero); `de` vacío = escrita aquí, no viene de afuera
function pendientes(lista, entregadas, datos) {
  const ya = new Set(entregadas || []);
  return (lista || []).filter((e) => e && e.leido === false && e.de && datos.tipos.includes(e.tipo) && !ya.has(e.id)).sort((a, b) => a.t - b.t);
}

// quién lleva: de preferencia un compa que vive en la casita sin salir (ese sí se ve caminar ahí); si no hay, cualquiera que no esté
// guardado. Siempre el mismo para la misma carta.
function elegirMensajero(mascotas, semilla) {
  const vivos = (mascotas || []).filter((m) => lugarDe(m) !== 'guardado').sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const enCasita = vivos.filter((m) => !m.activo);
  const c = enCasita.length ? enCasita : vivos;
  return c.length ? c[hash(semilla) % c.length] : null;
}

const rellenar = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// el viaje completo como lista de pasos (datos): tomar → cruzar al cuarto del buzón → caminar → dejar → volver
function viaje(cartas, compa, dest, datos) {
  if (!cartas?.length || !compa || !dest) return null;
  const lleva = cartas.slice(0, datos.maxPorViaje), n = lleva.length, t = datos.textos;
  const nombre = compa.nombre || 'Tu compa';
  return {
    compa: compa.id, cartas: lleva.map((c) => c.id), n, nombre,
    pasos: [
      { hacer: 'decir', texto: n > 1 ? rellenar(t.saleVarias, { n }) : t.sale },
      { hacer: 'cruzar', cuarto: dest.cuarto },
      { hacer: 'caminar', a: dest.pos },
      { hacer: 'dejar', objeto: dest.objeto, n },
      { hacer: 'decir', texto: t.deja },
      { hacer: 'aviso', texto: rellenar(t.aviso, { nombre, n, cartas: n > 1 ? 'cartas' : 'carta' }) },
    ],
  };
}

function crearMensajero({ carpeta, activo, datos, zonas, log = () => {} }) {
  const archivo = path.join(carpeta, 'mensajero.json');
  const leer = () => { try { const l = JSON.parse(fs.readFileSync(archivo, 'utf8')); return Array.isArray(l) ? l : []; } catch { return []; } };
  return {
    // siguiente viaje (sin marcarlo como hecho) o null: nada que llevar, apagado, sin destino o sin quién lo lleve
    siguiente(lista, mascotas) {
      if (!activo()) return null;
      const cartas = pendientes(lista, leer(), datos);
      return viaje(cartas, elegirMensajero(mascotas, cartas[0]?.id), destino(datos, zonas), datos);
    },
    // el 3D avisa que ya las dejó
    entregadas(ids) {
      const l = [...new Set([...(ids || []).map(String), ...leer()])].slice(0, MAX_ENTREGADAS);
      try { fs.writeFileSync(archivo, JSON.stringify(l)); } catch (e) { log('mensajero', e.message); }
      return l.length;
    },
  };
}
module.exports = { validar, destino, pendientes, elegirMensajero, viaje, posFrente, crearMensajero, lugarDe };

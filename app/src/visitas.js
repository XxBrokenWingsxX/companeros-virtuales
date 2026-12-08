// Visitar la casita del otro: una compu emparejada y conectada pide ver tu casa en modo
// solo-lectura. Viaja por la misma conexión cifrada que el diario (solo compus emparejadas).
//
// Mensajes de red:
//   casa-pide  -> el visitante pide la instantánea
//   casa-datos -> el anfitrión responde { casa } (o { error } si no puede / hay mucho ritmo)
//
// Todo lo que llega de la red es entrada no confiable: se valida y se reconstruye con objetos
// nuevos (nada de copiar campos desconocidos) antes de dárselo a la interfaz.
const { EventEmitter } = require('events');
const path = require('path');
const { ESCENAS } = require('./fondos');
const { ACCESORIOS, CUERPO, PIES, KINDS_NUEVOS } = require('./ajustes');
const { SABE } = require('./sincronizar');
const PREMIOS = ['corona', 'capita', 'alitas', 'aureola'];

const MAX_PIEZAS = 150, MAX_MASCOTAS = 12, MAX_NOMBRE = 40;
const ESPERA_MS = 6000, RITMO_MS = 3000, AVISO_MS = 10 * 60000;
const ID = /^[A-Za-z0-9_-]{1,40}$/, KIND = /^[a-z0-9_-]{1,20}$/;

let catalogoPorDefecto = null;
function cargarCatalogo() {
  if (!catalogoPorDefecto) catalogoPorDefecto = require(path.join(__dirname, '..', 'cuarto', 'catalogo.json'));
  return catalogoPorDefecto;
}

const tiene = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const cadena = (v, n) => (typeof v === 'string' ? v : '').replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, n);
const numero = (v, min, max, def) => { const n = typeof v === 'number' ? v : NaN; return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
const redondo = (n) => Math.round(n * 1000) / 1000;
function ventanaLimpia(v, cat) {
  const ok = v && typeof v === 'object', estilo = ok && typeof v.estilo === 'string' && tiene(cat.ventanas, v.estilo) ? v.estilo : 'clasica';
  return { estilo, lado: ok && v.lado === 'fondo' ? 'fondo' : 'izq', a: redondo(numero(ok ? v.a : NaN, -4.15, 4.15, -0.6)) };
}

// Devuelve una instantánea limpia (o null si ni siquiera parece una casa).
function sanear(crudo, cat = cargarCatalogo()) {
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) return null;
  const out = { nombre: cadena(crudo.nombre, MAX_NOMBRE) || 'Casita', noche: crudo.noche === true, cuartos: {}, piezas: [], mascotas: [] };

  if (crudo.luz === 'dia' || crudo.luz === 'noche') out.luz = crudo.luz;

  const cu = crudo.cuartos && typeof crudo.cuartos === 'object' ? crudo.cuartos : {};
  for (const id of Object.keys(cat.cuartos)) {
    if (!tiene(cu, id) || !cu[id] || typeof cu[id] !== 'object') continue;
    const c = cu[id], base = cat.cuartos[id];
    out.cuartos[id] = {
      abierto: c.abierto === true,
      papel: typeof c.papel === 'string' && tiene(cat.estilos.papel, c.papel) ? c.papel : base.papel,
      piso: typeof c.piso === 'string' && tiene(cat.estilos.piso, c.piso) ? c.piso : base.piso,
      puerta: c.puerta && typeof c.puerta === 'object' && c.puerta.lado === 'izq'
        ? { lado: 'izq', z: redondo(numero(c.puerta.z, -2.65, 2.65, 0)) }
        : { lado: 'fondo', x: redondo(numero(c.puerta && c.puerta.x, -4.15, 4.15, 3.3)) },
      ventana: ventanaLimpia(c.ventana, cat),
    };
    // 4.3: varias ventanas (una compu con versión anterior no las manda)
    if (Array.isArray(c.ventanas)) out.cuartos[id].ventanas = c.ventanas.slice(0, 6).map((v) => ({ ...ventanaLimpia(v, cat), w: redondo(numero(v && v.w, 0.7, 1.4, 1)), ...(v && typeof v.cortina === 'string' && tiene(cat.cortinas, v.cortina) ? { cortina: v.cortina } : {}), ...(v && ESCENAS.includes(v.fondo) ? { fondo: v.fondo } : {}) }));   // dibujos y fotos no viajan: son de la casa
  }

  const vistos = new Set();
  if (Array.isArray(crudo.piezas)) {
    for (const p of crudo.piezas) {
      if (out.piezas.length >= MAX_PIEZAS) break;
      if (!p || typeof p !== 'object') continue;
      if (typeof p.tipo !== 'string' || !tiene(cat.piezas, p.tipo)) continue;
      if (typeof p.cuarto !== 'string' || !tiene(cat.cuartos, p.cuarto)) continue;
      if (typeof p.id !== 'string' || !ID.test(p.id) || vistos.has(p.id)) continue;
      vistos.add(p.id);
      const n = {
        id: p.id, tipo: p.tipo, cuarto: p.cuarto,
        x: redondo(numero(p.x, -6, 6, 0)), y: redondo(numero(p.y, 0, 5, 0)), z: redondo(numero(p.z, -6, 7, 0)),
        rot: redondo(numero(p.rot, -7, 7, 0)), esc: redondo(numero(p.esc, 0.7, 1.4, 1)),
        sobre: typeof p.sobre === 'string' && ID.test(p.sobre) ? p.sobre : null,
      };
      if (p.lado === 'izq') n.lado = 'izq';
      if (p.apagada === true) n.apagada = true;
      for (const k of ['sabana', 'almohada']) if (typeof p[k] === 'string' && tiene(cat.colores, p[k])) n[k] = p[k];
      const cv = p.cultivo;
      if (cv && typeof cv === 'object' && typeof cv.tipo === 'string' && tiene(cat.cultivos || {}, cv.tipo) && [0, 1, 2].includes(cv.etapa)) {
        n.cultivo = { tipo: cv.tipo, etapa: cv.etapa };
      }
      out.piezas.push(n);
    }
    // "sobre" solo vale si apunta a otra pieza que sí llegó
    for (const p of out.piezas) if (p.sobre && (p.sobre === p.id || !vistos.has(p.sobre))) p.sobre = null;
  }

  if (Array.isArray(crudo.mascotas)) {
    for (const m of crudo.mascotas) {
      if (out.mascotas.length >= MAX_MASCOTAS) break;
      if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !ID.test(m.id) || typeof m.kind !== 'string' || !KIND.test(m.kind)) continue;
      out.mascotas.push({ id: m.id, kind: m.kind, nombre: cadena(m.nombre, MAX_NOMBRE) || m.kind,
        ...Object.fromEntries([['accesorio', ACCESORIOS], ['cuerpo', CUERPO], ['pies', PIES], ['premio', PREMIOS]].filter(([k, lista]) => m[k] !== 'ninguno' && lista.includes(m[k])).map(([k]) => [k, m[k]])) });
    }
  }
  return out;
}

function crearVisitas({ red, snapshot, ajustes, catalogo, ahora = Date.now, espera = ESPERA_MS, ritmo = RITMO_MS, avisoCada = AVISO_MS, log = () => {} }) {
  const ev = new EventEmitter();
  const cat = catalogo || cargarCatalogo();
  const pendientes = new Map();   // idCompu -> { resolver, plazo }
  const ultimaAtendida = new Map();   // idCompu -> ms de la última casa-pide atendida
  const ultimoAviso = new Map();   // idCompu -> ms del último aviso "X visitó tu casa"

  const emparejada = (id) => {
    try { if (typeof red.emparejados === 'function') return red.emparejados().some((e) => e.id === id); } catch {}
    return (ajustes?.().red?.emparejados || []).some((e) => e.id === id);
  };
  const conectada = (id) => { try { return red.conectados().includes(id); } catch { return false; } };

  function terminar(id, resultado) {
    const p = pendientes.get(id);
    if (!p) return;
    clearTimeout(p.plazo); pendientes.delete(id);
    p.resolver(resultado);
  }

  // Visitante: pide la casa de otra compu.
  function pedir(id) {
    id = String(id || '');
    if (!emparejada(id)) return Promise.resolve({ error: 'Esa compu no está emparejada con esta.' });
    if (!conectada(id)) return Promise.resolve({ error: 'Esa compu no está conectada ahorita. Cuando esté prendida, vuelve a intentar.' });
    if (pendientes.has(id)) return Promise.resolve({ error: 'Ya estoy tocando la puerta, espera un momentito.' });
    return new Promise((resolver) => {
      const plazo = setTimeout(() => terminar(id, { error: 'Nadie abrió la puerta. Puede que esa compu esté ocupada o dormida.' }), espera);
      pendientes.set(id, { resolver, plazo });
      let mandado = false;
      try { mandado = red.mandar(id, { t: 'casa-pide', sabe: SABE }); } catch {}
      if (!mandado) terminar(id, { error: 'No pude llegar a esa compu. Prueba otra vez en un momento.' });
    });
  }

  // Todo lo que la red entrega: { de: {id,nombre}, m }
  function recibir({ de, m }) {
    if (!de || !m || !emparejada(de.id)) return;   // desconocidos: ni respuesta
    if (m.t === 'casa-pide') {
      const t = ahora();
      if (t - (ultimaAtendida.get(de.id) || -Infinity) < ritmo) { red.mandar(de.id, { t: 'casa-datos', error: 'ritmo' }); return; }
      ultimaAtendida.set(de.id, t);
      let casa = null;
      try { casa = sanear(snapshot(), cat); } catch (e) { log('visitas: no pude armar la casa', e.message); }
      if (!casa) { red.mandar(de.id, { t: 'casa-datos', error: 'no-pude' }); return; }
      casa.mascotas = casa.mascotas.filter((c) => !(KINDS_NUEVOS[c.kind] > (Number(m.sabe) || 0)));   // quien visita sin actualizar no ve a los compas que no conoce
      red.mandar(de.id, { t: 'casa-datos', casa });
      if (t - (ultimoAviso.get(de.id) || -Infinity) >= avisoCada) {
        ultimoAviso.set(de.id, t);
        ev.emit('visitante', { de: de.id, nombre: cadena(de.nombre, MAX_NOMBRE) || 'Alguien' });
      }
    } else if (m.t === 'casa-datos') {
      if (!pendientes.has(de.id)) return;   // nadie lo pidió: se ignora
      if (m.error) {
        terminar(de.id, { error: m.error === 'ritmo' ? 'Acabas de visitar esa casa, espera unos segundos.' : 'Esa compu no pudo abrirte la puerta ahorita.' });
        return;
      }
      const casa = sanear(m.casa, cat);
      if (!casa) { terminar(de.id, { error: 'La casa llegó rara y no pude mostrarla.' }); return; }
      terminar(de.id, { ok: true, casa });
      ev.emit('visita-hecha', { de: de.id, nombre: casa.nombre });
    }
  }

  if (red && typeof red.on === 'function') red.on('casa', recibir);
  const parar = () => { for (const id of [...pendientes.keys()]) terminar(id, { error: 'Se canceló la visita.' }); };
  return Object.assign(ev, { pedir, recibir, parar });
}

module.exports = { crearVisitas, sanear, MAX_PIEZAS, MAX_MASCOTAS };

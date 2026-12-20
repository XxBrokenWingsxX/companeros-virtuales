// Sala de compañeros (S6, 4.19.0). Puro: sin Electron ni pantalla. Datos: app/zonas/sala-compas.json.
// Es un cuarto fijo, ya decorado y gratis. Por su puerta de afuera los compas salen al escritorio (activo) o regresan (en casa).
// El 3D solo ejecuta los pasos que devuelve este módulo; la vista en lista usa `filas`.
const ACCIONES = ['salida', 'llamar', 'vestir', 'decorar', 'lista'];

// dónde está un compa: 'escritorio' (activo), 'casa' (vive en la casita sin salir) o 'guardado' (en ningún lado)
const lugarDe = (m) => (m?.activo ? 'escritorio' : (m?.enCasa ?? m?.activo) ? 'casa' : 'guardado');

function validar(sala) {
  const err = [];
  if (!sala?.fija || sala.precio !== 0) err.push('la sala es fija y gratis');
  const ids = (sala?.objetos || []).map((o) => o.id);
  if (new Set(ids).size !== ids.length) err.push('objetos repetidos');
  for (const o of sala?.objetos || []) if (!ACCIONES.includes(o.accion)) err.push(`acción rara en ${o.id}`);
  for (const a of ['salida', 'vestir', 'lista']) if (!ids.length || !(sala.objetos.some((o) => o.accion === a))) err.push(`falta un objeto para ${a}`);
  if (!(sala?.cojines || []).length) err.push('sin cojines');
  return err;
}

const objeto = (sala, id) => (sala.objetos || []).find((o) => o.id === id) || null;
const objetoPara = (sala, accion) => (sala.objetos || []).find((o) => o.accion === accion) || null;

// qué pasa al tocar un objeto. Apagada la sala (ajuste), nada: la casita sigue como antes.
function alTocar(sala, id, { encendida = true } = {}) {
  const o = objeto(sala, id);
  if (!encendida || !o) return null;
  return { accion: o.accion, objeto: o.id, rotulo: o.rotulo };
}

// a cada compa que está en casa le toca un cojín (por orden de id, estable); los que sobran esperan de pie junto a la puerta
function reparto(sala, mascotas) {
  const adentro = (mascotas || []).filter((m) => lugarDe(m) === 'casa').map((m) => m.id).sort();
  const r = {};
  adentro.forEach((id, i) => { r[id] = sala.cojines[i] ? { cojin: i, pos: sala.cojines[i] } : { cojin: null, pos: sala.espera }; });
  return r;
}

// coreografía de salir/entrar. Cada paso es un dato: el 3D camina, abre, despide y aplica `cambios` con 'cuarto:compa'.
function pasos(sala, m, destino, { encendida = true, cojin = null } = {}) {
  const de = lugarDe(m);
  if (!m) return { error: 'No encontré a ese compa.' };
  if (de === destino) return { error: destino === 'escritorio' ? `${m.nombre || 'Tu compa'} ya anda en el escritorio.` : `${m.nombre || 'Tu compa'} ya está en casa.` };
  const cambios = destino === 'escritorio' ? { activo: true } : { activo: false };
  if (!encendida) return { pasos: [{ hacer: 'cambio', cambios }] };   // apagada: sin paseo, como el interruptor de siempre
  const puerta = objetoPara(sala, 'salida');
  if (destino === 'escritorio') return { pasos: [
    { hacer: 'caminar', a: puerta.pos },
    { hacer: 'abrir', objeto: puerta.id },
    { hacer: 'despedirse', texto: '¡Ahorita vuelvo!' },
    { hacer: 'cruzar', objeto: puerta.id },
    { hacer: 'cambio', cambios },
    { hacer: 'cerrar', objeto: puerta.id },
  ] };
  return { pasos: [
    { hacer: 'abrir', objeto: puerta.id },
    { hacer: 'aparecer', en: puerta.pos },
    { hacer: 'cambio', cambios },
    { hacer: 'cerrar', objeto: puerta.id },
    { hacer: 'caminar', a: cojin?.pos || sala.espera },
    { hacer: 'sentarse' },
  ] };
}

// vista en lista de respaldo: los mismos datos, con un botón que hace lo mismo que la puerta
function filas(mascotas) {
  const txt = { escritorio: '🖥️ En el escritorio', casa: '🏡 En casa', guardado: '📦 Guardado' };
  return (mascotas || []).map((m) => {
    const lugar = lugarDe(m);
    return { id: m.id, nombre: m.nombre, lugar, texto: txt[lugar],
      boton: lugar === 'escritorio' ? { texto: '🏠 Llamar a casa', destino: 'casa' } : { texto: '🚪 Salir al escritorio', destino: 'escritorio' } };
  });
}

module.exports = { ACCIONES, lugarDe, validar, objeto, objetoPara, alTocar, reparto, pasos, filas };

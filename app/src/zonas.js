// Zonas del mundo (4.18.0, puro: sin Electron ni pantalla). Datos: app/zonas.json.
// Una zona es un cuarto fijo (catalogo.json → cuartos[id].fijo) que ya viene decorado con objetos que abren una vista.
// Contrato para nuevas zonas (cv nuevo zona): agregar la zona en zonas.json, su cuarto fijo en el catálogo y sus vistas.
const MODOS = ['unico', 'clasico'];

// errores del contrato: [] si todo cuadra
function validar(datos, catalogo) {
  const e = [], cuartos = catalogo?.cuartos || {}, piezas = catalogo?.piezas || {};
  for (const [id, z] of Object.entries(datos?.zonas || {})) {
    const c = cuartos[z.cuarto];
    if (!c) { e.push(`zona ${id}: no existe el cuarto ${z.cuarto}`); continue; }
    if (!c.fijo || c.precio !== 0) e.push(`zona ${id}: su cuarto debe ser fijo y gratis`);
    const vistos = new Set();
    for (const o of z.objetos || []) {
      if (vistos.has(o.id)) e.push(`zona ${id}: objeto repetido ${o.id}`); vistos.add(o.id);
      if (!piezas[o.mueble]) e.push(`zona ${id}: ${o.id} usa un mueble que no existe (${o.mueble})`);
      if (!datos.vistas?.[o.abre]) e.push(`zona ${id}: ${o.id} abre una vista que no existe (${o.abre})`);
    }
  }
  return e;
}

// lo que la casita necesita para dibujar y tocar: { cuarto: [{ id, tipo, x, z, rot, lado, rotulo, vista, pestana, zona, insignia?, brillo? }] }
// insignia / brillo = nombre de un campo de los datos de la zona (main → DATOS_ZONA[zona]()): número de "sin leer" y algo que brilla
// cuando es verdadero
function paraCasita(datos) {
  const r = {};
  for (const [zid, z] of Object.entries(datos?.zonas || {})) {
    r[z.cuarto] = (z.objetos || []).map((o) => {
      const v = datos.vistas[o.abre] || {};
      return { id: 'zona-' + o.id, tipo: o.mueble, x: o.x ?? 0, z: o.z ?? 0, rot: o.rot || 0, lado: o.lado, y: o.y, rotulo: `${v.emoji || ''} ${v.nombre || o.abre}`.trim(), vista: o.abre, pestana: v.pestana || o.abre, zona: zid, insignia: o.insignia, brillo: o.brillo };
    });
  }
  return r;
}

// lista clásica de atajos: todas las vistas, en orden
const atajos = (datos) => Object.entries(datos?.vistas || {}).map(([id, v]) => ({ id, nombre: v.nombre, emoji: v.emoji, pestana: v.pestana || id }));

// modo del mundo: lo elegido; si nunca se eligió, quien ya usaba la app sigue en clásico y quien llega nuevo empieza en el mundo único
function modo(interfaz, primeraVez) {
  if (MODOS.includes(interfaz?.mundo)) return interfaz.mundo;
  return primeraVez ? 'unico' : 'clasico';
}

// dónde va la ventana de una vista encima de la casita (vista en lista sobre la casita): márgenes para que se vea el cuarto alrededor
function marcoVista(contenido) {
  const m = Math.round(Math.min(contenido.width, contenido.height) * 0.05);
  return { x: contenido.x + m, y: contenido.y + m, width: Math.max(600, contenido.width - 2 * m), height: Math.max(400, contenido.height - 2 * m) };
}

module.exports = { MODOS, validar, paraCasita, atajos, modo, marcoVista };

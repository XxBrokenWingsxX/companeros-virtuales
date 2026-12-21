// Objetos de la sala de compañeros (4.30.0): cajita de adopción, corcho de notas y baúl de juguetes. Lógica pura: sin Electron ni pantalla.
// Trabaja sobre el objeto de ajustes (A) y devuelve { ok } o { error }; main guarda y avisa. Datos: objetos-sala.json.
const D = require('../objetos-sala.json');

const estado = (A) => ({
  notas: A.notas || [], juguetes: { pelota: !!A.juguetes?.pelota, camita: !!A.juguetes?.camita, comedero: !!A.juguetes?.comedero },
  compas: (A.mascotas || []).filter((m) => m.activo).map((m) => ({ id: m.id, nombre: m.nombre })),
  especies: D.especies, etiquetasJuguetes: D.juguetes, colores: D.colores, maxTexto: D.maxTexto,
});

// crear = nuevaMascota de src/ajustes.js (se inyecta para no depender del almacén)
function adoptar(A, kind, crear) {
  if (!D.especies.includes(kind)) return { error: 'Esa especie no está en la cajita.' };
  const nueva = crear(kind), m = { ...nueva, id: nueva.id, kind, activo: true };
  (A.mascotas ||= []).push(m);
  return { ok: true, mascota: m };
}

function nota(A, { texto, color, mascotaId } = {}, ahora = Date.now()) {
  const t = String(texto || '').trim().slice(0, D.maxTexto);
  if (!t) return { error: 'Escribe la nota primero 📝' };
  A.notas ||= [];
  if (A.notas.length >= D.maxNotas) return { error: 'El corcho está lleno: quita una nota.' };
  const n = A.notas.length;
  const quien = (A.mascotas || []).some((m) => m.id === mascotaId && m.activo) ? mascotaId : null;
  const n_ = { id: ahora.toString(36), texto: t, color: D.colores.includes(color) ? color : D.colores[0], mascotaId: quien, x: 0.62 + (n % 3) * 0.1, y: 0.12 + (n % 4) * 0.08 };
  A.notas.push(n_);
  return { ok: true, nota: n_ };
}

function quitarNota(A, id) { const antes = (A.notas || []).length; A.notas = (A.notas || []).filter((n) => n.id !== id); return antes === A.notas.length ? { error: 'No encontré esa nota.' } : { ok: true }; }

function juguete(A, cual, valor) {
  if (!D.juguetes[cual]) return { error: 'Ese juguete no existe.' };
  (A.juguetes ||= { pos: {} })[cual] = !!valor;
  return { ok: true };
}

// punto de entrada único: lo que llama main (ipc objetos:accion). args = lo que manda la casita
function hacer(A, accion, args, crear) {
  switch (accion) {
    case 'estado': return estado(A);
    case 'adoptar': return adoptar(A, args?.kind, crear);
    case 'nota': return nota(A, args);
    case 'quitarNota': return quitarNota(A, args?.id);
    case 'juguete': return juguete(A, args?.cual, args?.valor);
    default: return { error: 'Ese objeto no sabe hacer eso.' };
  }
}
module.exports = { D, estado, adoptar, nota, quitarNota, juguete, hacer };

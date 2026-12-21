// La pantalla de la compu dentro de la casita (4.29, puro: sin Electron ni pantalla). Datos: pantalla.json y ajustes-mundo.json.
// Lo usa main.js (atiende las acciones de la zona 'pantalla') y la casita (cuarto/pantalla.js solo dibuja lo que esto devuelve).
const PANT = require('../pantalla.json'), MUNDO = require('../ajustes-mundo.json');

const ACCIONES = { abrir: 'abrir', ajustes: 'ajustes', poner: 'poner', limpiar: 'limpiar' };
const ZONA = 'pantalla';
const LIMPIEZAS = PANT.iconos.filter((i) => i.limpia).map((i) => i.limpia);   // únicas cosas que se pueden pedir

const leer = (obj, ruta) => ruta.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const controles = (m = MUNDO) => m.grupos.flatMap((g) => g.cajas.flatMap((c) => c.controles));
const buscar = (ruta, m = MUNDO) => controles(m).find((c) => c.ruta === ruta);

// la lista de ajustes con su valor de ahora (la casita la dibuja tal cual)
function ajustes(A, m = MUNDO) {
  const poner = (c) => ({ ...c, valor: leer(A, c.ruta) });
  return m.grupos.map((g) => ({ id: g.id, nombre: g.nombre, cajas: g.cajas.map((c) => ({ titulo: c.titulo, controles: c.controles.map(poner) })) }));
}

// valida y acomoda un valor: solo rutas de la lista; devuelve { ok, valor } o { ok:false, error }
function validar(ruta, valor, m = MUNDO) {
  const c = buscar(String(ruta), m);
  if (!c) return { ok: false, error: 'Ese ajuste no está en la pantalla.' };
  if (c.tipo === 'bool') return { ok: true, valor: !!valor };
  if (c.tipo === 'rango') { const n = Number(valor); return Number.isFinite(n) ? { ok: true, valor: Math.min(c.max, Math.max(c.min, n)) } : { ok: false, error: 'Número raro.' }; }
  if (c.tipo === 'opciones') { const o = c.opciones.find((x) => String(x.v) === String(valor)); return o ? { ok: true, valor: c.numero ? Number(o.v) : o.v } : { ok: false, error: 'Esa opción no existe.' }; }
  if (c.tipo === 'hora') return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(valor)) ? { ok: true, valor: String(valor) } : { ok: false, error: 'Hora rara.' };
  return { ok: false, error: 'No se puede.' };
}

const mb = (b) => Math.round((b || 0) / 1e6);
const rellenar = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
// qué dice el compa al terminar (r = lo que devolvió salud.*)
function frase(tipo, r = {}, f = PANT.frases) {
  if (!r.ok && r.ocupado) return f.ocupado;
  if (!r.ok) return f.error;
  const n = mb(r.liberado);
  if (tipo === 'memoria') return n >= 50 ? rellenar(f.memoria, { mb: n }) : f.memoriaPoco;
  if (tipo === 'papelera') return n > 0 ? rellenar(f.papelera, { mb: n }) : f.papeleraVacia;
  if (tipo === 'temporales') return n > 0 ? rellenar(f.temporales, { mb: n }) : f.temporalesPoco;
  return '';
}

// resumen para el escritorio de la pantalla: números cortos y nada más
function resumen(e = {}) {
  const pct = e.memoria?.pct ?? null, d = (e.discos || []).map((x) => ({ nombre: x.nombre, libre: x.total ? Math.round((x.libre / x.total) * 100) : null }));
  return { memoriaPct: pct, discos: d, papeleraMb: e.papelera ? mb(e.papelera.bytes) : null, temporalesMb: e.temporales ? mb(e.temporales.bytes) : null, gpuTemp: e.gpu?.temp ?? null, tempZona: e.tempZona ?? null, dias: Math.floor((e.encendida || 0) / 86400) };
}

module.exports = { PANT, ACCIONES, ZONA, LIMPIEZAS, ajustes, validar, frase, resumen, controles, buscar };

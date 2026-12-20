// Cuarto de la compu (4.22.0): de los datos reales de la PC a "qué anda mal" y "qué compa lo arregla".
// Puro: sin Electron, sin pantalla, sin leer archivos. Los datos (umbrales, textos, objetos) viven en cuarto-compu.json.
// Lo usan main.js (decide y avisa) y la casita (solo dibuja lo que esto devuelve).
const CFG = require('../cuarto-compu.json');

// mensajes entre procesos de esta zona (Norma 3: declarados en una lista)
const CANALES = {
  estado: 'compu-cuarto:estado',     // invoke: casita → main, devuelve { lectura, problemas, aviso }
  arreglar: 'compu-cuarto:arreglar', // invoke: casita → main, { id } del problema; corre la acción (con el sí de la usuaria)
  aviso: 'compu-cuarto:aviso',       // main → casita: { n, texto, foquito } cuando cambia
};

const rellenar = (t, v) => String(t).replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// lectura: { memoria:{pct}, discos:[{nombre,libre,total}], pila:{nivel 0..1, cargando}|null, gpu:{temp}|null, tempZona, encendida (s) }
// previo: lo que devolvió la vuelta anterior (para contar vueltas seguidas con memoria alta). Devuelve { problemas, memAlta }.
function diagnosticar(lectura = {}, previo = {}, cfg = CFG) {
  const u = cfg.umbrales, P = cfg.problemas, r = [];
  const add = (id, valores) => r.push({ id, ...P[id], texto: rellenar(P[id].texto, valores) });
  const pct = num(lectura.memoria?.pct);
  const memAlta = pct !== null && pct >= u.memoriaPct ? (previo.memAlta || 0) + 1 : 0;
  if (memAlta >= u.memoriaVueltas) add('memoria', { pct });
  const pila = lectura.pila;
  if (pila && num(pila.nivel) !== null && !pila.cargando && pila.nivel <= u.pilaBaja) add('pila', { pct: Math.round(pila.nivel * 100) });
  for (const d of lectura.discos || []) {
    if (d.total > 0 && d.libre / d.total < u.discoLibre) { add('disco', { nombre: d.nombre, gb: (d.libre / 1e9).toFixed(1) }); break; }
  }
  if (num(lectura.gpu?.temp) >= u.gpuTemp) add('gpu', { temp: lectura.gpu.temp });
  if (num(lectura.tempZona) >= u.cpuTemp) add('cpu', { temp: Math.round(lectura.tempZona) });
  const dias = Math.floor((num(lectura.encendida) || 0) / 86400);
  if (dias >= u.diasSinReiniciar) add('reiniciar', { dias });
  r.sort((a, b) => a.orden - b.orden);
  return { problemas: r, memAlta };
}

// qué compa va a qué objeto: uno por lugar, en orden de los problemas; los que sobran se quedan descansando
function repartir(problemas, compas, cfg = CFG) {
  const libres = [...compas], vistos = new Set(), r = [];
  for (const p of problemas) {
    if (vistos.has(p.lugar) || !libres.length) continue;
    vistos.add(p.lugar);
    r.push({ compa: libres.shift(), problema: p.id, lugar: p.lugar, tarea: cfg.tareas[p.lugar] || 'mirar' });
  }
  return r;
}

// lo que se ve fuera del cuarto: foquito de la puerta + numerito en la barra de atajos
function aviso(problemas) {
  const n = problemas.length;
  return { n, foquito: n > 0, texto: n ? (n === 1 ? problemas[0].texto : `${n} cosas por revisar en la compu`) : '' };
}

// qué dice el compa al terminar una acción (r = lo que devolvió salud.liberarMemoria/limpiarTemporales)
function frase(clave, r = {}, cfg = CFG) {
  if (clave === 'listo') {
    const mb = Math.round((r.liberado || 0) / 1e6);
    return mb >= 50 ? rellenar(cfg.frases.listo, { mb }) : cfg.frases.sinCambio;
  }
  return cfg.frases[clave] || '';
}

// solo se puede pedir una acción que esté en la lista y que el problema la tenga
const accionDe = (id, cfg = CFG) => cfg.problemas[id]?.accion || null;

module.exports = { CFG, CANALES, diagnosticar, repartir, aviso, frase, accionDe };

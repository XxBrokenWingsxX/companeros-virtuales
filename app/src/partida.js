// Guardar y restaurar la partida (5.0.0 S6). Lógica pura: solo `fs` y `path`, sin Electron ni pantalla.
// Pasar a nativo = reescribir este archivo; el formato es un .json abierto:
//   { formato: 'companeros-partida', version: 1, app: '4.38.0', fecha: ISO, archivos: { 'vida.json': {...}, ... }, sha256 }
//
// - exportar / validar / guardarArchivo / leerArchivo: la partida viaja en UN archivo (sin identidad ni claves de red).
// - programarRestauracion: NO pisa nada en caliente (la app guarda sola y lo taparía): deja la partida en
//   `restaurar-pendiente/` y `aplicarPendiente` la pone al arrancar, antes de leer los ajustes.
// - respaldar / respaldarSiCambioVersion: copia automática en `respaldos/` antes de que una versión nueva toque los datos.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FORMATO = 'companeros-partida', VERSION_FORMATO = 1;
// Lo que forma "la partida". Las fotos del diario y .glb propios pesan mucho y se quedan fuera; identidad.json (claves de red) NUNCA.
const ARCHIVOS = ['ajustes.json', 'vida.json', 'anual.json', 'juegos.json', 'buzon.json', 'mensajero.json', 'cartitas-estado.json', 'diario/diario.json'];
const MAX_BYTES = 40 * 1024 * 1024, MAX_RESPALDOS = 6;
const PENDIENTE = 'restaurar-pendiente', RESPALDOS = 'respaldos', VERSION_PREVIA = 'version-previa.txt';
// mensajes de la casita (zona 'partida'); main.js los atiende, cuarto/pantalla.js solo los pide
const ZONA = 'partida', ACCIONES = { lista: 'lista', guardar: 'guardar', elegir: 'elegir', restaurarArchivo: 'restaurarArchivo', restaurarCopia: 'restaurarCopia' };
const NOMBRE_RESPALDO = /^\d{8}-\d{6}-[a-z0-9-]{1,40}$/;

// de este equipo y no de la partida: con quién está emparejada la compu y cómo se llama
const sinRed = (a) => { if (!a || typeof a !== 'object' || !a.red) return a; const { emparejados, nombreEquipo, ...red } = a.red; return { ...a, red }; };
const conRedLocal = (nueva, actual) => (nueva && typeof nueva === 'object' && !Array.isArray(nueva) ? { ...nueva, red: { ...(nueva.red || {}), ...(actual?.red?.emparejados ? { emparejados: actual.red.emparejados } : {}), ...(actual?.red?.nombreEquipo ? { nombreEquipo: actual.red.nombreEquipo } : {}) } } : nueva);

const leerJson = (ruta) => { try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return undefined; } };
const hash = (archivos) => crypto.createHash('sha256').update(JSON.stringify(archivos)).digest('hex');
function escribirSeguro(ruta, texto) { fs.mkdirSync(path.dirname(ruta), { recursive: true }); fs.writeFileSync(ruta + '.tmp', texto); fs.renameSync(ruta + '.tmp', ruta); }
const sello = (d) => d.toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

function exportar(carpeta, { version = '', ahora = () => new Date() } = {}) {
  const archivos = {};
  for (const n of ARCHIVOS) { const d = leerJson(path.join(carpeta, n)); if (d !== undefined) archivos[n] = n === 'ajustes.json' ? sinRed(d) : d; }
  return { formato: FORMATO, version: VERSION_FORMATO, app: String(version), fecha: ahora().toISOString(), archivos, sha256: hash(archivos) };
}

// ¿sirve este objeto como partida? → { ok, error?, app?, archivos? }
function validar(p) {
  if (!p || typeof p !== 'object' || p.formato !== FORMATO) return { ok: false, error: 'Ese archivo no es una partida de Compañeros virtuales.' };
  if (!(p.version >= 1) || p.version > VERSION_FORMATO) return { ok: false, error: 'Esa partida es de una versión más nueva de la app: actualiza primero.' };
  if (!p.archivos || typeof p.archivos !== 'object' || Array.isArray(p.archivos)) return { ok: false, error: 'La partida está vacía o dañada.' };
  const nombres = Object.keys(p.archivos);
  if (nombres.some((n) => !ARCHIVOS.includes(n))) return { ok: false, error: 'La partida trae archivos que no conozco.' };
  if (!nombres.includes('vida.json') && !nombres.includes('ajustes.json')) return { ok: false, error: 'La partida no trae ni ajustes ni progreso.' };
  if (nombres.some((n) => !p.archivos[n] || typeof p.archivos[n] !== 'object')) return { ok: false, error: 'La partida está dañada.' };
  if (p.sha256 !== hash(p.archivos)) return { ok: false, error: 'La partida se dañó o la editaron: no la voy a usar.' };
  if (p.archivos['ajustes.json'] && !Array.isArray(p.archivos['ajustes.json'].mascotas)) return { ok: false, error: 'En la partida no están tus compañeros.' };
  return { ok: true, app: String(p.app || ''), archivos: nombres };
}

// qué trae una partida, en pocas palabras (para preguntar "¿seguro?" antes de reemplazar)
function resumen(p) {
  const A = p?.archivos?.['ajustes.json'], V = p?.archivos?.['vida.json'];
  return { app: String(p?.app || ''), fecha: p?.fecha || '', compas: Array.isArray(A?.mascotas) ? A.mascotas.filter((m) => m.activo).length : null, galletas: Number.isFinite(V?.galletas) ? V.galletas : null, muebles: Array.isArray(V?.casa?.piezas) ? V.casa.piezas.length : null };
}

const nombreSugerido = (ahora = () => new Date()) => `partida-companeros-${ahora().toISOString().slice(0, 10)}.json`;

function guardarArchivo(carpeta, destino, opciones) {
  const p = exportar(carpeta, opciones);
  if (!Object.keys(p.archivos).length) return { ok: false, error: 'Todavía no hay nada que guardar.' };
  escribirSeguro(destino, JSON.stringify(p, null, 1));
  return { ok: true, archivos: Object.keys(p.archivos), bytes: fs.statSync(destino).size };
}

function leerArchivo(ruta) {
  let p;
  try { if (fs.statSync(ruta).size > MAX_BYTES) return { ok: false, error: 'Ese archivo es demasiado grande para ser una partida.' }; p = JSON.parse(fs.readFileSync(ruta, 'utf8')); }
  catch { return { ok: false, error: 'No pude leer ese archivo.' }; }
  const v = validar(p);
  return v.ok ? { ...v, partida: p } : v;
}

// ---------- restaurar: se deja pendiente y se aplica al arrancar ----------
function programarRestauracion(carpeta, partida) {
  const v = validar(partida);
  if (!v.ok) return v;
  const dir = path.join(carpeta, PENDIENTE);
  fs.rmSync(dir, { recursive: true, force: true });
  for (const [n, d] of Object.entries(partida.archivos)) escribirSeguro(path.join(dir, n), JSON.stringify(d));
  escribirSeguro(path.join(dir, 'meta.json'), JSON.stringify({ app: v.app, fecha: partida.fecha || '' }));
  return { ok: true, archivos: v.archivos };
}

// Llamar al arrancar, ANTES de leer ajustes.json y vida.json. Antes de pisar nada hace una copia de lo de ahora.
function aplicarPendiente(carpeta, { version = '', ahora, log = () => {} } = {}) {
  const dir = path.join(carpeta, PENDIENTE);
  if (!fs.existsSync(dir)) return { aplicado: false };
  try {
    const guardados = ARCHIVOS.filter((n) => fs.existsSync(path.join(dir, n)));
    const actual = leerJson(path.join(carpeta, 'ajustes.json'));
    const respaldo = respaldar(carpeta, { motivo: 'antes-de-restaurar', version, ahora });
    for (const n of guardados) {
      let d = leerJson(path.join(dir, n));
      if (d === undefined) continue;
      if (n === 'ajustes.json') d = conRedLocal(d, actual);
      escribirSeguro(path.join(carpeta, n), JSON.stringify(d, null, n === 'ajustes.json' ? 2 : 0));
      for (const viejo of [path.join(carpeta, n + '.bak')]) fs.rmSync(viejo, { force: true });   // el .bak era de la partida de antes
    }
    fs.rmSync(dir, { recursive: true, force: true });
    log('partida restaurada:', guardados.join(', '), '· copia de lo anterior en', respaldo.nombre || '(ninguna)');
    return { aplicado: true, archivos: guardados, respaldo: respaldo.nombre || null };
  } catch (e) { log('partida: no pude restaurar', e.message); fs.rmSync(dir, { recursive: true, force: true }); return { aplicado: false, error: e.message }; }
}

// ---------- copias automáticas ----------
function respaldar(carpeta, { motivo = 'manual', version = '', ahora = () => new Date(), max = MAX_RESPALDOS } = {}) {
  const copiables = ARCHIVOS.filter((n) => fs.existsSync(path.join(carpeta, n)));
  if (!copiables.length) return { ok: false };
  const limpio = String(motivo).toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40) || 'manual';
  let nombre = `${sello(ahora())}-${limpio}`;
  for (let i = 2; fs.existsSync(path.join(carpeta, RESPALDOS, nombre)); i++) nombre = `${sello(ahora())}-${limpio}-${i}`;
  const dir = path.join(carpeta, RESPALDOS, nombre);
  for (const n of copiables) { fs.mkdirSync(path.dirname(path.join(dir, n)), { recursive: true }); fs.copyFileSync(path.join(carpeta, n), path.join(dir, n)); }
  escribirSeguro(path.join(dir, 'meta.json'), JSON.stringify({ motivo: String(motivo), app: String(version), fecha: ahora().toISOString(), archivos: copiables }));
  const todos = fs.readdirSync(path.join(carpeta, RESPALDOS)).filter((x) => NOMBRE_RESPALDO.test(x)).sort();
  for (const viejo of todos.slice(0, Math.max(0, todos.length - max))) fs.rmSync(path.join(carpeta, RESPALDOS, viejo), { recursive: true, force: true });
  return { ok: true, nombre, archivos: copiables };
}

// Al arrancar: si la versión cambió desde la última vez, copia ANTES de que la versión nueva lea y reescriba los datos.
function respaldarSiCambioVersion(carpeta, version, opciones = {}) {
  const f = path.join(carpeta, VERSION_PREVIA);
  let previa = ''; try { previa = fs.readFileSync(f, 'utf8').trim(); } catch {}
  let r = { ok: false };
  if (previa !== version) {
    const hayDatos = fs.existsSync(path.join(carpeta, 'ajustes.json')) || fs.existsSync(path.join(carpeta, 'vida.json'));
    if (hayDatos) r = respaldar(carpeta, { ...opciones, motivo: `antes-de-${version}`, version: previa || 'anterior' });
    try { escribirSeguro(f, version); } catch {}
  }
  return { ...r, previa, cambio: previa !== version };
}

function listarRespaldos(carpeta) {
  const dir = path.join(carpeta, RESPALDOS);
  let nombres = []; try { nombres = fs.readdirSync(dir).filter((x) => NOMBRE_RESPALDO.test(x)).sort().reverse(); } catch {}
  return nombres.map((nombre) => { const m = leerJson(path.join(dir, nombre, 'meta.json')) || {}; return { nombre, fecha: m.fecha || '', motivo: m.motivo || '', app: m.app || '', archivos: m.archivos || [] }; });
}

// deja pendiente la restauración de una copia automática (el nombre se valida: nada de rutas)
function restaurarRespaldo(carpeta, nombre) {
  if (!NOMBRE_RESPALDO.test(String(nombre))) return { ok: false, error: 'Esa copia no existe.' };
  const dir = path.join(carpeta, RESPALDOS, nombre), meta = leerJson(path.join(dir, 'meta.json'));
  if (!meta) return { ok: false, error: 'Esa copia no existe.' };
  const archivos = {};
  for (const n of ARCHIVOS) { const d = leerJson(path.join(dir, n)); if (d !== undefined) archivos[n] = n === 'ajustes.json' ? sinRed(d) : d; }
  return programarRestauracion(carpeta, { formato: FORMATO, version: VERSION_FORMATO, app: meta.app || '', fecha: meta.fecha || '', archivos, sha256: hash(archivos) });
}

module.exports = { ZONA, ACCIONES, resumen, FORMATO, VERSION_FORMATO, ARCHIVOS, MAX_RESPALDOS, exportar, validar, nombreSugerido, guardarArchivo, leerArchivo, programarRestauracion, aplicarPendiente, respaldar, respaldarSiCambioVersion, listarRespaldos, restaurarRespaldo };

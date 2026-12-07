// Guardián de Descargas (3.20.0): encuentra duplicados exactos e instaladores viejos.
// Reglas de oro: NUNCA borra (solo manda a la Papelera, con una función que le pasa main), siempre se enseña antes
// qué se va a mandar y la persona dice que sí, y se revisa todo otra vez en el momento de actuar.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const INSTALADOR = /\.(exe|msi|msix|msixbundle|appx|appxbundle)$/i;
const NO_TOCAR = /\.(crdownload|part|partial|tmp|download|opdownload|lnk|url|ini)$|^~\$|^\.|^desktop\.ini$|^thumbs\.db$/i;
const RECIENTE = 2 * 60000;
const DIAS_VIEJO = 30;
const TOPE_HASH = 300 * 1024 * 1024;   // más grande que esto no se compara (no vale la pena leerlo entero)
const COPIA = /^(.*) \((\d+)\)(\.[^.]*)?$/;   // "foto (2).jpg"

function huella(ruta) {
  const h = crypto.createHash('sha1');
  const fd = fs.openSync(ruta, 'r');
  try {
    const buf = Buffer.allocUnsafe(1 << 20);
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) h.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

// cuál de un grupo de iguales se queda: el que no parece copia ("(2)") y, si empatan, el más viejo
const esCopia = (nombre) => COPIA.test(nombre);
const queSeQueda = (grupo) => [...grupo].sort((a, b) => (esCopia(a.nombre) - esCopia(b.nombre)) || (a.mtime - b.mtime) || a.nombre.localeCompare(b.nombre))[0];

// qué se sugiere mandar a la Papelera (no toca nada)
function analizar(carpeta, ahora = Date.now(), diasViejo = DIAS_VIEJO) {
  let nombres = [];
  try { nombres = fs.readdirSync(carpeta); } catch { return []; }
  const archivos = [];
  for (const nombre of nombres) {
    if (NO_TOCAR.test(nombre)) continue;
    let st; try { st = fs.lstatSync(path.join(carpeta, nombre)); } catch { continue; }
    if (!st.isFile() || st.size === 0 || ahora - st.mtimeMs < RECIENTE) continue;
    archivos.push({ nombre, tam: st.size, mtime: st.mtimeMs });
  }
  const out = [], yaVa = new Set();
  // 1) duplicados exactos: mismo tamaño y misma huella
  const porTam = new Map();
  for (const a of archivos) { if (a.tam <= TOPE_HASH) (porTam.get(a.tam) || porTam.set(a.tam, []).get(a.tam)).push(a); }
  for (const grupo of porTam.values()) {
    if (grupo.length < 2) continue;
    const porHuella = new Map();
    for (const a of grupo) { try { const k = huella(path.join(carpeta, a.nombre)); (porHuella.get(k) || porHuella.set(k, []).get(k)).push(a); } catch { /* abierto o sin permiso: se queda */ } }
    for (const iguales of porHuella.values()) {
      if (iguales.length < 2) continue;
      const keep = queSeQueda(iguales);
      for (const a of iguales) if (a !== keep) { yaVa.add(a.nombre); out.push({ nombre: a.nombre, tam: a.tam, motivo: 'duplicado', detalle: `igual a ${keep.nombre}` }); }
    }
  }
  // 2) instaladores de hace más de un mes
  for (const a of archivos) {
    if (yaVa.has(a.nombre) || !INSTALADOR.test(a.nombre)) continue;
    const dias = Math.floor((ahora - a.mtime) / 86400000);
    if (dias >= diasViejo) out.push({ nombre: a.nombre, tam: a.tam, motivo: 'instalador', detalle: `de hace ${dias} días` });
  }
  return out.sort((x, y) => x.motivo.localeCompare(y.motivo) || x.nombre.localeCompare(y.nombre));
}

// manda a la Papelera solo lo que la persona vio y aprobó (y que sigue siendo sugerencia hoy).
// `aPapelera(ruta)` es obligatoria: sin ella no se hace nada (nunca se borra directo).
async function limpiar(carpeta, elegidos, aPapelera, ahora = Date.now()) {
  if (typeof aPapelera !== 'function') return { enviados: 0, fallos: [], bytes: 0 };
  const ok = new Set((elegidos || []).map(String));
  const plan = analizar(carpeta, ahora).filter((p) => ok.has(p.nombre) && path.basename(p.nombre) === p.nombre);
  let enviados = 0, bytes = 0; const fallos = [];
  for (const p of plan) {
    try { await aPapelera(path.join(carpeta, p.nombre)); enviados++; bytes += p.tam; } catch (e) { fallos.push({ nombre: p.nombre, error: e.code || e.message }); }
  }
  return { enviados, fallos, bytes };
}

module.exports = { analizar, limpiar, huella, esCopia, DIAS_VIEJO };

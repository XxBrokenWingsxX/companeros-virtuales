// Ordenar la carpeta de Descargas por tipo. Reglas de oro:
//   - nunca se borra nada (solo se mueve)
//   - siempre se enseña antes qué se va a mover y la persona dice que sí
//   - todo se puede deshacer
const fs = require('fs');
const path = require('path');

const TIPOS = {
  Fotos: 'jpg jpeg png gif webp heic heif bmp svg tif tiff ico avif jfif',
  Documentos: 'pdf doc docx xls xlsx ppt pptx txt odt ods odp rtf csv md epub pages key numbers',
  Instaladores: 'exe msi msix msixbundle appx appxbundle appinstaller',
  'Música': 'mp3 wav flac m4a ogg aac wma opus mid midi',
  Videos: 'mp4 mkv mov avi webm wmv m4v mpg mpeg 3gp',
  Comprimidos: 'zip rar 7z tar gz tgz bz2 xz iso cab',
};
const CARPETAS = [...Object.keys(TIPOS), 'Otros'];
const POR_EXT = {};
for (const [c, exts] of Object.entries(TIPOS)) for (const e of exts.split(' ')) POR_EXT[e] = c;

const NO_TOCAR = /\.(crdownload|part|partial|tmp|download|opdownload|lnk|url|ini)$|^~\$|^\.|^desktop\.ini$|^thumbs\.db$/i;
const RECIENTE = 2 * 60000;

const tipoDe = (nombre) => POR_EXT[path.extname(nombre).slice(1).toLowerCase()] || 'Otros';

// qué se movería y a dónde (no mueve nada)
function planear(carpeta, ahora = Date.now()) {
  const plan = [];
  let nombres = [];
  try { nombres = fs.readdirSync(carpeta); } catch { return plan; }
  for (const nombre of nombres) {
    if (NO_TOCAR.test(nombre)) continue;
    let st; try { st = fs.lstatSync(path.join(carpeta, nombre)); } catch { continue; }
    if (!st.isFile()) continue;                         // carpetas (y la de Compañeros) se quedan
    if (ahora - st.mtimeMs < RECIENTE) continue;       // puede que siga bajando
    plan.push({ nombre, destino: tipoDe(nombre), tam: st.size });
  }
  return plan.sort((a, b) => a.destino.localeCompare(b.destino) || a.nombre.localeCompare(b.nombre));
}

function resumen(plan) {
  const r = {};
  for (const p of plan) r[p.destino] = (r[p.destino] || 0) + 1;
  return r;
}

// "foto.jpg" → "foto (2).jpg" si ya existe una igual
function nombreLibre(dir, nombre) {
  if (!fs.existsSync(path.join(dir, nombre))) return nombre;
  const ext = path.extname(nombre), base = nombre.slice(0, nombre.length - ext.length);
  for (let i = 2; i < 10000; i++) { const n = `${base} (${i})${ext}`; if (!fs.existsSync(path.join(dir, n))) return n; }
  throw new Error('demasiados con el mismo nombre');
}

// mueve solo lo que la persona vio y aprobó (elegidos), revisando todo otra vez en el momento
function aplicar(carpeta, elegidos, archivoDeshacer) {
  const ok = new Set(elegidos || []);
  const plan = planear(carpeta).filter((p) => ok.has(p.nombre));
  const movidos = [], creadas = [], fallos = [];
  for (const p of plan) {
    try {
      const dir = path.join(carpeta, p.destino);
      if (!fs.existsSync(dir)) { fs.mkdirSync(dir); creadas.push(p.destino); }
      const final = nombreLibre(dir, p.nombre);
      fs.renameSync(path.join(carpeta, p.nombre), path.join(dir, final));
      movidos.push({ de: p.nombre, a: path.join(p.destino, final) });
    } catch (e) { fallos.push({ nombre: p.nombre, error: e.code || e.message }); }
  }
  if (movidos.length) fs.writeFileSync(archivoDeshacer, JSON.stringify({ cuando: Date.now(), carpeta, movidos, creadas }, null, 1));
  return { movidos: movidos.length, fallos, resumen: resumen(plan) };
}

function hayDeshacer(archivoDeshacer) {
  try { const d = JSON.parse(fs.readFileSync(archivoDeshacer, 'utf8')); return { cuando: d.cuando, cuantos: d.movidos.length }; } catch { return null; }
}

// regresa cada archivo a donde estaba; si ya hay otro con ese nombre, lo deja con "(2)"
function deshacer(carpeta, archivoDeshacer) {
  let d; try { d = JSON.parse(fs.readFileSync(archivoDeshacer, 'utf8')); } catch { return { regresados: 0, faltan: 0 }; }
  if (path.resolve(d.carpeta) !== path.resolve(carpeta)) return { regresados: 0, faltan: d.movidos.length };
  let regresados = 0, faltan = 0;
  for (const m of d.movidos) {
    const a = path.join(carpeta, m.a);
    // solo rutas dentro de Descargas, un nivel abajo, con nombres sin trucos
    if (path.dirname(path.relative(carpeta, a)).includes('..') || path.basename(m.de) !== m.de || !CARPETAS.includes(path.dirname(m.a))) { faltan++; continue; }
    try {
      if (!fs.existsSync(a)) { faltan++; continue; }
      fs.renameSync(a, path.join(carpeta, nombreLibre(carpeta, m.de)));
      regresados++;
    } catch { faltan++; }
  }
  // las carpetas que creamos y quedaron vacías se quitan (vacías: no se pierde nada)
  for (const c of d.creadas || []) { if (!CARPETAS.includes(c)) continue; try { const dir = path.join(carpeta, c); if (!fs.readdirSync(dir).length) fs.rmdirSync(dir); } catch {} }
  try { fs.renameSync(archivoDeshacer, archivoDeshacer + '.usado'); } catch {}
  return { regresados, faltan };
}

// cuántos archivos sueltos hay (para ofrecer ordenar)
const sueltos = (carpeta) => planear(carpeta).length;

module.exports = { TIPOS, CARPETAS, tipoDe, planear, resumen, aplicar, deshacer, hayDeshacer, sueltos };

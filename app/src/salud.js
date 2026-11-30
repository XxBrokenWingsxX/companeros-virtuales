// "Mi compu": memoria, espacio, temperaturas y limpiezas seguras.
// Todo lo que cambia algo (liberar memoria, vaciar papelera, borrar temporales) solo corre
// cuando la usuaria lo confirma en el panel. Nada se borra fuera de la carpeta de temporales.
const os = require('os');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { log } = require('./registro');
const { pedirNativo } = require('./powershell');

const WIN = process.platform === 'win32';
const rutaScript = (n) => path.join(__dirname, '..', n).replace('app.asar', 'app.asar.unpacked');

// corre un .ps1 que imprime una línea JSON y devuelve ese objeto (o null)
function ps(nombre, ms = 25000) {
  if (!WIN) return Promise.resolve(null);
  return new Promise((res) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', rutaScript(nombre)], { windowsHide: true, timeout: ms, maxBuffer: 1 << 20 }, (err, out) => {
      if (err) log(nombre + ': ' + err.message);
      try { res(JSON.parse(String(out).trim().split(/\r?\n/).pop().replace(/^\uFEFF/, ''))); } catch { res(null); }
    });
  });
}

// servicio nativo (Rust) primero; si no hay servicio, no entiende el pedido o tarda, se usa PowerShell como siempre.
// `_inyectar` deja cambiar el pedidor y el corredor de .ps1 (para pruebas sin Windows); devuelve cómo deshacerlo.
let pedir = pedirNativo, correrPs = ps;
function _inyectar(o = {}) {
  const antes = [pedir, correrPs];
  if (o.pedir) pedir = o.pedir;
  if (o.ps) correrPs = o.ps;
  return () => { [pedir, correrPs] = antes; };
}
async function nativo(pide, ms = 15000) {
  try { return await pedir(pide, {}, ms); } catch (e) { log(pide + ' (nativo): ' + (e?.message || e) + ' → PowerShell'); return null; }
}

function memoria() {
  const total = os.totalmem(), libre = os.freemem();
  return { total, libre, usada: total - libre, pct: Math.round(((total - libre) / total) * 100) };
}

function discos() {
  const letras = WIN ? 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((l) => l + ':\\') : ['/'];
  const r = [];
  for (const raiz of letras) {
    try {
      if (WIN && !fs.existsSync(raiz)) continue;
      const s = fs.statfsSync(raiz);
      const total = s.blocks * s.bsize, libre = s.bavail * s.bsize;
      if (total < 1e9) continue;   // memorias USB chiquitas, lectores vacíos...
      r.push({ nombre: WIN ? raiz.slice(0, 2) : raiz, total, libre, pct: Math.round(((total - libre) / total) * 100) });
    } catch {}
  }
  return r;
}

// GPU de NVIDIA (la de la compu de la casa es una GTX 1050 Ti): nvidia-smi viene con el driver
async function gpu() {
  if (!WIN) return null;
  // primero el servicio nativo (NVML, sin abrir nvidia-smi); si no contesta algo útil, el camino de siempre
  try {
    const g = await pedir('gaming.gpu', {}, 8000);
    if (g && typeof g.nombre === 'string') return { nombre: g.nombre, temp: Number(g.temp), uso: Number(g.uso) };
  } catch {}
  return gpuConNvidiaSmi();
}
function gpuConNvidiaSmi() {
  const rutas = [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'nvidia-smi.exe'), 'C:\\Program Files\\NVIDIA Corporation\\NVSMI\\nvidia-smi.exe'];
  const exe = rutas.find((r) => fs.existsSync(r));
  if (!exe) return Promise.resolve(null);
  return new Promise((res) => {
    execFile(exe, ['--query-gpu=name,temperature.gpu,utilization.gpu', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 8000 }, (err, out) => {
      if (err) { res(null); return; }
      const [nombre, temp, uso] = String(out).split(/\r?\n/)[0].split(',').map((x) => x.trim());
      res({ nombre, temp: Number(temp), uso: Number(uso) });
    });
  });
}

// temporales: archivos de la carpeta TEMP de esta usuaria que nadie tocó en más de un día
const UN_DIA = 86400000;
function recorrerTemporales(alEncontrar) {
  const raiz = path.resolve(os.tmpdir()), limite = Date.now() - UN_DIA;
  let bytes = 0, archivos = 0;
  // candado: solo una carpeta que de verdad sea de temporales (nunca C:\ ni la carpeta de la usuaria)
  if (!/(^|[\\/])(te?mp)$/i.test(raiz) || raiz.split(/[\\/]/).filter(Boolean).length < 2) { log('temporales: carpeta rara, no toco nada:', raiz); return { bytes: 0, archivos: 0, carpeta: raiz }; }
  const visitar = (dir, nivel) => {
    let entradas = [];
    try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entradas) {
      const ruta = path.join(dir, e.name);
      let st; try { st = fs.lstatSync(ruta); } catch { continue; }
      if (st.isSymbolicLink()) continue;   // nunca seguimos atajos fuera de TEMP
      if (st.isDirectory()) { if (nivel < 6) visitar(ruta, nivel + 1); if (alEncontrar && st.mtimeMs < limite) { try { fs.rmdirSync(ruta); } catch {} } continue; }
      if (!st.isFile() || st.mtimeMs > limite) continue;
      if (alEncontrar) { if (!alEncontrar(ruta)) continue; }
      bytes += st.size; archivos++;
    }
  };
  visitar(raiz, 0);
  return { bytes, archivos, carpeta: raiz };
}
const medirTemporales = () => recorrerTemporales(null);
function borrarTemporales() {
  return recorrerTemporales((ruta) => { try { fs.unlinkSync(ruta); return true; } catch { return false; } });   // los que están en uso se quedan
}

async function estado(completo = true) {
  const r = { memoria: memoria(), discos: discos(), encendida: os.uptime(), cpus: os.cpus().length, cpuNombre: os.cpus()[0]?.model?.trim() };
  if (!completo) return r;
  // el servicio nativo no lee la temperatura de zona (el panel la pide aparte al PowerShell); si no hay servicio, todo sale de salud.ps1
  const [nat, g] = await Promise.all([nativo('salud.estado'), gpu()]);
  const extra = Array.isArray(nat?.apps) ? nat : await correrPs('salud.ps1');
  r.apps = extra?.apps || null;
  r.tempZona = extra?.tempZona ?? null;
  r.papelera = extra?.papelera ?? null;
  r.gpu = g;
  r.temporales = medirTemporales();
  return r;
}

async function liberarMemoria() {
  const antes = os.freemem();
  let r = await nativo('salud.liberar_memoria', 60000);
  const viaNativo = !!r && typeof r.procesos === 'number';
  if (!viaNativo) r = await correrPs('liberar-memoria.ps1', 60000);
  await new Promise((res) => setTimeout(res, 1500));
  const liberado = Math.max(0, os.freemem() - antes);
  log('liberar memoria:', r, Math.round(liberado / 1e6) + ' MB');
  return { ok: (WIN || viaNativo) && !!r, liberado };
}

async function vaciarPapelera() {
  const est = await nativo('salud.estado');
  const antes = (Array.isArray(est?.apps) ? est : await correrPs('salud.ps1'))?.papelera?.bytes || 0;
  let r = await nativo('salud.vaciar_papelera', 120000);
  const viaNativo = r?.ok === true;
  if (!viaNativo) r = await correrPs('vaciar-papelera.ps1', 120000);
  log('vaciar papelera:', r, antes);
  return { ok: (WIN || viaNativo) && !!r, liberado: antes };
}

async function limpiarTemporales() {
  const r = borrarTemporales();
  log('temporales borrados:', r.archivos, Math.round(r.bytes / 1e6) + ' MB');
  return { ok: true, liberado: r.bytes, archivos: r.archivos };
}

module.exports = { estado, memoria, discos, gpu, liberarMemoria, vaciarPapelera, limpiarTemporales, ps, _inyectar };

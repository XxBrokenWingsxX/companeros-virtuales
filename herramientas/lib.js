// Utilidades comunes de las herramientas de Compañeros virtuales (sin dependencias).
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');

const RAIZ_REPO = path.resolve(__dirname, '..');
const cfg = {
  // El código fuente vive en <repo>/app (desde la tanda A). Si no existe aún, se usa la copia vieja de los archivos del proyecto.
  fuente: process.env.CV_FUENTE || (fs.existsSync(path.join(RAIZ_REPO, 'app', 'package.json')) ? path.join(RAIZ_REPO, 'app') : '/mnt/project-files/companeros-virtuales'),
  fuenteVieja: '/mnt/project-files/companeros-virtuales',
  firma: process.env.CV_FIRMA || '/mnt/project-files/firma',
  trabajo: process.env.CV_TRABAJO || '/tmp/cv-trabajo',
  repo: process.env.CV_REPO_DIR || RAIZ_REPO,
  ghRepo: process.env.CV_GH_REPO || 'xxbrokenwingsxx/companeros-virtuales',
  huellaFirma: (process.env.CV_HUELLA || 'F69803A18B51CDE9F35F09F90217FCBED6A15D71').toUpperCase(),
};

const log = (...a) => console.log(...a);
const paso = (t) => console.log('\n▶ ' + t);
const bien = (t) => console.log('  ✔ ' + t);
const mal = (t) => console.log('  ✘ ' + t);
const falla = (t) => { console.error('\n✘ ' + t); process.exit(1); };

// Ejecuta un comando; si logArchivo existe, manda la salida allá (afuera de la carpeta de armado).
function correr(cmd, args, op = {}) {
  const r = cp.spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...op, stdio: op.stdio || 'pipe' });
  if (op.logArchivo) { fs.mkdirSync(path.dirname(op.logArchivo), { recursive: true }); fs.appendFileSync(op.logArchivo, `$ ${cmd} ${args.join(' ')}\n${r.stdout || ''}${r.stderr || ''}\n`); }
  if (r.error) throw r.error;
  if (r.status !== 0 && !op.tolerar) throw new Error(`${cmd} ${args.join(' ')} salió con ${r.status}\n${(r.stderr || r.stdout || '').slice(-1500)}`);
  return r;
}
const tiene = (cmd) => cp.spawnSync('sh', ['-c', `command -v ${cmd}`]).status === 0;

const sha256 = (f) => { const h = crypto.createHash('sha256'); const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(1 << 22); let n; while ((n = fs.readSync(fd, b, 0, b.length, null)) > 0) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('hex'); };
const sha512b64 = (f) => { const h = crypto.createHash('sha512'); const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(1 << 22); let n; while ((n = fs.readSync(fd, b, 0, b.length, null)) > 0) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('base64'); };

const leerJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const versionFuente = (dir = cfg.fuente) => leerJson(path.join(dir, 'package.json')).version;
const esVersion = (v) => /^\d+\.\d+\.\d+$/.test(v || '');

// Opciones tipo --clave valor / --bandera
function opciones(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); if (argv[i + 1] && !argv[i + 1].startsWith('--')) o[k] = argv[++i]; else o[k] = true; } else o._.push(a);
  }
  return o;
}

// Carpeta de trabajo de una versión; "carpeta limpia" = nueva y vacía, con los logs AFUERA.
const carpetaLimpia = (version) => path.join(cfg.trabajo, 'armado-' + version);
const carpetaLogs = () => path.join(cfg.trabajo, 'logs');
const ultimoArmado = (version) => { const d = carpetaLimpia(version), m = path.join(d, 'dist'); return fs.existsSync(m) ? d : null; };

// Electron para Linux (pruebas): npm ci a veces no deja el binario; se baja con reintentos.
function asegurarElectron(dir, logArchivo) {
  const bin = path.join(dir, 'node_modules/electron/dist/electron');
  for (let i = 1; i <= 4 && !fs.existsSync(bin); i++) {
    correr(process.execPath, [path.join(dir, 'node_modules/electron/install.js')], { cwd: dir, logArchivo, tolerar: true });
  }
  if (!fs.existsSync(bin)) throw new Error('No pude bajar Electron para Linux en ' + dir);
  return bin;
}

// Copia de trabajo del código (sin instalador/dist/node_modules) con node_modules guardados entre corridas.
function prepararCopia(nombre = 'pruebas-src') {
  const base = path.join(cfg.trabajo, nombre); fs.mkdirSync(base, { recursive: true });
  const fuente = cfg.fuente;
  for (const e of fs.readdirSync(base)) if (e !== 'node_modules') fs.rmSync(path.join(base, e), { recursive: true, force: true });   // sin esto quedaban pruebas/archivos ya borrados del repo y salían como fallas fantasma
  fs.cpSync(fuente, base, { recursive: true, filter: (s) => { const r = path.relative(fuente, s); return !(r === 'instalador' || r === 'dist' || r === 'node_modules' || r === '.git' || r === 'vigilante/target'); } });
  const lockHash = sha256(path.join(base, 'package-lock.json')), marca = path.join(base, 'node_modules', '.cv-lock');
  const log = path.join(carpetaLogs(), nombre + '-npm.log');
  if (!fs.existsSync(marca) || fs.readFileSync(marca, 'utf8') !== lockHash) { console.log('  npm ci…'); correr('npm', ['ci', '--no-audit', '--no-fund'], { cwd: base, logArchivo: log }); fs.writeFileSync(marca, lockHash); }
  const electron = asegurarElectron(base, log);
  return { base, electron };
}

module.exports = { prepararCopia, asegurarElectron, cfg, log, paso, bien, mal, falla, correr, tiene, sha256, sha512b64, leerJson, versionFuente, esVersion, opciones, carpetaLimpia, carpetaLogs, ultimoArmado, fs, path, cp };

// cv capturas [--lista gorrito,moño,...] [--salida carpeta] [--paso pasos-accesorios.js]
// Saca las capturas de accesorios en los 9 compas (pasos-accesorios.js) con el Electron del proyecto.
// David las revisa antes de publicar. Por defecto: capturas/<versión>/ dentro de CV_TRABAJO (súbelas a /mnt/project-files/capturas/).
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const v = o.version || L.versionFuente(), base = path.join(L.cfg.trabajo, 'pruebas-src');
  if (!fs.existsSync(path.join(base, 'node_modules/electron'))) await require('./pruebas')({ lista: false, solo: '__ninguna__' }).catch(() => {});
  if (!fs.existsSync(path.join(base, 'node_modules/electron'))) L.falla('Prepara la copia con: cv pruebas --solo firma-test');
  fs.cpSync(L.cfg.fuente, base, { recursive: true, filter: (s) => { const r = path.relative(L.cfg.fuente, s); return !(r === 'instalador' || r === 'dist' || r === 'node_modules' || r === '.git' || r === 'vigilante/target'); } });
  const paso = o.paso || 'pasos-accesorios.js', out = o.salida || path.join(L.cfg.trabajo, 'capturas', v);
  fs.mkdirSync(out, { recursive: true });
  const home = path.join(L.cfg.trabajo, 'home-capturas'); fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home, { recursive: true });
  L.paso(`Sacando fotos (${paso}) → ${out}`);
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, OUT: out, PASOS: './' + paso, ...(o.lista ? { LISTA: o.lista } : {}) };
  const runner = L.tiene('xvfb-run') ? ['xvfb-run', '-a'] : [];
  const r = L.correr('timeout', ['--signal=KILL', '600', ...runner, path.join(base, 'node_modules/electron/dist/electron'), '--no-sandbox', path.join('pruebas', 'prueba.js')], { cwd: base, env, tolerar: true });
  const fotos = fs.readdirSync(out).filter((f) => f.endsWith('.png'));
  L.bien(fotos.length + ' fotos: ' + fotos.join(', '));
  if (!fotos.length) L.falla('No salió ninguna foto:\n' + ((r.stdout || '') + (r.stderr || '')).slice(-800));
  L.log('\nSúbelas a /mnt/project-files/capturas/' + v + '/ para que David las revise.');
};

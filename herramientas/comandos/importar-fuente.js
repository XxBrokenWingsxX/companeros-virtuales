// cv importar-fuente [--desde ruta] [--simular]
// Copia el código a <repo>/app. Se puede repetir mientras otros hilos sigan escribiendo en
// /mnt/project-files/companeros-virtuales: reemplaza app/ por completo y muestra qué cambió (git status).
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const desde = o.desde || L.cfg.fuenteVieja, destino = path.join(L.cfg.repo, 'app');
  if (!fs.existsSync(path.join(desde, 'package.json'))) L.falla('No hay package.json en ' + desde);
  const fuera = new Set(['instalador', 'dist', 'node_modules', '.git', 'vigilante/target']);
  const sueltas = /^(captura|muestra)[-\w]*\.png$/;
  const filtro = (s) => { const r = path.relative(desde, s); if (!r) return true; if (fuera.has(r)) return false; if (!r.includes(path.sep) && sueltas.test(r)) return false; return true; };
  if (o.simular) { L.log('Simulación: se copiaría ' + desde + ' → ' + destino); return; }
  L.paso(`Copiando ${desde} → ${destino}`);
  fs.rmSync(destino, { recursive: true, force: true });
  fs.cpSync(desde, destino, { recursive: true, filter: filtro });
  fs.writeFileSync(path.join(L.cfg.repo, '.gitignore'), 'node_modules/\ndist/\ninstalador/\napp/vigilante/target/\n*.log\n');
  const r = L.correr('git', ['status', '--short', 'app'], { cwd: L.cfg.repo, tolerar: true });
  const n = (r.stdout || '').split('\n').filter(Boolean).length;
  L.bien(`${n} cambios respecto a lo ya commiteado en app/ (versión ${L.leerJson(path.join(destino, 'package.json')).version})`);
  L.log('\nDespués de importar, el código "oficial" es el del repo. Avisa a los demás hilos para que trabajen en app/ y no en /mnt/project-files.');
};

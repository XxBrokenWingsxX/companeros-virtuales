// cv estado
// Qué hay hoy: versión del código, último Release, PR abiertos, última corrida de pruebas, armados y laboratorio.
const L = require('../lib');
const { fs, path } = L;
const gh = (p) => { const r = L.correr('gh', ['api', p], { tolerar: true }); return r.status === 0 ? JSON.parse(r.stdout) : null; };
module.exports = async () => {
  const v = L.versionFuente();
  L.log(`Código (${path.relative(process.cwd(), L.cfg.fuente) || '.'}): v${v}`);
  const rel = gh(`repos/${L.cfg.ghRepo}/releases/latest`);
  L.log(rel ? `Último Release: ${rel.tag_name} (${rel.published_at.slice(0, 10)})${rel.tag_name === 'v' + v ? '  ← igual al código' : '  ← el código va en v' + v + (rel.tag_name.slice(1) < v ? ' (sin publicar)' : '')}` : 'Último Release: (no pude consultar GitHub)');
  const prs = gh(`repos/${L.cfg.ghRepo}/pulls?state=open&per_page=20`);
  if (prs) { L.log(`PR abiertos: ${prs.length}`); prs.forEach((p) => L.log(`  #${p.number} ${p.title}  (${p.head.ref})`)); }
  const j = path.join(L.carpetaLogs(), `pruebas-${v}.json`);
  if (fs.existsSync(j)) {
    const r = L.leerJson(j), n = Object.keys(r).length, mal = Object.entries(r).filter(([, x]) => x.ok !== true && x.ok !== 'pasó al repetir').map(([k]) => k);
    L.log(`Última suite (${new Date(fs.statSync(j).mtime).toLocaleString('es-MX')}): ${n - mal.length}/${n} bien${mal.length ? ' · rojas: ' + mal.join(', ') : ''}`);
  } else L.log('Última suite: sin corridas para v' + v + ' (cv pruebas)');
  const ar = path.join(L.carpetaLimpia(v), 'dist', 'verificado.json');
  L.log(fs.existsSync(ar) ? `Armado v${v}: verificado (${L.leerJson(ar).cuando})` : `Armado v${v}: no hay (cv armar)`);
  const pub = path.join(L.cfg.repo, 'publicar', v);
  L.log(fs.existsSync(pub) ? `publicar/${v}: preparado` : `publicar/${v}: no está`);
  L.log(fs.existsSync(path.join(L.cfg.trabajo, 'lab', 'puerto')) ? 'Laboratorio: corriendo (cv lab detener)' : 'Laboratorio: apagado');
  const git = L.correr('git', ['status', '--short'], { cwd: L.cfg.repo, tolerar: true }).stdout || '';
  L.log(`Git: rama ${L.correr('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: L.cfg.repo, tolerar: true }).stdout.trim()}, ${git.split('\n').filter(Boolean).length} cambios sin commitear`);
};

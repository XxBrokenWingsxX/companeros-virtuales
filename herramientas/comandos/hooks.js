// cv hooks [--ver]
// Prueba los hooks de Claude Code (.claude/hooks): guardia, envoltorio de salida larga, resumen, chequeo al editar, inicio.
// --ver: muestra cuánto se ahorraría en los logs que hay en CV_TRABAJO/logs (salida cruda vs resumen).
const L = require('../lib');
module.exports = async (o) => {
  if (o.ver) {
    const { resumir } = require('../../.claude/hooks/resumen');
    const dir = L.carpetaLogs();
    if (!L.fs.existsSync(dir)) return L.log('Sin logs en ' + dir);
    for (const f of L.fs.readdirSync(dir).filter((x) => /\.log$/.test(x))) {
      const t = L.fs.readFileSync(L.path.join(dir, f), 'utf8'), r = resumir(f, t, {});
      L.log(`${f.padEnd(40)} ${String(t.split('\n').length).padStart(6)} líneas → ${r ? r.texto.split('\n').length + ' líneas' : 'pasa igual'}`);
    }
    return;
  }
  const r = L.correr(process.execPath, [L.path.join(L.cfg.repo, '.claude', 'hooks', 'hooks-test.js')], { tolerar: true });
  L.log((r.stdout || '') + (r.stderr || ''));
  if (r.status !== 0) process.exit(1);
};

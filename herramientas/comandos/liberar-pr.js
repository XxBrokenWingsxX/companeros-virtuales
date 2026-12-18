// cv liberar-pr [--version X.Y.Z]
// Para un PR de versión ya hecho (estás en su rama, con main ya mezclado): arma las notas desde app/novedades.json,
// corre armar → preparar y deja publicar/X.Y.Z/ commiteado y subido. NO mergea (eso es de David: "publícalo" y gh/cv merge).
const L = require('../lib');
const { execFileSync } = require('child_process');
module.exports = async (o) => {
  const v = o.version || L.versionFuente();
  if (!L.esVersion(v)) L.falla('versión rara: ' + v);
  const n = L.leerJson(L.path.join(L.cfg.fuente, 'novedades.json'))[v];
  if (!n || !n.cambios?.length) L.falla('No hay entrada ' + v + ' en app/novedades.json (cv novedades).');
  const notas = L.path.join(L.cfg.trabajo, `notas-${v}.md`);
  L.fs.mkdirSync(L.cfg.trabajo, { recursive: true });
  L.fs.writeFileSync(notas, `Versión ${v} (${n.titulo}):\n` + n.cambios.map((c) => '- ' + c).join('\n') + '\n');
  L.bien('notas desde novedades.json → ' + notas);
  const cv = L.path.join(__dirname, '..', 'cv.js');
  execFileSync('node', [cv, 'armar', '--version', v], { stdio: 'inherit' });
  execFileSync('node', [cv, 'preparar', '--version', v], { stdio: 'inherit' });
  execFileSync('git', ['add', 'publicar/' + v], { cwd: L.cfg.repo, stdio: 'inherit' });
  execFileSync('git', ['commit', '-qm', `Publicar ${v}: instalador firmado en pedazos\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`], { cwd: L.cfg.repo, stdio: 'inherit' });
  execFileSync('git', ['push', '-q', 'origin', 'HEAD'], { cwd: L.cfg.repo, stdio: 'inherit' });
  L.log(`\nListo. Espera el CI (8 lotes) y, con el "publícalo" de David, mergea el PR (gh api -X PUT .../pulls/N/merge -f merge_method=merge) y corre: node herramientas/cv.js verificar-release --version ${v}`);
};

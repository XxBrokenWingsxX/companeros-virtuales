// cv pr [--base rama] [--version X.Y.Z] [--titulo "..."] [--rama nombre] [--cuerpo f.md] [--hilo cmsg_...] [--borrador]
// Rama + commit + push + PR con la atribución obligatoria, asigna a David y le pide review (mejor esfuerzo).
// Con --version publica publicar/X.Y.Z; sin --version sube lo que haya cambiado (p. ej. herramientas/).
const L = require('../lib');
const { fs, path } = L;
const LOGIN = process.env.CV_DAVID || 'XxBrokenWingsxX';
const PROYECTO = process.env.CV_PROYECTO || 'https://claude.ai/code/project/chan_01MojQWPBTJgBqaa32Xt8yx8';
const git = (a, op = {}) => L.correr('git', a, { cwd: L.cfg.repo, ...op });
const gh = (a, op = {}) => L.correr('gh', ['api', ...a], op);
module.exports = async (o) => {
  const v = o.version, cuerpoRuta = o.cuerpo;
  let rama = o.rama || git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
  if (rama === 'main' || rama === 'HEAD') rama = v ? 'claude/publicar-' + v : L.falla('Estás en main: pasa --rama');
  const actual = git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
  if (actual !== rama) git(['checkout', '-B', rama]);
  const ruta = v ? ['publicar/' + v] : ['.'];
  if (v && !fs.existsSync(path.join(L.cfg.repo, 'publicar', v))) L.falla('No existe publicar/' + v + '. Corre cv preparar.');
  git(['add', '--', ...ruta]);
  if (git(['diff', '--cached', '--quiet'], { tolerar: true }).status === 0) L.log('  (nada nuevo que commitear; sigo con lo ya commiteado)');
  else {
    const msg = (v ? `Publicar versión ${v}` : (o.titulo || 'Actualizar herramientas')) + (process.env.CV_COMMIT_TRAILER ? '\n\n' + process.env.CV_COMMIT_TRAILER : '');
    git(['commit', '-q', '-m', msg]); L.bien('commit hecho');
  }
  for (let i = 1; ; i++) { const r = git(['push', '-u', 'origin', rama], { tolerar: true }); if (r.status === 0) break; if (i >= 4) L.falla('push falló: ' + (r.stderr || '').slice(-400)); L.log('  push falló, reintento ' + i); await new Promise((r2) => setTimeout(r2, 2000 * 2 ** i)); }
  L.bien('rama ' + rama + ' en GitHub');
  const hilo = o.hilo || process.env.CV_HILO || '';
  const cab = `<!-- claude-projects-attribution: {"github_login":"${LOGIN}"} -->\n_Requested by **David** · [project thread](${PROYECTO}${hilo ? '?thread=' + hilo : ''})_\n\n`;
  let cuerpo = cuerpoRuta ? fs.readFileSync(cuerpoRuta, 'utf8') : (v ? fs.readFileSync(path.join(L.cfg.repo, 'publicar', v, 'notas.md'), 'utf8') + `\nInstalador firmado con la llave casera, verificado sobre el paquete final. Huella SHA-256: \`${fs.readFileSync(path.join(L.cfg.repo, 'publicar', v, 'sha256.txt'), 'utf8').split(/\s+/)[0]}\`\n\nAl hacer merge, el flujo "Publicar versión" crea el Release v${v}.` : 'Herramientas del proyecto.');
  if (process.env.CV_PR_PIE) cuerpo += '\n\n' + process.env.CV_PR_PIE;
  const titulo = o.titulo || (v ? `Publicar versión ${v}` : 'Herramientas');
  // si la rama ya tiene un PR abierto (versión rehecha) se le actualiza el cuerpo: crear otro daría 422
  const abierto = JSON.parse(gh(['-X', 'GET', `repos/${L.cfg.ghRepo}/pulls`, '-f', 'state=open', '-f', `head=${L.cfg.ghRepo.split('/')[0]}:${rama}`]).stdout)[0];
  const args = abierto
    ? ['-X', 'PATCH', `repos/${L.cfg.ghRepo}/pulls/${abierto.number}`, '-f', 'title=' + titulo, '-f', 'body=' + cab + cuerpo]
    : ['-X', 'POST', `repos/${L.cfg.ghRepo}/pulls`, '-f', 'title=' + titulo, '-f', 'head=' + rama, '-f', 'base=' + (o.base || 'main'), '-f', 'body=' + cab + cuerpo];
  if (o.borrador && !abierto) args.push('-F', 'draft=true');
  const pr = JSON.parse(gh(args).stdout);
  L.bien('PR #' + pr.number + ' ' + pr.html_url);
  const a = gh(['-X', 'POST', `repos/${L.cfg.ghRepo}/issues/${pr.number}/assignees`, '-f', 'assignees[]=' + LOGIN], { tolerar: true });
  a.status === 0 ? L.bien('asignado a ' + LOGIN) : L.log('  (no se pudo asignar: sigo)');
  const r = gh(['-X', 'POST', `repos/${L.cfg.ghRepo}/pulls/${pr.number}/requested_reviewers`, '-f', 'reviewers[]=' + LOGIN], { tolerar: true });
  r.status === 0 ? L.bien('review pedido') : L.log('  (no se pudo pedir review: sigo)');
  L.log('\nPR: ' + pr.html_url + '\nCuando David diga "publícalo": node herramientas/cv.js merge ' + pr.number + ' --ok-de-david' + (v ? ' --version ' + v : ''));
};

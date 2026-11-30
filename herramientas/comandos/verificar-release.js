// cv verificar-release X.Y.Z [--esperar segundos]
// Revisa que el Release vX.Y.Z exista con .exe, .blockmap y latest.yml, y que la huella del .exe publicado
// sea la de publicar/X.Y.Z/sha256.txt (la del paquete que probamos).
const L = require('../lib');
const gh = (p, op = {}) => L.correr('gh', ['api', p, ...(op.args || [])], { tolerar: true });
module.exports = async (o) => {
  const v = o._[0] || L.versionFuente();
  if (!L.esVersion(v)) L.falla('Uso: cv verificar-release X.Y.Z');
  const R = L.cfg.ghRepo, exeN = `CompanerosVirtuales-Setup-${v}.exe`;
  const raw = (ruta) => { const r = gh(`repos/${R}/contents/${ruta}?ref=main`, { args: ['-H', 'Accept: application/vnd.github.raw+json'] }); return r.status === 0 ? r.stdout : null; };
  const esperado = (raw(`publicar/${v}/sha256.txt`) || '').split(/\s+/)[0];
  if (!esperado) L.falla(`No encuentro publicar/${v}/sha256.txt en main (¿ya se hizo merge?)`);
  L.paso('Esperando el Release v' + v);
  const limite = Date.now() + Number(o.esperar || 0) * 1000; let rel = null;
  for (;;) {
    const r = gh(`repos/${R}/releases/tags/v${v}`); if (r.status === 0) { rel = JSON.parse(r.stdout); break; }
    if (Date.now() > limite) break; await new Promise((x) => setTimeout(x, 15000));
  }
  if (!rel) {
    const runs = gh(`repos/${R}/actions/runs?per_page=3`); let st = '';
    try { st = JSON.parse(runs.stdout).workflow_runs.map((w) => `${w.name}: ${w.status}/${w.conclusion}`).join(' | '); } catch {}
    L.falla(`Todavía no hay Release v${v}. Flujos recientes: ${st || '?'}`);
  }
  const fallos = []; const ok = (n, c, x = '') => { if (c) L.bien(n + (x ? ' — ' + x : '')); else { L.mal(n + (x ? ' — ' + x : '')); fallos.push(n); } };
  const a = Object.fromEntries(rel.assets.map((x) => [x.name, x]));
  ok('trae el .exe', !!a[exeN]); ok('trae el .blockmap', !!a[exeN + '.blockmap']); ok('trae latest.yml', !!a['latest.yml']);
  if (a[exeN]) ok('huella del .exe publicada = huella probada', (a[exeN].digest || '') === 'sha256:' + esperado, a[exeN].digest || 'sin digest');
  if (a['latest.yml']) { const y = L.correr('curl', ['-sL', a['latest.yml'].browser_download_url]).stdout; ok('latest.yml dice version: ' + v, new RegExp('^version: ' + v.replace(/\./g, '\\.') + '$', 'm').test(y)); }
  ok('no es borrador ni prerelease', !rel.draft && !rel.prerelease);
  L.log('\n' + (fallos.length ? '✘ Release con problemas: ' + fallos.join(', ') : '✔ Release v' + v + ' publicada y verificada: ' + rel.html_url));
  if (fallos.length) process.exitCode = 1;
};

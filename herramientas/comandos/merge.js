// cv merge <PR> --ok-de-david [--version X.Y.Z]
// Merge del PR SOLO si pasas --ok-de-david (David aprueba cada merge). Después espera el Release y lo verifica.
const L = require('../lib');
module.exports = async (o) => {
  const n = o._[0];
  if (!/^\d+$/.test(n || '')) L.falla('Uso: cv merge <número de PR> --ok-de-david [--version X.Y.Z]');
  if (!o['ok-de-david']) L.falla('Sin el ok de David no hago merge. Cuando él diga "publícalo", agrega --ok-de-david.');
  // la suite completa corre en Actions: sin todo en verde no hay merge (una versión sin ninguna revisión tampoco pasa).
  // Va por REST (`gh pr checks` usa GraphQL y falla en este entorno).
  const gh = (u) => JSON.parse(L.correr('gh', ['api', u], { tolerar: false }).stdout);
  const sha = gh(`repos/${L.cfg.ghRepo}/pulls/${n}`).head.sha;
  const runs = gh(`repos/${L.cfg.ghRepo}/commits/${sha}/check-runs?per_page=100`).check_runs;
  const estados = gh(`repos/${L.cfg.ghRepo}/commits/${sha}/status`).statuses || [];
  const todos = [...runs.map((r) => ({ n: r.name, e: r.status !== 'completed' ? 'pendiente' : (['success', 'skipped', 'neutral'].includes(r.conclusion) ? 'ok' : 'falla') })),
    ...estados.map((x) => ({ n: x.context, e: x.state === 'success' ? 'ok' : x.state === 'pending' ? 'pendiente' : 'falla' }))];
  const noOk = todos.filter((x) => x.e !== 'ok');
  if (noOk.length || (o.version && !todos.length)) L.falla('Las revisiones de GitHub no están en verde:\n' + (noOk.map((x) => `  ${x.e}  ${x.n}`).join('\n') || '  (no hay ninguna revisión)'));
  L.paso('Merge del PR #' + n);
  const r = L.correr('gh', ['api', '-X', 'PUT', `repos/${L.cfg.ghRepo}/pulls/${n}/merge`, '-f', 'merge_method=merge'], { tolerar: true });
  if (r.status !== 0) L.falla('GitHub rechazó el merge: ' + (r.stderr || r.stdout).slice(-500));
  L.bien('mergeado');
  if (o.version) await require('./verificar-release')({ ...o, _: [o.version], esperar: o.esperar || 360 });
};

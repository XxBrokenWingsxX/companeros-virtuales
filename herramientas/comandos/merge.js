// cv merge <PR> --ok-de-david [--version X.Y.Z]
// Merge del PR SOLO si pasas --ok-de-david (David aprueba cada merge). Después espera el Release y lo verifica.
const L = require('../lib');
module.exports = async (o) => {
  const n = o._[0];
  if (!/^\d+$/.test(n || '')) L.falla('Uso: cv merge <número de PR> --ok-de-david [--version X.Y.Z]');
  if (!o['ok-de-david']) L.falla('Sin el ok de David no hago merge. Cuando él diga "publícalo", agrega --ok-de-david.');
  // la suite completa corre en Actions: sin todo en verde no hay merge (una versión sin ninguna revisión tampoco pasa)
  const c = L.correr('gh', ['pr', 'checks', n, '--repo', L.cfg.ghRepo], { tolerar: true });
  if (c.status !== 0 && (o.version || !/no checks reported/.test(c.stderr))) L.falla('Las revisiones de GitHub no están en verde:
' + (c.stdout || c.stderr).slice(-600));
  L.paso('Merge del PR #' + n);
  const r = L.correr('gh', ['api', '-X', 'PUT', `repos/${L.cfg.ghRepo}/pulls/${n}/merge`, '-f', 'merge_method=merge'], { tolerar: true });
  if (r.status !== 0) L.falla('GitHub rechazó el merge: ' + (r.stderr || r.stdout).slice(-500));
  L.bien('mergeado');
  if (o.version) await require('./verificar-release')({ ...o, _: [o.version], esperar: o.esperar || 360 });
};

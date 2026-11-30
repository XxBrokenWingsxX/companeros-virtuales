// cv pruebas [--solo texto] [--version X.Y.Z] [--lista]
// Corre las pruebas del proyecto en una copia limpia (node_modules se guarda entre corridas).
// Solo REPITE las que fallaron (una vez) y dice cuáles son intermitentes conocidas. Resumen en logs/pruebas-X.json.
const L = require('../lib');
const { fs, path } = L;

module.exports = async (o) => {
  const conf = L.leerJson(path.join(__dirname, '..', 'pruebas.config.json'));
  const base = path.join(L.cfg.trabajo, 'pruebas-src');
  L.paso('Preparando copia de pruebas (' + base + ')');
  fs.mkdirSync(base, { recursive: true });
  fs.cpSync(L.cfg.fuente, base, { recursive: true, filter: (s) => { const r = path.relative(L.cfg.fuente, s); return !(r === 'instalador' || r === 'dist' || r === 'node_modules' || r === '.git' || r === 'vigilante/target'); } });
  const lockHash = L.sha256(path.join(base, 'package-lock.json')), marcaNm = path.join(base, 'node_modules', '.cv-lock');
  if (!fs.existsSync(marcaNm) || fs.readFileSync(marcaNm, 'utf8') !== lockHash) {
    L.log('  npm ci…'); L.correr('npm', ['ci', '--no-audit', '--no-fund'], { cwd: base, logArchivo: path.join(L.carpetaLogs(), 'pruebas-npm.log') });
    fs.writeFileSync(marcaNm, lockHash);
  } else L.bien('node_modules al día');
  L.asegurarElectron(base, path.join(L.carpetaLogs(), 'pruebas-npm.log'));

  const dp = path.join(base, 'pruebas'), todos = fs.readdirSync(dp);
  const lista = [];
  for (const f of todos) {
    if (conf.saltar[f]) continue;
    if (/-test\.js$/.test(f)) lista.push({ f, tipo: 'node' });
    else if (/^pasos-.*\.js$/.test(f) && !/-(demo|fotos)\.js$/.test(f) && /FALLA/.test(fs.readFileSync(path.join(dp, f), 'utf8'))) lista.push({ f, tipo: 'electron' });
  }
  const sel = o.solo ? lista.filter((x) => x.f.includes(o.solo)) : lista;
  if (o.lista) { sel.forEach((x) => L.log(`  ${x.tipo.padEnd(9)} ${x.f}${conf.intermitentes[x.f] ? '  (intermitente)' : ''}`)); L.log('\nSaltadas: ' + Object.keys(conf.saltar).join(', ')); return; }
  if (!sel.length) L.falla('Ninguna prueba coincide.');

  const home = path.join(L.cfg.trabajo, 'home-pruebas'), out = path.join(L.cfg.trabajo, 'fotos-pruebas');
  const electron = path.join(base, 'node_modules/electron/dist/electron'), runner = L.tiene('xvfb-run') ? ['xvfb-run', '-a'] : [];
  const logs = path.join(L.carpetaLogs(), 'pruebas'); fs.mkdirSync(logs, { recursive: true });
  const una = (t, intento) => {
    fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(out, { recursive: true });
    const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, OUT: out, PASOS: './' + t.f, ELECTRON_DISABLE_SECURITY_WARNINGS: '1', ...(conf.env[t.f] || {}) };
    const t0 = Date.now();
    const r = t.tipo === 'node'
      ? L.correr('timeout', ['--signal=KILL', '300', process.execPath, path.join('pruebas', t.f)], { cwd: base, env, tolerar: true })
      : L.correr('timeout', ['--signal=KILL', '420', ...runner, electron, '--no-sandbox', path.join('pruebas', 'prueba.js')], { cwd: base, env, tolerar: true });
    const s = (r.stdout || '') + (r.stderr || ''); fs.writeFileSync(path.join(logs, t.f + '.' + intento + '.log'), s);
    const falladas = (s.match(/^FALLA.*$/gm) || []);
    const mal = r.status !== 0 && t.tipo === 'node' || falladas.length || /ERROR EN PASOS|PRELOAD ERROR|HAY FALLAS/.test(s) || (r.status === 137 || r.status === 124);
    const resumen = (s.match(/(TODO BIEN|HAY FALLAS|RESUMEN)[^\n]*/) || [''])[0];
    return { ok: !mal, seg: Math.round((Date.now() - t0) / 1000), falladas, resumen, estado: r.status };
  };
  const res = {};
  L.paso(`Corriendo ${sel.length} pruebas`);
  for (const t of sel) {
    let r = una(t, 1); res[t.f] = { ...r, intentos: 1 };
    L.log(`  ${r.ok ? '✔' : '✘'} ${t.f.padEnd(26)} ${String(r.seg).padStart(4)} s  ${r.resumen}`);
  }
  const malas = sel.filter((t) => !res[t.f].ok);
  if (malas.length) {
    L.paso(`Repitiendo solo las ${malas.length} que fallaron (una vez)`);
    for (const t of malas) { const r = una(t, 2); res[t.f].intentos = 2; res[t.f].reintento = r; L.log(`  ${r.ok ? '✔' : '✘'} ${t.f.padEnd(26)} ${r.resumen}`); if (r.ok) res[t.f].ok = 'pasó al repetir'; }
  }
  const duras = sel.filter((t) => res[t.f].ok !== true && res[t.f].ok !== 'pasó al repetir');
  const flaky = sel.filter((t) => res[t.f].ok === 'pasó al repetir');
  const conocidas = duras.filter((t) => conf.intermitentes[t.f]), nuevas = duras.filter((t) => !conf.intermitentes[t.f]);
  fs.writeFileSync(path.join(L.carpetaLogs(), `pruebas-${L.versionFuente()}.json`), JSON.stringify(res, null, 2));
  L.paso('Resumen');
  L.log(`  ${sel.length - duras.length - flaky.length} bien · ${flaky.length} pasaron al repetir · ${conocidas.length} fallas de intermitentes conocidas · ${nuevas.length} fallas NUEVAS`);
  flaky.forEach((t) => L.log('  ~ ' + t.f + ' (pasó al repetir)'));
  conocidas.forEach((t) => L.log('  ! ' + t.f + ' — ' + conf.intermitentes[t.f] + '\n      ' + (res[t.f].reintento.falladas.slice(0, 4).join('\n      '))));
  nuevas.forEach((t) => L.log('  ✘ ' + t.f + '\n      ' + (res[t.f].reintento.falladas.slice(0, 6).join('\n      ') || 'revisa ' + path.join(logs, t.f + '.2.log'))));
  L.log('  Logs: ' + logs);
  if (nuevas.length) process.exitCode = 1;
};

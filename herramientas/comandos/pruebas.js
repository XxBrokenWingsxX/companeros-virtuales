// cv pruebas [--cambios [base]] [--solo texto] [--jobs N] [--shard i/n] [--lista]  (en paralelo: por defecto núcleos/3, mínimo 1; --shard i/n = solo un lote, para repartir entre máquinas)
// Corre las pruebas del proyecto en una copia limpia (node_modules se guarda entre corridas).
// Solo REPITE las que fallaron (una vez) y dice cuáles son intermitentes conocidas. Resumen en logs/pruebas-X.json.
const L = require('../lib');
const { fs, path } = L;
const os = require('os');

module.exports = async (o) => {
  const conf = L.leerJson(path.join(__dirname, '..', 'pruebas.config.json'));
  L.paso('Preparando copia de pruebas');
  const { base, electron } = L.prepararCopia('pruebas-src');

  const dp = path.join(base, 'pruebas'), todos = fs.readdirSync(dp);
  const lista = [];
  for (const f of todos) {
    if (conf.saltar[f]) continue;
    if (/-test\.js$/.test(f)) lista.push({ f, tipo: 'node' });
    else if (/^pasos-.*\.js$/.test(f) && !/-(demo|fotos)\.js$/.test(f) && /FALLA|t\.resumen\(\)/.test(fs.readFileSync(path.join(dp, f), 'utf8'))) lista.push({ f, tipo: 'electron' });
  }
  let sel = o.solo ? lista.filter((x) => x.f.includes(o.solo)) : lista;
  // --cambios [base]: solo lo que cambió respecto a base (por defecto origin/main). Conservador: si tocas código de app/ (fuera de pruebas) corre TODO;
  // si solo tocas pruebas, corre solo esas; si no tocas app/, no hay nada que probar. Para el PR final sigue valiendo la suite completa.
  if (o.cambios) {
    const base = typeof o.cambios === 'string' ? o.cambios : 'origin/main';
    const r = L.cp.spawnSync('git', ['diff', '--name-only', base + '...HEAD'], { cwd: L.cfg.repo, encoding: 'utf8' });
    const sucio = L.cp.spawnSync('git', ['diff', '--name-only', 'HEAD'], { cwd: L.cfg.repo, encoding: 'utf8' }).stdout || '';
    if (r.status !== 0) L.falla('No pude comparar con ' + base + ' (¿hiciste git fetch?). Corre sin --cambios.');
    const cambiados = (r.stdout + '\n' + sucio).split('\n').filter(Boolean).filter((f) => f.startsWith('app/'));
    const comunes = /^app\/pruebas\/(lib|prueba)\.js$|^app\/pruebas\/consultas-/;
    const soloPruebas = cambiados.every((f) => f.startsWith('app/pruebas/') && !comunes.test(f));
    if (!cambiados.length) { L.log('  Nada cambió en app/ respecto a ' + base + ': no hay qué probar.'); return; }
    if (soloPruebas) { const nombres = new Set(cambiados.map((f) => path.basename(f))); sel = sel.filter((x) => nombres.has(x.f)); L.log(`  --cambios: solo cambiaron pruebas → corro ${sel.length}`); }
    else L.log('  --cambios: cambió código de app/ → corro todo (cualquier archivo puede afectar a las pruebas de Electron)');
  }
  if (o.lista) { sel.forEach((x) => L.log(`  ${x.tipo.padEnd(9)} ${x.f}${conf.intermitentes[x.f] ? '  (intermitente)' : ''}`)); L.log('\nSaltadas: ' + Object.keys(conf.saltar).join(', ')); return; }
  if (!sel.length) L.falla('Ninguna prueba coincide.');

  const logs = path.join(L.carpetaLogs(), 'pruebas'); fs.mkdirSync(logs, { recursive: true });
  const tiemposF = path.join(L.cfg.trabajo, 'tiempos-pruebas.json');
  const tiempos = fs.existsSync(tiemposF) ? L.leerJson(tiemposF) : {};
  // Tiempos: los guardados de la última corrida local mandan; si no hay, los de pruebas.config.json (semilla); si no, un cálculo.
  const seg = (t) => tiempos[t.f] ?? (conf.tiempos || {})[t.f] ?? (t.tipo === 'electron' ? 60 : 5);
  // La más lenta primero.
  sel.sort((x, y) => seg(y) - seg(x));
  // --shard i/n: reparte las pruebas entre n máquinas (la más lenta a la bolsa menos cargada) y corre solo la bolsa i. Lo usa GitHub Actions.
  let lote = sel;
  if (o.shard) {
    const [i, n] = String(o.shard).split('/').map(Number);
    if (!(i >= 1 && n >= i)) L.falla('--shard debe ser i/n, por ejemplo 2/8');
    const bolsas = Array.from({ length: n }, () => ({ t: 0, l: [] }));
    for (const t of sel) { const b = bolsas.reduce((m, x) => (x.t < m.t ? x : m)); b.l.push(t); b.t += seg(t); }
    lote = bolsas[i - 1].l; L.log(`  Lote ${i}/${n}: ${lote.length} pruebas (~${bolsas[i - 1].t} s)`);
    if (!lote.length) { L.log('  Lote vacío.'); return; }
  }
  sel.splice(0, sel.length, ...lote);
  // Núcleos: Electron con 3D por software es pesado y las pruebas dependen de tiempos, así que por defecto 1 por cada 3 núcleos (en 4 núcleos = en serie).
  const nucleos = os.cpus().length, jobs = Math.max(1, Math.min(sel.length, Number(o.jobs) || Math.floor(nucleos / 3)));

  // Cada prueba corre aislada: su propio HOME/userData (así no choca el candado de instancia única), su carpeta de fotos,
  // su pantalla virtual (xvfb en un número propio por hueco) y su puerto de red (COMPANEROS_PUERTO por hueco).
  const aislada = (t, intento, hueco) => new Promise((ok) => {
    const home = path.join(L.cfg.trabajo, 'home-pruebas', t.f), out = path.join(L.cfg.trabajo, 'fotos-pruebas', t.f);
    for (const d of [home, out]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
    const env = { ...process.env, CV_PRUEBAS_LEGACY: '1', HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, OUT: out, CV_REPO_DIR: L.cfg.repo, PASOS: './' + t.f, ELECTRON_DISABLE_SECURITY_WARNINGS: '1', COMPANEROS_PUERTO: String(48100 + hueco * 10), ...(conf.env[t.f] || {}) };
    const [cmd, args] = t.tipo === 'node'
      ? ['timeout', ['--signal=KILL', '300', process.execPath, path.join('pruebas', t.f)]]
      : ['timeout', ['--signal=KILL', '420', ...(L.tiene('xvfb-run') ? ['xvfb-run', '-a', '-n', String(100 + hueco), '-s', '-screen 0 1280x1024x24'] : []), electron, '--no-sandbox', path.join('pruebas', 'prueba.js')]];
    const t0 = Date.now(); let s = '';
    const h = L.cp.spawn(cmd, args, { cwd: base, env });
    h.stdout.on('data', (d) => { s += d; }); h.stderr.on('data', (d) => { s += d; });
    h.on('error', (e) => { s += String(e); });
    h.on('close', (status) => {
      fs.writeFileSync(path.join(logs, t.f + '.' + intento + '.log'), s);
      const falladas = (s.match(/^FALLA.*$/gm) || []);
      // sin pantalla virtual Electron nunca corre y no imprime FALLA: antes salía verde sin probar nada
      if (t.tipo === 'electron' && /xvfb-run: error|Xvfb failed to start|Cannot open display|Missing X server/.test(s)) falladas.push('FALLA no arrancó la pantalla virtual (Xvfb): esta prueba NO corrió');
      const mal = (status !== 0 && t.tipo === 'node') || falladas.length || /ERROR EN PASOS|PRELOAD ERROR|HAY FALLAS/.test(s) || status === 137 || status === 124;
      const resumen = (s.match(/(TODO BIEN|HAY FALLAS|RESUMEN)[^\n]*/) || [''])[0];
      ok({ ok: !mal, seg: Math.round((Date.now() - t0) / 1000), falladas, resumen, estado: status });
    });
  });
  // Pool: `n` huecos toman la siguiente de la cola; cada hueco tiene su pantalla y puerto fijos.
  const pool = async (cola, n, intento, alTerminar) => {
    const q = [...cola];
    await Promise.all(Array.from({ length: Math.min(n, q.length) }, async (_, hueco) => { for (let t; (t = q.shift());) alTerminar(t, await aislada(t, intento, hueco)); }));
  };
  const res = {}, T0 = Date.now();
  L.paso(`Corriendo ${sel.length} pruebas en paralelo (${jobs} a la vez, ${nucleos} núcleos)`);
  await pool(sel, jobs, 1, (t, r) => {
    res[t.f] = { ...r, intentos: 1 }; tiempos[t.f] = r.seg;
    L.log(`  ${r.ok ? '✔' : '✘'} ${t.f.padEnd(26)} ${String(r.seg).padStart(4)} s  ${r.resumen}`);
  });
  const malas = sel.filter((t) => !res[t.f].ok);
  if (malas.length) {
    L.paso(`Repitiendo solo las ${malas.length} que fallaron (una vez, de a una para que la carga no las confunda)`);
    await pool(malas, 1, 2, (t, r) => { res[t.f].intentos = 2; res[t.f].reintento = r; L.log(`  ${r.ok ? '✔' : '✘'} ${t.f.padEnd(26)} ${r.resumen}`); if (r.ok) res[t.f].ok = 'pasó al repetir'; });
  }
  fs.writeFileSync(tiemposF, JSON.stringify(tiempos, null, 2));
  const total = Math.round((Date.now() - T0) / 1000), suma = sel.reduce((a, t) => a + res[t.f].seg, 0);
  L.log(`\n  Tiempo total ${total} s (la suma de cada prueba sería ${suma} s en serie)`);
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

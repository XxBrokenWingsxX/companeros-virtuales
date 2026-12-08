// cv verificar-paquete [--version X.Y.Z] [--sin-firma] [--segundos 14]
// Prueba el PAQUETE FINAL (no el código fuente): app.asar sano, archivos clave, firma, latest.yml,
// y que la app realmente abre desde el app.asar con un HOME limpio. Falla con código 1 si algo está mal.
const L = require('../lib');
const { fs, path } = L;

module.exports = async (o) => {
  const version = o.version || L.versionFuente();
  const dir = L.carpetaLimpia(version);
  if (!fs.existsSync(path.join(dir, 'dist'))) L.falla('No hay armado de ' + version + ' en ' + dir + '. Corre primero: cv armar');
  const dist = path.join(dir, 'dist'), res = path.join(dist, 'win-unpacked', 'resources'), asar = path.join(res, 'app.asar');
  const exe = path.join(dist, `CompanerosVirtuales-Setup-${version}.exe`);
  const fallos = [];
  const ok = (n, c, x = '') => { if (c) L.bien(n + (x ? ' — ' + x : '')); else { L.mal(n + (x ? ' — ' + x : '')); fallos.push(n); } };

  L.paso('app.asar');
  ok('existe app.asar', fs.existsSync(asar), fs.existsSync(asar) ? (fs.statSync(asar).size / 1048576).toFixed(1) + ' MB' : '');
  if (!fs.existsSync(asar)) L.falla('Sin app.asar no hay nada más que revisar.');
  const Asar = require(path.join(dir, 'node_modules/@electron/asar'));
  const ext = path.join(L.cfg.trabajo, 'extraido-' + version);
  fs.rmSync(ext, { recursive: true, force: true });
  try { Asar.extractAll(asar, ext); ok('se extrae completo sin errores', true); } catch (e) { ok('se extrae completo sin errores', false, e.message); }
  let pkg = null;
  try { pkg = L.leerJson(path.join(ext, 'package.json')); } catch (e) { ok('package.json interno es JSON válido (la falla de la 3.10.1)', false, e.message); }
  if (pkg) { ok('package.json interno es JSON válido', true); ok('versión interna = ' + version, pkg.version === version, pkg.version); }
  for (const f of ['main.js', 'preload.js', 'renderer/index.html', 'panel/panel.html', 'cuarto/cuarto.html', 'assets/capi.glb', 'assets/capi-nuevo.glb', 'src/firma.js']) ok('trae ' + f, fs.existsSync(path.join(ext, f)));
  // el importmap apunta a three y a los addons: si falta un archivo, el 3D no carga
  const html = fs.existsSync(path.join(ext, 'renderer/index.html')) ? fs.readFileSync(path.join(ext, 'renderer/index.html'), 'utf8') : '';
  const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  if (im) {
    const mapa = JSON.parse(im[1]).imports || {};
    for (const [k, v] of Object.entries(mapa)) { const p = path.resolve(path.join(ext, 'renderer'), v); ok('importmap ' + k, fs.existsSync(p), v); }
  }
  for (const f of ['bin/vigilante.exe', 'salud.ps1', 'vigia.ps1']) ok('desempaquetado: ' + f, fs.existsSync(path.join(res, 'app.asar.unpacked', f)));
  ok('app-update.yml (sin él la app nunca busca actualizaciones)', fs.existsSync(path.join(res, 'app-update.yml')));

  L.paso('Instalador');
  ok('existe ' + path.basename(exe), fs.existsSync(exe));
  const latest = path.join(dist, 'latest.yml');
  if (fs.existsSync(latest) && fs.existsSync(exe)) {
    const y = fs.readFileSync(latest, 'utf8');
    ok('latest.yml dice versión ' + version, new RegExp('^version: ' + version.replace(/\./g, '\\.') + '$', 'm').test(y));
    ok('sha512 de latest.yml coincide con el .exe', y.includes(L.sha512b64(exe)));
    ok('size de latest.yml coincide', y.includes('size: ' + fs.statSync(exe).size));
  } else ok('latest.yml', false, 'no está');
  ok('.blockmap presente', fs.existsSync(exe + '.blockmap'));

  if (!o['sin-firma'] && fs.existsSync(exe)) {
    L.paso('Firma casera');
    const sigs = path.join(L.cfg.trabajo, 'firma-' + version); fs.mkdirSync(sigs, { recursive: true });
    const der = path.join(sigs, 'firma.der'), pem = path.join(sigs, 'certs.pem'); fs.rmSync(der, { force: true }); fs.rmSync(pem, { force: true });
    const r = L.correr('osslsigncode', ['extract-signature', '-in', exe, '-out', der], { tolerar: true });
    if (r.status !== 0 || !fs.existsSync(der)) ok('el instalador trae firma', false, (r.stderr || '').slice(0, 200));
    else {
      const crudo = fs.readFileSync(der); if (crudo[0] !== 0x30) fs.writeFileSync(der, crudo.subarray(8));  // osslsigncode 2.5 antepone el encabezado WIN_CERTIFICATE
      L.correr('openssl', ['pkcs7', '-inform', 'DER', '-in', der, '-print_certs', '-out', pem]);
      const fp = L.correr('openssl', ['x509', '-in', pem, '-noout', '-fingerprint', '-sha1']).stdout.trim().split('=')[1].replace(/:/g, '').toUpperCase();
      ok('huella del instalador = huella de David', fp === L.cfg.huellaFirma, fp);
    }
  }

  L.paso('La app abre desde el app.asar real (HOME limpio)');
  const electron = L.asegurarElectron(dir, path.join(L.carpetaLogs(), `armar-${version}.log`));
  const home = path.join(L.cfg.trabajo, 'home-' + version); fs.rmSync(home, { recursive: true, force: true }); fs.mkdirSync(home, { recursive: true });
  const seg = Number(o.segundos || 14);
  const envLimpio = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, '.config'), TMPDIR: home, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' };
  const runner = L.tiene('xvfb-run') ? ['xvfb-run', '-a'] : [];
  const directo = L.correr('timeout', ['--signal=KILL', String(seg), ...runner, electron, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', asar], { env: envLimpio, tolerar: true });
  ok(`sigue viva tras ${seg} s (no se cierra sola ni truena)`, [null, 137, 124].includes(directo.status), 'salida=' + (directo.signal || directo.status));
  const texto = (directo.stderr || '') + (directo.stdout || '');
  ok('sin errores fatales en consola', !/Uncaught|Cannot find module|ENOENT.*asar|SyntaxError|Error: .*package\.json/i.test(texto), (texto.match(/(Uncaught.*|Cannot find module.*|SyntaxError.*)/i) || [''])[0]);

  // Prueba con el main.js EMPAQUETADO usando el arnés de pruebas (ve ventanas y mascotas)
  const prueba = path.join(L.cfg.fuente, 'pruebas', 'prueba.js');
  if (fs.existsSync(prueba)) {
    const out = path.join(L.cfg.trabajo, 'fotos-paquete-' + version); fs.mkdirSync(out, { recursive: true });
    const arnes = L.correr('timeout', ['--signal=KILL', '90', ...runner, electron, '--no-sandbox', prueba], { env: { ...envLimpio, MAIN: path.join(asar, 'main.js'), PASOS: './pasos-basico.js', OUT: out }, tolerar: true });
    const s = (arnes.stdout || '') + (arnes.stderr || '');
    const info = (s.match(/INFO (\{.*\})/) || [])[1];
    ok('el app.asar arma overlay y mascotas (pasos-basico)', !!info && /pets/.test(info), info || s.slice(-300));
    ok('sin PRELOAD ERROR', !/PRELOAD ERROR/.test(s));
  }

  const marca = path.join(dist, 'verificado.json');
  fs.rmSync(marca, { force: true });
  L.paso(fallos.length ? `✘ ${fallos.length} cosa(s) mal. NO publicar.` : '✔ Paquete sano');
  if (fallos.length) { process.exitCode = 1; fallos.forEach((f) => L.mal(f)); }
  else fs.writeFileSync(marca, JSON.stringify({ version, sha256: L.sha256(exe), cuando: new Date().toISOString(), firmado: !o['sin-firma'] }, null, 2));   // "preparar" exige esta marca
  return fallos.length === 0;
};

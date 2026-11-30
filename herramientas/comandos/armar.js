// cv armar [--version X.Y.Z] [--sin-firma]
// Arma el instalador firmado en una carpeta NUEVA y VACÍA (los logs van afuera: en 3.10.1 un log que crecía
// dentro de la carpeta dañó el app.asar). Al terminar corre solo "verificar-paquete".
const L = require('../lib');
const { fs, path } = L;

module.exports = async (o) => {
  const version = o.version || L.versionFuente();
  if (!L.esVersion(version)) L.falla('versión rara: ' + version);
  const dir = L.carpetaLimpia(version), logs = L.carpetaLogs(), log = path.join(logs, `armar-${version}.log`);
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(log, { force: true });
  fs.mkdirSync(dir, { recursive: true });
  L.paso(`Copiando el código a una carpeta limpia (${dir})`);
  const saltar = new Set(['instalador', 'dist', 'node_modules', '.git', 'vigilante/target']);
  const pesadas = /^(captura|muestra)[-\w]*\.png$/;   // capturas sueltas de la raíz: no van en el instalador
  fs.cpSync(L.cfg.fuente, dir, { recursive: true, filter: (src) => {
    const rel = path.relative(L.cfg.fuente, src);
    if (!rel) return true;
    if (saltar.has(rel)) return false;
    if (!rel.includes(path.sep) && pesadas.test(rel)) return false;
    return true;
  } });
  const pj = path.join(dir, 'package.json'), pkg = L.leerJson(pj);
  if (pkg.version !== version) { pkg.version = version; fs.writeFileSync(pj, JSON.stringify(pkg, null, 2) + '\n'); }
  L.bien('código copiado, versión ' + version);

  L.paso('npm ci (dependencias exactas del package-lock)');
  L.correr('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir, logArchivo: log });
  L.bien('dependencias listas');

  const firmar = !o['sin-firma'];
  let env = { ...process.env, SIN_WINE: '1', CSC_IDENTITY_AUTO_DISCOVERY: 'false' };
  if (firmar) {
    L.paso('Preparando la firma casera');
    if (!L.tiene('osslsigncode')) {
      L.log('  instalando osslsigncode…');
      L.correr('apt-get', ['update', '-qq'], { logArchivo: log, tolerar: true });
      L.correr('apt-get', ['install', '-y', '-qq', 'osslsigncode'], { logArchivo: log });
    }
    const pfx = path.join(L.cfg.firma, 'firma.pfx'), pass = path.join(L.cfg.firma, 'contraseña.txt');
    if (!fs.existsSync(pfx) || !fs.existsSync(pass)) L.falla('No encuentro la llave de firma en ' + L.cfg.firma + ' (firma.pfx y contraseña.txt)');
    env = { ...env, FIRMA_PFX: pfx, FIRMA_CLAVE: fs.readFileSync(pass, 'utf8').trim(), FIRMA_EXIGIR: '1' };
    L.bien('llave encontrada (la contraseña no se imprime)');
  }

  L.paso('Parche para armar sin wine (el desinstalador lo lee con JS)');
  const nsis = path.join(dir, 'node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js');
  let t = fs.readFileSync(nsis, 'utf8');
  const viejo = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
  if (t.includes(viejo)) { fs.writeFileSync(nsis, t.replace(viejo, 'if (true) {')); L.bien('parche aplicado'); }
  else if (t.includes('if (true) {')) L.bien('ya estaba parchado');
  else L.falla('No encontré la línea a parchar en NsisTarget.js: electron-builder cambió, hay que revisar la receta.');

  L.paso('electron-builder (instalador NSIS x64)  — puede tardar unos minutos');
  const r = L.correr('npx', ['electron-builder', '--win', 'nsis', '--publish', 'never'], { cwd: dir, env, logArchivo: log, tolerar: true });
  if (r.status !== 0) L.falla('electron-builder falló. Log completo: ' + log + '\n' + (r.stderr || r.stdout || '').slice(-1500));
  const exe = path.join(dir, 'dist', `CompanerosVirtuales-Setup-${version}.exe`);
  if (!fs.existsSync(exe)) L.falla('No salió el instalador: ' + exe + ' (log: ' + log + ')');
  L.bien(`instalador: ${exe} (${(fs.statSync(exe).size / 1048576).toFixed(1)} MB)`);

  const sano = await require('./verificar-paquete')({ version, ...(firmar ? {} : { 'sin-firma': true }) });
  if (sano) L.log('\nSiguiente: node herramientas/cv.js preparar --version ' + version + '   (arma publicar/' + version + '/)');
};

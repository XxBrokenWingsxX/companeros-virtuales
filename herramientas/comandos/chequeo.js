// cv chequeo [--fuente ruta]
// Revisión rápida (~10 s) de olvidos de registro, antes de gastar 5 min en la suite:
//   sintaxis de todos los .js · CSP (hash del importmap) en cada HTML · archivos que los HTML cargan ·
//   interruptores del panel que apuntan a ajustes que no existen · canales IPC sin manejador ·
//   accesorios/sombreros sin fábrica 3D.   Falla (código 1) solo con errores; los avisos informan.
const L = require('../lib');
const { fs, path, cp } = L;
const crypto = require('crypto');

module.exports = async (o) => {
  const raiz = o.fuente || L.cfg.fuente;
  const errores = [], avisos = [];
  const err = (cat, m) => errores.push([cat, m]);
  const avi = (cat, m) => avisos.push([cat, m]);
  const lee = (f) => fs.readFileSync(path.join(raiz, f), 'utf8');
  const lista = (dir, ext, rec = true) => {
    const out = [];
    for (const e of fs.readdirSync(path.join(raiz, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) { if (rec && !['node_modules', 'vendor', 'dist', 'instalador', 'target'].includes(e.name)) out.push(...lista(rel, ext, rec)); }
      else if (e.name.endsWith(ext)) out.push(rel);
    }
    return out;
  };
  const t0 = Date.now();

  // 1. Sintaxis (los de renderer/ y similares son módulos ES: se revisan como .mjs)
  L.paso('Sintaxis de los .js');
  const tmp = path.join(L.cfg.trabajo, 'chequeo-mjs'); fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  const js = ['.', ...fs.readdirSync(raiz, { withFileTypes: true }).filter((e) => e.isDirectory() && !['node_modules', 'dist', 'instalador', 'vigilante', 'build', 'assets', 'bin'].includes(e.name)).map((e) => e.name)]
    .flatMap((d) => d === '.' ? fs.readdirSync(raiz).filter((f) => f.endsWith('.js')) : lista(d, '.js'));
  let n = 0;
  for (const f of js) {
    const txt = lee(f); const esModulo = /^\s*(import\s[^('"]*from|import\s+['"]|export\s)/m.test(txt);
    const arch = esModulo ? path.join(tmp, f.replace(/[\\/]/g, '_') + '.mjs') : path.join(raiz, f);
    if (esModulo) fs.writeFileSync(arch, txt);
    const r = cp.spawnSync(process.execPath, ['--check', arch], { encoding: 'utf8' });
    if (r.status !== 0) err('sintaxis', f + ': ' + (r.stderr || '').split('\n').find((l) => /Error/.test(l)));
    n++;
  }
  L.bien(n + ' archivos revisados');

  // 2. HTML: CSP y archivos que cargan
  L.paso('HTML: CSP y archivos referenciados');
  for (const f of lista('.', '.html')) {
    const h = lee(f), dir = path.dirname(path.join(raiz, f));
    const csp = (h.match(/Content-Security-Policy"\s+content="([^"]*)"/) || [])[1];
    if (!csp) { err('csp', f + ': no tiene meta Content-Security-Policy (cada HTML nuevo la necesita)'); continue; }
    for (const m of h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
      const hash = 'sha256-' + crypto.createHash('sha256').update(m[1]).digest('base64');
      if (!csp.includes(hash)) err('csp', `${f}: el script en línea (importmap) cambió y el hash ya no está en la CSP → pon 'sha256-${hash.slice(7)}' (si no, el 3D no carga)`);
    }
    for (const m of h.matchAll(/(?:src|href)="([^"#?:]+\.(?:js|css|png|svg|glb))"/g)) if (!fs.existsSync(path.join(dir, m[1]))) err('archivos', `${f}: carga ${m[1]} y no existe`);
    const mapa = h.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    if (mapa) for (const [k, v] of Object.entries(JSON.parse(mapa[1]).imports || {})) { const dest = path.resolve(dir, v); if (/node_modules/.test(v) && !fs.existsSync(path.join(raiz, 'node_modules'))) continue; if (!fs.existsSync(dest)) err('archivos', `${f}: importmap ${k} → ${v} no existe`); }
  }
  L.bien('listo');

  // 3. Ajustes: cada interruptor del panel debe existir en los valores por defecto
  L.paso('Ajustes ↔ panel');
  let defaults = null;
  try { const ra = path.join(raiz, 'src/ajustes.js'); delete require.cache[require.resolve(ra)]; defaults = require(ra).ajustesIniciales(); } catch (e) { err('ajustes', 'No pude leer ajustesIniciales(): ' + e.message); }
  if (defaults) {
    const panel = lee('panel/panel.html'), rutas = new Set();
    for (const m of panel.matchAll(/data-ruta="([^"]+)"/g)) rutas.add(m[1]);
    const existe = (r) => r.split('.').reduce((a, k) => (a && typeof a === 'object' && k in a ? a[k] : undefined), defaults) !== undefined;
    for (const r of rutas) if (!existe(r)) err('ajustes', `panel.html: el control data-ruta="${r}" no tiene valor por defecto en src/ajustes.js`);
    const grupos = ['general', 'habitat', 'sistema', 'gaming', 'clima', 'avisos', 'red', 'protector'];
    for (const g of grupos) for (const [k, v] of Object.entries(defaults[g] || {})) if (typeof v === 'boolean' && !rutas.has(`${g}.${k}`) && !new RegExp(`['"\`.]${g}\\.${k}['"\`\\b]|ruta[^\\n]{0,40}${k}`).test(lee('panel/panel.js'))) avi('ajustes', `${g}.${k} es un interruptor (true/false) sin control en el panel`);
    L.bien(rutas.size + ' controles revisados');
  }

  // 4. IPC: lo que piden los preload debe tener manejador en el proceso principal
  L.paso('Canales IPC');
  const codigoMain = ['main.js', ...lista('src', '.js')].map(lee).join('\n');
  const manejados = new Set([...codigoMain.matchAll(/ipcMain\.(?:handle|on|once)\(\s*['"`]([^'"`]+)['"`]/g)].map((m) => m[1]));
  const usados = new Map();
  for (const f of fs.readdirSync(raiz).filter((x) => /^preload.*\.js$/.test(x))) for (const m of lee(f).matchAll(/ipcRenderer\.(?:send|invoke|sendSync)\(\s*['"`]([^'"`]+)['"`]/g)) usados.set(m[1], f);
  for (const [c, f] of usados) if (!manejados.has(c)) err('ipc', `${f} manda '${c}' y main.js/src no lo atiende`);
  const exp = lee('main.js') + lista('src', '.js').map(lee).join('\n');
  const sinUso = [...manejados].filter((c) => !usados.has(c) && !/^(app|electron)/.test(c));
  if (sinUso.length) avi('ipc', `${sinUso.length} canales atendidos que ningún preload manda: ${sinUso.slice(0, 8).join(', ')}${sinUso.length > 8 ? '…' : ''}`);
  L.bien(`${usados.size} canales de preload, ${manejados.size} manejadores`);

  // 5. Accesorios: toda prenda nombrada debe tener fábrica 3D
  L.paso('Accesorios');
  const acc = lee('renderer/accesorios.js');
  const fabricas = new Set([...acc.matchAll(/^  ([\p{L}\w]+)\(g,/gmu)].map((m) => m[1]).concat([...acc.matchAll(/^FABRICAS\.([\p{L}\w]+)\s*=/gmu)].map((m) => m[1])));
  const conjunto = (nombre) => { const m = acc.match(new RegExp(`export const ${nombre} = new Set\\(\\[([^\\]]*)\\]`)); return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []; };
  for (const c of ['QUITA_CASCO', 'DE_CABEZA']) for (const p of conjunto(c)) if (!fabricas.has(p)) err('accesorios', `${c} nombra '${p}' pero no hay fábrica en FABRICAS`);
  const pet = lee('renderer/pet.js'), somb = (pet.match(/const SOMBREROS = \[([^\]]*)\]/) || [, ''])[1];
  for (const m of somb.matchAll(/'([^']+)'/g)) if (!fabricas.has(m[1])) err('accesorios', `pet.js SOMBREROS nombra '${m[1]}' sin fábrica`);
  const ajus = require(path.join(raiz, 'src/ajustes.js'));  // (ya fresco por el paso 3) for (const p of ajus.ACCESORIOS || []) if (p !== 'ninguno' && !fabricas.has(p)) err('accesorios', `src/ajustes.js ACCESORIOS nombra '${p}' sin fábrica`);
  L.bien(fabricas.size + ' fábricas');


  // 5b. Muebles: toda pieza del catálogo necesita su fábrica 3D
  L.paso('Muebles');
  const catalogo = JSON.parse(lee('cuarto/catalogo.json'));
  const fabM = new Set();
  for (const f of ['cuarto/muebles.js', 'cuarto/muebles-jardin-spa.js', 'cuarto/muebles-temporada.js']) { const tx = lee(f); for (const m of tx.matchAll(/^  ['"]?([\p{L}\w-]+)['"]?\(g[,)]/gmu)) fabM.add(m[1]); for (const m of tx.matchAll(/^function ([\p{L}\w]+)\(g[,)]/gmu)) fabM.add(m[1]); for (const m of tx.matchAll(/^\s*(?:FABRICAS_T|FABRICAS|F)\.([\p{L}\w]+)\s*=/gmu)) fabM.add(m[1]); for (const m of tx.matchAll(/^  ([\p{L}\w]+): \(?g\)? =>/gmu)) fabM.add(m[1]); for (const m of tx.matchAll(/^  ([\p{L}\w]+): [\p{L}\w]+,?$/gmu)) fabM.add(m[1]); }
  const sinFab = Object.keys(catalogo.piezas).filter((k) => !fabM.has(k));
  if (sinFab.length) avi('muebles', `${sinFab.length} piezas del catálogo sin fábrica detectable (puede ser falso aviso): ${sinFab.slice(0, 8).join(', ')}`);
  L.bien(Object.keys(catalogo.piezas).length + ' piezas, ' + fabM.size + ' fábricas');

  // 5c. Minijuegos de puzles: registrados en todos los lugares
  L.paso('Minijuegos de puzles');
  const pz = lee('renderer/puzles.js'), ini = pz.indexOf('const JUEGOS = {'), fin = pz.indexOf('// ---------- control');
  const juegos = [...pz.slice(ini, fin).matchAll(/^    ([\p{L}\w]+): \{$/gmu)].map((m) => m[1]);
  const retorno = pz.slice(pz.lastIndexOf('return {')), appjs = lee('renderer/app.js'), mainjs = lee('main.js'), paneljs = lee('panel/panel.js'), panelhtml = lee('panel/panel.html');
  for (const j of juegos) {
    if (!new RegExp(`\\b${j}: \\(\\) => empezar`).test(retorno)) err('juegos', `puzles.js: ${j} no está en el return (no se puede lanzar)`);
    if (!new RegExp(`case '${j}'`).test(appjs)) err('juegos', `renderer/app.js: falta case '${j}'`);
    if (!new RegExp(`case '${j}'`).test(mainjs)) err('juegos', `main.js: falta case '${j}' (el panel no se esconde al jugar)`);
    if (!new RegExp(`'${j}'`).test(paneljs)) err('juegos', `panel/panel.js: ${j} no está en la lista de botones`);
    if (!panelhtml.includes(`id="btn-${j}"`)) err('juegos', `panel.html: no hay botón btn-${j}`);
  }
  L.bien(juegos.length + ' juegos: ' + juegos.join(', '));

  // 6. package.json
  L.paso('package.json');
  const pkg = L.leerJson(path.join(raiz, 'package.json'));
  if (!L.esVersion(pkg.version)) err('package', 'versión rara: ' + pkg.version);
  for (const [k, v] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) if (!/^\d/.test(v)) avi('package', `${k}@${v} no está fijada a una versión exacta`);
  L.bien('v' + pkg.version);

  // 7. Novedades: la ventanita "¿Qué hay de nuevo?" debe tener la versión actual y nada secreto
  L.paso('Novedades');
  try {
    const nov = L.leerJson(path.join(raiz, 'novedades.json'));
    if (!nov[pkg.version]?.cambios?.length) err('novedades', `novedades.json no tiene la versión ${pkg.version} → cv novedades ${pkg.version} --titulo "..." --notas-archivo notas.txt`);
    if (require('./novedades').SECRETO.test(JSON.stringify(nov))) err('novedades', 'novedades.json menciona algo secreto');
    L.bien(Object.keys(nov).length + ' versiones');
  } catch (e) { err('novedades', 'No pude leer novedades.json: ' + e.message); }

  L.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const [c, m] of avisos) L.log(`  ⚠ [${c}] ${m}`);
  for (const [c, m] of errores) L.mal(`[${c}] ${m}`);
  if (errores.length) { L.log(`\n✘ ${errores.length} error(es), ${avisos.length} aviso(s)`); process.exitCode = 1; }
  else L.log(`\n✔ Sin errores (${avisos.length} aviso(s))`);
};

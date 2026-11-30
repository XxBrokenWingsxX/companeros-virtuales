// cv mapa [--salida archivo.md] [--json]
// Mapa de arquitectura generado del código: carpetas y tamaños, dependencias entre módulos (+ diagrama Mermaid),
// ciclos, módulos que nadie importa, canales IPC (preload → manejador), y dónde se lee cada ajuste.
// Sirve para pensar en estructura con datos: ¿qué se infla?, ¿qué está acoplado?, ¿qué sobra?
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const raiz = L.cfg.fuente, ignorar = new Set(['node_modules', 'dist', 'instalador', 'vigilante', 'vendor', 'build', 'assets', 'bin', 'target']);
  const archivos = [];
  (function rec(d) { for (const e of fs.readdirSync(path.join(raiz, d), { withFileTypes: true })) { const r = path.join(d, e.name); if (e.isDirectory()) { if (!ignorar.has(e.name)) rec(r); } else if (e.name.endsWith('.js')) archivos.push(r); } })('.');
  const txt = Object.fromEntries(archivos.map((f) => [f, fs.readFileSync(path.join(raiz, f), 'utf8')]));
  const lineas = Object.fromEntries(archivos.map((f) => [f, txt[f].split('\n').length]));
  const html = new Set(); (function rec(d) { for (const e of fs.readdirSync(path.join(raiz, d), { withFileTypes: true })) { const r = path.join(d, e.name); if (e.isDirectory()) { if (!ignorar.has(e.name)) rec(r); } else if (e.name.endsWith('.html')) for (const m of fs.readFileSync(path.join(raiz, r), 'utf8').matchAll(/<script[^>]*\ssrc="([^"]+\.js)"/g)) { const t = path.normalize(path.join(path.dirname(r), m[1])); if (txt[t] !== undefined) html.add(t); } } })('.');
  const carpeta = (f) => path.dirname(f) === '.' ? '(raíz)' : path.dirname(f).split(path.sep)[0];
  const resolver = (de, esp) => { if (!esp.startsWith('.')) return null; const base = path.normalize(path.join(path.dirname(de), esp)); return [base, base + '.js', path.join(base, 'index.js')].find((c) => txt[c] !== undefined) || null; };
  const deps = {}; for (const f of archivos) { deps[f] = new Set(); for (const m of txt[f].matchAll(/(?:require\(\s*|from\s+|import\s+|import\(\s*)['"](\.[^'"]+)['"]/g)) { const t = resolver(f, m[1]); if (t && t !== f) deps[f].add(t); } }
  const entra = Object.fromEntries(archivos.map((f) => [f, 0])); for (const f of archivos) for (const t of deps[f]) entra[t]++;
  // ciclos (DFS)
  const ciclos = new Set(), estado = {}, pila = [];
  const dfs = (f) => { estado[f] = 1; pila.push(f); for (const t of deps[f]) { if (estado[t] === 1) { const c = pila.slice(pila.indexOf(t)); ciclos.add([...c, t].map((x) => path.basename(x)).join(' → ')); } else if (!estado[t]) dfs(t); } pila.pop(); estado[f] = 2; };
  archivos.forEach((f) => { if (!estado[f]) dfs(f); });
  // carpetas
  const porCarpeta = {}; for (const f of archivos) { const c = carpeta(f); (porCarpeta[c] ||= { n: 0, l: 0 }); porCarpeta[c].n++; porCarpeta[c].l += lineas[f]; }
  const aristas = {}; for (const f of archivos) for (const t of deps[f]) { const a = carpeta(f), b = carpeta(t); if (a !== b) aristas[a + '|' + b] = (aristas[a + '|' + b] || 0) + 1; }
  // IPC
  const manej = new Map(); for (const f of archivos) { const t = txt[f].split('\n'); t.forEach((l, i) => { for (const m of l.matchAll(/ipcMain\.(handle|on|once)\(\s*['"`]([^'"`]+)['"`]/g)) manej.set(m[2], `${f}:${i + 1} (${m[1]})`); }); }
  const exp = new Map(); for (const f of archivos.filter((x) => /^preload/.test(path.basename(x)))) for (const m of txt[f].matchAll(/^\s*(\w+):\s*\([^)]*\)\s*=>\s*ipcRenderer\.(\w+)\(\s*['"`]([^'"`]+)['"`]/gm)) exp.set(m[3], { f, nombre: m[1], metodo: m[2] });
  // ajustes
  const A = (() => { try { delete require.cache[require.resolve(path.join(raiz, 'src/ajustes.js'))]; return require(path.join(raiz, 'src/ajustes.js')).ajustesIniciales(); } catch { return {}; } })();
  const hojas = []; (function rec(o2, p) { for (const [k, v] of Object.entries(o2)) { if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length && p.length < 1) rec(v, [...p, k]); else hojas.push([...p, k].join('.')); } })(A, []);
  const todo = Object.entries(txt).filter(([f]) => !/^pruebas/.test(f));
  const lectores = (r) => { const [g, k] = r.split('.'); const re = k ? new RegExp(`\\b${g}\\??\\.${k}\\b|['"\`]${g}\\.${k}['"\`]|\\.${k}\\b`) : new RegExp(`\\.${g}\\b|['"\`]${g}['"\`]`); return todo.filter(([f, t]) => f !== 'src/ajustes.js' && re.test(t)).map(([f]) => f); };

  const md = [];
  md.push(`# Mapa de arquitectura — Compañeros virtuales v${L.versionFuente()}\n\nGenerado por \`cv mapa\` el ${new Date().toISOString().slice(0, 10)}. ${archivos.length} archivos JS, ${Object.values(lineas).reduce((a, b) => a + b, 0)} líneas.\n`);
  md.push('## Carpetas\n\n| Carpeta | Archivos | Líneas |\n| --- | ---: | ---: |');
  for (const [c, v] of Object.entries(porCarpeta).sort((a, b) => b[1].l - a[1].l)) md.push(`| ${c} | ${v.n} | ${v.l} |`);
  md.push('\n## Archivos grandes (más de 500 líneas)\n\n| Archivo | Líneas | Lo importan |\n| --- | ---: | ---: |');
  for (const f of archivos.filter((x) => lineas[x] > 500 && !/^pruebas/.test(x)).sort((a, b) => lineas[b] - lineas[a])) md.push(`| ${f} | ${lineas[f]} | ${html.has(f) ? 'HTML' : entra[f]} |`);
  md.push('\n## Dependencias entre carpetas\n\n```mermaid\nflowchart LR');
  for (const [k, n] of Object.entries(aristas).sort()) { const [a, b] = k.split('|'); if (/^pruebas/.test(a)) continue; md.push(`  ${a.replace(/\W/g, '_')}["${a}"] -->|${n}| ${b.replace(/\W/g, '_')}["${b}"]`); }
  md.push('```\n');
  md.push('## Los más importados\n\n| Módulo | Lo importan | Importa a |\n| --- | ---: | ---: |');
  for (const f of archivos.filter((x) => !/^pruebas/.test(x)).sort((a, b) => entra[b] - entra[a]).slice(0, 12)) md.push(`| ${f} | ${entra[f]} | ${deps[f].size} |`);
  md.push(`\n## Ciclos de importación (${ciclos.size})\n`); md.push(ciclos.size ? [...ciclos].map((c) => '- ' + c).join('\n') : 'Ninguno.');
  const entradas = (f) => html.has(f) || /^(main|preload[\w-]*)\.js$/.test(f) || f.startsWith('pruebas') || /muebles-/.test(f);
  const huerfanos = archivos.filter((f) => !entra[f] && !entradas(f));
  md.push(`\n## Módulos que nadie importa (${huerfanos.length})\n\n(Se excluyen los que carga un HTML, los preload, main.js y los muebles. Revisar si sobran.)\n`); md.push(huerfanos.map((f) => '- ' + f).join('\n') || 'Ninguno.');
  md.push(`\n## Canales IPC (${exp.size} expuestos, ${manej.size} manejadores)\n\n| Canal | Expuesto como | Lo atiende |\n| --- | --- | --- |`);
  for (const c of [...new Set([...exp.keys(), ...manej.keys()])].sort()) md.push(`| ${c} | ${exp.get(c) ? exp.get(c).f + ' → ' + exp.get(c).nombre : '—'} | ${manej.get(c) || (exp.get(c) && exp.get(c).metodo === 'on' ? '(evento: main → ventana)' : '**sin manejador**')} |`);
  md.push(`\n## Ajustes y quién los lee (${hojas.length})\n\n| Ajuste | Lo leen |\n| --- | --- |`);
  for (const r of hojas) { const l = lectores(r); md.push(`| ${r} | ${l.length ? l.slice(0, 5).join(', ') + (l.length > 5 ? ` (+${l.length - 5})` : '') : '**nadie (¿huérfano?)**'} |`); }
  const salida = o.salida || path.join(L.cfg.trabajo, 'mapa', 'MAPA.md');
  fs.mkdirSync(path.dirname(salida), { recursive: true }); fs.writeFileSync(salida, md.join('\n') + '\n');
  L.bien('Mapa: ' + salida);
  L.log(`  ${archivos.length} archivos · ${ciclos.size} ciclos · ${huerfanos.length} módulos sin importar · ${hojas.filter((r) => !lectores(r).length).length} ajustes sin lector aparente`);
  const grandes = archivos.filter((x) => lineas[x] > 1000 && !/^pruebas/.test(x)); if (grandes.length) L.log('  ⚠ más de 1000 líneas: ' + grandes.map((f) => `${f} (${lineas[f]})`).join(', '));
};

// cv auditoria-legacy [--revisar] [--json]
// Audita TODO lo que todavía puede abrir panel.html (Legacy) en el mundo único: llamadas a abrirPanel / accion('panel'),
// objetos de zonas.json, atajos y barrita con "abre", y las pestañas de panel.html sin pantalla propia en la casita (app/legacy.json).
// Cada entrada sale como: ✔ dentro del mundo (la pestaña tiene pantalla/cuarto) · ◐ permitida (respaldo anotado en legacy.json) · ✘ fuga.
// --revisar: sale con error si hay fugas nuevas (se corre en `cv chequeo`/CI). --json: salida para otras herramientas.
const L = require('../lib');
const { fs, path } = L;

const raiz = L.cfg.fuente, rel = (f) => path.relative(path.dirname(raiz), f).replace(/\\/g, '/');
const datos = JSON.parse(fs.readFileSync(path.join(raiz, 'legacy.json'), 'utf8'));
const enMundo = (p) => !!(datos.pantallaDePestana[p] || datos.cuartoDePestana[p]);
const permitida = (archivo, texto) => datos.entradasPermitidas.find((e) => archivo.endsWith(e.donde.replace(/^app\//, '')) && texto.includes(e.texto));

function archivos(dir, out = []) {
  for (const n of fs.readdirSync(dir)) {
    if (['node_modules', 'pruebas', 'panel', 'build', 'bin', 'vigilante', 'assets'].includes(n)) continue;
    const f = path.join(dir, n), s = fs.statSync(f);
    if (s.isDirectory()) archivos(f, out); else if (/\.(m?js)$/.test(n)) out.push(f);
  }
  return out;
}

// 1) llamadas en código
const entradas = [];
const PATRONES = [/abrirPanel\(([^)]*)\)/g, /\.accion\(\s*'panel'\s*(?:,\s*([^)]*))?\)/g, /\babrir:\s*'([^']+)'/g, /tipo:\s*'panel'(?:,\s*(?:valor|pestana):\s*([^,}]*))?/g];
for (const f of archivos(raiz)) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((linea, i) => {
    if (/^\s*(function abrirPanel|\/\/)/.test(linea) || /ACCIONES = \{ abrir|^global\.__/.test(linea)) return;
    for (const re of PATRONES) {
      re.lastIndex = 0; let m;
      while ((m = re.exec(linea))) {
        const esAbrir = m[0].startsWith('abrir:'), arg = (m[1] || '').split(',')[0].trim(), lit = esAbrir ? [0, m[1]] : /^'([^']+)'$/.exec(arg), esJs = /abrirPanel\(/.test(m[0]);
        const soloLegacy = esJs && /,\s*true/.test(m[1] || '');
        entradas.push({ tipo: 'codigo', donde: `${rel(f)}:${i + 1}`, texto: m[0], pestana: lit ? lit[1] : arg || null, dinamico: !!arg && !lit, soloLegacy });
      }
    }
  });
}
// 2) datos: zonas.json (vistas, objetos, atajos) y barrita.json
const zonas = JSON.parse(fs.readFileSync(path.join(raiz, 'zonas.json'), 'utf8'));
const barrita = JSON.parse(fs.readFileSync(path.join(raiz, 'cuarto', 'barrita.json'), 'utf8'));
const pestanaDeVista = (v) => (zonas.vistas?.[v]?.pestana) || v;
for (const [zid, z] of Object.entries(zonas.zonas || {})) for (const o of z.objetos || []) if (o.abre) entradas.push({ tipo: 'objeto', donde: `zonas.json ${zid}/${o.id}`, texto: 'abre ' + o.abre, pestana: pestanaDeVista(o.abre) });
for (const a of zonas.atajos || []) if (a.pestana) entradas.push({ tipo: 'atajo', donde: `zonas.json atajo ${a.id}`, texto: 'atajo', pestana: a.pestana });
JSON.stringify(barrita, (k, v) => { if (v && v.abre && v.id) entradas.push({ tipo: 'barrita', donde: `barrita.json ${v.id}`, texto: 'abre ' + v.abre, pestana: v.abre }); return v; });

// Todo pasa por abrirPanel (main) → src/legacy.js. Sin pestaña = Sala de gestión. Con pestaña literal: debe estar en legacy.json.
// Con pestaña dinámica (variable): vale si TODAS las pestañas que puede traer (zonas.json, atajos, barrita, abrir: '…') están mapeadas.
for (const e of entradas) {
  const perm = permitida(e.donde.split(':')[0], e.soloLegacy ? `abrirPanel('${e.pestana}', true)` : e.texto);
  e.estado = e.soloLegacy ? (perm ? 'permitida' : 'fuga')
    : e.dinamico ? 'dinamica'
    : !e.pestana ? 'mundo'
    : enMundo(e.pestana) ? 'mundo' : (perm ? 'permitida' : 'fuga');
}
const literales = entradas.filter((e) => !e.dinamico && e.pestana && !e.soloLegacy);
const sinMapa = [...new Set(literales.filter((e) => !enMundo(e.pestana)).map((e) => e.pestana))];
// 3) pestañas de panel.html y su equivalente
const html = fs.readFileSync(path.join(raiz, 'panel', 'panel.html'), 'utf8');
const pestanas = [...new Set([...html.matchAll(/data-tab="([^"]+)"/g)].map((m) => m[1]))];
const sinMundo = pestanas.filter((p) => !enMundo(p));

const cuenta = (s) => entradas.filter((e) => e.estado === s).length, fugas = entradas.filter((e) => e.estado === 'fuga'), dinam = entradas.filter((e) => e.estado === 'dinamica');
module.exports = (o = {}) => {
  if (o.json) { console.log(JSON.stringify({ entradas, pestanas, sinMundo }, null, 2)); }
  else {
    console.log(`Auditoría de Legacy (${entradas.length} entradas a panel.html)\n`);
    const icono = { mundo: '✔', permitida: '◐', dinamica: '？', fuga: '✘' };
    for (const e of entradas.sort((a, b) => a.estado.localeCompare(b.estado) || a.donde.localeCompare(b.donde))) console.log(`  ${icono[e.estado]} ${e.estado.padEnd(9)} ${e.donde.padEnd(42)} ${e.texto}${e.pestana ? '  → ' + e.pestana : ''}`);
    console.log(`\nPestañas de panel.html: ${pestanas.join(', ')}`);
    console.log(sinMundo.length ? `  sin pantalla en la casita: ${sinMundo.join(', ')}` : '  todas tienen pantalla o cuarto en la casita (legacy.json)');
    console.log(`\nResumen: ${cuenta('mundo')} dentro del mundo · ${cuenta('permitida')} respaldo permitido · ${dinam.length} dinámicas (pasan por legacy.json; sus valores posibles ya están arriba) · ${fugas.length} fugas`);
  }
  if (o.revisar && fugas.length) L.falla(`${fugas.length} entrada(s) nueva(s) abren panel.html: ${fugas.map((e) => e.donde).join(', ')}. Dales pantalla en la casita o anótalas en app/legacy.json (entradasPermitidas).`);
  if (o.revisar) L.bien('Legacy: sin fugas nuevas');
};

// cv novedades X.Y.Z --titulo "..." --notas-archivo notas.txt
// Mete las viñetas ("- ...") de las notas en app/novedades.json (la ventanita "¿Qué hay de nuevo?"). Si la versión ya está, la reemplaza.
// cv novedades --historial   (en Windows, usa gh) agrega las versiones publicadas que falten
const L = require('../lib');
const { fs, path } = L;
// regalo secreto: estas palabras jamás salen en la ventanita (cv chequeo usa la misma lista)
const SECRETO = /cartita|\bcartas?\b|sorpresa/i;
// jerga, detalles por dentro y nombres de personas: al importar el historial, la viñeta entera se descarta
const JERGA = /sha-?256|huella|firma|certificado|\bPR\b|instalador|instala esta|release|repositorio|powershell|bit[aá]cora|app\.log|nativ|vigilante|\.exe|\b[KM]B\b|fugas de memoria|pruebas pasan|probado en|\.txt|David|Lizbeth|sin cambios en la app|^incluye (todo|el arreglo|lo de)/i;

const archivo = () => path.join(L.cfg.fuente, 'novedades.json');
const leer = () => (fs.existsSync(archivo()) ? L.leerJson(archivo()) : {});
const guardar = (datos) => {
  const orden = Object.keys(datos).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  fs.writeFileSync(archivo(), JSON.stringify(Object.fromEntries(orden.map((k) => [k, datos[k]])), null, 2) + '\n');
};

// De unas notas viejas (publicar/X/notas.md o el cuerpo del Release) a { titulo, cambios }; null si no queda nada que contar
function deNotas(texto) {
  const limpio = (s) => s.replace(/\*\*|`/g, '').trim();
  const sirve = (s) => !JERGA.test(s) && !SECRETO.test(s);
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // el título viene como "Versión X (título):", "Versión X: título" o "Compañeros 2.0, fase 1 (título):"
  const cab = lineas.find((l) => !l.startsWith('- ')) || '';
  const titulo = limpio((cab.match(/\(([^)]+)\):?$/) || cab.match(/^Versi[oó]n\s+[\d.]+\s*[:—-]\s*(.+?):?$/) || [])[1] || '');
  let cambios = lineas.filter((l) => l.startsWith('- ')).map((l) => l.slice(2));
  if (!cambios.length) cambios = lineas.filter((l) => l !== cab);
  cambios = cambios.map(limpio).filter(sirve);
  return cambios.length ? { titulo: titulo && sirve(titulo) ? titulo[0].toUpperCase() + titulo.slice(1) : 'Mejoras y arreglos', cambios } : null;
}

// nunca pisa lo que ya está, así lo retocado a mano se queda
function historial() {
  const git = (a) => L.correr('git', a, { cwd: L.cfg.repo }).stdout;
  const gh = (a) => JSON.parse(L.correr('gh', [...a, '--repo', L.cfg.ghRepo]).stdout);
  const datos = leer(), antes = Object.keys(datos).length;
  const enRepo = git(['ls-tree', '--name-only', 'origin/main', 'publicar/']).split('\n').map((l) => l.replace('publicar/', '').trim()).filter(L.esVersion);
  const releases = gh(['release', 'list', '--limit', '200', '--json', 'tagName']).map((r) => r.tagName.replace(/^v/, '')).filter(L.esVersion);
  for (const v of new Set([...enRepo, ...releases])) {
    if (datos[v]) continue;
    const e = deNotas(enRepo.includes(v) ? git(['show', `origin/main:publicar/${v}/notas.md`]) : gh(['release', 'view', 'v' + v, '--json', 'body']).body);
    if (e) datos[v] = e; else L.log('  (sin nada que contar: ' + v + ')');
  }
  guardar(datos);
  L.bien(`novedades.json: ${Object.keys(datos).length - antes} versión(es) agregadas, ${Object.keys(datos).length} en total`);
}

module.exports = async (o) => {
  if (o.historial) return historial();
  const v = o._[0], notas = o['notas-archivo'];
  if (!L.esVersion(v) || !o.titulo || !notas) L.falla('Uso: cv novedades X.Y.Z --titulo "..." --notas-archivo notas.txt  ·  cv novedades --historial');
  const cambios = fs.readFileSync(notas, 'utf8').split(/\r?\n/).filter((l) => /^\s*- /.test(l)).map((l) => l.replace(/^\s*- /, '').trim());
  if (!cambios.length) L.falla('Las notas no tienen viñetas ("- ..."): ' + notas);
  if (cambios.some((c) => /TODO:/.test(c)) || [o.titulo, ...cambios].some((c) => SECRETO.test(c))) L.falla('Las notas tienen TODO o mencionan algo secreto: ' + notas);
  guardar({ ...leer(), [v]: { titulo: o.titulo, cambios } });
  L.bien(`novedades.json: ${v} con ${cambios.length} viñeta(s)`);
};
module.exports.SECRETO = SECRETO;

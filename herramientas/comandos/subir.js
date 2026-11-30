// cv subir X.Y.Z [--titulo "modo tostadora"] [--notas-archivo f.md]
// Sube la versión en package.json y package-lock.json del código fuente y deja el borrador de notas.
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const v = o._[0];
  if (!L.esVersion(v)) L.falla('Uso: cv subir X.Y.Z [--titulo "..."] [--notas-archivo f.md]');
  const actual = L.versionFuente();
  const n = (s) => s.split('.').map(Number);
  const [a, b] = [n(v), n(actual)];
  if (!(a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))))) L.falla(`${v} no es mayor que la actual (${actual}).`);
  for (const f of ['package.json', 'package-lock.json']) {
    const ruta = path.join(L.cfg.fuente, f); if (!fs.existsSync(ruta)) continue;
    const j = L.leerJson(ruta); j.version = v; if (j.packages && j.packages['']) j.packages[''].version = v;
    fs.writeFileSync(ruta, JSON.stringify(j, null, 2) + '\n'); L.bien(`${f}: ${actual} → ${v}`);
  }
  const notas = path.join(L.cfg.trabajo, `notas-${v}.md`); fs.mkdirSync(L.cfg.trabajo, { recursive: true });
  if (o['notas-archivo']) fs.copyFileSync(o['notas-archivo'], notas);
  else fs.writeFileSync(notas, `Versión ${v}${o.titulo ? ' (' + o.titulo + ')' : ''}:\n- TODO: escribe aquí qué cambió, en español y para gente normal (una viñeta por cosa).\n`);
  L.bien('notas: ' + notas + (o['notas-archivo'] ? '' : '  ← edítalas antes de "preparar" (rechaza si aún dice TODO)'));
};

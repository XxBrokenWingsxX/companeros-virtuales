// 3.20.0 (E1/E5): guardián de Descargas. Duplicados e instaladores viejos; nunca borra, solo Papelera y solo lo aprobado.
const assert = require('assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { analizar, limpiar } = require('../src/guardian');
let n = 0; const pendientes = [];
const ok = (nombre, f) => pendientes.push(Promise.resolve().then(f).then(() => { n++; console.log('OK   ', nombre); }, (e) => { console.log('FALLA', nombre, e.message); process.exitCode = 1; }));

const DIA = 86400000, AHORA = Date.now();
function carpeta() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'guardian-'));
  const f = (nombre, txt, hace = 10 * 60000) => { const r = path.join(d, nombre); fs.writeFileSync(r, txt); const t = new Date(AHORA - hace); fs.utimesSync(r, t, t); };
  f('foto.jpg', 'AAAA'); f('foto (1).jpg', 'AAAA'); f('otra.jpg', 'BBBB');            // duplicado exacto + uno distinto de igual tamaño
  f('setup-viejo.exe', 'x'.repeat(50), 45 * DIA); f('setup-nuevo.exe', 'y'.repeat(60), 3 * DIA);
  f('bajando.crdownload', 'z'); f('reciente.pdf', 'q', 1000); f('doc.pdf', 'mi tesis', 90 * DIA);
  fs.mkdirSync(path.join(d, 'Carpeta'));
  return d;
}
const nombres = (l) => l.map((x) => x.nombre).sort();

ok('encuentra la copia (no el original) y el instalador de hace más de un mes', () => {
  const d = carpeta();
  const r = analizar(d, AHORA);
  assert.deepStrictEqual(nombres(r), ['foto (1).jpg', 'setup-viejo.exe']);
  assert.strictEqual(r.find((x) => x.nombre === 'foto (1).jpg').motivo, 'duplicado');
});
ok('no toca: instalador reciente, documentos viejos, descargas a medias, recientes ni carpetas', () => {
  const r = nombres(analizar(carpeta(), AHORA));
  for (const x of ['setup-nuevo.exe', 'doc.pdf', 'bajando.crdownload', 'reciente.pdf', 'Carpeta', 'otra.jpg', 'foto.jpg']) assert.ok(!r.includes(x), x);
});
ok('del grupo de iguales se queda el que no parece copia, aunque sea más nuevo', () => {
  const d = carpeta(); const t = new Date(AHORA - 5 * 60000);
  fs.utimesSync(path.join(d, 'foto.jpg'), t, t);   // el original ahora es el más nuevo
  assert.deepStrictEqual(nombres(analizar(d, AHORA)).filter((x) => x.endsWith('.jpg')), ['foto (1).jpg']);
});
ok('carpeta que no existe: lista vacía, sin error', () => assert.deepStrictEqual(analizar(path.join(os.tmpdir(), 'no-existe-guardian')), []));
ok('limpiar manda a la Papelera solo lo aprobado y nunca borra', async () => {
  const d = carpeta(), enviados = [];
  const r = await limpiar(d, ['foto (1).jpg'], async (ruta) => { enviados.push(path.basename(ruta)); });
  assert.deepStrictEqual(enviados, ['foto (1).jpg']);
  assert.strictEqual(r.enviados, 1);
  assert.ok(fs.existsSync(path.join(d, 'foto (1).jpg')), 'la prueba no la mueve: borrar es cosa de la Papelera');
});
ok('limpiar ignora lo que ya no se sugiere, rutas con trucos y no hace nada sin Papelera', async () => {
  const d = carpeta(), enviados = [];
  const r = await limpiar(d, ['doc.pdf', '../x', 'setup-nuevo.exe'], async (ruta) => enviados.push(ruta));
  assert.strictEqual(r.enviados, 0); assert.deepStrictEqual(enviados, []);
  const sin = await limpiar(d, ['foto (1).jpg'], null);
  assert.strictEqual(sin.enviados, 0);
  assert.ok(fs.existsSync(path.join(d, 'foto (1).jpg')));
});
ok('si la Papelera falla con uno, lo reporta y sigue con los demás', async () => {
  const d = carpeta();
  const r = await limpiar(d, ['foto (1).jpg', 'setup-viejo.exe'], async (ruta) => { if (ruta.endsWith('.exe')) throw Object.assign(new Error('x'), { code: 'EBUSY' }); });
  assert.strictEqual(r.enviados, 1); assert.deepStrictEqual(r.fallos, [{ nombre: 'setup-viejo.exe', error: 'EBUSY' }]);
});
Promise.all(pendientes).then(() => console.log(process.exitCode ? 'HAY FALLAS' : `TODO BIEN ${n}/${n}`));

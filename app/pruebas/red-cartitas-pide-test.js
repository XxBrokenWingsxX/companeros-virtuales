// Un cel (que no recibe conexiones) pide sus cartitas: la compu emparejada las manda por el mismo canal. Solo emparejadas.
const { Red } = require('../src/red.js');
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-cp-'));
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
function hacer(n, puerto) {
  const aj = { red: { nombreEquipo: n, emparejados: [] } };
  const r = new Red({ carpeta: path.join(tmp, n), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, n, 'desc'), puerto });
  r.on('emparejar', () => setTimeout(() => r.confirmarEmparejar(true), 100));
  r.iniciar(); return r;
}
const A = hacer('Cel', 47911), B = hacer('Compu', 47912);
let recibidas = null, pidieron = 0;
B.on('cartitas-pide', ({ responder }) => { pidieron++; responder(['hola 💌']); });
A.on('cartitas', ({ cartas, listo }) => { recibidas = cartas; listo(); });
setTimeout(() => A.emparejar('127.0.0.1:47912'), 300);
setTimeout(() => A.pedirCartitas(B.identidad.id), 3000);
setTimeout(() => {
  ok('la compu recibió el pedido', pidieron === 1);
  ok('el cel recibió las cartitas', Array.isArray(recibidas) && recibidas[0] === 'hola 💌');
  try { A.parar?.(); B.parar?.(); } catch {}
  process.exit(mal ? 1 : 0);
}, 5500);

// 4.14: un mensaje para una compu suspendida/apagada no se pierde: queda en la cola de salida y llega al reconectar, una sola vez.
const { Red } = require('../src/red.js');
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-cola-'));
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
function hacer(n, puerto) {
  const aj = { red: { nombreEquipo: n, emparejados: [] } };
  const r = new Red({ carpeta: path.join(tmp, n), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, n, 'desc'), puerto });
  r.on('emparejar', () => setTimeout(() => r.confirmarEmparejar(true), 100));
  r._aj = aj; r.iniciar(); return r;
}
const A = hacer('Liz', 47921), B = hacer('David', 47922);
const llegaron = [];
B.on('mensaje', (d) => llegaron.push(d));
setTimeout(() => A.emparejar('127.0.0.1:47922'), 300);
setTimeout(() => {
  // 1) mensaje normal: llega y la cola queda vacía cuando confirma
  A.mensaje(B.identidad.id, 'capi', 'hola 1');
}, 3000);
setTimeout(() => {
  ok('llegó el mensaje normal', llegaron.length === 1 && llegaron[0].texto === 'hola 1');
  ok('al confirmar, sale de la cola', A.cola.cuantos() === 0);
  // 2) "no molestar": se guarda ya (mensaje-en-espera) y el emisor lo da por entregado
  const guardados = []; B.on('mensaje-en-espera', (d) => guardados.push(d));
  B.setOcupado(true);
  setTimeout(() => A.mensaje(B.identidad.id, 'capi', 'hola 2'), 300);
  setTimeout(() => {
    ok('en espera: se avisa para guardarlo ya', guardados.length === 1 && guardados[0].texto === 'hola 2' && guardados[0].clave);
    ok('en espera: no se muestra todavía', llegaron.length === 1);
    ok('en espera: el emisor lo saca de su cola', A.cola.cuantos() === 0);
    B.setOcupado(false);
  }, 1500);
}, 4500);
setTimeout(() => {
  ok('al soltar "no molestar" llega marcado como liberado y con la misma clave', llegaron.length === 2 && llegaron[1].liberado === true && llegaron[1].clave);
  // 3) la otra compu se cae: el mensaje se queda en la cola y se manda al reconectar
  B.parar?.();
}, 7000);
setTimeout(() => {
  A.mensaje(B.identidad.id, 'capi', 'hola 3');
  ok('con la otra compu caída el mensaje queda en la cola', A.cola.cuantos() === 1 && A.cola.pendientesDe(B.identidad.id)[0].texto === 'hola 3');
}, 8500);
setTimeout(() => {
  // B vuelve (mismo id y carpeta) y A lo reconecta
  const aj = B._aj;
  const B2 = new Red({ carpeta: path.join(tmp, 'David'), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, 'David', 'desc'), puerto: 47922 });
  B2.on('mensaje', (d) => llegaron.push(d));
  B2.iniciar(); global.B2 = B2;
}, 9500);
setTimeout(() => {
  ok('al reconectar llega lo que estaba en la cola', llegaron.some((d) => d.texto === 'hola 3'));
  ok('y no se repite', llegaron.filter((d) => d.texto === 'hola 3').length === 1);
  ok('confirmado: la cola queda vacía', A.cola.cuantos() === 0);
  try { A.parar?.(); global.B2?.parar?.(); } catch {}
  process.exit(mal ? 1 : 0);
}, 22000);

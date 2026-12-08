const { Red } = require('../src/red.js');
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-'));
function hacer(n, puerto) {
  const aj = { red: { nombreEquipo: n, portapapeles: true, emparejados: [] } };
  const r = new Red({ carpeta: path.join(tmp, n), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, n, 'desc'), puerto });
  r.on('aviso', (t) => console.log(n, 'AVISO', t));
  r.on('emparejar', (d) => { console.log(n, 'CODIGO', d.codigo, 'pidio', d.pidio); setTimeout(() => r.confirmarEmparejar(true), 100); });
  r.on('emparejado', (d) => console.log(n, 'EMPAREJADO', d));
  r.on('cartitas', (d) => { console.log(n, 'CARTITAS', d.cartas.length); d.listo(); });
  r.on('entregado', (d) => console.log(n, 'ENTREGADO', d.que));
  r.on('mensaje', (d) => console.log(n, 'MENSAJE', d.de.nombre, d.texto));
  r.on('oferta', (d) => { console.log(n, 'OFERTA', d.nombre, d.tam); r.aceptar(d.fid); });
  r.on('archivo-recibido', (d) => { console.log(n, 'RECIBIDO', d.nombre, fs.statSync(d.ruta).size); });
  r.on('archivo-enviado', (d) => console.log(n, 'ENVIADO OK', d.nombre));
  r.on('en-espera', (d) => console.log(n, 'EN ESPERA', d.que));
  r.on('portapapeles', (d) => console.log(n, 'CLIP', d.texto));
  r.iniciar();
  return r;
}
const A = hacer('Compu-David', 47901), B = hacer('Compu-Esposa', 47902);
const big = path.join(tmp, 'foto.bin'); fs.writeFileSync(big, require('crypto').randomBytes(3 * 1024 * 1024 + 123));
setTimeout(() => A.emparejar('127.0.0.1:47902'), 500);
setTimeout(() => {
  console.log('A lista', JSON.stringify(A.lista()), 'B lista', JSON.stringify(B.lista()));
  A.mensaje(B.identidad.id, { kind: 'capi' }, 'hola amor');
  A.enviarArchivo(B.identidad.id, big, { kind: 'capi' });
  B.portapapeles('texto copiado');
  A.cartitas(B.identidad.id, ['de prueba']);
}, 3500);
setTimeout(() => { B.setOcupado(true); setTimeout(() => A.mensaje(B.identidad.id, {}, 'mensaje en ocupado'), 300); setTimeout(() => B.setOcupado(false), 1500); }, 6000);
setTimeout(() => { A.parar(); B.parar(); process.exit(0); }, 9500);

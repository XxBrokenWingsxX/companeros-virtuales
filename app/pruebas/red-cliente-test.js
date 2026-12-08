// Prueba el cliente de red de Android (android-app/src/red-cliente.js) contra la Red REAL de la PC (src/red.js), todo en Node.
//   node app/pruebas/red-cliente-test.js
const fs = require('fs'), os = require('os'), path = require('path');
const { pathToFileURL } = require('url');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
(async () => {
  const rutaCliente = path.join(__dirname, '..', '..', 'android-app', 'src', 'red-cliente.js');
  const { interfacesReales: reales } = require('../src/red');
  if (!fs.existsSync(rutaCliente)) {   // la copia de pruebas de escritorio no trae android-app: solo se prueba lo de la PC
    const redes0 = { Ethernet: [{ family: 'IPv4', address: '192.168.100.5', internal: false }], 'vEthernet (WSL)': [{ family: 'IPv4', address: '172.28.96.1', internal: false }] };
    ok('anunciarse solo por la red real (no WSL)', JSON.stringify(reales(redes0)) === '["192.168.100.5"]');
    console.log(fallas ? 'HAY FALLAS' : 'TODO BIEN (cliente de Android omitido: no está android-app)'); process.exit(fallas ? 1 : 0);
  }
  const { Red, interfacesReales } = require('../src/red');
  const redes = { 'Ethernet': [{ family: 'IPv4', address: '192.168.100.5', internal: false }], 'vEthernet (WSL)': [{ family: 'IPv4', address: '172.28.96.1', internal: false }], 'Wi-Fi': [{ family: 'IPv4', address: '169.254.3.3', internal: false }], 'Loopback': [{ family: 'IPv4', address: '127.0.0.1', internal: true }] };
  ok('anunciarse solo por la red real (no WSL, ni 169.254, ni loopback)', JSON.stringify(interfacesReales(redes)) === '["192.168.100.5"]', JSON.stringify(interfacesReales(redes)));
  const { crearCliente } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'android-app', 'src', 'red-cliente.js')).href);
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-red-'));
  const cfg = { red: { activo: true, nombreEquipo: 'PC de prueba', portapapeles: false, emparejados: [] } };
  const pc = new Red({ carpeta, ajustes: () => cfg, guardar: () => {}, descargas: () => carpeta, puerto: 47890 });
  const avisos = []; pc.on('aviso', (a) => avisos.push(a));
  let codigoPC = null; pc.on('emparejar', (d) => { codigoPC = d.codigo; setTimeout(() => pc.confirmarEmparejar(true), 200); });
  const recibidos = []; pc.on('casa', (x) => { recibidos.push(x.m); x.de && pc.conexiones.get(x.de.id)?.enviar({ t: 'casa-datos', hola: 'desde la PC' }); });
  pc.iniciar();
  await new Promise((r) => setTimeout(r, 400));

  let almacen = null;
  const cel = crearCliente({ nombre: 'Cel de prueba', guardar: (e) => { almacen = JSON.parse(JSON.stringify(e)); }, cargar: () => almacen });
  let codigoCel = null;
  const r = await cel.emparejar('127.0.0.1', 47890, { alCodigo: (c) => { codigoCel = c; }, confirmar: async () => true });
  ok('emparejar termina bien', r.ok === true, r.nombre);
  ok('los dos ven el MISMO número de 6 cifras', codigoCel && codigoCel === codigoPC, `${codigoCel} / ${codigoPC}`);
  ok('la PC guardó al cel como emparejado', cfg.red.emparejados.length === 1 && cfg.red.emparejados[0].nombre === 'Cel de prueba');
  ok('el cel guardó a la PC con su llave', almacen.emparejados.length === 1 && !!almacen.emparejados[0].pub);

  // canal cifrado ya emparejados
  const llegan = [];
  const c = await cel.conectar(cel.emparejados()[0], { alMensaje: (m) => llegan.push(m) });
  ok('abre el canal cifrado (hola/listo)', !!c);
  await c.enviar({ t: 'casa-pide' });
  await new Promise((r2) => setTimeout(r2, 500));
  ok('la PC recibe un mensaje cifrado del cel', recibidos.some((m) => m.t === 'casa-pide'));
  ok('el cel recibe la respuesta cifrada de la PC', llegan.some((m) => m.hola === 'desde la PC'), JSON.stringify(llegan));
  // sincronizar progreso: la PC mezcla y contesta (con el ajuste apagado, rechaza)
  const { atender } = require('../src/sincronizar');
  const vidaPC = { galletas: 100, amistad: { capi: 2 }, juegos: {}, casa: { v: 3, cuartos: { dormitorio: { abierto: true } }, estilos: [], piezas: [{ id: 'p1', tipo: 'cama', cuarto: 'dormitorio', x: 0 }], eco: { ultimoDia: '2026-12-01' } }, diario: 'privado' };
  const bases = {};
  pc.on('progreso', ({ de, m, responder }) => { const r = atender(vidaPC, m, bases[de.id]); if (r.error) return responder({ t: 'progreso-datos', error: r.error }); Object.assign(vidaPC, r.vidaNueva); bases[de.id] = r.base; responder(r.respuesta); });
  const vidaCel = { galletas: 140, amistad: { capi: 5 }, juegos: {}, casa: { v: 3, cuartos: { dormitorio: { abierto: true }, sala: { abierto: true } }, estilos: [], piezas: [{ id: 'p1', tipo: 'cama', cuarto: 'dormitorio', x: 0 }, { id: 'p2', tipo: 'sillon', cuarto: 'sala', x: 1 }], eco: { ultimoDia: '2026-12-02' } }, diario: 'NO debe viajar' };
  llegan.length = 0; await c.enviar({ t: 'progreso-sync', vida: vidaCel });
  await new Promise((r2) => setTimeout(r2, 500));
  ok('con el ajuste apagado la PC no sincroniza', llegan.some((m) => m.t === 'progreso-datos' && m.error));
  cfg.red.sincronizarProgreso = true; llegan.length = 0;
  await c.enviar({ t: 'progreso-sync', vida: vidaCel });
  await new Promise((r2) => setTimeout(r2, 600));
  const resp = llegan.find((m) => m.t === 'progreso-datos' && m.vida);
  ok('la PC responde con el progreso mezclado', !!resp && resp.vida.casa.piezas.length === 2 && resp.vida.galletas === 140, JSON.stringify(resp?.resumen));
  ok('el diario no viaja ni se mezcla', resp && !('diario' in resp.vida) && vidaPC.diario === 'privado');
  ok('la PC aplicó la mezcla a su propio progreso', vidaPC.casa.piezas.length === 2 && vidaPC.casa.cuartos.sala.abierto);
  c.cerrar();

  // un cel que no está emparejado es rechazado
  const intruso = crearCliente({ nombre: 'Intruso', guardar: () => {}, cargar: () => null });
  await intruso.listo;
  let rechazado = false; try { await intruso.conectar({ ip: '127.0.0.1', puerto: 47890, pub: almacen.emparejados[0].pub }); } catch { rechazado = true; }
  ok('quien no está emparejado no entra', rechazado);

  // si la persona dice que no coincide
  const cel2 = crearCliente({ nombre: 'Otro cel', guardar: () => {}, cargar: () => null });
  const r2 = await cel2.emparejar('127.0.0.1', 47890, { alCodigo: () => {}, confirmar: async () => false });
  ok('si dices "no coincide" no se empareja', r2.ok === false && cfg.red.emparejados.length === 1);
  try { pc.wss.close(); pc.bonjour?.destroy(); clearInterval(pc.timer); } catch {}
  console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN');
  process.exit(fallas ? 1 : 0);
})().catch((e) => { console.log('FALLA', e); process.exit(1); });

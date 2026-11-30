// Pruebas de seguridad de la red: lo que haría alguien malo en la misma red de casa.
const { Red } = require('../src/red.js');
const { WebSocket } = require('ws');
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ataque-'));
let fallas = 0; const ok = (c, m) => { console.log(c ? 'OK  ' : 'FALLA', m); if (!c) fallas++; };
const aj = { red: { nombreEquipo: 'Victima', emparejados: [] } };
const V = new Red({ carpeta: path.join(tmp, 'v'), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, 'v', 'desc'), puerto: 47911 });
let popups = 0; V.on('emparejar', () => popups++);
V.iniciar();
const abrir = () => new Promise((r) => { const ws = new WebSocket('ws://127.0.0.1:47911'); ws.on('open', () => r(ws)); ws.on('error', () => r(null)); });
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await espera(300);
  // 1. muchas conexiones sin saludar
  const montón = []; for (let i = 0; i < 20; i++) montón.push(await abrir());
  await espera(300);
  ok(V.wss.clients.size <= 9, `conexiones sin saludar limitadas (${V.wss.clients.size} vivas de 20)`);
  montón.forEach((w) => w?.close()); await espera(300);
  // 2. lluvia de pedidos de emparejar: solo uno a la vez y máximo 5 por minuto
  const crypto = require('crypto');
  for (let i = 0; i < 10; i++) {
    const ws = await abrir(); if (!ws) continue;
    const nA = crypto.randomBytes(16), pub = crypto.generateKeyPairSync('x25519').publicKey.export({ type: 'spki', format: 'der' });
    ws.on('message', (d) => { try { const m = JSON.parse(d); if (m.t === 'emparejar') ws.send(JSON.stringify({ t: 'revela', pub: pub.toString('base64'), n: nA.toString('base64') })); } catch {} });
    ws.send(JSON.stringify({ t: 'emparejar', id: 'malo' + i, nombre: 'X'.repeat(5000), compromiso: crypto.createHash('sha256').update(pub).update(nA).digest('base64') }));
    await espera(80);
  }
  await espera(500);
  ok(popups === 1, `solo una ventanita de emparejar (salieron ${popups})`);
  // 3. JSON basura / binario sin llaves: se cierra sin tronar
  const w3 = await abrir(); let cerrado = false; w3.on('close', () => cerrado = true);
  w3.send('{{{basura'); await espera(300);
  ok(cerrado, 'mensaje basura cierra la conexión');
  // 4. validación de archivos (directo a las funciones, como si fuera una compu emparejada)
  const c = { peer: { id: 'par', nombre: 'Par' }, enviar: () => true };
  V.recibirOferta(c, { fid: '../../../../Windows/x', nombre: 'a.txt', tam: 5 });
  ok(!V.entrantes.has('../../../../Windows/x'), 'fid con ruta rara rechazado');
  V.recibirOferta(c, { fid: '0123456789abcdef', nombre: '..\\..\\malo.exe', tam: 5 });
  const e = V.entrantes.get('0123456789abcdef');
  ok(e && !/[\\/]/.test(e.nombre), `nombre de archivo limpio (${e?.nombre})`);
  V.aceptar('0123456789abcdef');
  V.alTrozo({ peer: { id: 'otro' } }, { fid: '0123456789abcdef', off: 0 }, Buffer.from('hola!'));
  ok(e.recibido === 0, 'otra compu no puede meter pedazos en un archivo ajeno');
  V.alTrozo(c, { fid: '0123456789abcdef', off: 0 }, Buffer.alloc(50));
  ok(!V.entrantes.has('0123456789abcdef') && !fs.existsSync(e.parte), 'si llega más de lo prometido se corta y se borra');
  V.salientes.set('fedcba9876543210', { ruta: __filename, nombre: 'x', tam: 1, para: 'par', enviando: false });
  V.alRecibir({ peer: { id: 'otro', nombre: 'Otro' }, enviar: () => true }, { t: 'acepta', fid: 'fedcba9876543210' });
  ok(!V.salientes.get('fedcba9876543210').enviando, 'otra compu no puede pedir un archivo que no es para ella');
  V.parar();
  console.log(fallas ? `${fallas} FALLAS` : 'TODO BIEN');
  process.exit(fallas ? 1 : 0);
})();

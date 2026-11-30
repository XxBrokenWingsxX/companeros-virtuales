// Prueba (node pruebas/vigilante-test.js) del arranque del vigilante: nativo primero, PowerShell de respaldo.
// Usa programas falsos hechos con node, así que corre en Linux.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { lanzarVigilante, lanzarProceso, crearPedidor } = require('../src/powershell');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vig-'));
const falso = (nombre, codigo) => { const f = path.join(tmp, nombre); fs.writeFileSync(f, codigo); return f; };
const esperar = async (cond, ms = 5000) => { const t = Date.now(); while (!cond()) { if (Date.now() - t > ms) throw new Error('tiempo agotado'); await new Promise((r) => setTimeout(r, 20)); } };
let ok = 0; const bien = (m) => { ok++; console.log('ok  -', m); };

(async () => {
  // 1) con el .exe presente se usa el nativo y no PowerShell
  {
    let proceso = 0, script = 0;
    const parar = lanzarVigilante(() => {}, { exe: 'x.exe', existe: () => true, plataforma: 'win32', usarProceso: () => { proceso++; return () => {}; }, usarScript: () => { script++; return () => {}; } });
    assert.deepStrictEqual([proceso, script], [1, 0]); parar(); bien('con vigilante.exe usa el nativo');
  }
  // 2) sin .exe cae a PowerShell
  {
    let proceso = 0, script = 0;
    lanzarVigilante(() => {}, { exe: 'x.exe', existe: () => false, plataforma: 'win32', usarProceso: () => { proceso++; return () => {}; }, usarScript: () => { script++; return () => {}; } });
    assert.deepStrictEqual([proceso, script], [0, 1]); bien('sin vigilante.exe usa vigia.ps1');
  }
  // 3) COMPANEROS_VIGILANTE=ps1 fuerza PowerShell
  {
    process.env.COMPANEROS_VIGILANTE = 'ps1';
    let proceso = 0, script = 0;
    lanzarVigilante(() => {}, { exe: 'x.exe', existe: () => true, plataforma: 'win32', usarProceso: () => { proceso++; return () => {}; }, usarScript: () => { script++; return () => {}; } });
    delete process.env.COMPANEROS_VIGILANTE;
    assert.deepStrictEqual([proceso, script], [0, 1]); bien('COMPANEROS_VIGILANTE=ps1 fuerza PowerShell');
  }
  // 4) fuera de Windows no hace nada
  {
    let n = 0; const parar = lanzarVigilante(() => {}, { plataforma: 'linux', usarProceso: () => { n++; return () => {}; }, usarScript: () => { n++; return () => {}; } });
    parar(); assert.strictEqual(n, 0); bien('fuera de Windows no lanza nada');
  }
  // 5) lee las líneas JSON, avisa errores sin pasarlos y quita el BOM
  {
    const f = falso('bueno.js', `
      process.stdout.write('\\uFEFF' + JSON.stringify({tipo:'sistema',estado:5,pantallaCompleta:false,fg:{pid:1,nombre:'a',ruta:'b'}}) + '\\n');
      console.log(JSON.stringify({tipo:'medios',error:'nada'}));
      console.log('basura');
      console.log(JSON.stringify({tipo:'medios',app:'Spotify.exe',status:'Playing',title:'Canción',artist:'X',album:'',genres:''}));
      process.stdin.resume(); process.stdin.on('end', () => process.exit(0));`);
    const datos = [];
    const parar = lanzarProceso('falso', (d) => datos.push(d), { crear: () => ({ cmd: process.execPath, args: [f] }) });
    await esperar(() => datos.length >= 2);
    assert.strictEqual(datos[0].tipo, 'sistema'); assert.strictEqual(datos[1].title, 'Canción');
    assert.strictEqual(datos.length, 2, 'el error y la basura no llegan a la app');
    parar(); bien('lee JSON (con BOM), descarta errores y basura');
  }
  // 6) si el nativo se cae una y otra vez, pasa a PowerShell (y solo una vez)
  {
    const malo = falso('malo.js', 'process.exit(1);');
    let script = 0; const datos = [];
    const parar = lanzarVigilante((d) => datos.push(d), {
      exe: malo, existe: () => true, plataforma: 'win32', espera: () => 10,
      usarProceso: (n, cb, o) => lanzarProceso(n, cb, { ...o, crear: () => ({ cmd: process.execPath, args: [malo] }) }),
      usarScript: () => { script++; return () => {}; },
    });
    await esperar(() => script > 0); await new Promise((r) => setTimeout(r, 200));
    assert.strictEqual(script, 1); parar(); bien('si se cae 4 veces seguidas cambia a vigia.ps1 una sola vez');
  }
  // 7) si da datos, el contador de caídas se reinicia (no se rinde por caídas espaciadas)
  {
    const f = falso('intermitente.js', `
      const fs=require('fs'), c=${JSON.stringify(path.join(tmp, 'cuenta'))};
      const n = (fs.existsSync(c) ? +fs.readFileSync(c,'utf8') : 0) + 1; fs.writeFileSync(c, String(n));
      console.log(JSON.stringify({tipo:'sistema',estado:5,pantallaCompleta:false,fg:{pid:n,nombre:'a',ruta:''}}));
      setTimeout(() => process.exit(1), 30);`);
    let script = 0; const datos = [];
    const parar = lanzarVigilante((d) => datos.push(d), {
      exe: f, existe: () => true, plataforma: 'win32', espera: () => 10,
      usarProceso: (n, cb, o) => lanzarProceso(n, cb, { ...o, crear: () => ({ cmd: process.execPath, args: [f] }) }),
      usarScript: () => { script++; return () => {}; },
    });
    await esperar(() => datos.length >= 8);
    assert.strictEqual(script, 0); parar(); bien('mientras da datos nunca se rinde (' + datos.length + ' arranques)');
  }
  // 8) pedidor: responde por id, rechaza si no hay con quién hablar, y por tiempo
  {
    const enviados = [];
    const p = crearPedidor((o) => { enviados.push(o); return true; });
    const a = p.pedir('salud.estado', { x: 1 }), b = p.pedir('ping');
    assert.deepStrictEqual(enviados.map((o) => o.pide), ['salud.estado', 'ping']);
    p.recibir({ id: enviados[1].id, ok: true, datos: { pong: true } });
    p.recibir({ id: enviados[0].id, ok: false, error: 'no pude' });
    assert.deepStrictEqual(await b, { pong: true });
    await assert.rejects(a, /no pude/);
    assert.strictEqual(p.pendientes(), 0);
    await assert.rejects(crearPedidor(() => false).pedir('ping'), /sin servicio nativo/);
    await assert.rejects(crearPedidor(() => true).pedir('ping', {}, 30), /no contestó/);
    const c = crearPedidor(() => true); const pc = c.pedir('ping'); c.fallar('se cerró'); await assert.rejects(pc, /se cerró/);
    p.recibir({ id: 999, ok: true }); // respuesta tardía o desconocida: no pasa nada
    bien('pedidor: responde por id, y rechaza sin servicio, por tiempo o al cerrarse');
  }
  // 9) de ida y vuelta con un servicio falso: pedidos por stdin, respuestas por stdout, sin confundirse con los eventos
  {
    const f = falso('eco.js', `
      const rl = require('readline').createInterface({ input: process.stdin });
      console.log(JSON.stringify({tipo:'hola',version:'x',protocolo:1}));
      rl.on('line', (l) => { const v = JSON.parse(l);
        if (v.pide === 'mal') console.log(JSON.stringify({id:v.id,ok:false,error:'así no'}));
        else console.log(JSON.stringify({id:v.id,ok:true,datos:{eco:v.args}})); });
      rl.on('close', () => process.exit(0));`);
    const eventos = []; let parar, pedidor;
    const pedir = (...a) => pedidor.pedir(...a);
    parar = lanzarProceso('eco', (d) => (d.id !== undefined ? pedidor.recibir(d) : eventos.push(d)), { crear: () => ({ cmd: process.execPath, args: [f] }) });
    pedidor = crearPedidor((o) => parar.enviar(o));
    await esperar(() => eventos.length >= 1);
    assert.deepStrictEqual(await pedir('lo.que.sea', { a: 'ñ' }), { eco: { a: 'ñ' } });
    await assert.rejects(pedir('mal'), /así no/);
    const dos = await Promise.all([pedir('x', { n: 1 }), pedir('x', { n: 2 })]);
    assert.deepStrictEqual(dos.map((d) => d.eco.n), [1, 2]);
    assert.strictEqual(eventos.length, 1, 'las respuestas no se cuentan como eventos');
    parar(); bien('pedidos y respuestas de ida y vuelta con un servicio falso');
  }
  console.log(`\n${ok} pruebas bien`);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(0);
})().catch((e) => { console.error('FALLÓ:', e.message); process.exit(1); });

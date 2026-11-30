// node pruebas/gaming-nativo-test.js — gaming.js con el servicio nativo (pedidor falso) y su respaldo
const fs = require('fs'), os = require('os'), path = require('path');
const g = require('../src/gaming');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const J = JSON.stringify;
const ALTO = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', BAL = '381b4222-f694-41f0-9685-ff5bb260df2e';
(async () => {
  // --- nativo ok ---
  let plan = BAL; const llamadas = [];
  const bueno = async (pide, args) => {
    llamadas.push(pide + (args.accion ? ':' + args.accion : ''));
    if (pide === 'gaming.procesos') return [{ nombre: 'OneDrive', pid: 10 }, { nombre: 'Dropbox', pid: 11 }];
    if (pide === 'gaming.energia' && args.accion === 'obtener') return { activo: plan, hay_alto_rendimiento: true };
    if (pide === 'gaming.energia' && args.accion === 'fijar') { plan = args.guid; return { ok: true }; }
    if (pide === 'gaming.gpu') return { nombre: 'GTX', temp: 60, uso: 77 };
    throw new Error('?');
  };
  ok(J(await g.procesos(bueno)) === J([{ nombre: 'OneDrive', pid: 10 }, { nombre: 'Dropbox', pid: 11 }]), 'procesos por nativo');
  ok(J(await g.leerPlan(bueno)) === J({ activo: BAL, hayAlto: true }), 'lee plan por nativo');
  ok(await g.fijarPlan(ALTO, bueno) && plan === ALTO, 'fija plan por nativo');
  ok(!(await g.fijarPlan('x; calc', bueno)), 'no acepta texto libre como plan');
  ok((await g.gpuNativo(bueno)).uso === 77, 'gpu por nativo');
  // --- nativo rechaza: respaldo (en Linux: sin tasklist/powercfg, no truena) ---
  const malo = async () => { throw new Error('sin servicio'); };
  ok(J(await g.procesos(malo)) === '[]', 'procesos: nativo rechaza → respaldo (vacío en Linux)');
  ok((await g.leerPlan(malo)) === null, 'plan: nativo rechaza → respaldo sin powercfg da null');
  ok((await g.gpuNativo(malo)) === null, 'gpu: nativo rechaza → null');
  ok((await g.gpuNativo(async () => null)) === null, 'gpu: sin tarjeta → null');

  // --- ModoGaming: entra y sale, con el plan anotado y restaurado ---
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gam-'));
  plan = BAL; const avisos = [];
  const m = new g.ModoGaming({ carpeta: dir, ajustes: () => ({ activo: true, juegos: [], onedrive: false }), alCambiar: (e) => avisos.push(e), nativo: bueno, windows: true });
  await m.entrar({ pid: 999999, nombre: 'juego', ruta: null }, 'marcado');
  ok(plan === ALTO && m.estado.plan === BAL, 'entra: pone alto rendimiento y anota el plan anterior', plan);
  ok(J(JSON.parse(fs.readFileSync(path.join(dir, 'modo-gaming.json'), 'utf8')).plan) === J(BAL), 'modo-gaming.json guarda el plan');
  await m.salir('prueba');
  ok(plan === BAL && !fs.existsSync(path.join(dir, 'modo-gaming.json')), 'sale: regresa el plan y borra el archivo');
  // recuperar tras cierre de golpe
  plan = ALTO; fs.writeFileSync(path.join(dir, 'modo-gaming.json'), J({ juego: { pid: 1, nombre: 'j' }, desde: Date.now(), plan: BAL, prioridad: [], cerrados: [] }));
  const m2 = new g.ModoGaming({ carpeta: dir, ajustes: () => ({ activo: true }), alCambiar: () => {}, nativo: bueno, windows: true });
  ok(await m2.recuperar() && plan === BAL, 'recuperar al arrancar regresa el plan');
  // nativo caído: no truena y no cambia nada
  const m3 = new g.ModoGaming({ carpeta: dir, ajustes: () => ({ activo: true, onedrive: false }), alCambiar: () => {}, nativo: malo, windows: true });
  await m3.entrar({ pid: 999999, nombre: 'juego' }, 'marcado'); ok(m3.estado.plan === null, 'nativo caído: sigue sin tronar');
  await m3.salir('prueba');
  ok(llamadas.includes('gaming.gpu'), 'se usó gaming.gpu');
  process.exit(fallas ? 1 : 0);
})();

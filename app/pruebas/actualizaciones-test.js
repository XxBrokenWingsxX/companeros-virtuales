// node pruebas/actualizaciones-test.js — revisa cuándo se instala la actualización (con un updater de mentiritas)
const { EventEmitter } = require('events');
const { crearActualizador } = require('../src/actualizaciones');
const res = []; const ok = (n, c) => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n); };
const up = new EventEmitter(); let checks = 0, instalo = null;
up.checkForUpdates = async () => { checks++; setTimeout(() => up.emit('update-available', { version: '9.9.9' }), 5); setTimeout(() => up.emit('update-downloaded', { version: '9.9.9' }), 10); };
up.quitAndInstall = (s, r) => { instalo = { s, r }; };
let ocup = false, idle = 0, guardo = null;
const a = crearActualizador({ updater: up, ocupado: () => ocup, inactivoSeg: () => idle, alInstalar: (v) => { guardo = v; } });
(async () => {
  ok('descarga sola', up.autoDownload === true && up.autoInstallOnAppQuit === true);
  ok('sin nada descargado no instala', a.tic() === false);
  await a.buscar(); await new Promise((r) => setTimeout(r, 30));
  ok('queda lista', a.lista === '9.9.9');
  idle = 30; ok('con la compu en uso no instala', a.tic() === false);
  idle = 900; ocup = true; ok('jugando o en pantalla completa no instala', a.tic() === false);
  ocup = false; ok('sin usar y sin ocupar: instala', a.tic() === true);
  await new Promise((r) => setTimeout(r, 600));
  ok('instala en silencio y vuelve a abrir', instalo?.s === true && instalo?.r === true);
  ok('anota la versión antes de cerrar', guardo === '9.9.9');
  let msg = null; await a.buscar((m) => { msg = m; });
  ok('botón manual con versión lista avisa', /9\.9\.9/.test(msg || '') && checks === 1);
  ok('el botón manual dice que se reabre sola', /se vuelve a abrir sola/.test(msg || ''));
  ok('no instala dos veces', a.tic() === false);
  // los eventos se registran una sola vez aunque busque muchas veces
  ok('sin listeners duplicados', up.listenerCount('update-downloaded') === 1);
  a.parar();
  // botón manual: instala ya (sin esperar a que la compu esté sola) y se reabre
  { const up2 = new EventEmitter(); let ins = null, o2 = false, m2 = [];
    up2.checkForUpdates = async () => { setTimeout(() => up2.emit('update-downloaded', { version: '9.9.10' }), 5); };
    up2.quitAndInstall = (s, r) => { ins = { s, r }; };
    const b = crearActualizador({ updater: up2, ocupado: () => o2, inactivoSeg: () => 0, pausaManual: 20 });
    await b.buscar((m) => m2.push(m)); await new Promise((r) => setTimeout(r, 700));
    ok('al picarle a actualizar con la compu en uso, se instala ya', ins?.s === true && ins?.r === true && /Instalando/.test(m2.at(-1) || ''));
    b.parar();
    const up3 = new EventEmitter(); let ins3 = null; o2 = true;
    up3.checkForUpdates = async () => { setTimeout(() => up3.emit('update-downloaded', { version: '9.9.11' }), 5); };
    up3.quitAndInstall = () => { ins3 = true; };
    const c = crearActualizador({ updater: up3, ocupado: () => o2, inactivoSeg: () => 0, pausaManual: 20 });
    const m3 = []; await c.buscar((m) => m3.push(m)); await new Promise((r) => setTimeout(r, 100));
    ok('si está jugando, espera', !ins3 && /en cuanto termines/.test(m3[0] || ''));
    o2 = false; c.tic(); await new Promise((r) => setTimeout(r, 700));
    ok('al terminar de jugar se instala aunque siga usando la compu', ins3 === true);
    c.parar(); }
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
})();

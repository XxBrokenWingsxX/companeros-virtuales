// 4.18.0: un solo mundo. En modo "unico" la app abre la casita en la Sala de gestión; sus objetos abren las pantallas como vista
// en lista ENCIMA de la casita (ventana hija sin marco); "Volver a la casita" la cierra. En modo "clasico" todo como siempre.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo();
  const ventana = (f) => BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.getURL().includes(f));
  await t.ajuste('interfaz.mundo', 'unico');   // el panel de siempre se cierra solo: cambió el modo
  t.ok('al pasar al mundo único se cierra el panel aparte', await t.hasta(() => !ventana('panel.html'), 8000));
  t.ok('en el mundo único "Mis compañeros" abre la casita', await t.hasta(async () => { require('electron').ipcMain.emit('accion', {}, { tipo: 'panel' }); await espera(500); return !!ventana('cuarto.html'); }, 15000, 1500));
  const cw = ventana('cuarto.html'); const C = (c) => js(cw, c);
  t.ok('…en la Sala de gestión', await t.hasta(() => C(`__cuarto.actual === 'gestion'`), 10000));
  await espera(1500);
  t.ok('la sala trae sus objetos ya puestos', (await C(`__cuarto.zonaG?.children.length || 0`)) >= 2);
  t.ok('5.0.0: el modo clásico va oculto (sin atajos "lista clásica")', (await C(`document.querySelectorAll('#atajos button').length`)) === 0);
  global.__ponerAjuste('interfaz.clasicoVisible', true); await espera(1500);   // el respaldo escondido los devuelve
  t.ok('con el respaldo escondido prendido hay atajos de la vista en lista', await t.hasta(async () => (await C(`document.querySelectorAll('#atajos button').length`)) >= 6, 8000));
  await C(`__cuarto.ir('cuartocompu')`); await espera(1500);
  await C(`__cuarto.abrirVista('zona-computadora')`);
  t.ok('el escritorio abre la pantalla de la compu DENTRO de la casita (4.29), sin panel.html', await t.hasta(() => C(`!document.querySelector('#pantalla').classList.contains('oculto')`), 15000) && !ventana('panel.html')?.getParentWindow());
  await C(`document.querySelector('#pantalla .pant-x')?.click(); 0`);
  global.__red.emit('emparejar', { nombre: 'Compu de prueba', codigo: '123456', pidio: true });   // 4.38: emparejar se confirma dentro de la casita
  t.ok('emparejar muestra el código DENTRO de la casita, sin panel.html', await t.hasta(() => C(`document.querySelector('#pantalla .codigo')?.textContent === '123456'`), 8000) && !ventana('panel.html'));
  await C(`document.querySelector('#pantalla .pant-x')?.click(); 0`);
  await C(`app.accion('panel', 'juegos'); 0`); await espera(1500);   // 4.38: pedir juegos desde cualquier lado abre la máquina DENTRO de la casita
  t.ok('juegos se abre dentro de la casita, sin panel.html', await C(`!document.querySelector('#pantalla').classList.contains('oculto')`) && !ventana('panel.html'));
  await C(`document.querySelector('#pantalla .pant-x')?.click(); 0`);
  global.__abrirPanelLegacy('juegos');   // el respaldo (solo emparejar y la bienvenida lo usan) sigue funcionando
  t.ok('el respaldo abre su vista encima de la casita', await t.hasta(() => { const p = ventana('panel.html'); return !!p && p.getParentWindow() === cw && p.webContents.getURL().includes('mundo=1') && p.webContents.getURL().includes('#juegos'); }, 15000));
  const p = ventana('panel.html'); await espera(1500);
  const b = cw.getContentBounds(), q = p.getBounds();
  t.ok('la vista cae dentro de la casita', q.x >= b.x && q.y >= b.y && q.x + q.width <= b.x + b.width && q.y + q.height <= b.y + b.height, JSON.stringify([b, q]));
  t.ok('trae el botón "Volver a la casita"', await js(p, `!!document.getElementById('volver-casita')`));
  await js(p, `app.poner('interfaz.mundo', 'clasico').then(() => 0)`);   // desde la vista misma (Ajustes también vive aquí)
  t.ok('al volver a clásico se cierra la vista', await t.hasta(() => !ventana('panel.html'), 8000));
  require('electron').ipcMain.emit('accion', {}, { tipo: 'panel' });
  t.ok('en modo clásico el panel vuelve a ser su ventana de siempre', await t.hasta(() => { const w = ventana('panel.html'); return !!w && !w.getParentWindow(); }, 15000));
  // el botón de volver (en otra vista, ya en mundo único)
  await js(ventana('panel.html'), `app.poner('interfaz.mundo', 'unico').then(() => 0)`).catch(() => 0);
  await t.hasta(() => !ventana('panel.html'), 8000);
  global.__abrirPanelLegacy('juegos');
  t.ok('juegos se abre como vista', await t.hasta(() => !!ventana('panel.html')?.getParentWindow(), 15000)); await espera(1500);
  await js(ventana('panel.html'), `document.getElementById('volver-casita').click(); 0`).catch(() => 0);
  t.ok('"Volver a la casita" la cierra y queda la casita', await t.hasta(() => !ventana('panel.html') && !!ventana('cuarto.html'), 8000));
  t.resumen();
};

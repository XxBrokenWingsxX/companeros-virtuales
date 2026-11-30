// 3.8.0: escaneos de Capi bajo demanda, texturas chicas y panel que se cierra/abre solo.
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1800);
  const O = (c) => js(ventanas().overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  const { BrowserWindow } = require('electron');
  const win = (frag) => BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.getURL().includes(frag));
  const hasta = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await cond()) return true; await espera(150); } return false; };
  for (let i = 0; i < 4; i++) { await js(win('panel.html'), `document.querySelector('.bienvenida .primario')?.click()`).catch(() => {}); await espera(150); }
  const escanos = () => O(`Object.keys(__mascotas.__escena.scans).join()`);
  let tanda = 0;
  const pon = (kinds) => O(`desk.poner('mascotas', ${JSON.stringify(kinds)}.map((k, i) => ({ id: 'p${++tanda}_' + i, kind: k, nombre: k, activo: true, tam: 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 }))).then(() => 0)`);

  // ---- escaneos bajo demanda ----
  await pon(['capi', 'tibu', 'flan']); await espera(2500);
  ok('sin Capi escaneado no se carga ningún escaneo', (await escanos()) === '', await escanos());
  await pon(['capiScan', 'tibu']);
  ok('con el original se carga solo el original', await hasta(async () => (await escanos()) === 'viejo'), await escanos());
  const px = await O(`(() => { let m = 0; __mascotas.__escena.scans.viejo.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v && v.isTexture) m = Math.max(m, v.image.width); }); return m; })()`);
  ok('texturas del original ≤ 2048', px > 0 && px <= 2048, px);
  await pon(['capiScan', 'capiScan2']);
  ok('con los dos se cargan los dos', await hasta(async () => (await escanos()).split(',').sort().join() === 'nuevo,viejo'), await escanos());
  await espera(800); await foto(ventanas().overlay, 'optim-capis');
  await pon(['capiScan2', 'tibu']); await espera(800);
  await O(`__mascotas.__escena.sinUso.viejo = performance.now() - 31000; 0`); await espera(800);
  ok('el original sin uso se suelta de la memoria', (await escanos()) === 'nuevo', await escanos());
  await pon(['capiScan', 'tibu']);
  ok('si vuelve, se carga otra vez', await hasta(async () => (await escanos()).includes('viejo')), await escanos());

  // ---- el panel ----
  ok('el panel está abierto (arranque normal)', !!win('panel.html'));
  js(win('panel.html'), `app.accion('parejas'); 0`).catch(() => {});
  ok('al empezar un minijuego el panel se cierra de verdad', await hasta(async () => !win('panel.html'), 4000));
  ok('el minijuego empezó', await hasta(async () => O(`!!__mascotas.juego`), 4000));
  await O(`__mascotas.juego = null; 0`);
  ok('al terminar el minijuego el panel se abre solo', await hasta(async () => !!win('panel.html'), 6000));
  await espera(800);
  ok('y abre en Juegos', await js(win('panel.html'), `document.querySelector('#tab-juegos')?.classList.contains('visible') ?? false`).catch(() => false));
  // casita
  await js(win('panel.html'), `app.accion('cuarto'); 0`);
  ok('se abre la casita', await hasta(async () => !!win('cuarto.html'), 8000));
  win('panel.html')?.close(); await espera(600);
  ok('(panel cerrado a propósito)', !win('panel.html'));
  win('cuarto.html').close();
  ok('al cerrar la casita el panel se abre solo', await hasta(async () => !!win('panel.html'), 6000));
  await js(win('panel.html'), `app.accion('cuarto'); 0`); await hasta(async () => !!win('cuarto.html'), 8000);
  win('panel.html')?.close(); await espera(600);
  win('cuarto.html').emit('minimize');   // sin gestor de ventanas el contenedor no minimiza de verdad
  ok('al minimizar la casita el panel se abre solo', await hasta(async () => !!win('panel.html'), 6000));
  await espera(500); await foto(win('panel.html'), 'optim-panel');
  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS', res.filter(Boolean).length + '/' + res.length);
};

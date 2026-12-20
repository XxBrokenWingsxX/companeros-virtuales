// 4.16.0: desde el menú del compa en la casita, camina a la puerta y sale al escritorio (activo) o se queda en casa; apagable con casa.salidaPorPuerta.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  const refrescar = async () => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); await espera(900); };
  await refrescar();
  const id = (await C(`[...__cuarto.mascotas.keys()]`))[0];
  t.ok('hay un compa en casa', !!id);
  await t.ajuste('casa.salaCompas', false); await espera(700); await refrescar();   // 4.20: con la sala encendida este botón ya no sale (la puerta de la sala lo reemplaza)
  const activo = () => C(`app.cuarto.inicio().then((d) => d.mascotas.find((m) => m.id === '${id}')?.fija === false)`);
  t.ok('empieza activo (en el escritorio)', await activo());
  await C(`__cuarto.menuCompa('${id}'); 0`); await espera(300);
  t.ok('el menú trae el botón de la puerta', await C(`!!document.querySelector('[data-accion="puerta"]')`));
  await C(`document.querySelector('[data-accion="puerta"]').click(); 0`);
  t.ok('al principio sigue igual (primero camina a la puerta)', await activo());
  await t.hasta(async () => !(await activo()), 15000);
  t.ok('al llegar a la puerta se queda en casa', !(await activo()));
  await t.ajuste('casa.salidaPorPuerta', false); await espera(700);
  await refrescar();
  await C(`__cuarto.menuCompa('${id}'); 0`); await espera(300);
  t.ok('apagado: sin botón de puerta', !(await C(`!!document.querySelector('[data-accion="puerta"]')`)));
  await t.ajuste('casa.salidaPorPuerta', true);
  t.resumen();
};

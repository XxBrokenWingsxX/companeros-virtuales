// 5.0 S6: Mi partida dentro de la casita: guardar, devolver y copias automáticas (src/partida.js).
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { espera, js } = ctx, t = require('./lib')(ctx);
  await t.listo();
  await t.ajuste('interfaz.mundo', 'unico');
  await t.P(`document.querySelector('#btn-cuarto')?.click(); 0`).catch(() => {});
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await C(`__cuarto.ir('cuartocompu')`); await t.hasta(() => C(`__cuarto.actual === 'cuartocompu'`), 8000); await espera(900);
  await C(`__cuarto.abrirVista('zona-computadora'); 0`);
  t.ok('la compu trae el icono "Mi partida"', await t.hasta(() => C(`[...document.querySelectorAll('#pantalla .pant-icono')].some((b) => /Mi partida/.test(b.textContent))`), 15000));
  await C(`[...document.querySelectorAll('#pantalla .pant-icono')].find((b) => /Mi partida/.test(b.textContent)).click(); 0`);
  t.ok('abre la vista con guardar y devolver', await t.hasta(() => C(`/Guardar mi partida/.test(document.querySelector('#pantalla').textContent) && /Devolver una partida/.test(document.querySelector('#pantalla').textContent)`), 5000));
  const l = await C(`app.zona('partida', 'lista')`);
  t.ok('lista las copias automáticas (al arrancar ya hizo una si había datos)', Array.isArray(l.copias));
  t.ok('restaurar una copia con ruta rara se rechaza', !!(await C(`app.zona('partida', 'restaurarCopia', '../../etc')`)).error);
  t.ok('restaurar un archivo que no existe se rechaza (y no reinicia)', !!(await C(`app.zona('partida', 'restaurarArchivo', '/no/existe.json')`)).error);
  t.ok('una acción que no existe se rechaza', !!(await C(`app.zona('partida', 'borrarTodo')`)).error);
  t.resumen();
};

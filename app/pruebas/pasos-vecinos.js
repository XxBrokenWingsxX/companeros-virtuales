// 4.20.0: el cuarto vecino se asoma por la puerta como foto viva (casa.vecinosVivos) y los compas cruzan a la vista.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 5000); 0`); await espera(800);
  await C(`app.cuarto.desbloquear('sala')`); await C(`app.cuarto.desbloquear('cocina')`); await espera(800);
  await t.ajuste('casa.vecinosVivos', true); await espera(600);
  await C(`__cuarto.refrescarAsomo(); 0`); await espera(300);
  t.ok('hay un cuarto asomado', !!(await C(`__cuarto.asomado`)));
  t.ok('el hueco de la puerta se ve', await C(`__cuarto.puertaG.userData.hueco.visible`));
  t.ok('la puerta está entreabierta', (await C(`__cuarto.puertaG.userData.hoja.rotation.y`)) !== 0);
  t.ok('hay foto del vecino', (await C(`__cuarto.fotosVecinos.length`)) >= 1);
  t.ok('nunca más fotos de las que tocan', (await C(`__cuarto.fotosVecinos.length`)) <= 2);
  const ruta = await C(`JSON.stringify(__cuarto.rutaA('dormitorio','sala'))`);
  t.ok('cruzan a la vista: 4 pasos y cambian detrás de la pared', JSON.parse(ruta).length === 4);
  await C(`__cuarto.ir('sala'); 0`); await espera(900); await C(`__cuarto.refrescarAsomo(); 0`); await espera(300);
  t.ok('al cambiar de cuarto se asoma otro', !!(await C(`__cuarto.asomado`)) && (await C(`__cuarto.asomado`)) !== 'sala');
  await t.ajuste('casa.vecinosVivos', false); await espera(900);
  await C(`__cuarto.refrescarAsomo(); 0`); await espera(200);
  t.ok('apagado: la puerta se cierra y no hay fotos', !(await C(`__cuarto.puertaG.userData.hueco.visible`)) && (await C(`__cuarto.fotosVecinos.length`)) === 0);
  t.ok('apagado: la ruta es la de antes (2 pasos)', JSON.parse(await C(`JSON.stringify(__cuarto.rutaA('dormitorio','sala'))`)).length === 2);
  await t.ajuste('casa.vecinosVivos', true);
  t.resumen();
};

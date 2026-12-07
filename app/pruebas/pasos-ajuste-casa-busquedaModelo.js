// Generada por cv nuevo ajuste: casa.busquedaModelo existe, arranca en false, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.busquedaModelo))`).then(JSON.parse);
  t.ok('casa.busquedaModelo arranca en false', (await A()) === false);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.busquedaModelo"]')`));
  await t.ajuste('casa.busquedaModelo', true);
  t.ok('se guarda al cambiarlo', (await A()) === true);
  await t.ajuste('casa.busquedaModelo', false);
  t.resumen();
};

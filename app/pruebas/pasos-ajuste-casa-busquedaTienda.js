// Generada por cv nuevo ajuste: casa.busquedaTienda existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.busquedaTienda))`).then(JSON.parse);
  t.ok('casa.busquedaTienda arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.busquedaTienda"]')`));
  await t.ajuste('casa.busquedaTienda', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.busquedaTienda', true);
  t.resumen();
};

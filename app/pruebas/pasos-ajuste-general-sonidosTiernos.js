// Generada por cv nuevo ajuste: general.sonidosTiernos existe, arranca en false, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.general.sonidosTiernos))`).then(JSON.parse);
  t.ok('general.sonidosTiernos arranca en false', (await A()) === false);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="general.sonidosTiernos"]')`));
  await t.ajuste('general.sonidosTiernos', true);
  t.ok('se guarda al cambiarlo', (await A()) === true);
  await t.ajuste('general.sonidosTiernos', false);
  t.resumen();
};

// Generada por cv nuevo ajuste: general.sonidosTiernos existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.general.sonidosTiernos))`).then(JSON.parse);
  t.ok('general.sonidosTiernos arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="general.sonidosTiernos"]')`));
  await t.ajuste('general.sonidosTiernos', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('general.sonidosTiernos', true);
  t.resumen();
};

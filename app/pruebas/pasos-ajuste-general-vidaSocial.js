// Generada por cv nuevo ajuste: general.vidaSocial existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.general.vidaSocial))`).then(JSON.parse);
  t.ok('general.vidaSocial arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="general.vidaSocial"]')`));
  await t.ajuste('general.vidaSocial', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('general.vidaSocial', true);
  t.resumen();
};

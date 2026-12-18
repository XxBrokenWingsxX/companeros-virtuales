// Generada por cv nuevo ajuste: general.amistades existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.general.amistades))`).then(JSON.parse);
  t.ok('general.amistades arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="general.amistades"]')`));
  await t.ajuste('general.amistades', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('general.amistades', true);
  t.resumen();
};

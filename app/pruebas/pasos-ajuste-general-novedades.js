// Generada por cv nuevo ajuste: general.novedades existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.general.novedades))`).then(JSON.parse);
  t.ok('general.novedades arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="general.novedades"]')`));
  await t.ajuste('general.novedades', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('general.novedades', true);
  t.resumen();
};

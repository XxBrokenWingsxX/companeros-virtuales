// Generada por cv nuevo ajuste: clima.sinLentes existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.clima.sinLentes))`).then(JSON.parse);
  t.ok('clima.sinLentes arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="clima.sinLentes"]')`));
  await t.ajuste('clima.sinLentes', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('clima.sinLentes', true);
  t.resumen();
};

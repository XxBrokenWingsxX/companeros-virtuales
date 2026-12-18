// Generada por cv nuevo ajuste: casa.estaciones existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.estaciones))`).then(JSON.parse);
  t.ok('casa.estaciones arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.estaciones"]')`));
  await t.ajuste('casa.estaciones', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.estaciones', true);
  t.resumen();
};

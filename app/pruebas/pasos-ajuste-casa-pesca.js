// Generada por cv nuevo ajuste: casa.pesca existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.pesca))`).then(JSON.parse);
  t.ok('casa.pesca arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.pesca"]')`));
  await t.ajuste('casa.pesca', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.pesca', true);
  t.resumen();
};

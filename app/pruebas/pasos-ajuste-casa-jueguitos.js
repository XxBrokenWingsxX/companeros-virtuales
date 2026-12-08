// Generada por cv nuevo ajuste: casa.jueguitos existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.jueguitos))`).then(JSON.parse);
  t.ok('casa.jueguitos arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.jueguitos"]')`));
  await t.ajuste('casa.jueguitos', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.jueguitos', true);
  t.resumen();
};

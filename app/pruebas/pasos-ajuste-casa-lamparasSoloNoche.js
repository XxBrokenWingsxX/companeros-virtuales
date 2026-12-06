// Generada por cv nuevo ajuste: casa.lamparasSoloNoche existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.lamparasSoloNoche))`).then(JSON.parse);
  t.ok('casa.lamparasSoloNoche arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.lamparasSoloNoche"]')`));
  await t.ajuste('casa.lamparasSoloNoche', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.lamparasSoloNoche', true);
  t.resumen();
};

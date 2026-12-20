// Generada por cv nuevo ajuste: casa.camaraDeslizante existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.casa.camaraDeslizante))`).then(JSON.parse);
  t.ok('casa.camaraDeslizante arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.camaraDeslizante"]')`));
  await t.ajuste('casa.camaraDeslizante', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('casa.camaraDeslizante', true);
  t.resumen();
};

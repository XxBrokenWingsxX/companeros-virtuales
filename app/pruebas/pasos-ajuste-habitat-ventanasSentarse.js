// Generada por cv nuevo ajuste: habitat.ventanasSentarse existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.habitat.ventanasSentarse))`).then(JSON.parse);
  t.ok('habitat.ventanasSentarse arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="habitat.ventanasSentarse"]')`));
  await t.ajuste('habitat.ventanasSentarse', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('habitat.ventanasSentarse', true);
  t.resumen();
};

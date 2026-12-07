// Generada por cv nuevo ajuste: habitat.ventanasEsconderse existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.habitat.ventanasEsconderse))`).then(JSON.parse);
  t.ok('habitat.ventanasEsconderse arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="habitat.ventanasEsconderse"]')`));
  await t.ajuste('habitat.ventanasEsconderse', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('habitat.ventanasEsconderse', true);
  t.resumen();
};

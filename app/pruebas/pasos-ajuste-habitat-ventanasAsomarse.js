// Generada por cv nuevo ajuste: habitat.ventanasAsomarse existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.habitat.ventanasAsomarse))`).then(JSON.parse);
  t.ok('habitat.ventanasAsomarse arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="habitat.ventanasAsomarse"]')`));
  await t.ajuste('habitat.ventanasAsomarse', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('habitat.ventanasAsomarse', true);
  t.resumen();
};

// Generada por cv nuevo ajuste: sprites.brazos existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.sprites.brazos))`).then(JSON.parse);
  t.ok('sprites.brazos arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="sprites.brazos"]')`));
  await t.ajuste('sprites.brazos', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('sprites.brazos', true);
  t.resumen();
};

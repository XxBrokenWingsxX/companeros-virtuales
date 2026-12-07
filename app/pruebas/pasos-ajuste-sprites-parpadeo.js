// Generada por cv nuevo ajuste: sprites.parpadeo existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.sprites.parpadeo))`).then(JSON.parse);
  t.ok('sprites.parpadeo arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="sprites.parpadeo"]')`));
  await t.ajuste('sprites.parpadeo', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('sprites.parpadeo', true);
  t.resumen();
};

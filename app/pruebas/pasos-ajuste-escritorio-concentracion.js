// Generada por cv nuevo ajuste: escritorio.concentracion existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.escritorio.concentracion))`).then(JSON.parse);
  t.ok('escritorio.concentracion arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="escritorio.concentracion"]')`));
  await t.ajuste('escritorio.concentracion', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('escritorio.concentracion', true);
  t.resumen();
};

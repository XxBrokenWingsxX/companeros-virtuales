// Generada por cv nuevo ajuste: escritorio.posarTecla existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.escritorio.posarTecla))`).then(JSON.parse);
  t.ok('escritorio.posarTecla arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="escritorio.posarTecla"]')`));
  await t.ajuste('escritorio.posarTecla', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('escritorio.posarTecla', true);
  t.resumen();
};

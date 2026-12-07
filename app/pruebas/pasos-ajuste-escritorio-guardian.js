// Generada por cv nuevo ajuste: escritorio.guardian existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.escritorio.guardian))`).then(JSON.parse);
  t.ok('escritorio.guardian arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="escritorio.guardian"]')`));
  await t.ajuste('escritorio.guardian', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('escritorio.guardian', true);
  t.resumen();
};

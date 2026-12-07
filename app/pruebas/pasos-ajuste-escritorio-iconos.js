// Generada por cv nuevo ajuste: escritorio.iconos existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.escritorio.iconos))`).then(JSON.parse);
  t.ok('escritorio.iconos arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="escritorio.iconos"]')`));
  await t.ajuste('escritorio.iconos', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('escritorio.iconos', true);
  t.resumen();
};

// Generada por cv nuevo ajuste: interfaz.adornos existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.interfaz.adornos))`).then(JSON.parse);
  t.ok('interfaz.adornos arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="interfaz.adornos"]')`));
  await t.ajuste('interfaz.adornos', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('interfaz.adornos', true);
  t.resumen();
};

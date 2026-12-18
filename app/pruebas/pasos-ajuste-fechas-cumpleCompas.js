// Generada por cv nuevo ajuste: fechas.cumpleCompas existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.fechas.cumpleCompas))`).then(JSON.parse);
  t.ok('fechas.cumpleCompas arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="fechas.cumpleCompas"]')`));
  await t.ajuste('fechas.cumpleCompas', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('fechas.cumpleCompas', true);
  t.resumen();
};

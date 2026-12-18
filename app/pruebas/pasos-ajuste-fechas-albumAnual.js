// Generada por cv nuevo ajuste: fechas.albumAnual existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.fechas.albumAnual))`).then(JSON.parse);
  t.ok('fechas.albumAnual arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="fechas.albumAnual"]')`));
  await t.ajuste('fechas.albumAnual', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('fechas.albumAnual', true);
  t.resumen();
};

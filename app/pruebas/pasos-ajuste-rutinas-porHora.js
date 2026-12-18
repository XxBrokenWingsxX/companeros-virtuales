// Generada por cv nuevo ajuste: rutinas.porHora existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.rutinas.porHora))`).then(JSON.parse);
  t.ok('rutinas.porHora arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="rutinas.porHora"]')`));
  await t.ajuste('rutinas.porHora', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('rutinas.porHora', true);
  t.resumen();
};

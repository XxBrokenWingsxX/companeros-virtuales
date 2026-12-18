// Generada por cv nuevo ajuste: sistema.saltarCuadros existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.sistema.saltarCuadros))`).then(JSON.parse);
  t.ok('sistema.saltarCuadros arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="sistema.saltarCuadros"]')`));
  await t.ajuste('sistema.saltarCuadros', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('sistema.saltarCuadros', true);
  t.resumen();
};

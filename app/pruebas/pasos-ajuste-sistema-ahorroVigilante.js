// Generada por cv nuevo ajuste: sistema.ahorroVigilante existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.sistema.ahorroVigilante))`).then(JSON.parse);
  t.ok('sistema.ahorroVigilante arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="sistema.ahorroVigilante"]')`));
  await t.ajuste('sistema.ahorroVigilante', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('sistema.ahorroVigilante', true);
  t.resumen();
};

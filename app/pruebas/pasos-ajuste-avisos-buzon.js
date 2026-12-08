// Generada por cv nuevo ajuste: avisos.buzon existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.avisos.buzon))`).then(JSON.parse);
  t.ok('avisos.buzon arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="avisos.buzon"]')`));
  await t.ajuste('avisos.buzon', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('avisos.buzon', true);
  await t.P(`document.querySelector('#buzon').open = true; 0`); await t.espera(500);
  t.ok('el buzón abre vacío', await t.P(`document.querySelector('#buzon-lista').textContent.includes('Todavía no hay nada')`));
  t.resumen();
};

// Generada por cv nuevo ajuste: avisos.cartitas existe, arranca en true, tiene su interruptor y se guarda.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const A = () => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.avisos.cartitas))`).then(JSON.parse);
  t.ok('avisos.cartitas arranca en true', (await A()) === true);
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="avisos.cartitas"]')`));
  await t.ajuste('avisos.cartitas', false);
  t.ok('se guarda al cambiarlo', (await A()) === false);
  await t.ajuste('avisos.cartitas', true);
  t.ok('sin cartitas-para-enviar.json el botón de mandar no se ve', await t.P(`getComputedStyle(document.querySelector('#btn-cartitas')).display`) === 'none');
  t.resumen();
};

// 4.14: el tema de color por temporada se aplica al panel y a la casita, y "ahora" deja los colores de siempre.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  const P = (c) => t.P(c);
  t.ok('el ajuste arranca en automático', (await P(`app.inicio().then((d) => d.ajustes.interfaz.tema)`)) === 'auto');
  t.ok('el panel tiene el selector', await P(`!!document.querySelector('[data-ruta="interfaz.tema"]')`));
  await t.ajuste('interfaz.tema', 'invierno'); await t.espera(600);
  t.ok('invierno: el panel cambia de colores', (await P(`document.documentElement.dataset.tema`)) === 'invierno' && (await P(`document.documentElement.style.getPropertyValue('--fondo')`)) === '#EEF5FB');
  t.ok('invierno: el adorno se ve', await P(`getComputedStyle(document.querySelector('#adorno')).display === 'block'`));
  await t.ajuste('interfaz.tema', 'otono'); await t.espera(600);
  t.ok('otoño: cambia a otros colores', (await P(`document.documentElement.style.getPropertyValue('--fondo')`)) === '#FFF3E4');
  await t.ajuste('interfaz.tema', 'ahora'); await t.espera(600);
  t.ok('"ahora" quita las variables y el adorno', (await P(`document.documentElement.style.getPropertyValue('--fondo')`)) === '' && (await P(`getComputedStyle(document.querySelector('#adorno')).display === 'none'`)));
  t.resumen();
};

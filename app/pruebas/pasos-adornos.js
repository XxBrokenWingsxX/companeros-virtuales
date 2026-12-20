// 4.25.0: adornos animados de temporada en el panel y la casita: aparecen con el tema, se apagan con el ajuste, y quietos en tostadora.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo();
  const P = (c) => t.P(c), n = (sel = '.ad') => P(`document.querySelectorAll('#adorno ${sel}').length`);
  await t.ajuste('interfaz.tema', 'otono'); await t.espera(600);
  t.ok('otoño: el panel tiene hojas y honguitos', (await n()) > 0 && (await n('.ad-cae')) > 0 && (await n('.ad-suelo')) > 0);
  t.ok('las hojas se animan', await P(`getComputedStyle(document.querySelector('#adorno .ad-cae')).animationName === 'ad-cae'`));
  await t.ajuste('interfaz.tema', 'invierno'); await t.espera(600);
  t.ok('invierno: lucecitas arriba que parpadean', (await n('.ad-arriba')) > 0 && await P(`getComputedStyle(document.querySelector('#adorno .ad-arriba')).animationName === 'ad-parpadea'`));
  await t.ajuste('interfaz.adornos', false); await t.espera(600);
  t.ok('apagados: no queda ningún adorno', (await n()) === 0);
  await t.ajuste('interfaz.adornos', true); await t.espera(600);
  t.ok('prendidos otra vez', (await n()) > 0);
  await t.ajuste('sistema.tostadora', true); await t.espera(900);
  t.ok('tostadora: nada cae y nada se anima', (await n('.ad-cae')) === 0 && (await n('.ad-anima')) === 0);
  await t.ajuste('sistema.tostadora', false); await t.espera(900);
  await t.ajuste('interfaz.tema', 'ahora'); await t.espera(600);
  t.ok('"ahora": sin adornos', (await n()) === 0);
  await t.ajuste('interfaz.tema', 'otono'); await t.espera(600);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  await espera(2000);
  const cn = (s = '.ad') => js(cw, `document.querySelectorAll('#adorno ${s}').length`);
  t.ok('la casita también pinta los adornos', (await cn()) > 0);
  const antes = await cn();
  await js(cw, `(() => { __cuarto.ir('tienda'); return 0; })()`); await espera(1500);
  t.ok('al cambiar de cuarto, la Tienda tiene más adornos que el dormitorio', (await cn()) > antes);
  t.resumen();
};

// 4.20.0: Sala de compañeros: cuarto fijo con puerta de afuera y timbre; el compa camina, cruza y solo entonces cambia de lugar (casa.salaCompas).
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  const refrescar = async () => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); await espera(900); };
  await refrescar();
  await C(`__cuarto.ir('salaCompas'); 0`); await espera(1500);
  t.ok('la sala existe y se puede ir', await C(`__cuarto.actual === 'salaCompas'`));
  if (process.env.CV_CAPTURAS) { const fs = require('fs'); await espera(1500); fs.writeFileSync(process.env.CV_CAPTURAS + '/sala-compas.png', (await cw.webContents.capturePage()).toPNG()); }
  const id = (await C(`[...__cuarto.mascotas.keys()]`))[0];
  const fija = () => C(`app.cuarto.inicio().then((d) => d.mascotas.find((m) => m.id === '${id}')?.fija === true)`);
  t.ok('sin compa, la puerta pregunta quién puede salir (nadie: todos activos)', await C(`app.zona('salaCompas', 'salir', 'puerta').then((r) => Array.isArray(r.elegir) && r.elegir.length === 0)`));
  const llamar = await C(`app.zona('salaCompas', 'llamar', 'timbre', '${id}')`);
  t.ok('el timbre devuelve pasos y no cambia nada todavía', Array.isArray(llamar.pasos) && !(await fija()));
  await C(`__cuarto.correrSala(${JSON.stringify(llamar)}); 0`);
  t.ok('al terminar de entrar, el compa se queda en casa', await t.hasta(fija, 20000));
  const sale = await C(`app.zona('salaCompas', 'salir', 'puerta', '${id}')`);
  t.ok('la puerta devuelve caminar → cruzar → cambio', ['caminar', 'cruzar', 'cambio'].every((h) => sale.pasos.some((p) => p.hacer === h)));
  await C(`__cuarto.correrSala(${JSON.stringify(sale)}); 0`);
  t.ok('al cruzar la puerta sale al escritorio', await t.hasta(async () => !(await fija()), 20000));
  await t.ajuste('casa.salaCompas', false); await espera(700);
  t.ok('apagada: sin paseo, solo el cambio', await C(`app.zona('salaCompas', 'llamar', 'timbre', '${id}').then((r) => r.pasos.length === 1)`));
  await t.ajuste('casa.salaCompas', true);
  t.resumen();
};

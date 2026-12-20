// Fotos de los temas para David (4.25.0): cada tema en el panel y en 3 cuartos (los fijos y el dormitorio, que están abiertos). `cv capturas --tema [otono|invierno]`.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'zana']);
  const temas = (process.env.TEMA || 'otono,invierno').split(',');
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  await espera(2500); const C = (c) => js(cw, c);
  await C(`(() => { document.querySelector('#letrero').style.display = 'none'; return 0; })()`);
  for (const tema of temas) {
    await t.ajuste('interfaz.tema', tema); await espera(900);
    for (const cuarto of ['dormitorio', 'tienda', 'gestion']) { await C(`(() => { __cuarto.ir('${cuarto}'); return 0; })()`); await espera(1800); await foto(cw, `${tema}-${cuarto}`); }
    await foto(ctx.ventanas().panel, `${tema}-panel`);
  }
  t.resumen();
};

// 4.15.0: al cambiar de cuarto la cámara se desliza (foto del cuarto anterior que sale + cuarto nuevo que entra); apagable con casa.camaraDeslizante.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 5000); 0`); await espera(800);
  await C(`app.cuarto.desbloquear('sala')`);
  await C(`app.cuarto.desbloquear('cocina')`); await espera(800);
  await C(`matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1`);
  const foto = () => C(`!!document.getElementById('foto-deslizante')`);
  await t.ajuste('casa.camaraDeslizante', true); await espera(600);
  await C(`__cuarto.ir('sala'); 0`); await espera(120);
  const reducido = await C(`matchMedia('(prefers-reduced-motion: reduce)').matches`);
  if (!reducido) {
    t.ok('al cambiar de cuarto sale la foto del anterior', await foto());
    t.ok('el cuarto nuevo entra deslizándose', await C(`document.getElementById('lienzo').style.transform.includes('translate')`));
  }
  await espera(900);
  t.ok('al terminar se limpia la foto', !(await foto()));
  t.ok('y el lienzo queda en su sitio', await C(`document.getElementById('lienzo').style.transform === ''`));
  t.ok('el cuarto cambió', (await C(`__cuarto.actual`)) === 'sala');
  await t.ajuste('casa.camaraDeslizante', false); await espera(600);
  await C(`__cuarto.ir('cocina'); 0`); await espera(120);
  t.ok('apagado: sin foto', !(await foto()));
  t.ok('apagado: cambia igual', (await C(`__cuarto.actual`)) === 'cocina');
  await t.ajuste('casa.camaraDeslizante', true);
  t.resumen();
};

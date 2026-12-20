// Fotos para David (4.20.0): la puerta entreabierta con el cuarto vecino asomado, de día y de noche, y el ajuste apagado.
const { BrowserWindow } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { panel } = ventanas(); const P = (c) => js(panel, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  await espera(2500);
  const C = (c) => js(cw, c);
  await P(`app.ponerVida('galletas', 900); 0`); await espera(800);
  for (const c of ['sala', 'cocina', 'juegos', 'jardin', 'spa']) await C(`app.cuarto.desbloquear('${c}')`);
  const mk = async (t, c) => (await C(`app.cuarto.comprar('${t}', '${c}')`)).nuevo;
  const mv = (id, o) => C(`app.cuarto.mover('${id}', ${JSON.stringify(o)})`);
  await mv(await mk('cama', 'dormitorio'), { x: -1.6, z: -2.1 }); await mv(await mk('sofa', 'sala'), { x: -1, z: -1.5 }); await mv(await mk('lampara', 'sala'), { x: 2, z: -2.8 });
  await C(`document.querySelector('#letrero').style.display = 'none'; 0`);
  await C(`__cuarto.ir('sala')`); await espera(1200);
  await C(`__cuarto.ir('dormitorio')`); await espera(1200); await C(`__cuarto.refrescarAsomo(); 0`); await espera(800);
  await foto(cw, 'asomo-dia');
  await P(`app.poner('casa.vecinosVivos', false); 0`); await espera(1500); await C(`__cuarto.refrescarAsomo(); 0`); await espera(600);
  await foto(cw, 'asomo-apagado');
  cw.close(); await espera(300);
};

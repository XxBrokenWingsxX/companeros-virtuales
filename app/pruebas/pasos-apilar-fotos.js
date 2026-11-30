// Fotos para David (3.11): cojín y lámpara sobre la cama, menú de ventanas, los 6 diseños y la ventana en la pared del fondo.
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
  const mk = async (t) => (await C(`app.cuarto.comprar('${t}', 'dormitorio')`)).nuevo;
  const mv = (id, o) => C(`app.cuarto.mover('${id}', ${JSON.stringify(o)})`);
  const cama = await mk('cama'), tapete = await mk('tapete'), coj = await mk('cojin'), coj2 = await mk('cojin'), lam = await mk('lampara'), pl = await mk('planta'), libro = await mk('librero');
  await mv(cama, { x: -1.6, z: -1.6 }); await mv(tapete, { x: 1.4, z: 1.0 }); await mv(libro, { x: 2.8, z: -2.9 });
  await mv(coj, { x: -2.2, z: -1.6, y: 0.92, sobre: cama }); await mv(coj2, { x: -0.9, z: -1.2, y: 0.92, sobre: cama }); await mv(lam, { x: -2.4, z: -2.2, y: 0.92, sobre: cama });
  await mv(pl, { x: 2.8, z: -2.9, y: 2.2, sobre: libro });
  await C(`document.querySelector('#letrero').classList.add('oculto'); document.querySelector('#letrero').style.display = 'none'; 0`);
  await espera(1500);
  await foto(cw, 'apilar-cama');
  for (const e of ['clasica', 'redonda', 'arco', 'grande', 'vitral', 'persiana']) {
    await C(`app.cuarto.ventana('dormitorio', { estilo: '${e}', lado: 'izq', a: -0.6 })`); await espera(900);
    await foto(cw, 'ventana-' + e);
  }
  await C(`app.cuarto.ventana('dormitorio', { estilo: 'arco', lado: 'fondo', a: -1.2 })`); await C(`app.cuarto.puerta('dormitorio', { lado: 'fondo', x: 3.3 })`); await espera(900);
  await foto(cw, 'ventana-pared-fondo');
  await C(`app.cuarto.ventana('dormitorio', { estilo: 'persiana', lado: 'izq', a: -0.6 })`); await espera(600);
  await C(`document.querySelector('#letrero').style.display = ''; 0`);
  const p = await C(`__cuarto.pantallaDe(-4.98, 2.4, -0.6)`);
  cw.webContents.sendInputEvent({ type: 'mouseMove', x: p.x, y: p.y }); cw.webContents.sendInputEvent({ type: 'mouseDown', x: p.x, y: p.y, button: 'left', clickCount: 1 }); cw.webContents.sendInputEvent({ type: 'mouseUp', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  await espera(700); await foto(cw, 'ventana-menu');
};

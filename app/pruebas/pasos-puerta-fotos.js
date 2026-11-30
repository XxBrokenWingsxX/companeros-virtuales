// Fotos para David (3.10): puerta con menú, las dos paredes decoradas y la puerta en la pared lateral.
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
  const mk = async (t) => (await C(`app.cuarto.comprar('${t}', 'dormitorio')`)).nuevo;
  const cama = await mk('cama'), tapete = await mk('tapete'), c1 = await mk('cuadro'), c2 = await mk('cuadro'), rep = await mk('repisa'), plan = await mk('planta'), lam = await mk('lampara'), reloj = await mk('reloj'), espejo = await mk('espejo');
  const mv = (id, o) => C(`app.cuarto.mover('${id}', ${JSON.stringify(o)})`);
  await mv(cama, { x: -1.6, z: -2.1 }); await mv(tapete, { x: 1.2, z: 1.0 }); await mv(plan, { x: 2.4, z: -2.8 }); await mv(lam, { x: 0.2, z: -2.9 });
  // pared del fondo
  await mv(c1, { x: -2.2, y: 2.9 }); await mv(rep, { x: 1.2, y: 2.5 }); await mv(reloj, { x: 3.7, y: 3.2 });
  // pared lateral
  await mv(c2, { lado: 'izq', z: 2.1, y: 2.7 }); await mv(espejo, { lado: 'izq', z: -2.6, y: 2.4 });
  await C(`app.cuarto.puerta('dormitorio', { lado: 'fondo', x: 3.3 })`);
  await C(`document.querySelector('#letrero').classList.add('oculto'); document.querySelector('#letrero').style.display = 'none'; 0`);
  await espera(1500);
  await foto(cw, 'dos-paredes');
  await C(`__cuarto.abrirPuerta()`); await espera(500);
  await foto(cw, 'puerta-menu');
  await C(`document.querySelector('#menu-puerta .cerrar').click()`);
  await mv(c2, { lado: 'fondo', x: -4.0, y: 2.9 }); await C(`app.cuarto.puerta('dormitorio', { lado: 'izq', z: 2.3 })`); await espera(1000);
  await foto(cw, 'puerta-lateral');
  await C(`app.cuarto.puerta('dormitorio', { lado: 'fondo', x: -4.1 })`); await C(`__cuarto.ir('jardin')`); await C(`app.cuarto.puerta('jardin', { lado: 'fondo', x: 0.6 })`); await espera(1200);
  await foto(cw, 'jardin-puerta');
  cw.close(); await espera(300);
};

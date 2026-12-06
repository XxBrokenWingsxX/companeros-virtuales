// Fotos para David (3.13): luces nuevas de noche, cocina con muebles nuevos y a Serpi con accesorios.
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
  await P(`app.ponerVida('galletas', 2000); 0`); await espera(800);
  const mk = async (t, cuarto) => (await C(`app.cuarto.comprar('${t}', '${cuarto}')`)).nuevo;
  const mv = (id, o) => C(`app.cuarto.mover('${id}', ${JSON.stringify(o)})`);
  const oculto = () => C(`document.querySelector('#letrero').style.display = 'none'; 0`);
  // cocina
  const k = {}; for (const t of ['cocineta', 'isla', 'taburete', 'taburete', 'microondas', 'cafetera', 'frutero', 'campana', 'refri', 'estufa', 'foquitos']) k[t + (k[t] ? 2 : '')] = await mk(t, 'cocina');
  await C(`__cuarto.ir('cocina')`); await espera(800);
  await mv(k.cocineta, { x: -1.2, z: -3.0 }); await mv(k.refri, { x: 3.6, z: -3.1 }); await mv(k.isla, { x: 0.4, z: 0.4 });
  await mv(k.taburete, { x: -0.3, z: 1.5 }); await mv(k.taburete2, { x: 1.1, z: 1.5 });
  await mv(k.microondas, { x: -2.2, z: -3.0, y: 0.95, sobre: k.cocineta }); await mv(k.cafetera, { x: -0.3, z: -3.0, y: 0.95, sobre: k.cocineta });
  await mv(k.frutero, { x: 0.4, z: 0.4, y: 0.98, sobre: k.isla });
  await mv(k.campana, { x: 0.9, z: -3.4 }); await mv(k.foquitos, { x: 0, z: -3.4 });
  await oculto(); await espera(1500); await foto(cw, 'cocina-nueva-dia');
  // luces de noche (reloj de la app): foquitos, farolitos, candelabro
  const d = {}; for (const t of ['foquitos', 'farolito', 'candelabro', 'farolito', 'cama', 'tapete']) d[t + (d[t] ? 2 : '')] = await mk(t, 'dormitorio');
  await C(`__cuarto.ir('dormitorio')`); await espera(600);
  await mv(d.cama, { x: -1.6, z: -1.6 }); await mv(d.tapete, { x: 1.4, z: 1.0 }); await mv(d.foquitos, { x: 0, z: -3.4 });
  await mv(d.farolito, { x: 3.2, z: -2.6 }); await mv(d.farolito2, { x: 3.2, z: 2.2 }); await mv(d.candelabro, { x: -3.6, z: 1.6 });
  await espera(800); await foto(cw, 'luces-dia');
  await P(`(async () => { const h = new Date(); const a = String((h.getHours() + 23) % 24).padStart(2, '0') + ':00', b = String((h.getHours() + 1) % 24).padStart(2, '0') + ':00'; await app.poner('rutinas', { activo: true, desayuno: b, siesta: '15:00', piyama: a }); })(); 0`);
  await espera(400);
  cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(3000);
  await C(`__cuarto.ir('dormitorio')`); await espera(800); await foto(cw, 'luces-noche');
  await C(`__cuarto.ir('cocina')`); await espera(800); await foto(cw, 'cocina-nueva-noche');
};

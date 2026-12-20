// Fotos para David (4.21.0): la Tienda ya puesta, la plática, la caja viajando. Se corre con `cv capturas` / cv lab.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'zana']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  await espera(2500); const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 900); 0`); await t.P(`app.accion('esconder', true); 0`); await espera(1200);
  const ids = await C(`[...__cuarto.mascotas.keys()]`);
  await C(`app.cuarto.compa('${ids[0]}', { nombre: 'David (vendedor)' })`); await C(`app.cuarto.compa('${ids[2]}', { nombre: 'Lizbeth vendedora' })`);
  const refrescar = async () => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); await espera(900); };
  await refrescar();
  await C(`(() => { document.querySelector('#letrero').style.display = 'none'; __cuarto.ir('tienda'); return 0; })()`); await espera(1500);
  // que los vendedores ya estén en su lugar
  await C(`(() => { for (const [id, o] of __cuarto.mascotas) { if (o.uso?.tipo !== 'mostrador') { o.cuarto = 'tienda'; o.ruta = []; } } return 0; })()`);
  const llego = await t.hasta(async () => { await C(`(() => { for (const [id, o] of __cuarto.mascotas) if (o.cuarto === 'tienda' && !o.uso && !o.ruta.length) o.espera = 0.01; return 0; })()`); return C(`[...__cuarto.mascotas.values()].filter((o) => o.uso?.tipo === 'mostrador').length >= 2`); }, 30000);
  t.ok('los dos vendedores en el mostrador', llego); await espera(800);
  await foto(cw, 'tienda-puesta');
  await C(`(() => { __cuarto.tienda.alTocar({ zona: 'tienda', estante: 'descanso' }); return 0; })()`); await espera(500);
  await foto(cw, 'tienda-plática-estante');
  await C(`(() => { document.querySelector('#charla .opciones button').click(); return 0; })()`); await espera(500);
  await foto(cw, 'tienda-plática-destino');
  t.resumen();
};

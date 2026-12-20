// 4.17.0: el compa con "vendedor" en su nombre atiende el mostrador de la casita; apagable con casa.tiendaAtendida.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu']);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 5000); 0`); await espera(800);
  await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  const refrescar = async () => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); await espera(900); };
  await refrescar();
  const r = await C(`app.cuarto.comprar('mostrador', 'dormitorio')`);
  t.ok('se compra el mostrador', !r.error && !!r.nuevo, r.error);
  await C(`app.cuarto.mover('${r.nuevo}', { x: 0, z: -1.6 })`);
  const id = (await C(`[...__cuarto.mascotas.keys()]`))[0];
  await C(`app.cuarto.compa('${id}', { nombre: 'David (vendedor)' })`); await refrescar();
  await C(`(() => { const o = __cuarto.mascotas.get('${id}'); o.espera = 0.01; o.ruta = []; return 0; })()`);   // que decida ya, sin esperar su paseo
  const alMostrador = () => C(`__cuarto.mascotas.get('${id}')?.uso?.tipo === 'mostrador'`);
  const llego = await t.hasta(async () => { await C(`(() => { const o = __cuarto.mascotas.get('${id}'); if (o && !o.uso && !o.ruta.length && o.espera > 1) o.espera = 0.01; return 0; })()`); return alMostrador(); }, 60000);
  t.ok('el vendedor llega a atender el mostrador', llego, JSON.stringify(await C(`(() => { const o = __cuarto.mascotas.get('${id}'); return o && { kind: o.kind, uso: o.uso?.tipo, espera: o.espera, ruta: o.ruta.length, dormida: o.dormida, agarrada: o.agarrada, cuarto: o.cuarto, pos: [o.pos.x, o.pos.z], noche: __cuarto.estado.noche }; })()`)));
  await t.ajuste('casa.tiendaAtendida', false); await espera(700);
  t.ok('el ajuste llega a la casita al apagarlo', (await C(`__cuarto.estado.ajustesCasa.tiendaAtendida`)) === false);
  await t.ajuste('casa.tiendaAtendida', true);
  t.resumen();
};

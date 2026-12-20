// 4.21.0: la Tienda es un cuarto fijo ya puesto (mostrador y estantes gratis); David/Lizbeth («vendedor» en el nombre) la atienden;
// comprar es platicar y un compa lleva la caja al cuarto. Apagables: casa.tiendaAtendida y casa.comprarHablando.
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
  // la Tienda ya viene puesta: abierta, con mostrador y 8 estantes, sin comprar nada
  t.ok('la Tienda está abierta desde el inicio', await C(`__cuarto.estado.cuartos.tienda.abierto === true`));
  const obj = await C(`JSON.stringify(__cuarto.estado.zonas.objetos.tienda.map((o) => o.tipo))`).then(JSON.parse);
  t.ok('trae el mostrador y 8 estantes rotulados', obj.filter((x) => x === 'mostrador').length === 1 && obj.filter((x) => x === 'estanteTienda').length === 8, obj.join());
  t.ok('el mostrador ya no se compra', !!(await C(`app.cuarto.comprar('mostrador', 'dormitorio')`)).error);
  t.ok('la lista de la tienda no ofrece lo fijo', await C(`!document.querySelector('#tienda').textContent.includes('Mostrador de tienda')`));
  // vendedores: David con «vendedor» en el nombre atiende en el cuarto Tienda
  const id = (await C(`[...__cuarto.mascotas.keys()]`))[0];
  await C(`app.cuarto.compa('${id}', { nombre: 'David (vendedor)' })`); await refrescar();
  await C(`(() => { const o = __cuarto.mascotas.get('${id}'); o.espera = 0.01; o.ruta = []; return 0; })()`);
  const alMostrador = () => C(`(() => { const o = __cuarto.mascotas.get('${id}'); return o?.uso?.tipo === 'mostrador' && o.cuarto === 'tienda'; })()`);
  const llego = await t.hasta(async () => { await C(`(() => { const o = __cuarto.mascotas.get('${id}'); if (o && !o.uso && !o.ruta.length && o.espera > 1) o.espera = 0.01; return 0; })()`); return alMostrador(); }, 60000);
  t.ok('el vendedor llega a atender en la Tienda', llego);
  // comprar platicando: tocar un estante abre la plática; comprar manda la caja y un compa la lleva
  await C(`(() => { __cuarto.tienda.alTocar({ zona: 'tienda', estante: 'descanso' }); return 0; })()`); await espera(400);
  t.ok('tocar un estante abre la plática', await C(`!document.querySelector('#charla').classList.contains('oculto')`));
  const antes = await C(`__cuarto.estado.piezas.length`);
  const r = await C(`app.cuarto.comprar('cama', 'baul')`);
  t.ok('lo comprado queda en el baúl (con cobro)', !r.error && !!r.nuevo);
  await C(`(() => { __cuarto.tienda.llevar('${r.nuevo}', 'dormitorio'); return 0; })()`);
  const llegoCaja = await t.hasta(async () => { await refrescar(); return C(`__cuarto.estado.piezas.some((p) => p.id === '${r.nuevo}' && p.cuarto === 'dormitorio')`); }, 45000, 1500);
  t.ok('la caja llega sola o cargada a su cuarto', llegoCaja);
  // apagables
  await t.ajuste('casa.tiendaAtendida', false); await espera(700);
  t.ok('el ajuste tiendaAtendida llega a la casita', (await C(`__cuarto.estado.ajustesCasa.tiendaAtendida`)) === false);
  await t.ajuste('casa.tiendaAtendida', true);
  await t.ajuste('casa.comprarHablando', false); await espera(700);
  await C(`(() => { document.querySelector('#charla').classList.add('oculto'); __cuarto.tienda.alTocar({ zona: 'tienda', estante: 'cocina' }); return 0; })()`); await espera(300);
  t.ok('con «comprar hablando» apagado no hay plática (abre la lista)', await C(`document.querySelector('#charla').classList.contains('oculto')`));
  await t.ajuste('casa.comprarHablando', true);
  t.resumen();
};

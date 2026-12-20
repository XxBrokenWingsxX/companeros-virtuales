// 4.22: cuarto de la compu. Cuarto fijo con sus objetos puestos, foquito/insignia con la PC enferma, un compa va a la compu,
// pregunta, y al decir que sí se mete a la pantalla y la memoria se libera. (La PC enferma es de mentiritas: CV_COMPU_FALSA.)
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { ventanas, foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo();
  await t.ajuste('rutinas.activo', false);   // de las 22:00 a las 8:00 los compas duermen y nadie va a la compu: la prueba no debe depender de la hora del reloj
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await C(`app.accion('esconder', true); 0`); await espera(1500);   // escondidos del escritorio = están en casa
  const d0 = await C(`app.cuarto.inicio()`);
  t.ok('el cuarto de la compu es fijo, gratis y está abierto', d0.cuartos.cuartocompu?.abierto === true);
  t.ok('trae sus 4 objetos ya puestos', (d0.zonas.objetos.cuartocompu || []).length === 4);
  t.ok('las piezas de la zona no se pueden comprar', (await C(`app.cuarto.comprar('compugrande', 'cuartocompu')`)).error);
  t.ok('sin problemas: foquito apagado', d0.zonas.datos.cuartocompu?.mal === false);
  // la PC se enferma: memoria llena, pila baja, calor
  process.env.CV_COMPU_FALSA = JSON.stringify({ memoria: { pct: 96 }, discos: [], pila: { nivel: .12, cargando: false }, gpu: { temp: 90 }, tempZona: null, encendida: 100 });
  await C(`__cuarto.ir('cuartocompu')`); await espera(1500);
  for (let i = 0; i < 3; i++) { await C(`app.zona('cuartocompu', 'revisar', null)`); }   // la memoria cuenta 3 vueltas seguidas
  const d1 = await C(`app.zona('cuartocompu', 'revisar', null)`);
  t.ok('con la PC enferma salen 3 problemas', d1.n === 3 && d1.mal && d1.pilaBaja && d1.calor, JSON.stringify(d1.problemas?.map((p) => p.id)));
  t.ok('hay compas asignados a objetos distintos', new Set(d1.reparto.map((r) => r.lugar)).size === d1.reparto.length && d1.reparto.length >= 1);
  { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); }
  const compas = await C(`[...__cuarto.mascotas.keys()]`);
  t.ok('hay compas en casa', await t.hasta(() => C(`__cuarto.mascotas.size > 0`), 30000), JSON.stringify((await C(`app.cuarto.inicio()`)).mascotas.map((m) => m.id)));
  // dejamos que la casita se entere y mande a un compa a la compu
  const d2 = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d2, noche: false, aqui: true });
  const llego = await t.hasta(() => C(`[...__cuarto.mascotas.values()].some((o) => o.uso?.id === 'zona-computadora')`), 25000);
  t.ok('un compa llega a la computadora', llego);
  const hayPregunta = await t.hasta(() => C(`document.querySelector('#letrero')?.textContent.includes('memoria')`), 12000);
  t.ok('pregunta antes de arreglar (con botón Sí)', hayPregunta && await C(`!!document.querySelector('#letrero button')`));
  await foto(cw, 'compu-pregunta');
  const antes = await C(`app.zona('cuartocompu', 'arreglar', 'pila')`);
  t.ok('lo que no tiene acción no hace nada', antes.ok === false);
  await C(`[...document.querySelectorAll('#letrero button')].find((b) => /Sí/.test(b.textContent))?.click(); 0`);
  const entro = await t.hasta(() => C(`[...__cuarto.mascotas.values()].some((o) => o.oculta)`), 6000);
  t.ok('al decir que sí, el compa se mete a la pantalla', entro);
  await foto(cw, 'compu-dentro');
  const salio = await t.hasta(() => C(`![...__cuarto.mascotas.values()].some((o) => o.oculta)`), 12000);
  t.ok('y vuelve a salir', salio);
  delete process.env.CV_COMPU_FALSA;
  t.resumen();
};

// 3.1: jardín con huerto, spa, temporadas y visitas (interfaz de la casita).
const { BrowserWindow } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await P(`app.ponerVida('galletas', 3000); 0`); await espera(800);
  await C(`app.cuarto.desbloquear('jardin')`); await C(`app.cuarto.desbloquear('spa')`);
  const e0 = await C(`app.cuarto.inicio()`);
  ok('jardín y spa se desbloquean', e0.cuartos.jardin.abierto && e0.cuartos.spa.abierto);
  ok('un botón por cuarto del catálogo', (await C(`document.querySelectorAll('#plano button').length`)) === Object.keys(require('../cuarto/catalogo.json').cuartos).length);
  // jardín
  await C(`__cuarto.ir('jardin')`); await espera(600);
  const J = {};
  for (const [t, x, z, rot] of [['parcela', -3, 1.6, 0], ['parcela', -1, 1.6, 0], ['parcela', 1, 1.6, 0], ['estanque', 3.3, 1.8, 0], ['arbol', -3.8, -1.8, 0], ['banca', 0.5, -2.7, 0], ['columpio', 3, -1.2, 0], ['espantapajaros', -1.7, 0, 0], ['flores', -0.4, -0.4, 0], ['fuente', 0.3, -1.2, 0], ['casapajaros', 3.5, 3, 0]]) {
    const r = await C(`app.cuarto.comprar('${t}', 'jardin')`); if (r.error) console.log('  error', t, r.error);
    J[t + (J[t] ? '2' : '')] = r.nuevo; if (t === 'parcela') (J.parcelas ||= []).push(r.nuevo);
    await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}, rot: ${rot} })`);
    if (t === 'casapajaros') await C(`app.cuarto.mover('${r.nuevo}', { x: 3.5, y: 3 })`);
  }
  const [p1, p2, p3] = J.parcelas;
  ok('siembra 3 cultivos', !(await C(`app.cuarto.sembrar('${p1}', 'zanahoria')`)).error && !(await C(`app.cuarto.sembrar('${p2}', 'fresa')`)).error && !(await C(`app.cuarto.sembrar('${p3}', 'calabaza')`)).error);
  // se adelantan los relojes: una recién sembrada, una a medias y una lista
  const piezas = (await C(`app.cuarto.inicio()`)).piezas; const now = Date.now();
  const ajusta = (id, ini, fin) => { const p = piezas.find((q) => q.id === id); p.cultivo.inicio = now + ini * 60000; p.cultivo.fin = now + fin * 60000; };
  ajusta(p1, 0, 30); ajusta(p2, -30, 30); ajusta(p3, -200, -20);
  await P(`app.ponerVida('casa.piezas', ${JSON.stringify(piezas)}); 0`); await espera(500);
  await C(`app.cuarto.inicio().then((d) => window.dispatchEvent(new Event('x')))`);
  cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(800);
  const ll = await C(`[...'${p1},${p2},${p3}'.split(',')].map((i) => __cuarto.muebles.get(i).userData.llavePlanta)`);
  ok('las plantas se ven en su etapa', ll[0] === 'zanahoria0' && ll[1] === 'fresa1' && ll[2] === 'calabaza2', ll.join());
  await foto(cw, 'jardin');
  const rc = await C(`app.cuarto.cosechar('${p3}')`); ok('cosecha la calabaza lista (+26)', rc.ganado === 26, JSON.stringify(rc.error || rc.ganado));
  ok('no cosecha la cruda', !!(await C(`app.cuarto.cosechar('${p1}')`)).error);
  ok('riega la zanahoria', !(await C(`app.cuarto.regar('${p1}')`)).error);
  // clic en parcela: abre el menú del huerto
  await C(`__cuarto.elegir('${p3}'); 0`);
  // spa
  await C(`__cuarto.ir('spa')`); await espera(600);
  for (const [t, x, z, rot] of [['tina', -2.6, -1.8, 0], ['ducha', 3.6, -2.4, 0], ['sauna', 3.2, 1.2, 0], ['banquito', 0.2, 0.2, 0], ['velas', 0.2, 0.2, 0], ['toallero', 1.2, 0, 0], ['toallas', 0.2, 0.2, 0], ['piedras', -3.8, 2.4, 0], ['bambu', -4.3, -0.2, 0], ['tapetito', -0.8, 1.8, 0], ['patito', -2.2, -1.8, 0]]) {
    const r = await C(`app.cuarto.comprar('${t}', 'spa')`); if (r.error) console.log('  error', t, r.error);
    await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}, rot: ${rot} })`);
    if (t === 'toallero') await C(`app.cuarto.mover('${r.nuevo}', { x: 1.2, y: 2.4 })`);
    if (t === 'velas' || t === 'toallas') await C(`app.cuarto.mover('${r.nuevo}', { x: 0.2, z: 0.2, y: .5, sobre: '${(await C(`__cuarto.estado.piezas.find((p) => p.tipo === 'banquito').id`))}' })`);
  }
  await espera(900); await foto(cw, 'spa');
  // los compas llegan al spa
  await P(`app.accion('esconder', true); 0`); await espera(1500);
  cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(2500);
  const rb = await C(`app.cuarto.banar()`); ok('baño de burbujas empieza y paga +2', !rb.error && rb.eco.spa, rb.error);
  await espera(14000);
  const enTina = await C(`[...__cuarto.mascotas.values()].filter((o) => o.cuarto === 'spa').length`);
  ok('los compas van al spa', enTina >= 1, enTina);
  await C(`__cuarto.ir('spa')`); await foto(cw, 'spa-bano');
  // temporada
  await C(`document.querySelector('#chips button:last-child').click()`); await espera(300);
  const filas = await C(`[...document.querySelectorAll('#tienda li')].map((l) => l.textContent)`);
  ok('la tienda muestra la temporada', filas.length > 5 && /Ahorita|Sigue/.test(filas[0]), filas[0]);
  await foto(cw, 'tienda-temporada');
  // muebles de temporada (se compran con la fecha real; si no es temporada se pide con el catálogo)
  const t = await C(`__cuarto.estado.temporadas.filter((x) => x.activa).map((x) => x.id)`);
  console.log('temporadas activas:', t.join() || 'ninguna');
  await C(`__cuarto.ir('sala')`).catch(() => {});
  // visitas
  const vl = await C(`app.visitas.lista()`); ok('la lista de visitas responde', Array.isArray(vl), JSON.stringify(vl));
  const vp = await C(`app.visitas.pedir('no-existe')`); ok('visitar a quien no existe da error amable', !!vp.error, vp.error);
  await P(`app.accion('esconder', false); 0`);
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

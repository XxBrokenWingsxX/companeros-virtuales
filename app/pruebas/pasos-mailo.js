// 4.8: Mailo camina, ladra, come y duerme; se elige aparte quién va al escritorio y quién a la casita;
// en el huerto los compas usan azada y trinche, y cosechan solos (con fotos).
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { foto, js, espera, ventanas } = ctx, t = require('./lib')(ctx);
  await t.listo();
  const inicial = await t.P(`app.inicio().then((d) => d.ajustes.mascotas.find((m) => m.kind === 'mailo'))`);
  t.ok('Mailo llega a la lista, apagadito', inicial && inicial.activo === false);
  await t.mascotas(['mailo', 'capi']);
  await t.reloj(12);
  const O = t.O, mailo = `__mascotas.pets.find((p) => p.kind === 'mailo')`;
  const ver = async (estado, nombre, extra = '') => {
    await t.enFila(); await O(`(() => { const p = ${mailo}; p.x = 650; p.setState('${estado}', 999); p.expr = '${estado === 'sleep' ? 'closed' : 'normal'}'; ${extra} return 0; })()`);
    await espera(900); await foto(ventanas().overlay, nombre);
  };
  await ver('espera', 'mailo-quieto');
  await O(`(() => { const p = ${mailo}; p.ocupada = false; p.x = 500; p.setState('walk'); p.targetX = 1000; p.dir = 1; return 0; })()`);
  await espera(900); await foto(ventanas().overlay, 'mailo-camina');
  t.ok('Mailo camina', (await O(`${mailo}.x`)) > 520);
  await ver('comer', 'mailo-come', `p.carga = '🍪';`);
  await ver('sleep', 'mailo-duerme', `p.carga = null;`);
  await O(`(() => { window.__sonidos = []; const s = __mascotas.sonar; __mascotas.sonar = Object.assign((n, p) => { __sonidos.push(n); return s(n, p); }, s); const p = ${mailo}; p.setState('idle', 5); p.ocupada = false; p.poke(); return 0; })()`);
  t.ok('al tocarlo ladra', (await O(`__sonidos.includes('guau')`)));

  // selector: Mailo solo en la casita, Capi solo en el escritorio
  await t.P(`document.querySelector('[data-pestana="mascotas"], [data-tab="mascotas"]')?.click(); 0`);
  await espera(500);
  const marcar = (kind, sel, si) => t.P(`app.inicio().then((d) => { const c = document.querySelector('.tarjeta[data-id="' + d.ajustes.mascotas.find((m) => m.kind === '${kind}').id + '"] ${sel}'); if (c.checked !== ${si}) c.click(); return 0; })`);
  t.ok('sin elegir, la casita sigue al escritorio', await t.P(`[...document.querySelectorAll('.tarjeta .encasa input')].every((c, i) => c.checked === c.closest('.tarjeta').querySelector('input').checked)`));
  await marcar('mailo', '.switch input', false); await espera(700);
  await marcar('mailo', '.encasa input', true); await espera(700);
  await marcar('capi', '.encasa input', false); await espera(700);
  await foto(ventanas().panel, 'selector');
  const aj = await t.P(`app.inicio().then((d) => d.ajustes.mascotas.map((m) => ({ kind: m.kind, activo: m.activo, enCasa: m.enCasa })))`);
  t.ok('se guarda cada lugar por separado', aj.some((m) => m.kind === 'mailo' && !m.activo && m.enCasa === true) && aj.some((m) => m.kind === 'capi' && m.activo && m.enCasa === false), JSON.stringify(aj));
  t.ok('el escritorio sigue mandando `activo`', (await O(`__mascotas.pets.map((p) => p.kind).join()`)) === 'capi');

  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  let d = await C(`app.cuarto.inicio()`);
  t.ok('en la casita solo vive Mailo, aunque sea de día', d.mascotas.map((m) => m.kind).join() === 'mailo' && d.mascotas[0].fija === true);

  // de vuelta los dos a la casa, para trabajar el huerto
  await marcar('capi', '.encasa input', true); await marcar('capi', '.switch input', false); await espera(900);
  await t.P(`app.ponerVida('galletas', 3000); 0`); await espera(800);
  await C(`app.cuarto.desbloquear('jardin')`); await C(`app.cuarto.desbloquear('cocina')`);
  const parcelas = [];
  for (const x of [-1.5, 1.5]) { const r = await C(`app.cuarto.comprar('parcela', 'jardin')`); await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: 1.2 })`); parcelas.push(r.nuevo); }
  // de día aunque la prueba corra de noche
  const refrescar = async () => { d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false }); await espera(900); };
  await C(`__cuarto.ir('jardin')`); await refrescar();
  t.ok('Capi y Mailo en casa', (await C(`__cuarto.mascotas.size`)) === 2);
  const trabajando = () => C(`[...__cuarto.mascotas.values()].filter((o) => o.herr).map((o) => o.kind + ':' + o.herr.name)`);
  const llegar = () => t.hasta(() => C(`[...__cuarto.mascotas.values()].some((o) => o.herr && o.uso)`), 20000);
  const enJardin = () => C(`(() => { for (const o of __cuarto.mascotas.values()) if (o.cuarto !== 'jardin') { o.cuarto = 'jardin'; o.pos.set(0, 0, 2.6); o.g.position.copy(o.pos); } return 0; })()`);
  const cerca = async (nombre) => { await C(`(() => { const c = __cuarto.camara; __cuarto.elegir(null); c.position.set(1, 3.2, 6.8); c.lookAt(0, .5, 1.4); c.updateMatrixWorld(); return 0; })()`); await C(`__cuarto.elegir(null); 0`); await espera(600); await foto(cw, nombre); };
  const libres = () => t.hasta(async () => !(await trabajando()).length, 40000);
  await enJardin();
  const sembrar = await C(`app.cuarto.sembrar('${parcelas[0]}', 'zanahoria')`); await refrescar();
  t.ok('al sembrar va uno con la azada', !sembrar.error && (await trabajando()).some((x) => x.endsWith('acc-azada')), (await trabajando()).join());
  await llegar(); await cerca('azada');
  await C(`app.cuarto.sembrar('${parcelas[1]}', 'fresa')`); await enJardin();
  const piezas = (await C(`app.cuarto.inicio()`)).piezas;
  piezas.find((p) => p.id === parcelas[0]).cultivo.fin = Date.now() - 1000;
  await t.P(`app.ponerVida('casa.piezas', ${JSON.stringify(piezas)}); 0`); await espera(500); await refrescar();
  await libres(); await enJardin();
  await C(`app.cuarto.cosechar('${parcelas[0]}')`); await refrescar();
  t.ok('al cosechar va uno con el trinche', (await trabajando()).some((x) => x.endsWith('acc-trinche')), (await trabajando()).join());
  await llegar(); await cerca('trinche');
  // apagado: van, pero sin herramienta
  await libres(); await t.ajuste('casa.herramientas', false); await espera(900);
  await C(`app.cuarto.sembrar('${parcelas[0]}', 'calabaza')`); await refrescar();
  t.ok('con las herramientas apagadas no sacan ninguna nueva', !(await trabajando()).length);
  await t.ajuste('casa.herramientas', true);

  // solos: una cosecha que lleva horas lista la recogen en la vuelta del reloj (cada 20 s)
  const p2 = (await C(`app.cuarto.inicio()`)).piezas;
  p2.find((p) => p.id === parcelas[1]).cultivo.fin = Date.now() - 2 * 3600000;
  await t.P(`app.ponerVida('casa.piezas', ${JSON.stringify(p2)}); 0`);
  t.ok('cosechan solos', await t.hasta(async () => (await C(`app.cuarto.inicio()`)).eco.auto.n === 6, 30000, 1000));
  await espera(1500); await foto(cw, 'solos');
  t.resumen();
};

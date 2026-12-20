// 3.10: una sola puerta por cuarto (menú "Desplazarte a…", se arrastra) y cosas en la pared lateral.
const { BrowserWindow } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { panel } = ventanas(); const P = (c) => js(panel, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('casa.sinEncimar', false); 0`);   // aquí se prueban las paredes sin el seguro de ventanas
  await P(`app.poner('rutinas.activo', false); 0`);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  ok('se abre la casita', !!cw);
  await espera(2500);
  const C = (c) => js(cw, c);
  const raton = async (tipo, p, extra = {}) => cw.webContents.sendInputEvent({ type: tipo, x: p.x, y: p.y, button: 'left', clickCount: 1, ...extra });
  const pos = (x, y, z) => C(`__cuarto.pantallaDe(${x}, ${y}, ${z})`);
  const arrastrar = async (p, q) => { await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseMove', { x: (p.x + q.x) >> 1, y: (p.y + q.y) >> 1 }); await raton('mouseMove', q); await raton('mouseUp', q); await espera(700); };
  await P(`app.ponerVida('galletas', 900); 0`); await espera(800);
  for (const c of ['sala', 'cocina', 'juegos', 'jardin', 'spa']) await C(`app.cuarto.desbloquear('${c}')`);
  await espera(600);

  // una sola puerta
  const puertas = await C(`(() => { let n = 0; __cuarto.scene.traverse((o) => { if (o.isGroup && o.userData.puerta === true) n++; }); return n; })()`);
  ok('hay una sola puerta en el cuarto', puertas === 1, puertas);
  const e0 = await C(`__cuarto.estado`);
  ok('cada cuarto guarda su puerta', Object.values(e0.cuartos).every((q) => q.puerta && q.puerta.lado === 'fondo'), JSON.stringify(e0.cuartos.dormitorio.puerta));

  // clic en la puerta -> menú
  const pu = e0.cuartos.dormitorio.puerta;
  let p = await pos(pu.x, 1.3, -3.5);
  await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseUp', p); await espera(500);
  ok('un clic en la puerta abre "Desplazarte a…"', await C(`!document.querySelector('#menu-puerta').classList.contains('oculto') && document.querySelector('#menu-puerta h2').textContent.includes('Desplazarte')`));
  const lugares = await C(`[...document.querySelectorAll('#menu-puerta .lugar')].map((b) => b.dataset.cuarto)`);
  ok('lista todos los otros cuartos', lugares.length === Object.keys(require('../cuarto/catalogo.json').cuartos).length - 1 && !lugares.includes('dormitorio'), lugares.join());
  await foto(cw, 'puerta-menu');
  await C(`document.querySelector('#menu-puerta .lugar[data-cuarto=cocina]').click()`); await espera(700);
  ok('elegir un lugar te lleva ahí y cierra el menú', (await C(`__cuarto.actual`)) === 'cocina' && await C(`document.querySelector('#menu-puerta').classList.contains('oculto')`));
  await C(`__cuarto.abrirPuerta()`); await C(`document.querySelector('#menu-puerta .cerrar').click()`);
  ok('la ✕ cierra el menú', await C(`document.querySelector('#menu-puerta').classList.contains('oculto')`));
  await C(`__cuarto.ir('dormitorio')`); await espera(600);

  // arrastrar la puerta por la pared del fondo
  await arrastrar(await pos(pu.x, 1.3, -3.5), await pos(-2.2, 1.3, -3.5));
  let e1 = await C(`app.cuarto.inicio()`);
  ok('arrastrar la puerta la acomoda en la pared del fondo', e1.cuartos.dormitorio.puerta.lado === 'fondo' && Math.abs(e1.cuartos.dormitorio.puerta.x - -2.2) < .35, JSON.stringify(e1.cuartos.dormitorio.puerta));
  ok('y arrastrar no abre el menú', await C(`document.querySelector('#menu-puerta').classList.contains('oculto')`));
  // ... y a la pared lateral
  await arrastrar(await pos(e1.cuartos.dormitorio.puerta.x, 1.3, -3.5), await pos(-5, 1.3, 1));
  e1 = await C(`app.cuarto.inicio()`);
  ok('la puerta también se pasa a la pared lateral', e1.cuartos.dormitorio.puerta.lado === 'izq' && Math.abs(e1.cuartos.dormitorio.puerta.z - 1) < .6, JSON.stringify(e1.cuartos.dormitorio.puerta));
  ok('se ve girada hacia el cuarto', await C(`Math.abs(__cuarto.puertaG.rotation.y - Math.PI / 2) < .01 && Math.abs(__cuarto.puertaG.position.x - -5) < .01`));
  await foto(cw, 'puerta-lateral');
  p = await pos(-5, 1.3, e1.cuartos.dormitorio.puerta.z); await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseUp', p); await espera(400);
  ok('desde la pared lateral también abre el menú', await C(`!document.querySelector('#menu-puerta').classList.contains('oculto')`));
  await C(`document.querySelector('#menu-puerta .cerrar').click()`);
  await C(`__cuarto.ir('sala')`); await espera(500);
  ok('al cambiar de cuarto la puerta usa la de ese cuarto', await C(`Math.abs(__cuarto.puertaG.rotation.y) < .01 && __cuarto.puertaG.position.z === -3.5`));
  await C(`__cuarto.ir('dormitorio')`); await espera(500);

  // cosas en la pared lateral
  await C(`document.querySelector('#letrero').style.pointerEvents = 'none'; document.querySelector('#cuartos').style.pointerEvents = 'none'; 0`);   // los botones de cuartos (cada zona suma uno) también tapan la pared en una ventana chica   // el letrero tapa parte de la pared en una ventana chica
  const cu = (await C(`app.cuarto.comprar('cuadro', 'dormitorio')`)).nuevo, re = (await C(`app.cuarto.comprar('repisa', 'dormitorio')`)).nuevo;
  await C(`app.cuarto.mover('${cu}', { x: -1, y: 2.9 })`); await C(`app.cuarto.mover('${re}', { x: 2.5, y: 2.4 })`); await espera(500);
  await arrastrar(await pos(-1, 2.9, -3.4), await pos(-5, 2.9, 1.7));
  let pc = await C(`__cuarto.estado.piezas.find((x) => x.id === '${cu}')`);
  ok('arrastrar un cuadro a la pared lateral lo deja ahí', pc.lado === 'izq' && Math.abs(pc.z - 1.7) < .6 && pc.x === 0, JSON.stringify(pc));
  ok('el cuadro de la lateral mira hacia el cuarto', await C(`(() => { const g = __cuarto.muebles.get('${cu}'); return Math.abs(g.rotation.y - Math.PI / 2) < .01 && g.position.x > -5 && g.position.x < -4.8; })()`));
  await C(`app.cuarto.mover('${re}', { lado: 'izq', z: -1.6, y: 2.2 })`); await espera(500);
  ok('la repisa también va en la lateral', (await C(`__cuarto.estado.piezas.find((x) => x.id === '${re}')`)).lado === 'izq');
  await C(`__cuarto.elegir('${cu}')`); await espera(300);
  await foto(cw, 'pared-lateral');
  await arrastrar(await pos(-5, 2.9, 1.7), await pos(1.5, 2.9, -3.4));
  pc = await C(`__cuarto.estado.piezas.find((x) => x.id === '${cu}')`);
  ok('y se puede regresar a la pared del fondo', pc.lado === 'fondo' && pc.z === 0 && Math.abs(pc.x - 1.5) < .7, JSON.stringify(pc));

  // el jardín con la puerta de lado: la cerca deja hueco
  await C(`app.cuarto.puerta('jardin', { lado: 'izq', z: 0 })`); await C(`__cuarto.ir('jardin')`); await espera(1200);
  ok('el jardín tiene su puerta lateral', (await C(`__cuarto.puertaDe('jardin')`)).lado === 'izq');
  await foto(cw, 'jardin-puerta');
  // los compas cruzan por la puerta
  await P(`app.accion('esconder', true); 0`); await espera(1500);
  cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(2500);
  await C(`[...__cuarto.mascotas.values()].forEach((o) => { o.espera = .05; })`);
  const vistos = new Set();
  for (let i = 0; i < 50; i++) { await espera(500); (await C(`[...__cuarto.mascotas.values()].map((o) => o.cuarto)`)).forEach((c) => vistos.add(c)); }
  ok('los compas se pasean entre cuartos por la puerta única', vistos.size >= 2, [...vistos].join());
  await P(`app.accion('esconder', false); 0`);
  cw.close(); await espera(500);
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

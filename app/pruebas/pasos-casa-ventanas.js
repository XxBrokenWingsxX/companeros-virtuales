// 4.3: ventanas editables (agregar, quitar, ancho, cortinas, deshacer, arrastrar) y la repisa y la toalla del spa como piezas.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const t = require('./lib')(ctx), { js, espera, foto, ok } = t;
  await t.listo();
  await t.P(`app.poner('rutinas.activo', false); 0`);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  const raton = async (tipo, p) => cw.webContents.sendInputEvent({ type: tipo, x: p.x, y: p.y, button: 'left', clickCount: 1 });
  const pos = (x, y, z) => C(`__cuarto.pantallaDe(${x}, ${y}, ${z})`);
  const lista = () => C(`app.cuarto.inicio().then((d) => d.cuartos.dormitorio.ventanas)`);
  const dibujadas = () => C(`__cuarto.ventanasG.length`);
  const clic = async (p) => { await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseUp', p); await espera(500); };
  const accion = async (a) => { await C(`document.querySelector('#menu-puerta [data-accion=${a}]').click()`); await espera(500); };
  await t.P(`app.ponerVida('galletas', 900); 0`); await espera(800);
  await C(`app.cuarto.desbloquear('spa')`); await espera(500);
  await C(`document.querySelector('#letrero').style.pointerEvents = 'none'; 0`);
  ok('empieza con su ventana de siempre', (await dibujadas()) === 1);

  await clic(await pos(-4.98, 2.4, -0.6));
  ok('el clic en la ventana abre su menú con las acciones', await C(`!!document.querySelector('#menu-puerta [data-accion=quitar]') && !!document.querySelector('#sel-cortina')`));
  await accion('agregar');
  ok('«Otra igual» pone una segunda ventana', (await dibujadas()) === 2 && (await lista())[1].lado === 'fondo', JSON.stringify(await lista()));
  await C(`(() => { const s = document.querySelector('#sel-cortina'); s.value = 'menta'; s.onchange(); })()`); await espera(500);
  await accion('angosta');
  let v = await lista();
  ok('cambia cortinas y ancho de la nueva', v[1].cortina === 'menta' && v[1].w === 0.9 && v[0].cortina === 'rosa', JSON.stringify(v));
  ok('y se ve angosta', await C(`Math.abs(__cuarto.ventanasG[1].scale.x - 0.9) < .001`));
  await foto(cw, 'ventanas-menu');
  await C(`document.querySelector('#menu-puerta .cerrar').click()`);

  // arrastrar la segunda; encima de la puerta se rechaza y regresa
  const arrastrar = async (p, q) => { await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseMove', { x: (p.x + q.x) >> 1, y: (p.y + q.y) >> 1 }); await raton('mouseMove', q); await raton('mouseUp', q); await espera(700); };
  await arrastrar(await pos(v[1].a, 2.4, -3.48), await pos(-1, 2.4, -3.48));
  v = await lista();
  ok('se arrastra la segunda ventana', Math.abs(v[1].a - -1) < .4 && v[0].a === -0.6, JSON.stringify(v));
  const antes = v[1].a;
  await arrastrar(await pos(v[1].a, 2.4, -3.48), await pos(3.3, 2.4, -3.48));
  ok('encima de la puerta no se deja y regresa', (await lista())[1].a === antes && await C(`Math.abs(__cuarto.ventanasG[1].position.x - ${antes}) < .01`));
  await C(`document.querySelector('#letrero').classList.add('oculto'); 0`);
  await foto(cw, 'ventanas-dos');

  await clic(await pos(v[1].a, 2.4, -3.48));
  await accion('quitar');
  ok('quitar deja una', (await dibujadas()) === 1);
  await C(`[...document.querySelectorAll('#p-estilo button')].find((b) => b.textContent.includes('Deshacer')).click()`); await espera(600);
  ok('deshacer la regresa', (await dibujadas()) === 2);

  await t.ajuste('casa.ventanasEditables', false); await espera(800);
  ok('apagado: una sola, como antes', (await dibujadas()) === 1);
  await t.ajuste('casa.ventanasEditables', true); await espera(800);
  ok('prendido otra vez: no se perdió nada', (await dibujadas()) === 2);

  await C(`__cuarto.ir('spa')`); await espera(900);
  const spa = () => C(`app.cuarto.inicio().then((d) => d.piezas.filter((p) => p.spaFijo).map((p) => p.id))`);
  ok('el spa muestra la repisa y la toalla como piezas', (await spa()).length === 2 && await C(`__cuarto.muebles.has('spa-orquidea') && __cuarto.muebles.has('spa-toalla')`));
  ok('el spa tiene su ventana movible (4.10)', (await dibujadas()) >= 1);
  await C(`document.querySelector('#letrero').classList.add('oculto'); 0`);
  await foto(cw, 'spa-antes');
  await C(`app.cuarto.mover('spa-orquidea', { x: 0.5, y: 2.6 })`); await C(`app.cuarto.comprar('toallagancho', 'spa')`); await espera(700);
  await foto(cw, 'spa-movido');
  await t.ajuste('casa.objetosSpa', false); await espera(800);
  ok('apagado casa.objetosSpa se ocultan (lo comprado se queda)', (await spa()).length === 0 && await C(`!__cuarto.muebles.has('spa-toalla') && __cuarto.estado.piezas.some((p) => p.tipo === 'toallagancho')`));
  await t.ajuste('casa.objetosSpa', true);
  cw.close(); await espera(400);
  t.resumen();
};

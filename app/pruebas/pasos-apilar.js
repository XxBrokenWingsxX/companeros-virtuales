// 3.11: cosas encima de otras (cojín y lámpara en la cama) y ventanas con varios diseños que se cambian y se arrastran.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx; const t = require('./lib')(ctx);
  await t.listo();
  await t.P(`app.poner('rutinas.activo', false); 0`);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw);
  await espera(2500);
  const C = (c) => js(cw, c);
  const raton = async (tipo, p) => cw.webContents.sendInputEvent({ type: tipo, x: p.x, y: p.y, button: 'left', clickCount: 1 });
  const pos = (x, y, z) => C(`__cuarto.pantallaDe(${x}, ${y}, ${z})`);
  const arrastrar = async (p, q) => { await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseMove', { x: (p.x + q.x) >> 1, y: (p.y + q.y) >> 1 }); await raton('mouseMove', q); await raton('mouseUp', q); await espera(700); };
  await C(`document.querySelector('#letrero').style.pointerEvents = 'none'; 0`);
  await t.P(`app.ponerVida('galletas', 900); 0`); await espera(800);

  // ----- apilar -----
  const mk = async (tipo) => (await C(`app.cuarto.comprar('${tipo}', 'dormitorio')`)).nuevo;
  const cama = await mk('cama'), coj = await mk('cojin'), lam = await mk('lampara');
  await C(`app.cuarto.mover('${cama}', { x: -1.6, z: -1.0 })`); await C(`app.cuarto.mover('${coj}', { x: 2.5, z: 1.5 })`); await C(`app.cuarto.mover('${lam}', { x: 2.5, z: -1.5 })`);
  await espera(800);
  const pz = (i) => C(`__cuarto.estado.piezas.find((p) => p.id === '${i}')`);
  await arrastrar(await pos(2.5, 0.3, 1.5), await pos(-1.6, 0, -1.0));
  let c1 = await pz(coj);
  t.ok('arrastrar el cojín a la cama lo deja encima', c1.sobre === cama && Math.abs(c1.y - 0.92) < 0.02, JSON.stringify(c1));
  await arrastrar(await pos(2.5, 0.5, -1.5), await pos(-1.2, 0, -1.0));
  t.ok('la lámpara también', (await pz(lam)).sobre === cama);
  await C(`app.cuarto.mover('${cama}', { x: 0.4, z: 0.2 })`); await espera(600);
  const c2 = await pz(coj);
  t.ok('al mover la cama el cojín va con ella', Math.abs(c2.x - 0.4) < 0.7 && c2.sobre === cama, JSON.stringify(c2));
  await t.ajuste('casa.apilarLibre', false); await espera(600);
  const coj2 = await mk('cojin'); await C(`app.cuarto.mover('${coj2}', { x: 3, z: 2 })`); await espera(500);
  await arrastrar(await pos(3, 0.3, 2), await pos(0.4, 0, 0.2));
  t.ok('apagado el ajuste, el cojín nuevo no se sube a la cama', (await pz(coj2)).sobre === null);
  await t.ajuste('casa.apilarLibre', true); await espera(500);

  // ----- ventanas -----
  const n = () => C(`(() => { let n = 0; __cuarto.scene.traverse((o) => { if (o.isGroup && o.userData.ventana === true) n++; }); return n; })()`);
  t.ok('hay una sola ventana en el dormitorio', (await n()) === 1);
  const v0 = (await C(`__cuarto.estado`)).cuartos.dormitorio.ventana;
  t.ok('empieza clásica en la pared lateral', v0.estilo === 'clasica' && v0.lado === 'izq', JSON.stringify(v0));
  await C(`document.querySelector('#herramientas').classList.add('oculto'); 0`);
  let p = await pos(-4.98, 2.4, -0.6);
  await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseUp', p); await espera(500);
  t.ok('un clic en la ventana abre "Cambiar ventana"', await C(`!document.querySelector('#menu-puerta').classList.contains('oculto') && document.querySelector('#menu-puerta h2').textContent.includes('ventana')`));
  const ids = await C(`[...document.querySelectorAll('#menu-puerta .lugar')].map((b) => b.dataset.ventana)`);
  t.ok('ofrece los 6 diseños', ids.length === 6, ids.join());
  for (const id of ids) {
    await C(`(async () => { document.querySelector('#menu-puerta .lugar[data-ventana=${id}]')?.click(); })()`); await espera(500);
    const e = (await C(`__cuarto.estado`)).cuartos.dormitorio.ventana;
    t.ok(`diseño ${id} se guarda y se dibuja`, e.estilo === id && (await n()) === 1 && await C(`document.querySelector('#menu-puerta').classList.contains('oculto')`), JSON.stringify(e));
    if (id !== ids[ids.length - 1]) { p = await pos(-4.98, 2.4, e.a); await raton('mouseMove', p); await raton('mouseDown', p); await raton('mouseUp', p); await espera(400); }
  }
  await C(`app.cuarto.ventana('dormitorio', { estilo: 'arco', lado: 'izq', a: -0.6 })`); await espera(600);
  p = await pos(-4.98, 2.4, -0.6); const q = await pos(0.5, 2.4, -3.48);
  await arrastrar(p, q);
  const v1 = (await C(`__cuarto.estado`)).cuartos.dormitorio.ventana;
  t.ok('arrastrar la ventana a la pared del fondo la cambia de pared', v1.lado === 'fondo' && Math.abs(v1.a - 0.5) < 1.2 && v1.estilo === 'arco', JSON.stringify(v1));
  await C(`app.cuarto.desbloquear('spa')`); await espera(500);
  await C(`__cuarto.ir('spa')`); await espera(800);
  t.ok('el spa (ojo de buey) no lleva ventana extra', (await n()) === 0);
  await C(`__cuarto.ir('dormitorio')`); await espera(800);
  await t.ajuste('casa.ventanasNuevas', false); await espera(800);
  t.ok('con el ajuste apagado no hay ventana movible', (await n()) === 0);
  await t.ajuste('casa.ventanasNuevas', true); await espera(800);
  t.ok('al prenderlo regresa', (await n()) === 1);
  t.resumen();
};

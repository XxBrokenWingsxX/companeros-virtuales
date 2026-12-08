// Cámara de escritorio de la casita (mover, girar, acercar, restablecer) e iluminación a mano (día/noche, cada lámpara, focos de pared).
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const t = require('./lib')(ctx), { js, espera, foto, ok } = t;
  await t.listo();
  await t.P(`app.poner('rutinas.activo', false); 0`);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  const raton = (type, p, button = 'left') => cw.webContents.sendInputEvent({ type, x: p.x, y: p.y, button, clickCount: 1 });
  const pos = (x, y, z) => C(`__cuarto.pantallaDe(${x}, ${y}, ${z})`);
  const clic = async (p) => { raton('mouseMove', p); raton('mouseDown', p); raton('mouseUp', p); await espera(500); };
  const arrastrar = async (p, dx, dy, button = 'left') => { raton('mouseMove', p, button); raton('mouseDown', p, button); for (let i = 1; i <= 4; i++) raton('mouseMove', { x: p.x + dx * i / 4 | 0, y: p.y + dy * i / 4 | 0 }, button); raton('mouseUp', { x: p.x + dx, y: p.y + dy }, button); await espera(600); };
  const cam = () => C(`__cuarto.camara.position.toArray().map((n) => +n.toFixed(2))`);
  const lejos = (p) => Math.hypot(p[0] + 0.3, p[1] - 1, p[2] + 0.6);
  const igual = (a, b) => a.every((n, i) => Math.abs(n - b[i]) < 0.02);
  const boton = async (c) => { await C(`document.querySelector('#camara [data-cam=${c}]').click()`); await espera(300); };
  const inicio = () => C(`app.cuarto.inicio()`);

  await t.P(`app.ponerVida('galletas', 900); 0`); await espera(800);
  const id = {};
  for (const k of ['lampara', 'aplique', 'foco', 'farolito']) id[k] = (await C(`app.cuarto.comprar('${k}', 'dormitorio')`)).nuevo;
  await C(`app.cuarto.mover('${id.lampara}', { x: -3, z: -1 })`); await C(`app.cuarto.mover('${id.aplique}', { x: -1.5, y: 2.5 })`);
  await C(`app.cuarto.mover('${id.foco}', { x: 1.2, y: 3 })`); await C(`app.cuarto.mover('${id.farolito}', { x: 1, z: -2 })`); await espera(800);
  await C(`document.querySelector('#letrero').style.display = 'none'; 0`);

  // ---------- cámara ----------
  const c0 = await cam(), vacio = await pos(2.5, 0, 2);
  ok('se ven los botones de cámara', await C(`!document.querySelector('#camara').classList.contains('oculto')`));
  await arrastrar(vacio, 120, 40);
  const c1 = await cam();
  ok('arrastrar el fondo mueve la vista sin acercarla', !igual(c0, c1) && Math.abs((c1[1]) - c0[1]) < 0.02, JSON.stringify([c0, c1]));
  await boton('reset');
  ok('⌂ restablece la vista', igual(await cam(), c0));
  await arrastrar(vacio, -90, 0, 'right');
  const c2 = await cam();
  ok('botón derecho gira (misma distancia)', !igual(c0, c2) && Math.abs(lejos(c2) - lejos(c0)) < 0.05, JSON.stringify(c2));
  cw.webContents.sendInputEvent({ type: 'mouseWheel', x: vacio.x, y: vacio.y, deltaX: 0, deltaY: 240, canScroll: true }); await espera(600);
  const c3 = await cam();
  ok('la rueda acerca', lejos(c3) < lejos(c2) - 0.5, `${lejos(c2)} → ${lejos(c3)}`);
  await foto(cw, 'camara-girada-zoom');
  await boton('menos'); ok('− aleja', lejos(await cam()) > lejos(c3) + 0.5);
  await boton('reset'); await boton('izq'); ok('↺ gira', !igual(await cam(), c0)); await boton('reset');

  // los muebles se siguen arrastrando (con la vista girada) y la cámara no se mueve
  await boton('der');
  const c4 = await cam();
  const p0 = await pos(-3, 1, -1), p1 = await pos(-1.5, 1, 0.5);
  await arrastrar(p0, p1.x - p0.x, p1.y - p0.y);
  const lamp = (await inicio()).piezas.find((p) => p.id === id.lampara);
  ok('arrastrar un mueble lo mueve y no mueve la cámara', Math.hypot(lamp.x + 3, lamp.z + 1) > 0.15 && igual(await cam(), c4), JSON.stringify([lamp.x, lamp.z]));
  await C(`__cuarto.elegir(null)`); await boton('reset');

  await t.ajuste('casa.camaraLibre', false); await espera(800);
  await arrastrar(vacio, 120, 40);
  ok('apagado casa.camaraLibre: cámara fija y sin botones', igual(await cam(), c0) && await C(`document.querySelector('#camara').classList.contains('oculto')`));
  await t.ajuste('casa.camaraLibre', true); await espera(800);

  // ---------- luces ----------
  const sol = () => C(`__cuarto.scene.children.find((o) => o.isDirectionalLight).intensity`);
  const elegirLuz = async (m) => { await C(`(() => { const s = document.querySelector('#sel-luz'); s.value = '${m}'; s.onchange(); })()`); await espera(800); };
  const encendidas = () => C(`__cuarto.lucesEncendidas`);
  const brillo = (k) => C(`(() => { let n = false; __cuarto.muebles.get('${id[k]}').traverse((o) => { if (o.isPointLight && o.visible) n = true; }); return n; })()`);
  const noche0 = (await inicio()).noche;
  ok('arranca en Automático', (await inicio()).luz === 'auto' && await C(`document.querySelector('#sel-luz').value === 'auto'`));
  await elegirLuz('noche');
  ok('Noche: sol tenue y 3 luces reales, sin cambiar el reloj de los compas', (await sol()) === 0.35 && (await encendidas()) === 3 && (await inicio()).noche === noche0, `${await sol()} ${await encendidas()}`);
  ok('el aplique y el foco de pared alumbran', (await brillo('aplique')) && (await brillo('foco')) && !(await brillo('farolito')));
  await foto(cw, 'luz-noche');
  await C(`__cuarto.elegir('${id.foco}')`);
  ok('al elegir un foco sale su interruptor', await C(`document.querySelector('#btn-luz').textContent.includes('Apagar')`));
  await C(`document.querySelector('#btn-luz').click()`); await espera(800);
  ok('se apaga solo ese y le cede su luz al farolito', !(await brillo('foco')) && (await brillo('farolito')) && (await brillo('aplique')) && (await C(`__cuarto.luces`)) === 3);
  ok('queda guardado y sigue elegido', (await inicio()).piezas.find((p) => p.id === id.foco).apagada === true && await C(`__cuarto.seleccion?.userData.id === '${id.foco}' && document.querySelector('#btn-luz').textContent.includes('Encender')`));
  await C(`__cuarto.elegir(null)`);
  await foto(cw, 'luz-foco-apagado');
  await elegirLuz('dia');
  ok('Día: sol fuerte y lámparas apagadas', (await sol()) === 1.8 && (await encendidas()) === 0);
  await foto(cw, 'luz-dia');
  await elegirLuz('noche');
  await t.ajuste('casa.lucesManuales', false); await espera(800);
  ok('apagado casa.lucesManuales: sigue el reloj, sin selector, nada se pierde', (await sol()) === (noche0 ? 0.35 : 1.8) && await C(`!document.querySelector('#sel-luz')`) && (await inicio()).piezas.find((p) => p.id === id.foco).apagada === true);
  await t.ajuste('casa.lucesManuales', true); await espera(800);
  await C(`__cuarto.elegir('${id.foco}')`); await C(`document.querySelector('#btn-luz').click()`); await espera(800);
  ok('se vuelve a encender', !('apagada' in (await inicio()).piezas.find((p) => p.id === id.foco)));
  cw.close(); await espera(400);
  t.resumen();
};

// 4.6: recámara nueva, clóset que se abre y viste, menú de cada compa y colores de la cama (con fotos).
const { BrowserWindow } = require('electron');
const { ACCESORIOS, CUERPO, PIES } = require('../src/ajustes');
module.exports = async (ctx) => {
  const { foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'flan']);
  await t.ajuste('casa.usanMuebles', false);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 5000); 0`); await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  // de día aunque la prueba corra de noche
  const refrescar = async (noche = false) => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche, aqui: true }); await espera(1200); };
  const poner = async (tipo, x, z, extra = {}) => {
    const r = await C(`app.cuarto.comprar('${tipo}', 'dormitorio')`); if (r.error) console.log('  error', tipo, r.error);
    await C(`app.cuarto.mover('${r.nuevo}', ${JSON.stringify({ x, z, ...extra })})`); return r.nuevo;
  };
  const closet = await poner('closet', -2.4, -2.9);
  const cajonera = await poner('cajonera', -0.4, -2.9);
  await poner('buro', 1.1, -2.9);
  await poner('perchero', -4.2, -1.9);
  const grande = await poner('camagrande', 1.6, 0.6);
  const chica = await poner('cama', -2.9, 1.4);
  await C(`app.cuarto.mover('${grande}', { sabana: 'lila', almohada: 'sol' })`);
  await refrescar(); await foto(cw, 'recamara'); await espera(500); await foto(cw, 'recamara');
  const color = (id) => C(`(() => { const s = new Set(); __cuarto.muebles.get('${id}').traverse((o) => { if (o.isMesh) s.add(o.material.color.getHexString()); }); return [...s].join(); })()`);
  t.ok('la cama grande se ve con sus colores', (await color(grande)).includes('c3a6ff') && (await color(grande)).includes('ffd97a'), await color(grande));
  await t.ajuste('casa.coloresCama', false); await refrescar();
  t.ok('apagado: la cama vuelve a como venía', !(await color(grande)).includes('c3a6ff'));
  await t.ajuste('casa.coloresCama', true); await refrescar();

  // clic de verdad sobre un punto de la escena
  const raton = async (puntos) => {
    const px = await C(`${JSON.stringify(puntos)}.map(([x, y, z]) => __cuarto.pantallaDe(x, y, z))`);
    await C(`(() => { const l = document.querySelector('#lienzo'), px = ${JSON.stringify(px)}; l.setPointerCapture = () => {};
      const ev = (tipo, p) => l.dispatchEvent(new PointerEvent(tipo, { clientX: p.x, clientY: p.y, button: 0, pointerId: 1, bubbles: true }));
      ev('pointerdown', px[0]); for (const p of px.slice(1)) ev('pointermove', p); ev('pointerup', px.at(-1)); })()`);
    await espera(900);
  };
  const titulo = () => C(`document.querySelector('#menu-puerta:not(.oculto) h2')?.textContent || ''`);
  const cerrar = async () => { await C(`document.querySelector('#menu-puerta .cerrar')?.click()`); await espera(900); };
  const apertura = () => C(`Math.max(...__cuarto.muebles.get('${closet}').children.map((o) => Math.abs(o.rotation.y)))`);

  await raton([[-2.4, 1.6, -2.45]]);
  t.ok('un clic en el clóset lo abre', /Clóset/.test(await titulo()), await titulo());
  t.ok('las puertas se abren', await t.hasta(async () => (await apertura()) > 1.5), await apertura());
  const prendas = await C(`['accesorio', 'cuerpo', 'pies'].map((h) => [...document.querySelectorAll('#menu-puerta [data-hueco="' + h + '"]')].map((b) => b.dataset.ropa))`);
  t.ok('muestra toda la ropa elegible, por parte del cuerpo', JSON.stringify(prendas) === JSON.stringify([ACCESORIOS, CUERPO, PIES]), JSON.stringify(prendas));
  t.ok('los premios sin nivel salen con candado', await C(`document.querySelector('#menu-puerta [data-premio="aureola"]').disabled`));
  const ids = await C(`[...document.querySelectorAll('#menu-puerta [data-compa]')].map((b) => b.dataset.compa)`);
  const puesto = (id) => C(`(() => { const o = __cuarto.mascotas.get('${id}'), n = []; o?.g.traverse((x) => { if (x.name.startsWith('acc-')) n.push(x.name.slice(4)); }); return n.join(); })()`);
  const ajustes = (id) => t.P(`app.inicio().then((d) => JSON.stringify(d.ajustes.mascotas.find((m) => m.id === '${id}')))`).then(JSON.parse);
  await C(`document.querySelector('#menu-puerta [data-ropa="bata"]').click()`); await espera(2000);
  t.ok('vestir desde el clóset se guarda en sus ajustes', (await ajustes(ids[0])).cuerpo === 'bata');
  t.ok('y el compa se ve vestido en la casita', (await puesto(ids[0])) === 'bata', await puesto(ids[0]));
  await foto(cw, 'closet-abierto'); await espera(400); await foto(cw, 'closet-abierto');
  await cerrar();
  t.ok('al cerrar el menú se cierran las puertas', await t.hasta(async () => (await apertura()) < 0.1), await apertura());

  // arrastrar un compa y soltarlo sobre el clóset
  const colocar = (id, x, z) => C(`(() => { const o = __cuarto.mascotas.get('${id}'); o.cuarto = 'dormitorio'; o.ruta = []; o.espera = 60; o.moviendo = false; o.pos.set(${x}, 0, ${z}); o.g.position.copy(o.pos); o.g.visible = true; __cuarto.camara.updateMatrixWorld(); })()`);
  for (const [i, id] of ids.entries()) await colocar(id, -2 + i * 1.7, 2.6);
  await espera(500);
  await raton([[-0.3, 0.25, 2.6], [-1.5, 0.6, 0], [-2.4, 1.2, -2.45]]);
  t.ok('soltar un compa sobre el clóset lo abre con ese compa', (await C(`document.querySelector('#menu-puerta [data-compa].elegido')?.dataset.compa`)) === ids[1], await titulo());
  await C(`document.querySelector('#menu-puerta [data-ropa="pantuflas"]').click()`); await espera(2000);
  t.ok('le pone las pantuflas a ese', (await puesto(ids[1])) === 'pantuflas');
  for (const k of ['bata', 'sombreroJardinero']) { await C(`document.querySelector('#menu-puerta [data-ropa="${k}"]').click()`); await espera(2000); }
  const tres = (s) => ['bata', 'pantuflas', 'sombreroJardinero'].every((k) => s.split(/[+,]/).includes(k));
  const a1 = await ajustes(ids[1]);
  t.ok('las tres juntas se guardan cada una en su hueco', a1.accesorio === 'sombreroJardinero' && a1.cuerpo === 'bata' && a1.pies === 'pantuflas', JSON.stringify(a1));
  t.ok('y se ven las tres en la casita', tres(await puesto(ids[1])), await puesto(ids[1]));
  await t.O(`__mascotas.disfraz = null; 0`);   // en fechas especiales el disfraz gana al sombrero elegido
  const enEscritorio = () => t.O(`__mascotas.pets.find((p) => p.cfg.id === '${ids[1]}').ropa().join()`);
  t.ok('y en el escritorio', await t.hasta(async () => tres(await enEscritorio())), await enEscritorio());
  await C(`document.querySelector('#menu-puerta [data-hueco="pies"][data-ropa="ninguno"]').click()`); await espera(1500);
  t.ok('quitar una deja las otras', (await puesto(ids[1])).split(',').sort().join() === 'bata,sombreroJardinero', await puesto(ids[1]));
  await C(`document.querySelector('#menu-puerta [data-ropa="pantuflas"]').click()`); await espera(1500);
  // el panel tiene sus tres renglones y la foto de la tarjeta usa las tres
  await t.P(`document.querySelector('.tarjeta[data-id="${ids[1]}"] .acciones button').click(); 0`); await espera(1500);
  const renglones = await t.P(`[...document.querySelectorAll('#modal-contenido h3')].map((h) => h.textContent + ':' + (h.nextElementSibling.querySelector('.elegido')?.textContent || '')).join(' | ')`);
  t.ok('el panel muestra las tres elegidas', /Ropa:.*jardinero.*En el cuerpo:.*Bata.*En los pies:.*Pantuflas/.test(renglones), renglones);
  await t.P(`document.querySelector('#modal-contenido .pie .suave').click(); 0`);
  await cerrar();

  // menú de cada compa
  await colocar(ids[2], 0, 2.6); await espera(500);
  await raton([[0, 0.5, 2.6]]);
  t.ok('un clic en un compa abre su menú', /Nivel/.test(await titulo()), await titulo());
  await foto(cw, 'menu-compa');
  const galletas = () => C(`app.cuarto.inicio().then((d) => d.galletas)`);
  const antes = await galletas();
  await C(`document.querySelector('[data-accion="galleta"]').click()`); await espera(900);
  t.ok('darle una galleta la descuenta', (await galletas()) <= antes - 1 + 6 && (await C(`__cuarto.estado.mascotas.find((m) => m.id === '${ids[2]}').xp`)) >= 5);
  await C(`document.querySelector('[data-accion="mimar"]').click()`); await espera(900);
  await C(`document.querySelector('#compa-nombre').value = 'Pompis'; document.querySelector('[data-accion="nombre"]').click()`); await espera(900);
  t.ok('se le cambia el nombre', (await ajustes(ids[2])).nombre === 'Pompis');
  await C(`document.querySelector('[data-accion="vestir"]').click()`); await espera(1200);
  t.ok('«Vestir» lleva al clóset de ese compa', (await C(`document.querySelector('#menu-puerta [data-compa].elegido')?.dataset.compa`)) === ids[2]);
  await C(`document.querySelector('#menu-puerta [data-ropa="sombreroJardinero"]').click()`); await espera(2000);
  await cerrar(); await foto(cw, 'compas-vestidos'); await espera(400); await foto(cw, 'compas-vestidos');

  await t.ajuste('casa.menuCompa', false); await t.ajuste('casa.closet', false); await refrescar();
  await colocar(ids[2], 0, 2.6); await espera(500); await raton([[0, 0.5, 2.6]]);
  t.ok('apagado: tocar un compa no abre nada', !(await titulo()));
  await raton([[-2.4, 1.6, -2.45]]);
  t.ok('apagado: el clóset es un mueble normal', !(await titulo()));
  await t.ajuste('casa.ropaEnCasa', false); await refrescar(); await espera(1500);
  t.ok('apagado: andan sin ropa en la casita', !(await puesto(ids[0])));
  for (const k of ['menuCompa', 'closet', 'ropaEnCasa']) await t.ajuste('casa.' + k, true);

  // colores desde la barra del mueble
  await refrescar();
  await raton([[-2.9, 0.9, 1.4]]);
  t.ok('al elegir una cama salen sus colores', await C(`!document.querySelector('#sel-sabana').classList.contains('oculto')`));
  await C(`(() => { const s = document.querySelector('#sel-sabana'); s.value = 'menta'; s.onchange(); })()`); await espera(900);
  t.ok('se cambia desde ahí', (await color(chica)).includes('9fe3c0'), await color(chica));
  await foto(cw, 'colores-cama');

  // de noche: caben cuatro en la cama grande
  await t.mascotas(['capi', 'flan', 'cala', 'murloc']); await espera(500);
  // main manda la hora real de vez en cuando y los despertaría: mientras dura la noche de prueba, sus avisos se callan
  const enviar = cw.webContents.send.bind(cw.webContents);
  const d = await C(`app.cuarto.inicio()`);
  cw.webContents.send = (canal, ...a) => { if (canal !== 'cuarto') enviar(canal, ...a); };
  enviar('cuarto', { ...d, noche: true, aqui: true }); await espera(3500);
  const enGrande = await C(`[...__cuarto.mascotas.values()].filter((o) => Math.abs(o.pos.x - 1.6) < 2 && Math.abs(o.pos.z - 0.6) < 1.5 && o.pos.y > .9).length`);
  t.ok('cuatro gorditos duermen en la cama grande', enGrande === 4, enGrande);
  await C(`__cuarto.elegir(null); 0`); await espera(600); await foto(cw, 'cama-grande'); await espera(600); await foto(cw, 'cama-grande');
  cw.webContents.send = enviar;

  // hoja de muebles de cerca
  const cerca = async (id, nombre) => {
    await C(`(() => { const g = __cuarto.muebles.get('${id}'), c = __cuarto.camara; c.position.set(g.position.x + 1.6, 2.8, g.position.z + 4); c.lookAt(g.position.x, 1, g.position.z); c.updateMatrixWorld(); })()`);
    await espera(700); await foto(cw, nombre); await espera(500); await foto(cw, nombre);
  };
  await cerca(cajonera, 'cerca-cajonera-buro');

  // los 3 accesorios nuevos en los 9 compas, de 3/4 y de cuerpo entero: sueltos, juntos y juntos con un premio
  const juntas = 'sombreroJardinero+bata+pantuflas';
  for (const [nombre, acc] of [['pantuflas', 'pantuflas'], ['bata', 'bata'], ['sombreroJardinero', 'sombreroJardinero'], ['tres-juntas', juntas], ['tres-y-capita', juntas + '+capita']]) {
    await C(`(async () => {
      const { miniatura } = await import('../panel/miniaturas.js');
      document.querySelector('#hoja-prueba')?.remove();
      const h = document.createElement('div'); h.id = 'hoja-prueba';
      h.style.cssText = 'position:fixed;inset:0;z-index:99;background:#fff;display:grid;grid-template-columns:repeat(5,1fr);align-content:start';
      for (const k of ${JSON.stringify(t.KINDS)}) { const i = new Image(); i.src = await miniatura(k, '${acc}', 400); i.style.width = '100%'; await i.decode(); h.append(i); }
      document.body.append(h);
    })()`);
    await espera(600); await foto(cw, 'hoja-' + nombre); await espera(400); await foto(cw, 'hoja-' + nombre);
  }
  await t.P(`app.accion('esconder', false); 0`);
  t.resumen();
};

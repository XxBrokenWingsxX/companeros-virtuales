// 3.0: casita con cuartos, decoración libre, estilos, baúl, economía y compas caminando entre cuartos.
const { BrowserWindow } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  ok('se abre la ventana de la casita', !!cw);
  await espera(2500);
  for (let i = 0; i < 60 && !(await js(cw, `!!window.__cuarto?.estado`).catch(() => false)); i++) await espera(250);   // con la máquina cargada tarda más
  const C = (c) => js(cw, c);
  const e0 = await C(`__cuarto.estado`);
  ok('empieza con el regalo de la 3.0 (12 + 60 + 450, y el regalo del día)', e0.galletas >= 532 && e0.galletas <= 542, e0.galletas);
  ok('solo el dormitorio abierto, de día', e0.cuartos.dormitorio.abierto && !e0.cuartos.sala.abierto && !e0.aqui);
  ok('un botón de cuarto y de plano por cuarto del catálogo', (await C(`document.querySelectorAll('#cuartos button').length`)) === Object.keys(require('../cuarto/catalogo.json').cuartos).length && (await C(`document.querySelectorAll('#plano button').length`)) === Object.keys(require('../cuarto/catalogo.json').cuartos).length);
  const luces0 = await C(`__cuarto.luces`);
  // compras en el dormitorio
  await P(`app.ponerVida('galletas', 900); 0`); await espera(800);
  const nuevos = {};
  for (const t of ['cama', 'tapete', 'mesita', 'taza', 'planta', 'cuadro', 'closet', 'nido', 'buro', 'espejo']) { const r = await C(`app.cuarto.comprar('${t}', 'dormitorio')`); nuevos[t] = r.nuevo; if (r.error) console.log('  error', t, r.error); }
  await espera(600);
  const e1 = await C(`app.cuarto.inicio()`);
  ok('compró 10 piezas', e1.piezas.filter((p) => !p.seto && !p.spaFijo).length === 10, e1.piezas.filter((p) => !p.seto && !p.spaFijo).length);
  await C(`app.cuarto.mover('${nuevos.cama}', { x: -2.6, z: -2.2 })`); await C(`app.cuarto.mover('${nuevos.tapete}', { x: 1.2, z: 1.2 })`);
  await C(`app.cuarto.mover('${nuevos.mesita}', { x: 1.5, z: -2.6 })`);
  await C(`app.cuarto.mover('${nuevos.taza}', { x: 1.5, z: -2.6, y: .76, sobre: '${nuevos.mesita}' })`);
  await C(`app.cuarto.mover('${nuevos.closet}', { x: 3.9, z: -1, rot: -Math.PI / 2 })`);
  await C(`app.cuarto.mover('${nuevos.nido}', { x: -1.2, z: 1.8 })`); await C(`app.cuarto.mover('${nuevos.buro}', { x: -4.3, z: -1.1 })`);
  await C(`app.cuarto.mover('${nuevos.planta}', { x: 4.4, z: 2.9 })`);
  await C(`app.cuarto.mover('${nuevos.cuadro}', { x: -1, y: 3 })`); await C(`app.cuarto.mover('${nuevos.espejo}', { x: 2.4, y: 2.4 })`);
  await espera(600);
  ok('la taza está sobre la mesita (y y apilada)', await C(`(() => { const t = __cuarto.estado.piezas.find((p) => p.id === '${nuevos.taza}'); const g = __cuarto.muebles.get('${nuevos.taza}'); return t.sobre === '${nuevos.mesita}' && Math.abs(g.position.y - .76) < .01; })()`));
  ok('un cuadro en la pared a otra altura', await C(`Math.abs(__cuarto.muebles.get('${nuevos.cuadro}').position.y - 3) < .01`));
  await C(`app.cuarto.mover('${nuevos.cama}', { esc: 1.2, rot: Math.PI / 4 })`); await espera(400);
  ok('escala y giro libres', await C(`(() => { const g = __cuarto.muebles.get('${nuevos.cama}'); return Math.abs(g.scale.x - 1.2) < .01 && Math.abs(g.rotation.y - Math.PI / 4) < .01; })()`));
  await C(`app.cuarto.mover('${nuevos.cama}', { esc: 1, rot: 0 })`);
  await C(`__cuarto.elegir('${nuevos.mesita}')`); await espera(300);
  await foto(cw, 'dormitorio-dia');
  // estilos
  const rs = await C(`app.cuarto.estilo('dormitorio', 'papel', 'rayas')`); ok('compra papel rayas', !rs.error && rs.estilos.includes('papel:rayas'), rs.error);
  await C(`app.cuarto.estilo('dormitorio', 'piso', 'rosa')`); await espera(500);
  ok('el cuarto se redibuja con el nuevo estilo', await C(`__cuarto.estado.cuartos.dormitorio.papel === 'rayas'`));
  await foto(cw, 'dormitorio-estilo');
  await C(`app.cuarto.estilo('dormitorio', 'papel', 'crema')`); await C(`app.cuarto.estilo('dormitorio', 'piso', 'madera')`);
  // cuartos nuevos
  const cerrada = await C(`app.cuarto.desbloquear('juegos')`);
  ok('desbloquear sin galletas suficientes avisa o paga', !cerrada.error && cerrada.cuartos.juegos.abierto);
  for (const c of ['sala', 'cocina']) await C(`app.cuarto.desbloquear('${c}')`);
  await P(`app.ponerVida('galletas', 900); 0`); await espera(600);
  const e2 = await C(`app.cuarto.inicio()`);
  ok('los 4 cuartos de la 3.0 abiertos', ['dormitorio', 'sala', 'cocina', 'juegos'].every((c) => e2.cuartos[c].abierto));
  // sala
  await C(`__cuarto.ir('sala')`); await espera(500);
  for (const [t, x, z, extra] of [['sillon', -2.5, -2.6, ''], ['tele', 2.4, -2.8, ''], ['mesacentro', -1.8, -0.4, ''], ['alfombra' in {} ? 'x' : 'tapete', -1.8, -0.4, ''], ['librero', 4.1, 0, ', rot: -Math.PI / 2'], ['pecera', 4.2, 2.8, ''], ['guirnalda', -1, 0, ''], ['reloj', 3.9, 0, ''], ['jarron', -1.8, -0.4, ''], ['lampara', -4.3, 2.8, '']]) {
    const r = await C(`app.cuarto.comprar('${t}', 'sala')`);
    await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}${extra} })`);
    if (t === 'jarron') await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}, y: .55, sobre: '${(await C(`__cuarto.estado.piezas.find((p) => p.tipo === 'mesacentro').id`))}' })`);
    if (t === 'guirnalda') await C(`app.cuarto.mover('${r.nuevo}', { x: -1, y: 3.5 })`);
  }
  await espera(900); await foto(cw, 'sala');
  ok('la sala muestra solo sus muebles', await C(`[...__cuarto.muebles.keys()].every((id) => __cuarto.estado.piezas.find((p) => p.id === id).cuarto === 'sala') && __cuarto.muebles.size === 10`));
  // cocina
  await C(`__cuarto.ir('cocina')`); await espera(500);
  const ids = {};
  for (const [t, x, z, rot] of [['refri', -4.2, -2.8, 0], ['estufa', -2.6, -2.9, 0], ['horno', -0.9, -2.9, 0], ['mesa', 1.8, 0.4, 0], ['silla', 0.5, 0.4, 0], ['silla', 3.1, 0.4, 0], ['pastel', 1.8, 0.4, 0], ['taza', 2.4, 0.5, 0], ['alacena', 0.5, 0, 0], ['planta', 4.4, -2.8, 0]]) {
    const r = await C(`app.cuarto.comprar('${t}', 'cocina')`); ids[t] = r.nuevo;
    await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z} })`);
    if (t === 'pastel' || t === 'taza') await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}, y: .82, sobre: '${ids.mesa}' })`);
    if (t === 'alacena') await C(`app.cuarto.mover('${r.nuevo}', { x: -1.8, y: 3 })`);
  }
  await espera(900); await foto(cw, 'cocina');
  // videojuegos
  await C(`__cuarto.ir('juegos')`); await espera(500);
  const j = {};
  for (const [t, x, z, rot] of [['pantalla', 0.5, -3, 0], ['arcade', 3.9, -2.6, 0], ['puf', -2, 1, 0], ['puf', 0, 1.8, 0], ['escritorio', -3, -2.7, 0], ['silla-gamer', -3, -1.5, 3.14], ['neon', 2, 0, 0], ['poster', -1.5, 0, 0], ['consola', 0.5, -3, 0], ['control', -2, 1, 0]]) {
    const r = await C(`app.cuarto.comprar('${t}', 'juegos')`); j[t] = r.nuevo;
    await C(`app.cuarto.mover('${r.nuevo}', { x: ${x}, z: ${z}, rot: ${rot} })`);
    if (t === 'neon') await C(`app.cuarto.mover('${r.nuevo}', { x: 2, y: 3.3 })`);
    if (t === 'poster') await C(`app.cuarto.mover('${r.nuevo}', { x: -1.5, y: 2.8 })`);
  }
  await espera(900); await foto(cw, 'juegos');
  for (let i = 0; i < 4; i++) await C(`app.cuarto.comprar('lampara', 'juegos')`);
  await espera(600);
  ok('las luces reales no pasan de 3 por cuarto', (await C(`__cuarto.luces`)) <= 3, await C(`__cuarto.luces`));
  // cambiar de cuarto y baúl
  const sillonId = await C(`__cuarto.estado.piezas.find((p) => p.tipo === 'sillon').id`);
  const rb = await C(`app.cuarto.guardar('${sillonId}', true)`);
  ok('guardar manda al baúl', rb.piezas.find((p) => p.id === sillonId).cuarto === null);
  const rp = await C(`app.cuarto.poner('${sillonId}', 'juegos')`);
  ok('el baúl lo pone en otro cuarto (muebles libres)', rp.piezas.find((p) => p.id === sillonId).cuarto === 'juegos');
  const g0 = (await C(`app.cuarto.inicio()`)).galletas; const rv = await C(`app.cuarto.vender('${sillonId}')`);
  ok('vender da la mitad (22)', rv.galletas === g0 + 22 && rv.ganado === 22, `${g0} -> ${rv.galletas}`);
  // panel de galletas
  await C(`document.querySelector('#pestanas [data-p=galletas]').click()`); await P(`1`);
  await O(`__mascotas.desk.eco('dia')`); await espera(500);
  const e3 = await C(`app.cuarto.inicio()`);
  ok('hay 3 misiones y racha', e3.eco.misiones.length === 3 && e3.eco.racha >= 1, JSON.stringify(e3.eco.misiones.map((m) => m.clave)));
  const rc = await C(`app.cuarto.chamba('${e3.mascotas[0].id}', 30)`);
  ok('manda a un compa a chambear', !rc.error && rc.eco.chamba?.pet === e3.mascotas[0].id, rc.error);
  const rh = await C(`app.cuarto.hornear('galletas')`);
  ok('hornea galletas', !rh.error && rh.eco.horno?.receta === 'galletas', rh.error);
  await C(`__cuarto.ir('dormitorio')`); await espera(300);
  await C(`document.querySelector('#pestanas [data-p=galletas]').click()`); await espera(500);
  await foto(cw, 'galletas');
  // tienda y baúl: la interfaz se pinta
  await C(`document.querySelector('#pestanas [data-p=tienda]').click()`); await espera(300);
  ok('la tienda lista el catálogo (sin lo de otra temporada)', (await C(`(document.querySelector('#chips button:first-child').click(), document.querySelectorAll('#tienda li:not(.ventana-gratis)').length)`)) === (await C(`Object.values(__cuarto.CAT.piezas).filter((p) => !p.soloZona && (!p.temporada || __cuarto.estado.temporadas.find((t) => t.id === p.temporada).activa)).length`)));
  await foto(cw, 'tienda');
  // compas dormidos en la noche (en varios cuartos)
  await P(`(async () => { const h = new Date(); const a = String((h.getHours() + 23) % 24).padStart(2, '0') + ':00', b = String((h.getHours() + 1) % 24).padStart(2, '0') + ':00'; await app.poner('rutinas', { activo: true, desayuno: b, siesta: '15:00', piyama: a }); })(); 0`);
  await espera(400);
  const en = await C(`app.cuarto.inicio()`);
  ok('de noche duermen en la casa', en.noche && en.aqui);
  cw.webContents.send('cuarto', en); await espera(3000);
  const nDor = await C(`[...__cuarto.mascotas.values()].filter((o) => o.dormida).length`);
  ok('las que no están de chamba duermen', nDor === en.mascotas.length - 1, `${nDor}/${en.mascotas.length}`);
  await C(`__cuarto.ir('dormitorio')`); await espera(500); await foto(cw, 'dormitorio-noche');
  // de día pero escondidas: andan por la casa de cuarto en cuarto
  await P(`app.poner('rutinas.activo', false); 0`); await P(`app.accion('esconder', true); 0`); await espera(1500);
  cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(2500);
  const vivas = await C(`[...__cuarto.mascotas.values()].filter((o) => !o.dormida).length`);
  ok('de día en casa andan despiertas', vivas === en.mascotas.length - 1, vivas);
  await C(`[...__cuarto.mascotas.values()].forEach((o) => { o.espera = .05; })`);
  const cuartosVistos = new Set();
  for (let i = 0; i < 60; i++) { await espera(500); (await C(`[...__cuarto.mascotas.values()].map((o) => o.cuarto)`)).forEach((c) => cuartosVistos.add(c)); }
  ok('caminan entre cuartos por las puertas', cuartosVistos.size >= 2, [...cuartosVistos].join());
  const donde = await C(`[...__cuarto.mascotas.values()].find((o) => !o.dormida).cuarto`); await C(`__cuarto.ir('${donde}')`); await espera(1200);
  await foto(cw, 'casa-viva');
  // pulso: un cuarto a la vez
  ok('solo hay un cuarto en la escena', await C(`__cuarto.scene.children.filter((c) => c.isGroup && c.children.some((x) => x.name === 'piso')).length === 1`));
  await P(`app.accion('esconder', false); 0`);
  cw.close(); await espera(800);
  ok('al cerrar ya no existe la ventana', !BrowserWindow.getAllWindows().some((w) => !w.isDestroyed() && w.webContents.getURL().includes('cuarto.html')));
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

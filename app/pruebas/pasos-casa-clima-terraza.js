// 4.7: climatización, jueguitos en la tele, terracita con asador y el sombrero elegido contra el de temporada (con fotos).
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'flan', 'zana']);

  // el sombrero que eligió gana al disfraz de temporada
  const ropa = (cfg) => t.O(`(() => { const w = __mascotas, p = w.pets[0], antes = { ...p.cfg }; w.disfraz = 'santa'; w.clima = null; w.piyama = false; w.protector = false;
    Object.assign(p.cfg, { accesorio: 'ninguno', premio: 'ninguno' }, ${JSON.stringify(cfg)}); p.setState('espera', 99); const r = p.ropaCompleta().join(); p.cfg = antes; w.disfraz = null; return r; })()`);
  t.ok('sin nada en la cabeza sale el gorro de temporada', (await ropa({})) === 'santa');
  t.ok('con sombrero elegido gana el suyo', (await ropa({ accesorio: 'sombreroJardinero' })) === 'sombreroJardinero');
  t.ok('con moño elegido no se lo tapan', (await ropa({ accesorio: 'moño' })) === 'moño');
  t.ok('con la corona de premio tampoco', (await ropa({ premio: 'corona' })) === 'corona');
  t.ok('los lentes no ocupan la cabeza: sí hay gorro', (await ropa({ accesorio: 'lentes' })) === 'lentes,santa');

  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 9000); 0`); await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  // de día aunque la prueba corra de noche; los avisos de main con la hora real se callan
  const enviar = cw.webContents.send.bind(cw.webContents);
  cw.webContents.send = (canal, ...a) => enviar(canal, ...(canal === 'cuarto' ? [{ ...a[0], noche: false, aqui: true }] : a));
  const refrescar = async () => { cw.webContents.send('cuarto', await C(`app.cuarto.inicio()`)); await espera(1200); };
  for (const c of ['sala', 'juegos', 'jardin']) await C(`app.cuarto.desbloquear('${c}')`);
  const poner = async (tipo, cuarto, cambios) => {
    const r = await C(`app.cuarto.comprar('${tipo}', '${cuarto}')`); if (r.error) console.log('  error', tipo, r.error);
    if (cambios) await C(`app.cuarto.mover('${r.nuevo}', ${JSON.stringify(cambios)})`); return r.nuevo;
  };
  const techo = await poner('ventiladorTecho', 'sala', { x: 0, z: 0 });
  const pie = await poner('ventiladorPie', 'sala', { x: -3.6, z: 1.2, rot: 0.8 });
  const pared = await poner('ventiladorPared', 'sala', { x: -2.4, y: 2.6 });
  const split = await poner('minisplit', 'sala', { x: 2.2, y: 3.3 });
  const tele = await poner('tele', 'sala', { x: 0.2, z: -2.8 });
  const pantalla = await poner('pantalla', 'sala', { x: 3.3, z: -2.6, rot: -0.4 });
  const escritorio = await poner('escritorio', 'sala', { x: 3.2, z: 1.2, rot: -0.6 });
  await refrescar(); await C(`__cuarto.ir('sala')`); await espera(800);

  // quién está en el cuarto lo decide la prueba
  const gente = (cuarto) => C(`(() => { let i = 0; for (const o of __cuarto.mascotas.values()) { o.cuarto = '${cuarto}'; o.ruta = []; o.espera = 999; o.moviendo = false; o.pos.set(-2.4 + i++ * 1.5, 0, 1.8); o.g.position.copy(o.pos); } })()`);
  const marcha = () => C(`['${techo}', '${pie}', '${pared}', '${split}'].map((id) => { const u = __cuarto.muebles.get(id).userData; return (u.enMarcha ? 1 : 0) + (u.rayas.some((r) => r.visible) ? 'a' : ''); }).join()`);
  await gente('sala');
  t.ok('con alguien en el cuarto andan y echan aire', await t.hasta(async () => (await marcha()) === '1a,1a,1a,1a'), await marcha());
  t.ok('zumban bajito', await t.hasta(async () => { const v = await C(`__cuarto.zumbido`); return v > 0 && v < 0.1; }), await C(`__cuarto.zumbido`));
  await foto(cw, 'clima'); await espera(500); await foto(cw, 'clima');
  await t.ajuste('general.sonidos', false);
  t.ok('con los soniditos apagados no zumban', await t.hasta(async () => (await C(`__cuarto.zumbido`)) === 0));
  await t.ajuste('general.sonidos', true);
  await C(`__cuarto.elegir('${pie}')`);
  t.ok('al elegirlo sale el botón de apagar', (await C(`document.querySelector('#btn-luz:not(.oculto)')?.textContent`)) === '⏻ Apagar');
  await C(`document.querySelector('#btn-luz').click()`); await espera(1200);
  t.ok('apagado a mano se queda quieto', await t.hasta(async () => (await marcha()) === '1a,0,1a,1a'), await marcha());
  await C(`document.querySelector('#btn-luz').click()`); await espera(1200);
  t.ok('y se vuelve a prender', await t.hasta(async () => (await marcha()) === '1a,1a,1a,1a'), await marcha());
  await C(`__cuarto.elegir(null)`);
  await gente('dormitorio');
  t.ok('sin nadie en el cuarto se apagan solos', await t.hasta(async () => (await marcha()) === '0,0,0,0'), await marcha());
  t.ok('y dejan de sonar', await t.hasta(async () => (await C(`__cuarto.zumbido`)) === 0));
  await gente('sala'); await t.ajuste('casa.climatizacion', false); await refrescar(); await gente('sala');
  t.ok('apagado el ajuste: solo adorno', await t.hasta(async () => (await marcha()) === '0,0,0,0'), await marcha());
  await t.ajuste('casa.climatizacion', true); await refrescar();

  // jueguitos
  const imagen = (id) => C(`__cuarto.muebles.get('${id}').userData.lienzos?.[0].x.canvas.toDataURL() || ''`);
  for (const [nombre, id] of [['la tele', tele], ['la pantalla gigante', pantalla], ['el monitor gamer', escritorio]]) {
    const a = await imagen(id); await espera(700); const b = await imagen(id);
    t.ok(nombre + ' muestra un jueguito que se mueve', !!a && a !== b);
  }
  const cerca = async (x, y, z, ax, ay, az, nombre) => {
    await C(`(() => { const c = __cuarto.camara; c.position.set(${x}, ${y}, ${z}); c.lookAt(${ax}, ${ay}, ${az}); c.updateMatrixWorld(); })()`);
    await espera(700); await foto(cw, nombre); await espera(400); await foto(cw, nombre);
  };
  await cerca(1.2, 2.2, 2.2, 1.4, 1.2, -2.6, 'jueguitos');
  await t.ajuste('casa.jueguitos', false); await refrescar();
  t.ok('apagado: la tele vuelve a su pantalla lisa', !(await imagen(tele)));
  await t.ajuste('casa.jueguitos', true); await refrescar();

  // terracita
  await poner('deck', 'jardin', { x: 0, z: 1 });
  const asador = await poner('asador', 'jardin', { x: -2.8, z: 0.4, rot: 0.5, apagada: true });
  const mesa = await poner('mesaterraza', 'jardin', { x: 0.2, z: 1 });
  await refrescar(); await C(`__cuarto.ir('jardin')`); await espera(800);
  await gente('jardin'); await C(`__cuarto.elegir('${asador}')`);
  t.ok('el asador apagado ofrece encenderlo', (await C(`document.querySelector('#btn-luz:not(.oculto)')?.textContent`)) === '🔥 Encender');
  await C(`document.querySelector('#btn-luz').click()`); await espera(800); await C(`__cuarto.elegir(null)`);
  const comiendo = () => C(`[...__cuarto.mascotas.values()].filter((o) => o.uso?.id === '${mesa}').length`);
  t.ok('al prenderlo los cuatro se juntan a comer', await t.hasta(async () => (await comiendo()) === 4, 30000), await comiendo());
  t.ok('y el asador echa humo', await C(`__cuarto.muebles.get('${asador}').userData.enMarcha`));
  await foto(cw, 'terraza'); await espera(500); await foto(cw, 'terraza');
  await cerca(-0.5, 3.6, 6.2, -0.8, 0.6, 0.6, 'terraza-cerca');
  cw.webContents.send = enviar;
  await t.P(`app.accion('esconder', false); 0`);
  t.resumen();
};

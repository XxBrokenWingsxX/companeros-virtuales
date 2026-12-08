// Fondos de ventana: escenas animadas (día y noche), subir imagen (también una falsa), dibujar, apagar y modo tostadora.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const t = require('./lib')(ctx), { js, espera, foto, ok, hasta } = t;
  await t.listo();
  await t.P(`app.poner('rutinas.activo', false); 0`);
  let cw = null;
  const C = (c) => js(cw, c);
  const casita = () => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html'));
  const abrir = async () => {
    await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
    cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = casita(); }
    await espera(2500);
    await C(`document.querySelector('#letrero').classList.add('oculto'); 0`);
  };
  await abrir();
  ok('se abre la casita', !!cw);
  const acercar = () => C(`__cuarto.camara.position.set(.4, 2.9, .9); __cuarto.camara.lookAt(-5, 2.35, -.6); 0`);
  // en el contenedor la captura sale un cuadro atrasada: se toma dos veces
  const retrato = async (nombre) => { await foto(cw, nombre); await espera(500); await foto(cw, nombre); };
  await acercar();
  const ventana = (i = 0) => C(`app.cuarto.inicio().then((d) => d.cuartos.dormitorio.ventanas[${i}])`);
  const lienzoDe = () => C(`__cuarto.ventanasG[0].userData.fondo?.canvas.toDataURL() || ''`);
  const menu = () => C(`__cuarto.menuVentana(0); 0`);
  const cerrar = () => C(`document.querySelector('#menu-puerta .cerrar')?.click(); document.querySelector('#letrero').classList.add('oculto'); 0`);
  const elegir = async (f) => { await menu(); await C(`(() => { const s = document.querySelector('#sel-fondo'); s.value = '${f}'; s.onchange(); })()`); await espera(700); await cerrar(); };
  const luz = async (m) => { await C(`app.cuarto.luz('${m}')`); await espera(900); await C(`document.querySelector('#letrero').classList.add('oculto'); 0`); };
  await C(`app.cuarto.ventana('dormitorio', { estilo: 'grande' })`);

  ok('sin fondo, como siempre', (await lienzoDe()) === '');
  for (const f of ['sol', 'jardin', 'colina']) {
    await luz('dia'); await elegir(f);
    ok(`fondo ${f} puesto`, (await ventana()).fondo === f && (await lienzoDe()).length > 1000);
    await retrato(`fondo-${f}-dia`);
    await luz('noche'); await retrato(`fondo-${f}-noche`);
  }
  await luz('dia');
  const a = await lienzoDe(); await espera(900);
  ok('el paisaje se mueve', (await lienzoDe()) !== a);
  for (const estilo of ['arco', 'redonda', 'vitral']) { await C(`app.cuarto.ventana('dormitorio', { estilo: '${estilo}' })`); await espera(900); await retrato(`fondo-estilo-${estilo}`); }
  await C(`app.cuarto.ventana('dormitorio', { estilo: 'grande' })`); await espera(700);

  // subir: por el mismo <input type=file> que usa la persona
  const subir = async (expr) => { await menu(); await C(`(async () => { const dt = new DataTransfer(); dt.items.add(${expr}); const i = document.querySelector('#archivo-fondo'); i.files = dt.files; await i.onchange(); })()`); await espera(700); };
  const error = () => C(`document.querySelector('#fondo-error')?.textContent || ''`);
  await subir(`new File(['esto no es una imagen'], 'trampa.png', { type: 'image/png' })`);
  ok('un archivo falso con extensión .png se rechaza con mensaje', /PNG, JPG o WebP/.test(await error()) && (await ventana()).fondo === 'colina', await error());
  await retrato('fondo-archivo-falso');
  await subir(`new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4, 5])], 'roto.png', { type: 'image/png' })`);
  ok('un PNG dañado se rechaza', /dañada/.test(await error()), await error());
  await subir(`new File([new Uint8Array(11e6)], 'enorme.png', { type: 'image/png' })`);
  ok('un archivo enorme se rechaza', /pesa demasiado/.test(await error()), await error());
  await cerrar();
  // una foto grande y ruidosa (lo peor para comprimir)
  await subir(`await new Promise((ok) => { const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const g = c.getContext('2d'); for (let y = 0; y < 900; y += 4) for (let x = 0; x < 1200; x += 4) { g.fillStyle = 'hsl(' + Math.random() * 360 + ',70%,55%)'; g.fillRect(x, y, 4, 4); } g.fillStyle = '#e8577a'; g.beginPath(); g.arc(600, 450, 300, 0, 7); g.fill(); c.toBlob((b) => ok(new File([b], 'foto.png', { type: 'image/png' })), 'image/png'); })`);
  let v = await ventana();
  ok('la imagen subida se guarda comprimida', v.fondo === 'imagen' && /^data:image\/webp;base64,/.test(v.img) && v.img.length <= 80000, String(v.img?.length));
  await cerrar(); await espera(500); await retrato('fondo-subido');
  await luz('noche'); await retrato('fondo-subido-noche'); await luz('dia');

  // dibujar con el ratón
  await menu(); await C(`document.querySelector('#menu-puerta [data-accion=dibujar]').click(); 0`); await espera(500);
  await C(`document.querySelector('[data-accion=limpiar]').click(); document.querySelector('[data-color="#4fae5c"]').click(); 0`);
  const r = await C(`(() => { const r = document.querySelector('#lienzo-fondo').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  const raton = (type, fx, fy) => cw.webContents.sendInputEvent({ type, x: Math.round(r.x + r.w * fx), y: Math.round(r.y + r.h * fy), button: 'left', clickCount: 1, modifiers: ['leftButtonDown'] });
  raton('mouseDown', .1, .8); for (const [x, y] of [[.3, .3], [.5, .8], [.7, .3], [.9, .8]]) { raton('mouseMove', x, y); await espera(60); } raton('mouseUp', .9, .8); await espera(300);
  await retrato('fondo-lienzo');
  const antes = (await ventana()).img;
  await C(`document.querySelector('[data-accion=guardar-dibujo]').click(); 0`); await espera(900);
  v = await ventana();
  ok('el dibujo se guarda en la ventana', v.fondo === 'imagen' && v.img !== antes && v.img.length < 20000, String(v.img?.length));
  await cerrar(); await retrato('fondo-dibujado');

  await t.ajuste('casa.fondosVentana', false); await espera(900);
  await menu();
  ok('apagado: vidrio de siempre y sin opciones de fondo', (await lienzoDe()) === '' && await C(`!document.querySelector('#sel-fondo')`));
  await cerrar();
  await t.ajuste('casa.fondosVentana', true); await espera(900);
  ok('prendido otra vez: no se perdió el dibujo', (await ventana()).img === v.img && (await lienzoDe()).length > 1000);

  await elegir('sol'); cw.close(); await espera(500);
  await t.ajuste('sistema.tostadora', true); await espera(2500); await abrir();
  const q = await lienzoDe(); await espera(900);
  ok('modo tostadora: el paisaje se queda quieto', q.length > 1000 && (await lienzoDe()) === q);
  cw.close(); await espera(400);
  await t.ajuste('sistema.tostadora', false);
  t.resumen();
};

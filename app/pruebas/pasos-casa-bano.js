// 4.5: sauna de vidrio, jardín más hondo, muebles de baño y garrafón (con fotos); los compas los usan.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { ventanas, foto, js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'flan']);
  await t.ajuste('casa.usanMuebles', false);   // que nadie ocupe un mueble por su cuenta: aquí los manda la prueba
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  await t.P(`app.ponerVida('galletas', 5000); 0`); await espera(800);
  for (const c of ['jardin', 'spa', 'cocina']) await C(`app.cuarto.desbloquear('${c}')`);
  await t.P(`app.accion('esconder', true); 0`); await espera(1500);
  // de día aunque la prueba corra de noche; sin esto los compas duermen
  const refrescar = async () => { const d = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...d, noche: false, aqui: true }); await espera(900); };
  const poner = async (tipo, cuarto, x, z, extra = {}) => {
    const r = await C(`app.cuarto.comprar('${tipo}', '${cuarto}')`); if (r.error) console.log('  error', tipo, r.error);
    await C(`app.cuarto.mover('${r.nuevo}', ${JSON.stringify({ x, z, ...extra })})`); return r.nuevo;
  };
  await refrescar();
  const compas = await C(`[...__cuarto.mascotas.keys()]`);
  t.ok('hay compas en casa', compas.length >= 3, compas.length);
  const usar = async (i, id) => { await t.hasta(() => C(`__cuarto.mascotas.has('${compas[i]}')`)); const si = await C(`__cuarto.usar('${compas[i]}', '${id}')`); await espera(700); return si; };

  // acerca la cámara a un mueble; la primera captura suele traer el cuadro anterior
  const cerca = async (id, nombre) => {
    await C(`(() => { const g = __cuarto.muebles.get('${id}'), c = __cuarto.camara; __cuarto.elegir(null); c.position.set(g.position.x + 1.4, 2.7, g.position.z + 3.4); c.lookAt(g.position.x, 0.7, g.position.z); c.updateMatrixWorld(); __cuarto.elegir(null); return 0; })()`);
    await espera(700); await foto(cw, nombre); await C(`__cuarto.elegir(null); 0`); await espera(700); await foto(cw, nombre);
  };

  // jardín: como se compra (huecos libres) y el huerto al frente
  await C(`__cuarto.ir('jardin')`); await espera(600);
  const parcelas = [];
  for (let i = 0; i < 6; i++) parcelas.push((await C(`app.cuarto.comprar('parcela', 'jardin')`)).nuevo);
  for (const [i, c] of ['zanahoria', 'fresa', 'calabaza', 'fresa', 'zanahoria'].entries()) await C(`app.cuarto.sembrar('${parcelas[i]}', '${c}')`);
  for (const k of ['arbol', 'estanque', 'columpio', 'fuente', 'banca', 'flores']) await C(`app.cuarto.comprar('${k}', 'jardin')`);
  await refrescar(); await foto(cw, 'jardin');
  const fuera = await C(`__cuarto.estado.piezas.filter((p) => p.cuarto === 'jardin' && !__cuarto.CAT.piezas[p.tipo].pared).filter((p) => { const q = __cuarto.pantallaDe(p.x, 0, p.z), r = document.querySelector('#lienzo').getBoundingClientRect(); return q.x < r.left || q.x > r.right || q.y < r.top || q.y > r.bottom; }).map((p) => p.tipo + ' ' + p.x + ',' + p.z)`);
  t.ok('la cámara alcanza todo el jardín', !fuera.length, fuera.join(' | '));

  // spa: sauna con compas dentro y el baño
  await C(`__cuarto.ir('spa')`); await espera(600);
  const sauna = await poner('sauna', 'spa', -2.6, -1.4);
  const wc = await poner('inodoro', 'spa', 3.4, -2.2);
  const lav = await poner('lavabo', 'spa', 0.6, -2.5);
  for (const [k, x] of [['jabon', 0.65], ['cepillos', 0.9], ['champu', 1.2]]) await poner(k, 'spa', x, -2.5, { y: 0.76, sobre: lav });
  const mesa = await poner('banquito', 'spa', 2.2, 1.6);
  await poner('velas', 'spa', 2.2, 1.6, { y: 0.5, sobre: mesa });
  await poner('toallas', 'spa', 0.4, 1.8);
  await refrescar();
  t.ok('un compa entra a la sauna', await usar(0, sauna));
  t.ok('caben dos en la sauna', await usar(1, sauna));
  t.ok('el tercero ya no cabe', !(await usar(2, sauna)));
  await foto(cw, 'sauna');
  await cerca(sauna, 'sauna-con-compas'); await C(`__cuarto.ir('dormitorio'); __cuarto.ir('spa'); 0`); await refrescar();
  t.ok('el vapor se mueve', await C(`!!__cuarto.muebles.get('${sauna}').userData.animar`));
  t.ok('un compa usa el inodoro', await usar(2, wc)); await foto(cw, 'bano-usando');
  t.ok('está sentado, con biombo', await C(`(() => { const o = __cuarto.mascotas.get('${compas[2]}'); return o.uso?.tipo === 'inodoro' && o.pos.y > 0.4; })()`));
  t.ok('uno usa el lavabo', await usar(0, lav)); await foto(cw, 'bano-lavabo');
  t.ok('el ajuste llega a la casita', (await C(`__cuarto.estado.ajustesCasa.usanMuebles`)) === false);

  // los muebles solos, de cerca
  await t.P(`app.accion('esconder', false); 0`); await espera(500);
  const solos = await C(`app.cuarto.inicio()`); cw.webContents.send('cuarto', { ...solos, noche: false, aqui: false }); await espera(900);
  for (const [n, id] of [['sauna', sauna], ['inodoro', wc], ['lavabo', lav], ['velas-toallas', mesa]]) await cerca(id, 'cerca-' + n);
  // garrafón en la cocina
  await t.P(`app.accion('esconder', true); 0`); await espera(800);
  await C(`__cuarto.ir('cocina')`); await espera(600);
  const gar = await poner('garrafon', 'cocina', 0.5, -1);
  await refrescar();
  t.ok('un compa va a tomar agua', await usar(0, gar)); await foto(cw, 'garrafon');
  await cerca(gar, 'cerca-garrafon');
  await t.P(`app.accion('esconder', false); 0`);
  // modo tostadora (recarga la casita): vapor poquito y quieto
  await t.ajuste('sistema.tostadora', true); await espera(4000);
  await C(`__cuarto.ir('spa'); 0`); await espera(800);
  t.ok('en modo tostadora el vapor no se mueve', await C(`!!__cuarto.muebles.get('${sauna}') && !__cuarto.muebles.get('${sauna}').userData.animar`));
  await t.ajuste('sistema.tostadora', false);
  t.resumen();
};

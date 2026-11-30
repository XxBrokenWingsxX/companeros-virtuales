// 3.1: modo visita (solo mirar) con una casa de mentiras que incluye muebles de temporada.
const { BrowserWindow } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { panel } = ventanas(); const P = (c) => js(panel, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  await espera(2500); const C = (c) => js(cw, c);
  const tipos = await C(`Object.entries(__cuarto.CAT.piezas).filter(([k, v]) => v.cat === 'temporada').map(([k]) => k)`);
  const casa = { nombre: 'Prueba', noche: false, mascotas: [{ id: 'capi', kind: 'capi', nombre: 'Capi' }, { id: 'tibu', kind: 'tibu', nombre: 'Tibu' }],
    cuartos: { dormitorio: { abierto: true, papel: 'crema', piso: 'madera' }, sala: { abierto: true, papel: 'lila', piso: 'madera' } },
    piezas: tipos.map((t, i) => ({ id: 'z' + i, tipo: t, cuarto: 'sala', x: -4 + (i % 6) * 1.6, y: 0, z: -2 + Math.floor(i / 6) * 1.6, rot: 0, esc: 1, sobre: null })) };
  await C(`__cuarto.mostrarVisita({ id: 'x', nombre: 'Prueba' }, ${JSON.stringify(casa)})`); await espera(2500);
  ok('entra de visita y ve la sala', await C(`__cuarto.visita?.nombre === 'Prueba' && __cuarto.actual === 'sala' && __cuarto.muebles.size === ${tipos.length}`), tipos.length);
  ok('de visita no hay pestañas ni tienda', await C(`document.querySelector('#pestanas').classList.contains('oculto')`));
  ok('se ven los compas de la otra casa', await C(`__cuarto.mascotas.size === 2`));
  await foto(cw, 'visita-temporada');
  await C(`__cuarto.salirVisita()`); await espera(1500);
  ok('regresa a su casa', await C(`!__cuarto.visita && __cuarto.mascotas.size === 0 && __cuarto.actual === 'dormitorio'`));
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

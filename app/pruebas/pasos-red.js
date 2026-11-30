// Se corre dos veces a la vez: ROL=A (manda) y ROL=B (recibe)
module.exports = async ({ ventanas, foto, js, espera }) => {
  const ROL = process.env.ROL;
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const hasta = async (w, cond, max = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await js(w, cond)) return true; await espera(300); } console.log(ROL, 'TIMEOUT', cond); return false; };
  await P(`app.accion('bienvenida-lista'); document.querySelector('#modal').classList.add('oculto'); delete document.querySelector('#modal').dataset.fijo; app.poner('red.nombreEquipo', '${ROL === 'A' ? 'Compu de David' : 'Compu de ella'}')`);
  await P(`document.querySelector('[data-tab=red]').click()`);
  if (ROL === 'A') { await espera(3000); await P(`app.red.emparejar('127.0.0.1:47912')`); }
  await hasta(panel, `!!document.querySelector('.codigo')`);
  await foto(panel, ROL + '-codigo');
  console.log(ROL, 'codigo', await P(`document.querySelector('.codigo').textContent`));
  await P(`[...document.querySelectorAll('#modal button')].find(b => b.textContent.includes('Sí')).click()`);
  await hasta(panel, `app.red.lista().then(l => l.some(e => e.conectado))`);
  await espera(1000);
  await foto(panel, ROL + '-conectado');
  if (ROL === 'A') {
    await P(`document.querySelector('#env-texto').value = '¡Te quiero mucho! ¿Comemos juntos hoy? 💕'; document.querySelector('#btn-carta').click()`);
    await espera(1500); await foto(overlay, 'A-sale-carta');
    require('fs').writeFileSync('/tmp/foto-prueba.jpg', require('crypto').randomBytes(2 * 1024 * 1024));
    await espera(6000);
    const para = await P(`document.querySelector('#env-para').value`);
    const mascota = await P(`(async () => { const A = (await app.inicio()).ajustes; const m = A.mascotas.find(m => m.activo); return {id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio}; })()`);
    await P(`app.red.archivo({ para: '${para}', mascota: ${JSON.stringify(mascota)}, rutas: ['/tmp/foto-prueba.jpg'] })`);
    await espera(14000);
    await P(`(async () => { const A = (await app.inicio()).ajustes; const m = A.mascotas.filter(m => m.activo)[1]; await app.red.visita({ para: '${para}', mascota: {id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio}, minutos: 0.15 }); })()`);
    await espera(30000);
    await foto(overlay, 'A-regreso');
    console.log('A estado', await O(`JSON.stringify(__mascotas.pets.map(p => p.nombre + ':' + p.state + (p.oculto?'(oculto)':'') + (p.carga||'')))`));
  } else {
    await hasta(overlay, `__mascotas.pets.some(p => p.visitante?.tipo === 'mensaje' && p.state === 'espera')`);
    await foto(overlay, 'B-llega-carta');
    await O(`__mascotas.pets.find(p => p.visitante?.tipo === 'mensaje').alClic()`);
    await espera(800); await foto(overlay, 'B-carta-abierta');
    await hasta(overlay, `__mascotas.pets.some(p => p.visitante?.tipo === 'archivo' && p.botones)`);
    await espera(500); await foto(overlay, 'B-llega-archivo');
    await O(`__mascotas.pets.find(p => p.visitante?.tipo === 'archivo').botones[0].clic()`);
    await hasta(overlay, `__mascotas.pets.some(p => p.carga === '📂')`);
    await foto(overlay, 'B-archivo-listo');
    await hasta(overlay, `__mascotas.pets.some(p => p.visitante?.tipo === 'visita')`);
    await espera(3000); await foto(overlay, 'B-visita');
    await espera(25000);
    console.log('B estado', await O(`JSON.stringify(__mascotas.pets.map(p => p.nombre + ':' + p.state + (p.visitante?'(visita)':'')))`));
  }
};

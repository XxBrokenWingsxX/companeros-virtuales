module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(2500);
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  // cerrar bienvenida pasando los 4 pasos
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario').click()`); await espera(200); }
  await espera(1500);
  await foto(panel, 'p2-tarjetas');
  // activar todas y ponerles ropa distinta
  await P(`(async () => { const A = await app.inicio(); const ropa = ['moño','gorrito','lentes','bufanda','ninguno','moño','gorrito','lentes']; await app.poner('mascotas', A.ajustes.mascotas.map((m,i) => ({...m, activo: true, accesorio: ropa[i % ropa.length]}))); })()`);
  await espera(4500);
  await foto(overlay, 'o2-ropa');
  // personalizar modal
  await P(`document.querySelector('.tarjeta .acciones button').click()`);
  await espera(1200);
  await foto(panel, 'p3-personalizar');
  await P(`document.querySelector('#modal .suave:not(.peligro)') && [...document.querySelectorAll('#modal button')].find(b => b.textContent==='Cancelar').click()`);
  // nota, recordatorio, pomodoro
  await P(`app.poner('notas', [{id:'n1', texto:'Comprar leche y pan 🥛', color:'rosa', x:0.6, y:0.2}, {id:'n2', texto:'Llamar a mamá', color:'amarillo', mascotaId: null, x:0.75, y:0.3}])`);
  await O(`__mascotas.desk && 0`);
  await espera(500);
  await P(`app.accion('pomodoro', true)`);
  await espera(4000);
  await O(`(() => { const ex = __mascotas; ex.pets[1].say('hola', 3, true); })()`);
  await foto(overlay, 'o3-pomodoro-notas');
  await P(`app.accion('pomodoro', false)`);
  // recordatorio directo
  await O(`window.__cmd && 0`);
  console.log('ESTADO', await O(`JSON.stringify(__mascotas.pets.map(p => [p.nombre, p.state, p.ropa().join('+'), !!p.carga]))`));
};

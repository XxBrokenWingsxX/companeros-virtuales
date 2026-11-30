// primer plano de cada mascota con cada accesorio y disfraz
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay } = ventanas();
  const O = (c) => js(overlay, c);
  await O(`(async () => { const A = (await desk.inicio()).ajustes; await desk.poner('mascotas', A.mascotas.map((m,i) => ({...m, activo: true, accesorio: 'bufanda'}))); await desk.poner('juguetes', {pelota:false, camita:false, comedero:false, pos:{}}); })()`);
  await espera(3000);
  const fila = `(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.x = 110 + i * 190; p.y = w.ground; p.air = false; p.vx = 0; p.setState('espera', 999); p.ocupada = true; p.dir = 1; p.bubble = null; }); })()`;
  for (const [nombre, prep] of [
    ['bufanda', ``],
    ['gorrito', `__mascotas.pets.forEach(p => p.cfg.accesorio = 'gorrito')`],
    ['lentes', `__mascotas.pets.forEach(p => p.cfg.accesorio = 'lentes')`],
    ['moño', `__mascotas.pets.forEach(p => p.cfg.accesorio = 'moño')`],
    ['santa', `__mascotas.pets.forEach(p => p.cfg.accesorio = 'ninguno'); __mascotas.disfraz = 'santa'`],
    ['fiesta', `__mascotas.disfraz = 'fiesta'`],
    ['bruja', `__mascotas.disfraz = 'bruja'`],
    ['flor', `__mascotas.disfraz = 'flor'`],
    ['corazon', `__mascotas.disfraz = 'corazon'`],
    ['sombrero', `__mascotas.disfraz = 'sombrero'`],
    ['lluvia', `__mascotas.disfraz = null; __mascotas.clima = {tipo:'lluvia', dia:true, temp: 18}`],
    ['sol', `__mascotas.clima = {tipo:'calor', dia:true, temp: 31}`],
  ]) {
    if (prep) await O(prep);
    await O(fila);
    await espera(700);
    await foto(overlay, 'ropa-' + nombre);
  }
};

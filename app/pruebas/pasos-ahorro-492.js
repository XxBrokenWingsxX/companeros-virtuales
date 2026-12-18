// 4.9.2: saltar el 3D sin cambios y tope de resolución del dibujo.
module.exports = async ({ ventanas, js, espera }) => {
  await espera(1800);
  const O = (c) => js(ventanas().overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  const E = `__mascotas.__escena`;
  await O(`desk.poner('mascotas', [{ id: 'a1', kind: 'tibu', nombre: 'Tibu', activo: true, tam: 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 }]).then(() => 0)`);
  await espera(1500);
  // la huella cambia si algo se mueve y no si todo está igual
  const h1 = await O(`${E}.huella()`), h2 = await O(`${E}.huella()`);
  ok('huella estable si nada cambió', h1 === h2, h1 + ' ' + h2);
  await O(`(() => { const o = [...${E}.objs.values()][0]; o.outer.position.x += 5; return 0; })()`);
  ok('la huella cambia si algo se mueve', (await O(`${E}.huella()`)) !== h2);
  // con el salto prendido se cuentan cuadros saltados; apagado, no
  await O(`desk.poner('sistema.saltarCuadros', true).then(() => 0)`).catch(() => {});
  await O(`${E}.saltar = true; ${E}.ultimaHuella = null; ${E}.saltados = 0; 0`);
  await O(`(() => { for (let i = 0; i < 5; i++) ${E}.render(); return 0; })()`);
  ok('con salto prendido, cuadros iguales no se repintan', (await O(`${E}.saltados`)) >= 4, await O(`${E}.saltados`));
  await O(`${E}.saltar = false; ${E}.saltados = 0; (() => { for (let i = 0; i < 5; i++) ${E}.render(); return 0; })()`);
  ok('con salto apagado se pinta siempre', (await O(`${E}.saltados`)) === 0);
  // tope de resolución: nunca pasa de 1.5 con el ajuste prendido
  ok('dpr de los lienzos ≤ 1.5 con el ajuste', (await O(`__mascotas.dpr`)) <= 1.5, await O(`__mascotas.dpr`));
  console.log(res.filter(Boolean).length + '/' + res.length);
  return res.every(Boolean);
};

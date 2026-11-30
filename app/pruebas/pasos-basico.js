module.exports = async ({ ventanas, foto, js, espera }) => {
  const { overlay, panel } = ventanas();
  console.log('INFO', await js(overlay, `JSON.stringify({W: __mascotas.W, pets: __mascotas.pets.map(p => p.nombre + ':' + p.state + ':' + p.w + 'x' + p.h)})`));
  await foto(overlay, 'o1');
  await foto(panel, 'p1');
};

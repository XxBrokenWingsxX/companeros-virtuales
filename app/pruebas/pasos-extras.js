const fs = require('fs'), os = require('os'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(2000);
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(200); }
  await P(`app.accion('recordatorio', {texto:'¡Toma agua! 💧', tipo:'agua'})`);
  await espera(5000); await foto(overlay, 'x1-recordatorio');
  // descarga real: escribir un archivo en Descargas
  const dl = (await P(`app.inicio().then(a => a.descargas || '')`)) || os.homedir();
  fs.writeFileSync(path.join(os.homedir(), 'receta-pastel.pdf'), Buffer.alloc(50000, 1));
  await espera(9000); await foto(overlay, 'x2-descarga');
  for (let i = 0; i < 4; i++) await P(`app.accion('cpu', 95)`);
  await P(`app.accion('clima', {tipo:'lluvia', temp: 14})`);
  await espera(3500); await foto(overlay, 'x3-cpu-lluvia');
  await P(`app.accion('clima', {tipo:'nieve', temp: -2})`);
  await P(`app.accion('galleta')`); await P(`app.accion('galleta')`);
  await O(`__mascotas.pets.forEach(p => p.hambre = 0.9)`);
  await espera(9000); await foto(overlay, 'x4-nieve-comer');
  console.log('ESTADO', await O(`JSON.stringify({g: __mascotas.vida.galletas, pets: __mascotas.pets.map(p => [p.nombre, p.state, +p.hambre.toFixed(2), p.ropa().join('+'), p.carga||''])})`));
};

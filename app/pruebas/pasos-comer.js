const fs = require('fs'), os = require('os'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(2000);
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(200); }
  await P(`app.accion('galleta')`); await P(`app.accion('galleta')`);
  await O(`__mascotas.pets.forEach(p => p.hambre = 0.9); window.__comio = []; setInterval(() => __mascotas.pets.forEach(p => p.state === 'comer' && !__comio.includes(p.nombre) && __comio.push(p.nombre)), 100)`);
  fs.writeFileSync(path.join(os.homedir(), 'foto-boda.jpg'), Buffer.alloc(40000, 2));
  await espera(9000);
  console.log('DESCARGA', await O(`JSON.stringify(__mascotas.pets.map(p => p.carga||''))`));
  for (let k = 0; k < 6; k++) { await espera(5000); if (await O(`__comio.length >= 2`)) break; }
  await foto(overlay, 'x5-comer');
  console.log('COMIO', await O(`JSON.stringify({comio: __comio, hambre: __mascotas.pets.map(p => +p.hambre.toFixed(2))})`));
};

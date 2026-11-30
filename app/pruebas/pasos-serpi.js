const fs = require('fs');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  for (const acc of ['ninguno', 'gorrito', 'moño', 'lentes', 'bufanda']) {
    const u = await P(`import('./miniaturas.js').then(m => m.miniatura('serpi', '${acc}', 300))`);
    fs.writeFileSync(`../sh/serpi-${acc}.png`, Buffer.from(u.split(',')[1], 'base64'));
  }
  await P(`(async () => { const A = await app.inicio(); await app.poner('mascotas', A.ajustes.mascotas.map(m => ({...m, activo: m.kind === 'serpi' || m.kind === 'capi'}))); })()`);
  await espera(6000);
  await O(`(() => { const s = __mascotas.pets.find(p => p.kind === 'serpi'); s.x = 500; s.goTo(1400, () => {}, 1); })()`);
  console.log('SERPI0', await O(`(() => { const s = __mascotas.pets.find(p => p.kind === 'serpi'); return [s.state, s.air, s.targetX, s.x, s.mode, s.ocupada].join(','); })()`));
  await espera(1200); await foto(overlay, 'serpi-repta1');
  console.log('SERPI1', await O(`(() => { const s = __mascotas.pets.find(p => p.kind === 'serpi'); return [s.state, s.air, s.targetX, s.x, s.mode].join(','); })()`));
  await espera(500); await foto(overlay, 'serpi-repta2');
  console.log('SERPI', await O(`JSON.stringify(__mascotas.pets.map(p => [p.nombre, p.state, Math.round(p.x)]))`));
};

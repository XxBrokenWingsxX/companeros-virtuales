const fs = require('fs');
module.exports = async ({ ventanas, js, espera }) => {
  const { panel } = ventanas();
  const url = await js(panel, `import('./miniaturas.js').then(m => m.miniatura('capi','ninguno',512))`);
  fs.writeFileSync('build/capi-512.png', Buffer.from(String(url).split(',')[1], 'base64'));
  console.log('ICONO OK');
};

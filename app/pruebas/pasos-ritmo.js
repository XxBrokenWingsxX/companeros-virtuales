// Deja a las mascotas vivir solas unos minutos y cuenta cuánto tiempo pasan en cada ritmo de cuadros.
module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel.hide(); await O(`__mascotas.tiempoFps = {}; 0`);
  await espera(Number(process.env.MIN || 3) * 60000);
  const t = await O(`__mascotas.tiempoFps`); const tot = Object.values(t).reduce((a, b) => a + b, 0);
  const prom = Object.entries(t).reduce((a, [k, v]) => a + k * v, 0) / tot;
  console.log('RITMO', JSON.stringify(Object.fromEntries(Object.entries(t).map(([k, v]) => [k + 'fps', Math.round(100 * v / tot) + '%']))), 'promedio', prom.toFixed(1), 'fps vs 60 antes');
};

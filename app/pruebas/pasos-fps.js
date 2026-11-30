// Revisa el límite de cuadros por segundo (sin el costo del 3D por software del contenedor).
module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel.hide();
  await O(`__mascotas.__escena.render = () => {}; 0`);
  const fps = async (ms = 4000) => { const a = await O(`__mascotas.cuadros`); await espera(ms); return ((await O(`__mascotas.cuadros`)) - a) / (ms / 1000); };
  await O(`__mascotas.pets.forEach(p => p.state === 'sleep' && p.wake?.()); 0`); await espera(600);
  console.log('FPS despiertas', (await fps()).toFixed(1));
  await O(`__mascotas.pets[0].jump(900, true); 0`); console.log('FPS brincando', (await fps(500)).toFixed(1));
  await O(`__mascotas.pets.forEach(p => p.sleep?.()); 0`); await espera(2500);
  console.log('FPS dormidas', (await fps()).toFixed(1), await O(`JSON.stringify(__mascotas.pets.map(p=>p.state))`));
  await P(`app.poner('mascotas', [])`).catch(() => {});
  await O(`__mascotas.pets.forEach(p => p.oculto = true); 0`); await espera(2500);
  console.log('FPS ninguna a la vista', (await fps()).toFixed(1));
};

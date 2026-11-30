module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel.hide();
  const cuenta = {};
  for (let i = 0; i < 120; i++) {
    const r = await O(`JSON.stringify(__mascotas.pets.filter(p=>!p.oculto).map(p => p.state + (p.air ? '+air' : '')))`);
    for (const s of JSON.parse(r)) cuenta[s] = (cuenta[s] || 0) + 1;
    await espera(1000);
  }
  console.log('ESTADOS', JSON.stringify(cuenta));
};

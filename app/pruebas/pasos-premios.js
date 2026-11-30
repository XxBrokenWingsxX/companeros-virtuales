// solo las fotos de los premios por nivel en todas las especies, de 3/4 y de lado
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`(async () => { const d = await app.inicio(); await app.poner('rutinas.activo', false); await app.poner('mascotas', d.ajustes.mascotas.map(m => ({ ...m, activo: true }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })(); 0`);
  await espera(4000);
  for (const premio of (process.env.PREMIOS || 'capita,alitas').split(',')) {
    for (const dir of [1, -1]) {
      await O(`(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.cfg.premio = '${premio}'; p.cfg.accesorio = 'ninguno'; p.x = 110 + i * 190; p.y = w.ground; p.air = false; p.vx = 0; p.setState('espera', 999); p.ocupada = true; p.dir = ${dir}; p.bubble = null; }); return 0; })()`);
      await espera(1000);
      await foto(overlay, `premio-${premio}-${dir > 0 ? 'der' : 'izq'}`);
    }
  }
};

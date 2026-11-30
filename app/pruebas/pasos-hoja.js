// Hoja de contacto: los 9 peluches, uno por especie, de frente y de lado, a mediodía y sin nada más.
// Variables: PREMIO (corona, capita, alitas, aureola), ACC (moño, gorrito, lentes, bufanda), FOTO (nombre).
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  const kinds = ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'murloc', 'serpi'];
  await P(`(async () => { const d = await app.inicio(); await app.poner('rutinas.activo', false); const base = d.ajustes.mascotas[0]; await app.poner('mascotas', ${JSON.stringify(kinds)}.map((k, i) => ({ ...base, id: 'h' + i, kind: k, nombre: k, activo: true, tam: 'mediano', accesorio: 'ninguno' }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })(); 0`);
  await espera(5000);
  const premio = process.env.PREMIO || '', acc = process.env.ACC || 'ninguno';
  await O(`(() => { const w = __mascotas; const n = new Date(); w.relojExtra = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12, 0, 0) - n; return 0; })()`);
  for (const dir of [1, -1]) {
    await O(`(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.cfg.premio = ${JSON.stringify(premio)} || undefined; p.cfg.accesorio = ${JSON.stringify(acc)}; p.x = 105 + i * 200; p.y = w.ground; p.air = false; p.vx = 0; p.setState('espera', 999); p.ocupada = true; p.dir = ${dir}; p.bubble = null; }); return 0; })()`);
    await espera(1500);
    await foto(overlay, `${process.env.FOTO || 'hoja'}-${dir > 0 ? 'der' : 'izq'}`);
  }
};

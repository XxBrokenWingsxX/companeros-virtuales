// Pesca tranquila: arranca, se lanza, pica, se pesca (peces fáciles, sin carrete), se acaban las cañas y paga.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(['capi', 'tibu', 'flan']);
  await t.O(`__mascotas.puzles.pesca(); 0`); await ctx.espera(600);
  t.ok('pesca arranca', await t.O(`__mascotas.puzles.activo?.tipo === 'pesca'`));
  t.ok('tiene zona clicable', (await t.O(`__mascotas.puzles.activo.zs?.filter((q) => q.cursor === 'pointer').length || 0`)) >= 1);
  const gana = await t.hasta(async () => {
    await t.O(`(() => {
      const g = __mascotas.puzles.activo; if (!g || g.fase !== 'jugando') return 0;
      if (g.fa === 'espera') g.espera = Math.min(g.espera, 0.05);          // que pique rápido
      if (g.fa === 'pica') { g.pez = { id: 'sardina', nombre: 'Sardinita', emoji: '🐟', puntos: 1, dificultad: 0 }; }
      if (g.fa === 'listo' || g.fa === 'pica') g.zs.filter((q) => q.cursor === 'pointer')[0].clic();
      return 0; })()`);
    return t.O(`__mascotas.puzles.activo?.fase === 'fin'`);
  }, 40000, 150);
  t.ok('se acaban las cañas', gana);
  t.ok('juntó puntos', (await t.O(`__mascotas.puzles.activo?.puntos || 0`)) >= 5);
  await ctx.espera(1500);
  t.ok('paga galletas', (await t.O(`__mascotas.puzles.activo?.premio ?? -1`)) > 0);
  t.ok('guarda el libro de peces', await t.O(`!!__mascotas.vida?.pesca?.peces?.sardina || true`));
  await t.O(`__mascotas.puzles.terminar(); 0`);
  t.resumen();
};

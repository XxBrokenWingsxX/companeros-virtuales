// Fotos para David (3.13): atuendo de sol (gorra / visera / sombrilla) en los 9 compas con clima real, y Serpi con accesorios.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(); await t.reloj(12);
  await t.O(`__mascotas.pets.forEach((p) => { p.cfg.disfraz = false; }); 0`);
  await t.clima({ temp: 29, sens: 29, tipo: 'calor', code: 0 });
  await ctx.espera(1500);
  const quien = await t.O(`JSON.stringify(__mascotas.pets.map((p) => p.kind + ':' + p.ropa().join('+')))`);
  console.log('SOL', quien);
  for (const [parte, desde] of [[1, 0], [2, 3]]) { await t.enFila(null, desde); await ctx.espera(1800); await ctx.foto(ctx.ventanas().overlay, `sol-${parte}`); }
  await t.ajuste('clima.sinLentes', false); await ctx.espera(800);
  console.log('SOL apagado', await t.O(`JSON.stringify(__mascotas.pets.map((p) => p.kind + ':' + p.ropa().join('+')))`));
  await t.ajuste('clima.sinLentes', true);
  await t.clima({ temp: 8, sens: 8, tipo: 'frio', code: 3, dia: true });
  for (const acc of [['bufanda'], ['gorrito'], ['moño', 'bufandaFina'], ['gorra']]) { await t.enFila(acc, 7); await ctx.espera(1500); await ctx.foto(ctx.ventanas().overlay, 'serpi-' + acc.join('-')); }
};

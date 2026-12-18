// Todos los accesorios en los 9 peluches (dos fotos por accesorio, de frente a la derecha).
// LISTA=a,b,c para solo algunos. Usa pruebas/lib.js.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  await t.mascotas();
  await t.reloj(12);
  const lista = (process.env.LISTA || 'gorrito,moño,lentes,bufanda,santa,fiesta,bruja,flor,corazon,gorroDormir,sombrero,corona,aureola,capita,alitas,paraguas,lentesSol,gorroLana,gorroLluvia,sombreroPaja,bufandaGruesa,bufandaFina,gorra,visera,sombrilla,orejitasGato,pantuflas,bata,sombreroJardinero,azada,trinche,floresPelo,pomPom').split(',');
  for (const acc of lista) {
    // en pantalla caben ~6: dos fotos por accesorio (compas 1-6 y compas 4-9) para ver los 9
    for (const [parte, desde] of [[1, 0], [2, 3]]) {
      await t.enFila(acc, desde);
      await ctx.espera(1800);
      await ctx.foto(ctx.ventanas().overlay, `acc-${acc}-${parte}`);
    }
  }
};

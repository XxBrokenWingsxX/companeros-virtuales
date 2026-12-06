// 3.13: con sol fuerte los compas llevan gorra, visera o sombrilla (no lentes); con clima.sinLentes apagado vuelven los lentes de sol.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo(); await t.mascotas(); await t.reloj(12);
  await t.O(`__mascotas.pets.forEach((p) => { p.cfg.disfraz = false; p.cfg.accesorio = 'ninguno'; p.cfg.premio = 'ninguno'; p.setState('espera', 99); p.air = false; }); 0`);
  await t.clima({ temp: 29, sens: 29, tipo: 'calor', code: 0 });
  const ropas = async () => JSON.parse(await t.O(`JSON.stringify(__mascotas.pets.map((p) => p.ropa()))`));
  let r = await ropas();
  t.ok('nadie lleva lentes de sol por defecto', r.every((x) => !x.includes('lentesSol')), JSON.stringify(r));
  t.ok('todos llevan algo contra el sol', r.every((x) => x.some((a) => ['gorra', 'visera', 'sombrilla'].includes(a))), JSON.stringify(r));
  const tipos = new Set(r.flat().filter((a) => ['gorra', 'visera', 'sombrilla'].includes(a)));
  t.ok('hay variedad (al menos 2 de las 3 opciones)', tipos.size >= 2, [...tipos].join());
  await t.ajuste('clima.sinLentes', false);
  r = await ropas();
  t.ok('apagado: vuelven los lentes de sol', r.every((x) => x.includes('lentesSol')), JSON.stringify(r));
  t.resumen();
};

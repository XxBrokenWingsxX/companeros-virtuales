// 3.20.0 "Escritorio con vida": íconos de mentiras, posar en capturas y el guardián en el panel.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo();
  await t.mascotas(['capi', 'tibu', 'flan']);
  await t.ajuste('escritorio.iconos', true); await t.ajuste('escritorio.posar', true);
  await t.reloj(14);
  // ícono falso: la app solo lo lee, jamás lo toca
  await t.O(`(() => { const w = __mascotas; w.desk = { ...w.desk, escondites: async () => ({ iconos: [{ x: 600, y: 400, w: 64, h: 64 }] }) }; return 0; })()`);
  t.ok('visitar un ícono pone a alguien a trabajar', await t.O(`__mascotas.escritorioVivo.visitar().then((v) => v)`));
  t.ok('esa mascota queda ocupada mientras actúa', await t.O(`__mascotas.pets.some((p) => p.ocupada)`));
  t.ok('y se libera sola después', await t.hasta(() => t.O(`__mascotas.pets.every((p) => !p.ocupada)`), 30000, 500));
  // posar
  t.ok('al sacar una captura posan dos compas', (await t.O(`__mascotas.escritorioVivo.posar()`)) === 2);
  t.ok('con "posar" apagado no hacen nada', await (async () => { await t.hasta(() => t.O(`__mascotas.pets.every((p) => !p.ocupada)`), 20000, 500); await t.ajuste('escritorio.posar', false); await t.O(`new Promise((r) => setTimeout(r, 400))`); return (await t.O(`__mascotas.escritorioVivo.posar()`)) === 0; })());
  await t.ajuste('escritorio.posar', true);
  // no molestar: nadie se mueve por íconos
  await t.hasta(() => t.O(`__mascotas.pets.every((p) => !p.ocupada)`), 20000, 500);
  t.ok('en "no molestar" no visitan íconos', await t.O(`(() => { const w = __mascotas; w.dnd = true; return w.escritorioVivo.visitar().then((v) => { w.dnd = false; return v === false; }); })()`));
  // panel
  t.ok('el panel tiene el guardián de Descargas', await t.P(`!!document.querySelector('#btn-guardian-ver') && !!document.querySelector('[data-ruta="escritorio.guardian"]')`));
  t.ok('el panel puede pedir el plan del guardián', await t.P(`app.guardian.plan().then((d) => Array.isArray(d.plan) && typeof d.total === 'number')`));
  t.resumen();
};

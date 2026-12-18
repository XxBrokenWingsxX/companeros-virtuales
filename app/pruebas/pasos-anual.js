// 4.10: cumpleaños de los compas (fiesta, pastel, galletas, una vez al día) y tarjeta del álbum del año en el panel.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  await t.listo(); await t.sinDisfrazDeTemporada();
  const G = global.__anual;
  const d = JSON.parse(await t.P(`app.inicio().then((d) => JSON.stringify({ m: d.ajustes.mascotas.map((x) => x.id), g: d.vida.galletas || 0 }))`));
  const id = d.m[0];
  G.anual.registrar(d.m.map((x) => ({ id: x })));
  t.ok('el compa tiene fecha de llegada', !!G.anual.datos().cumples[id]);
  // sin año cumplido no hay fiesta
  G.revisarCumples(); await t.espera(800);
  t.ok('el día que llega no hay cumpleaños', !G.anual.yaFelicitado());
  // lo "adoptamos" hace un año hoy mismo
  const f = new Date(); f.setFullYear(f.getFullYear() - 1); const ymd = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  G.anual.ponerFecha(id, ymd);
  G.revisarCumples(); await t.espera(2200);
  t.ok('se felicita y queda marcado el día', G.anual.yaFelicitado());
  t.ok('regalo de galletas', (await t.P(`app.inicio().then((d) => d.vida.galletas || 0)`)) >= d.g + 25);
  const pastel = await t.O(`__mascotas.pets.some((p) => p.cfg.id === ${JSON.stringify(id)} && p.carga === '🎂')`);
  t.ok('el cumpleañero trae su pastel', pastel);
  const antes = await t.P(`app.inicio().then((d) => d.vida.galletas || 0)`);
  G.revisarCumples(); await t.espera(300);
  t.ok('no se repite el mismo día', (await t.P(`app.inicio().then((d) => d.vida.galletas || 0)`)) === antes);
  // apagado: no felicita
  G.anual.datos().cumpleHecho = ''; await t.ajuste('fechas.cumpleCompas', false);
  G.revisarCumples(); t.ok('apagado no felicita', !G.anual.yaFelicitado());
  await t.ajuste('fechas.cumpleCompas', true);
  // álbum del año en el panel
  G.anual.galletas('regalo diario', 12); G.anual.encendida();
  await t.P(`document.querySelector('[data-tab=album]').click()`); await t.espera(900);
  const txt = await t.P(`document.querySelector('#album-anual')?.hidden === false ? document.querySelector('#album-anual').textContent : ''`);
  t.ok('el álbum del año se ve en el panel', /Tu año/.test(txt) && /galletas ganadas/.test(txt), txt.slice(0, 80));
  await t.ajuste('fechas.albumAnual', false); await t.P(`document.querySelector('[data-tab=album]').click()`); await t.espera(700);
  t.ok('apagado se esconde', await t.P(`document.querySelector('#album-anual').hidden === true`));
  await t.ajuste('fechas.albumAnual', true);
  t.resumen();
};

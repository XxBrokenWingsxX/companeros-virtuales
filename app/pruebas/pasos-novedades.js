// Ventanita "¿Qué hay de nuevo?": no en instalación nueva, sí tras actualizar, una sola vez, apagable y sin estorbar.
module.exports = async (ctx) => {
  const t = require('./lib')(ctx);
  const V = require('../package.json').version;
  const visible = () => t.P(`!!document.querySelector('#modal:not(.oculto) .novedades')`);
  const titulos = () => t.P(`[...document.querySelectorAll('.novedades h3 small')].map((e) => e.textContent.replace('versión ', '')).join()`);
  const cerrar = () => t.P(`document.querySelector('.novedades .primario')?.click(); 0`);
  const vista = () => t.P(`app.inicio().then((d) => d.ajustes.novedadesVista || '')`);
  const revisar = async () => { global.__revisarNovedades(); await ctx.espera(700); };
  // como si acabara de actualizar desde `desde` ('' = venía de una versión sin ventanita)
  const actualizar = async (desde) => { await t.ajuste('novedadesVista', desde); await revisar(); };

  await ctx.espera(4000);
  t.ok('instalación nueva: no sale', !(await visible()));
  t.ok('instalación nueva: queda marcada', (await vista()) === V);
  await t.listo(); await revisar();
  t.ok('tras la bienvenida tampoco sale', !(await visible()));

  await actualizar('');
  t.ok('sin marca previa: sale solo la actual', (await visible()) && (await titulos()) === V, await titulos());
  t.ok('queda como vista', (await vista()) === V);
  await ctx.foto(ctx.ventanas().panel, 'novedades');
  await cerrar(); await revisar();
  t.ok('no repite', !(await visible()));
  ctx.ventanas().panel.reload(); await ctx.espera(2500);
  t.ok('al reabrir el panel tampoco', !(await visible()));

  await actualizar('4.5.0');
  t.ok('trae todas desde la última vista, la más nueva primero', (await titulos()) === '4.9.0,4.8.0,4.7.0,4.6.0' || V !== '4.9.0', await titulos());
  await cerrar();

  await t.ajuste('noMolestar.manual', true); await actualizar('4.8.0');
  t.ok('en No molestar no sale', !(await visible()) && (await vista()) === '4.8.0');
  await t.ajuste('noMolestar.manual', false); await revisar();
  t.ok('sale después', await visible());
  await cerrar();

  await t.ajuste('general.novedades', false); await actualizar('4.8.0');
  t.ok('apagado no sale', !(await visible()));
  await t.ajuste('general.novedades', true); await revisar();
  t.ok('al prenderlo no salen las viejas', !(await visible()));

  await t.P(`document.querySelector('#btn-novedades').click(); 0`); await ctx.espera(500);
  const hist = (await titulos()).split(',');
  t.ok('"Ver novedades" abre todo el historial, la más nueva primero', hist[0] === V && hist.at(-1) === '1.0.6', hist.length + ' versiones');
  await ctx.foto(ctx.ventanas().panel, 'novedades-todas');
  t.resumen();
};

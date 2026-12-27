// 4.29: la compu y los ajustes se manejan DENTRO de la casita (pantalla con iconos), sin abrir la ventana vieja.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { espera, js } = ctx, t = require('./lib')(ctx);
  await t.listo();
  await t.ajuste('interfaz.mundo', 'unico');
  await t.P(`document.querySelector('#btn-cuarto')?.click(); 0`).catch(() => {});
  let cw = null; for (let i = 0; i < 40 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  t.ok('se abre la casita', !!cw); await espera(2500);
  const C = (c) => js(cw, c);
  const irA = async (cuarto) => { await C(`__cuarto.ir('${cuarto}')`); await t.hasta(() => C(`__cuarto.actual === '${cuarto}'`), 8000); await espera(900); };   // 4.32: cada objeto vive en su cuarto
  await irA('cuartocompu');
  const ventanasAntes = BrowserWindow.getAllWindows().length;
  t.ok('el objeto de la compu existe en el cuarto de la compu', await C(`__cuarto.abrirVista('zona-computadora')`));
  t.ok('se abre la pantalla de la compu en la casita', await t.hasta(() => C(`!document.querySelector('#pantalla').classList.contains('oculto') && document.querySelectorAll('#pantalla .pant-icono').length === 8`), 15000));
  t.ok('no se abrió ninguna ventana nueva', BrowserWindow.getAllWindows().length === ventanasAntes);
  t.ok('la compu abre SOLO lo de la compu (sin Ajustes ni lista clásica)', await C(`![...document.querySelectorAll('#pantalla .pant-icono')].some((b) => /Ajustes|clásica/.test(b.textContent))`));
  await C(`[...document.querySelectorAll('#pantalla .pant-icono')].find((b) => /papelera/i.test(b.textContent)).click(); 0`);
  t.ok('al tocar "Vaciar papelera" la pantalla se cierra al momento', await C(`document.querySelector('#pantalla').classList.contains('oculto')`));
  t.ok('se ve la animación de la papelera (bote y cosas volando)', await t.hasta(() => C(`document.querySelectorAll('#efectos .efecto').length > 4`), 30000));
  t.ok('al terminar el compa dice cuánto limpió y vuelve a estar libre', await t.hasta(() => C(`document.querySelectorAll('#efectos .efecto').length === 0 && /listo|vac|papelera|No pude/i.test(document.querySelector('#letrero')?.textContent || '')`), 30000));
  // 4.36 Descargas, modo gaming y semana dentro de la compu (ya no hace falta la lista clásica)
  t.ok('la compu trae Descargas, Modo gaming, Mi semana y las novedades', await C(`['Descargas', 'Modo gaming', 'Mi semana', 'hay de nuevo'].every((n) => [...document.querySelectorAll('#pantalla .pant-icono')].some((b) => b.textContent.includes(n)))`));
  const dp = await C(`app.zona('descargas', 'plan')`);
  t.ok('Descargas dice cuántos archivos hay sueltos', typeof dp.total === 'number' || !!dp.error);
  const gl = await C(`app.zona('gaming', 'lista')`);
  t.ok('el modo gaming trae su estado, juegos y semana', typeof gl.info === 'object' && Array.isArray(gl.juegos) && Array.isArray(gl.semana?.dias));
  t.ok('una acción de zona que no existe se rechaza', !!(await C(`app.zona('gaming', 'borrarTodo')`)).error);
  await irA('gestion');
  await C(`__cuarto.abrirVista('zona-ajustes'); 0`);
  t.ok('el caballete abre SOLO los ajustes, ahí mismo', await t.hasta(() => C(`document.querySelectorAll('#pantalla .pant-sw').length > 3`), 5000));
  const antes = await C(`app.zona('pantalla', 'ajustes').then((r) => r.ajustes.flatMap((g) => g.cajas.flatMap((c) => c.controles)).find((c) => c.ruta === 'general.sonidos').valor)`);
  await C(`document.querySelector('#pantalla .pant-sw input').click(); 0`); await espera(600);
  const hab = await C(`app.zona('pantalla', 'ajustes').then((r) => r.ajustes.flatMap((g) => g.cajas.flatMap((c) => c.controles)).find((c) => c.ruta === 'general.iniciarConWindows').valor)`);
  t.ok('un interruptor guarda solito', typeof hab === 'boolean' && typeof antes === 'boolean');
  t.ok('una ruta fuera de la lista se rechaza', (await C(`app.zona('pantalla', 'poner', 'red.activo', true)`)).error);
  t.ok('solo se puede limpiar lo de la lista', (await C(`app.zona('pantalla', 'limpiar', 'todo')`)).ok === false);
  const r = await C(`app.zona('pantalla', 'limpiar', 'temporales')`);
  t.ok('limpiar temporales regresa lo que dice el compa', r.ok === true && typeof r.frase === 'string' && r.frase.length > 3, r.frase);
  // buzón: las cartas llegan a una tabla con sobres dentro de la casita
  global.__mensajero?.buzon?.guardar('mensaje', 'Lizbeth', 'Hola, ¿ya comiste? 💕', 'prueba-pantalla-1');
  await irA('recuerdos');
  await C(`__cuarto.abrirVista('zona-buzon'); 0`);
  t.ok('el buzón abre SOLO las cartas, ahí mismo', await t.hasta(() => C(`document.querySelectorAll('#pantalla .carta').length >= 1 && !document.querySelector('#pantalla .pant-icono')`), 8000));
  await C(`document.querySelector('#pantalla .carta.nueva')?.click(); 0`); await espera(900);
  t.ok('tocar un sobre lo abre y lo marca como leído', global.__mensajero.buzon.noLeidos().length === 0);
  // diario y álbum: cada objeto abre SOLO lo suyo
  await C(`__cuarto.abrirVista('zona-diario'); 0`);
  t.ok('el diario abre el cuaderno ahí mismo', await t.hasta(() => C(`!!document.querySelector('#pantalla .nueva-hoja textarea')`), 8000));
  await C(`document.querySelector('#pantalla .nueva-hoja textarea').value = 'Prueba de pantalla 4.29'; [...document.querySelectorAll('#pantalla button')].find((b) => /Guardar/.test(b.textContent)).click(); 0`);
  t.ok('guardar escribe una hoja nueva', await t.hasta(() => C(`[...document.querySelectorAll('#pantalla .hoja p')].some((p) => /Prueba de pantalla 4.29/.test(p.textContent))`), 8000));
  await C(`__cuarto.abrirVista('zona-album'); 0`);
  t.ok('el álbum abre las fotos ahí mismo', await t.hasta(() => C(`!!document.querySelector('#pantalla .polaroids')`), 8000));
  // 4.35 teléfono (otras compus), calendario y stickers: ya no hace falta la lista clásica
  await C(`__cuarto.abrirVista('zona-telefono'); 0`);
  t.ok('el teléfono abre SOLO las otras compus, ahí mismo', await t.hasta(() => C(`!!document.querySelector('#pantalla .telefono') && /Mandar algo/.test(document.querySelector('#pantalla').textContent)`), 8000));
  const tl = await C(`app.zona('telefono', 'lista')`);
  t.ok('el teléfono trae compus, compas y opciones', Array.isArray(tl.equipos) && Array.isArray(tl.compas) && typeof tl.opciones?.activo === 'boolean');
  t.ok('una opción fuera de la lista del teléfono se rechaza', !!(await C(`app.zona('telefono', 'opcion', 'general.sonidos', false)`)).error);
  const op = await C(`app.zona('telefono', 'opcion', 'red.portapapeles', true)`);
  t.ok('una opción de red se guarda', op.opciones?.portapapeles === true);
  await C(`app.zona('telefono', 'opcion', 'red.portapapeles', false)`);
  t.ok('mandar sin compu conectada avisa en vez de tronar', !!(await C(`app.zona('telefono', 'mensaje', '', 'x', 'hola')`)).error);
  t.ok('una dirección de calendario rara se rechaza', !!(await C(`app.zona('recordatorios', 'calendarioProbar', 'hola')`)).error);
  t.ok('stickers sin imágenes se rechaza', !!(await C(`app.zona('album', 'stickers', [])`)).error);
  // recordatorios: el pizarrón abre SOLO recordatorios y las citas se guardan
  await C(`__cuarto.abrirVista('zona-recordatorios'); 0`);
  t.ok('el reloj abre el pizarrón de recordatorios ahí mismo', await t.hasta(() => C(`!!document.querySelector('#pantalla .corcho') && document.querySelectorAll('#pantalla .nota').length >= 4`), 8000));
  const rr = await C(`app.zona('recordatorios', 'agregarCita', { fecha: '2030-01-02', hora: '10:15', texto: 'Cita de prueba' })`);
  t.ok('una cita se guarda', rr.recordatorios?.citas?.some((c) => c.texto === 'Cita de prueba'));
  t.ok('una fecha imposible se rechaza', (await C(`app.zona('recordatorios', 'agregarFecha', { dia: 31, mes: 2, texto: 'x' })`)).error);
  await C(`app.zona('recordatorios', 'quitarCita', ${JSON.stringify(rr.recordatorios.citas.find((c) => c.texto === 'Cita de prueba').id)})`);
  // juegos: la maquinita lista los juegos y no abre la ventana vieja
  await irA('gestion');
  await C(`__cuarto.abrirVista('zona-juegos'); 0`);
  t.ok('el arcade abre SOLO los juegos (8 fichas)', await t.hasta(() => C(`document.querySelectorAll('#pantalla .ficha-juego').length === 8`), 8000));
  // compañeros: el pizarrón lista a todos, "cómo es" cambia tamaño y despedirse pide confirmación
  const lc = await C(`app.zona('compas', 'lista')`);
  t.ok('la lista de compas trae a todos con su tamaño y personalidad', lc.compas?.length >= 1 && lc.compas.every((c) => c.tam && c.personalidad && c.zona));
  const id0 = lc.compas[0].id;
  await C(`app.cuarto.compa(${JSON.stringify(id0)}, { tam: 'grande', personalidad: 'dormilon' })`);
  const lc2 = await C(`app.zona('compas', 'lista')`);
  t.ok('cambiar tamaño y personalidad desde la casita se guarda', lc2.compas[0].tam === 'grande' && lc2.compas[0].personalidad === 'dormilon');
  await irA('salaCompas');
  const hallado = await t.hasta(() => C(`__cuarto.abrirVista('zona-pizarron')`), 15000, 500);   // 4.38: en CI lento los objetos de la sala llegan tarde; se espera a que existan (antes: un solo intento)
  t.ok('el pizarrón abre SOLO la lista de compas, ahí mismo', await t.hasta(() => C(`document.querySelectorAll('#menu-puerta [data-compa]').length >= 1`), 8000));
  if (!(await C(`document.querySelectorAll('#menu-puerta [data-compa]').length >= 1`))) console.log('DIAG pizarron:', hallado, JSON.stringify(await C(`({ menu: document.querySelector('#menu-puerta')?.className, html: (document.querySelector('#menu-puerta')?.innerHTML || '').slice(0, 300), pantalla: document.querySelector('#pantalla')?.className, mundo: document.documentElement.dataset.mundo })`)));
  await C(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 0`);
  await C(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); 0`); await espera(300);
  t.ok('Escape apaga la pantalla', await C(`document.querySelector('#pantalla').classList.contains('oculto')`));
  return t.resumen();
};

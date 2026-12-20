// S11: llega una carta de otra compu → un compa la lleva caminando al buzón de la casita (mundo único). Apagable: casa.mensajero.
const { BrowserWindow } = require('electron');
module.exports = async (ctx) => {
  const { js, espera } = ctx, t = require('./lib')(ctx);
  await t.listo();
  const G = global.__mensajero;
  const ventana = (f) => BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.getURL().includes(f));
  await t.mascotas(['capi', 'tibu'], { activo: false, enCasa: true });   // viven en la casita
  t.ok('casa.mensajero arranca en true', await t.P(`app.inicio().then((d) => d.ajustes.casa.mensajero === true)`));
  t.ok('el panel tiene su interruptor', await t.P(`!!document.querySelector('[data-ruta="casa.mensajero"]')`));
  // fechas especiales: una fecha propia de hoy → fiesta + tarjetita al buzón (una sola vez); apagado: solo el disfraz
  const hoy = new Date();
  await t.ajuste('fechas.especiales', [{ dia: hoy.getDate(), mes: hoy.getMonth() + 1, texto: 'nuestro aniversario', anio: hoy.getFullYear() - 3 }]);
  const f = await t.O(`desk.fechaHoy()`).catch(() => null);
  t.ok('la fecha propia de hoy trae fiesta y años', !!f && f.fiesta === true && /3 años/.test(f.texto), JSON.stringify(f));
  await t.ajuste('fechas.fiestas', false);
  const g2 = await t.O(`desk.fechaHoy()`);
  t.ok('con fiestas apagadas queda el disfraz, sin fiesta', g2.disfraz === 'fiesta' && g2.fiesta === false);
  await t.ajuste('fechas.fiestas', true); await t.ajuste('fechas.especiales', []);
  await t.ajuste('interfaz.mundo', 'unico');
  await t.hasta(() => !ventana('panel.html'), 8000);
  require('electron').ipcMain.emit('accion', {}, { tipo: 'panel' });
  t.ok('abre la casita', await t.hasta(() => !!ventana('cuarto.html'), 15000));
  const cw = ventana('cuarto.html'), C = (c) => js(cw, c).catch((e) => { console.log('FALLO JS', c, e.message); throw e; });
  await t.hasta(() => js(cw, `__cuarto.actual === 'gestion'`).catch(() => false), 20000);   // la casita tarda en cargar await espera(2500);
  // sin cartas de afuera no hay viaje
  t.ok('sin cartas no hay viaje', (await C(`__cuarto.estado.mundo`)) === 'unico' && G.mensajero.siguiente(G.buzon.lista(), []) === null);
  G.buzon.guardar('mensaje', 'Liz', 'hola desde la otra compu', 'prueba-1');
  const v = await C(`app.mensajero.pide()`);
  t.ok('llega una carta: main arma el viaje', !!v && v.n === 1 && v.pasos.some((p) => p.hacer === 'dejar'), JSON.stringify(v));
  t.ok('hay compas en la casita para llevarla', (await C(`__cuarto.mascotas.size`)) >= 1);
  await C(`__cuarto.mensajero().revisar(); 0`);
  t.ok('el compa la entrega y ya no hay otro viaje', await t.hasta(async () => (await C(`app.mensajero.pide()`)) === null, 40000));
  t.ok('el buzón sigue con la carta sin leer (nunca se pierde)', G.buzon.noLeidos().length >= 1);
  G.A().casa.mensajero = false;
  G.buzon.guardar('mensaje', 'Liz', 'otra', 'prueba-2');
  t.ok('apagado no hay viaje', (await C(`app.mensajero.pide()`)) === null);
  G.A().casa.mensajero = true;
  G.A().interfaz.mundo = 'clasico';
  t.ok('en modo clásico tampoco', G.mensajero.siguiente(G.buzon.lista(), []) === null);
  t.resumen();
};

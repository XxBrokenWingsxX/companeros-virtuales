// Fase 3 (Avisos): mensajes nuevos, ordenar Descargas desde el panel (con deshacer) y calendario.
const fs = require('fs'), os = require('os'), path = require('path');
const { app } = require('electron');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await O(`(() => { const d = new Date(); d.setHours(12, 0, 0, 0); __mascotas.relojExtra = d - Date.now(); __mascotas.pets.forEach(p => { p.ocupada = false; if (p.state === 'sleep') p.wake(); p.setState('idle', 1); p.cooldown = 999; }); return 0; })()`);

  // ---------- mensajes ----------
  overlay.webContents.send('command', 'mensaje', { app: 'WhatsApp' });
  const t0 = Date.now(); let vio = false;
  while (Date.now() - t0 < 12000 && !vio) { vio = await O(`__mascotas.pets.some(p => p.carga === '✉️' && /te escribieron en WhatsApp/.test(p.bubble?.text || ''))`); if (!vio) await espera(300); }
  ok('una mascota trae un sobre y dice dónde te escribieron', vio);
  await foto(overlay, 'aviso-mensaje');
  ok('no dice quién ni qué', await O(`__mascotas.pets.every(p => !p.bubble || /^¡te escribieron en WhatsApp! ✉️$/.test(p.bubble.text) || !/WhatsApp/.test(p.bubble.text))`));
  overlay.webContents.send('command', 'mensaje', { app: 'Discord' }); await espera(800);
  ok('no repite avisos seguidos (calma de 1 min)', !(await O(`__mascotas.pets.some(p => /Discord/.test(p.bubble?.text || ''))`)));

  // ---------- Descargas ----------
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'Descargas-'));
  const viejo = Date.now() / 1000 - 3600;
  const nombres = ['vacaciones.jpg', 'recibo luz.pdf', 'Discord Setup.exe', 'rola.mp3', 'clip.mp4', 'fotos.zip', 'cosa.xyz', 'bajando.crdownload'];
  for (const n of nombres) { fs.writeFileSync(path.join(dir, n), n); fs.utimesSync(path.join(dir, n), viejo, viejo); }
  fs.mkdirSync(path.join(dir, 'Compañeros'));
  const original = app.getPath('downloads');   // la que vigila desde que arrancó
  app.setPath('downloads', dir);
  panel.show(); await espera(600);
  await P(`document.querySelector('#menu button[data-tab="compu"]').click(); 0`); await espera(1500);
  ok('dice cuántos archivos sueltos hay', /7 archivos sueltos/.test(await P(`document.querySelector('#ordenar-estado').textContent`)));
  await P(`document.querySelector('#btn-ordenar-ver').click(); 0`); await espera(800);
  const modal = await P(`document.querySelector('#modal-contenido').innerText`);
  ok('enseña cómo quedaría antes de mover', /Así quedarían/.test(modal) && /Fotos/.test(modal) && /Instaladores/.test(modal) && /No se borra nada/.test(modal), modal.slice(0, 200));
  ok('todavía no se movió nada', fs.existsSync(path.join(dir, 'vacaciones.jpg')) && !fs.existsSync(path.join(dir, 'Fotos')));
  await foto(panel, 'ordenar-descargas');
  await P(`[...document.querySelectorAll('#modal-contenido .pie button')].at(-1).click(); 0`);
  let acomodo = false; const t2 = Date.now();
  while (Date.now() - t2 < 4000 && !acomodo) { acomodo = await O(`__mascotas.pets.some(p => /acomodé 7 archivos/.test(p.bubble?.text || ''))`); if (!acomodo) await espera(150); }
  ok('al decir que sí, se acomodan', fs.existsSync(path.join(dir, 'Fotos', 'vacaciones.jpg')) && fs.existsSync(path.join(dir, 'Instaladores', 'Discord Setup.exe')) && fs.existsSync(path.join(dir, 'Otros', 'cosa.xyz')));
  ok('lo que se está bajando y la carpeta de Compañeros no se tocan', fs.existsSync(path.join(dir, 'bajando.crdownload')) && fs.existsSync(path.join(dir, 'Compañeros')));
  ok('una mascota avisa que ya acomodó', acomodo);
  await espera(800);
  ok('aparece el botón de deshacer', await P(`!document.querySelector('#btn-ordenar-deshacer').hidden`));
  await P(`document.querySelector('#btn-ordenar-deshacer').click(); 0`); await espera(500);
  await P(`[...document.querySelectorAll('#modal-contenido .pie button')].at(-1).click(); 0`); await espera(1500);
  ok('deshacer regresa todo como estaba', nombres.every((n) => fs.existsSync(path.join(dir, n))) && !fs.existsSync(path.join(dir, 'Fotos')));

  // oferta de ordenar cuando se juntan muchas
  for (let i = 0; i < 22; i++) { const f = path.join(dir, `foto${i}.png`); fs.writeFileSync(f, 'x'); fs.utimesSync(f, viejo, viejo); }
  await O(`__mascotas.pets.forEach(p => { p.ocupada = false; p.bubble = null; p.letrero = null; p.setState('idle', 1); }); 0`);
  fs.mkdirSync(original, { recursive: true }); const nueva = path.join(original, `nueva-${Date.now()}.pdf`); fs.writeFileSync(nueva, 'contenido');
  const t1 = Date.now(); let ofrece = false;
  while (Date.now() - t1 < 25000 && !ofrece) { ofrece = await O(`__mascotas.pets.some(p => /ordeno tus Descargas/.test(p.letrero || ''))`); if (!ofrece) await espera(500); }
  ok('si hay muchas sueltas, ofrece ordenarlas (sin moverlas)', ofrece && fs.existsSync(path.join(dir, 'foto0.png')));
  await foto(overlay, 'oferta-ordenar');

  // ---------- calendario ----------
  await P(`document.querySelector('#menu button[data-tab="recordatorios"]').click(); 0`); await espera(800);
  ok('caja del calendario visible', await P(`!!document.querySelector('#caja-calendario') && document.querySelector('#caja-calendario').offsetHeight > 0`));
  await P(`document.querySelector('#cal-url').value = 'http://inseguro.com/a.ics'; document.querySelector('#btn-cal-probar').click(); 0`); await espera(1500);
  ok('solo acepta direcciones https y lo dice claro', /https/.test(await P(`document.querySelector('#cal-estado').textContent`)), await P(`document.querySelector('#cal-estado').textContent`));
  ok('se guarda solo en esta compu (ajustes locales)', await P(`app.inicio().then(d => d.ajustes.avisos.calendario.url === 'http://inseguro.com/a.ics' && d.ajustes.avisos.calendario.activo)`));
  await foto(panel, 'calendario');
  await P(`document.querySelector('#menu button[data-tab="ajustes"]').click(); 0`); await espera(500);
  ok('interruptor de mensajes en ajustes', await P(`document.querySelector('[data-ruta="avisos.mensajes"]').checked`));
  fs.rmSync(dir, { recursive: true }); try { fs.rmSync(nueva); } catch {}
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

// Modo gaming simulado (en Linux no hay vigia.ps1): le pasamos lo que diría Windows.
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  const g = global.__gaming;
  const juego = spawn('sleep', ['600']);
  // 1. un navegador en pantalla completa NO es juego
  g.ver({ estado: 3, fg: { pid: juego.pid, nombre: 'chrome', ruta: '' } }); await espera(800);
  ok('chrome en pantalla completa no es juego', !g.estado);
  // 2. juego Direct3D en pantalla completa
  g.ver({ estado: 3, fg: { pid: juego.pid, nombre: 'HollowKnight', ruta: 'C:\\Juegos\\hk.exe' } }); await espera(1500);
  ok('detecta el juego', !!g.estado, JSON.stringify(g.info()));
  ok('anota antes de cambiar (modo-gaming.json)', fs.existsSync(g.archivo));
  ok('ventana de mascotas escondida', !overlay.isVisible() || overlay.getOpacity() === 0);   // según ESTRATEGIA se esconde con hide() o con opacidad 0
  const c1 = await O(`__mascotas.cuadros`); await espera(1500); const c2 = await O(`__mascotas.cuadros`);
  ok('mascotas apagadas de verdad (bucle detenido)', c1 === c2 && await O(`__mascotas.pausaGaming`), `${c1}→${c2}`);
  await P(`document.querySelector('#menu button[data-tab="compu"]').click()`); await espera(1500);
  ok('panel dice que está jugando', /Jugando HollowKnight/.test(await P(`document.querySelector('#gaming-estado').textContent`)), await P(`document.querySelector('#gaming-estado').textContent`));
  ok('botón quitar visible', await P(`!document.querySelector('#btn-quitar-gaming').hidden`));
  await P(`document.querySelector('#caja-gaming').scrollIntoView()`); await espera(300);
  await foto(panel, 'gaming-1-panel');
  // 3. quitar a mano
  await P(`document.querySelector('#btn-quitar-gaming').click()`); await espera(1500);
  ok('quitar ya: regresa todo', !g.estado && !fs.existsSync(g.archivo));
  ok('mascotas vuelven', overlay.isVisible() && !(await O(`__mascotas.pausaGaming`)));
  const c3 = await O(`__mascotas.cuadros`); await espera(800);
  ok('bucle corre otra vez', (await O(`__mascotas.cuadros`)) > c3);
  // 4. otra vez, y el juego se cierra después de un rato → saludo
  g.pantalla = 0; g.ver({ estado: 5, fg: { pid: 1, nombre: 'explorer', ruta: '' } });
  g.ver({ estado: 5, fg: { pid: juego.pid, nombre: 'Celeste', ruta: 'D:\\SteamLibrary\\steamapps\\common\\Celeste\\Celeste.exe' } }); await espera(1200);
  ok('detecta juego de Steam aunque no esté en pantalla completa', g.estado?.juego.nombre === 'Celeste', g.estado?.motivo);
  g.estado.desde = Date.now() - 83 * 60000;
  juego.kill();
  for (let i = 0; i < 30 && g.estado; i++) await espera(500);   // el tic de 5 s lo nota (en Linux a veces tarda en reaparecer el pid)
  ok('al cerrar el juego sale solo', !g.estado);
  await espera(3000);
  ok('mascota pregunta ¿ganaste?', await O(`__mascotas.pets.some(p => /ganaste/.test(p.bubble?.text || '') && p.botones?.length === 2)`), await O(`JSON.stringify(__mascotas.pets.map(p => [p.nombre, p.state, p.bubble?.text, !!p.botones, p.ocupada, p.oculto]))`));
  await foto(overlay, 'gaming-2-saludo');
  await O(`__mascotas.pets.find(p => p.botones)?.botones[0].clic()`); await espera(600);
  ok('responder ¡Sí!', await O(`__mascotas.pets.some(p => /la mejor/.test(p.bubble?.text || ''))`));
  // 5. juego marcado a mano (ventana normal)
  const j2 = spawn('sleep', ['600']);
  await P(`app.poner('gaming.juegos', ['MiJueguito'])`);
  g.ver({ estado: 5, fg: { pid: j2.pid, nombre: 'MiJueguito', ruta: '' } }); await espera(1200);
  ok('juego marcado a mano', g.estado?.motivo === 'marcado');
  await g.salir('manual');
  // 6. apagado en ajustes → no entra
  await P(`app.poner('gaming.activo', false)`);
  g.ver({ estado: 3, fg: { pid: j2.pid, nombre: 'Juego', ruta: '' } }); await espera(800);
  ok('si está apagado no hace nada', !g.estado);
  await P(`app.poner('gaming.activo', true)`);
  // 7. la app se cerró de golpe a media partida → al arrancar regresa todo
  fs.writeFileSync(g.archivo, JSON.stringify({ juego: { pid: j2.pid, nombre: 'X' }, desde: Date.now(), plan: null, prioridad: [], cerrados: [] }));
  ok('recupera tras cierre de golpe', (await g.recuperar()) && !fs.existsSync(g.archivo));
  j2.kill();
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

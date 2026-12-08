// Fase 4 (Gaming 2.0): festejo de LoL con un cliente falso en 127.0.0.1 y la semana en el panel.
const fs = require('fs'), os = require('os'), path = require('path'), https = require('https');
const { execFileSync } = require('child_process');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await O(`(() => { const d = new Date(); d.setHours(12, 0, 0, 0); __mascotas.relojExtra = d - Date.now(); __mascotas.pets.forEach(p => { p.ocupada = false; if (p.state === 'sleep') p.wake(); p.setState('idle', 1); p.cooldown = 999; }); return 0; })()`);

  // cliente de LoL falso (certificado propio, como el de verdad)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'riot-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=127.0.0.1'], { stdio: 'ignore' });
  let gano = true, id = 1001, auth = [];
  const srv = https.createServer({ key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }, (req, r) => {
    auth.push(req.headers.authorization);
    r.setHeader('content-type', 'application/json');
    if (req.url.includes('champion-summary')) return r.end(JSON.stringify([{ id: 222, name: 'Jinx' }]));
    r.end(JSON.stringify({ games: { games: [{ gameId: id, gameCreation: Date.now() - 1800000, gameDuration: 1700, participants: [{ championId: 222, stats: { win: gano, kills: 8, deaths: 2, assists: 10 } }] }] } }));
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  fs.mkdirSync(path.join(dir, 'Game'));
  fs.writeFileSync(path.join(dir, 'lockfile'), `LeagueClient:1:${srv.address().port}:clavesecreta:https`);
  const ruta = path.join(dir, 'Game', 'League of Legends.exe');
  const partida = async () => {
    const g = global.__gaming;
    await g.entrar({ pid: process.pid, nombre: 'League of Legends', ruta }, 'prueba');
    g.estado.desde = Date.now() - 32 * 60000;
    await g.salir('se cerró el juego');
  };
  const esperarQue = async (cond, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(300); } return false; };

  await partida();
  ok('al ganar, festejan con el campeón y el KDA', await esperarQue(`__mascotas.pets.some(p => /GANASTE con Jinx! 🏆 8\\/2\\/10/.test(p.bubble?.text || ''))`), JSON.stringify(await O(`__mascotas.pets.map(p => p.bubble?.text)`)));
  ok('ya no pregunta "¿ganaste?"', !(await O(`__mascotas.pets.some(p => /¿ganaste\\?/.test(p.bubble?.text || ''))`)));
  ok('habló con el cliente con su clave', auth.some((a) => a === 'Basic ' + Buffer.from('riot:clavesecreta').toString('base64')));
  await espera(300); await foto(overlay, 'lol-gano');
  await espera(6000);
  gano = false; id = 1002;
  await O(`__mascotas.pets.forEach(p => { p.bubble = null; p.ocupada = false; }); 0`);
  await partida();
  ok('al perder, apapacho', await esperarQue(`__mascotas.pets.some(p => /apapacho|próxima|siguiente/.test(p.bubble?.text || ''))`));
  await espera(1500); await foto(overlay, 'lol-perdio');
  // sin cliente de LoL: regresa la pregunta de siempre
  fs.rmSync(path.join(dir, 'lockfile'));
  global.__estadisticas.anotar({ juego: 'VALORANT-Win64-Shipping', desde: Math.max(new Date().setHours(0, 0, 0, 0), Date.now() - 3600000), minutos: 75 });

  // panel
  panel.show(); await espera(600);
  await P(`document.querySelector('#menu button[data-tab="compu"]').click(); 0`); await espera(1500);
  await P(`document.querySelector('#caja-semana').scrollIntoView(); 0`); await espera(400);
  const total = await P(`document.querySelector('#semana-total').textContent`);
  ok('la semana suma las partidas', /h/.test(total), total);
  const juegos = await P(`document.querySelector('#semana-juegos').innerText`);
  ok('horas por juego con nombre bonito', /League of Legends/.test(juegos) && /VALORANT/.test(juegos), juegos);
  ok('ganadas y perdidas de LoL', /1 ganada · 1 perdida/.test(await P(`document.querySelector('#semana-lol').textContent`)));
  ok('siete barras (L a D)', (await P(`document.querySelectorAll('#semana-barras .dia').length`)) === 7);
  ok('interruptor para festejar LoL', await P(`document.querySelector('[data-ruta="gaming.lol"]').checked`));
  await foto(panel, 'semana-jugando');
  srv.close(); fs.rmSync(dir, { recursive: true });
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

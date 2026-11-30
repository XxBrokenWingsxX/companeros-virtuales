// node pruebas/gaming2-test.js — estadísticas de la semana y resultado de LoL (cliente falso)
const fs = require('fs'), os = require('os'), path = require('path');
const { crearEstadisticas, nombreBonito } = require('../src/estadisticas');
const lol = require('../src/lol');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const J = JSON.stringify;
(async () => {
  ok(nombreBonito('VALORANT-Win64-Shipping') === 'VALORANT' && nombreBonito('League of Legends') === 'League of Legends' && nombreBonito('Hades2-Win64-Shipping') === 'Hades2' && nombreBonito('javaw') === 'Minecraft', 'nombres bonitos de juegos');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'est-')), arch = path.join(dir, 'juegos.json');
  const jueves = new Date(2026, 10, 26, 20, 0).getTime();   // jueves 26/nov/2026
  const dia = (d, h = 20) => new Date(2026, 10, d, h, 0).getTime();
  let t = jueves; const e = crearEstadisticas(arch, () => t);
  e.anotar({ juego: 'League of Legends', desde: dia(23), minutos: 90 });          // lunes
  e.anotar({ juego: 'VALORANT-Win64-Shipping', desde: dia(24), minutos: 45 });   // martes
  e.anotar({ juego: 'League of Legends', desde: dia(25), minutos: 30 });          // miércoles
  e.anotar({ juego: 'League of Legends', desde: dia(26, 10), minutos: 60 });      // jueves
  e.anotar({ juego: 'League of Legends', desde: dia(20), minutos: 120 });         // viernes pasado: no cuenta en la semana
  e.anotar({ juego: 'x', desde: dia(26), minutos: 0 });                            // menos de un minuto: no se anota
  const s = e.semana();
  ok(s.total === 225 && J(s.dias) === J([90, 45, 30, 60, 0, 0, 0]), 'minutos por día desde el lunes', J(s));
  ok(s.juegos[0].juego === 'League of Legends' && s.juegos[0].min === 180 && s.juegos[1].juego === 'VALORANT', 'horas por juego');
  ok(s.racha === 4 && s.hoy === 3, 'racha de 4 días (lunes a jueves)', s.racha);
  t = dia(27, 9); ok(e.semana().racha === 4, 'si hoy todavía no juega, la racha sigue hasta ayer');
  t = dia(29, 9); ok(e.semana().racha === 0, 'si se salta un día, la racha se corta');
  ok(crearEstadisticas(arch, () => jueves).semana().total === 225, 'se guarda en juegos.json');
  ok(e.anotarLol({ id: '1', gano: true, cuando: jueves }) && !e.anotarLol({ id: '1', gano: true, cuando: jueves }), 'una partida de LoL se cuenta una sola vez');
  t = jueves; e.anotarLol({ id: '2', gano: false, cuando: jueves }); ok(J(e.semana().lol) === J({ ganadas: 1, perdidas: 1 }), 'ganadas y perdidas de la semana');

  // LoL
  const lockDir = path.join(dir, 'Riot Games', 'League of Legends'); fs.mkdirSync(path.join(lockDir, 'Game'), { recursive: true });
  fs.writeFileSync(path.join(lockDir, 'lockfile'), 'LeagueClient:999:54321:secreta:https');
  const rutaJuego = path.join(lockDir, 'Game', 'League of Legends.exe');
  ok(J(lol.leerLockfile(lol.rutasLockfile(rutaJuego))) === J({ puerto: 54321, clave: 'secreta' }), 'lee el lockfile junto al juego');
  ok(lol.leerLockfile([path.join(dir, 'nada')]) === null, 'sin cliente abierto no truena');
  const partida = (id, win) => ({ games: { games: [{ gameId: id, gameCreation: jueves - 1800000, gameDuration: 1700, participants: [{ championId: 222, stats: { win, kills: 8, deaths: 2, assists: 10 } }] }] } });
  let resp = partida(77, true), pedidas = [];
  const pedir = async (lock, ruta) => { pedidas.push([lock.puerto, ruta]); return ruta.includes('champion') ? [{ id: 222, name: 'Jinx' }] : resp; };
  const p = await lol.esperarResultado({ rutaJuego, desde: jueves - 1800000, yaVista: null, pedirFn: pedir, espera: async () => {} });
  ok(p && p.gano && p.campeon === 'Jinx' && p.kills === 8 && p.id === '77', 'lee la última partida y el campeón', J(p));
  ok(pedidas.every(([port]) => port === 54321), 'solo habla con el puerto del cliente local');
  const vieja = await lol.esperarResultado({ rutaJuego, desde: jueves, yaVista: '77', intentos: 3, pedirFn: pedir, espera: async () => {} });
  ok(vieja === null, 'no repite una partida ya festejada');
  ok(lol.esLol('League of Legends') && !lol.esLol('LeagueClientUx'), 'reconoce el juego de LoL (no el cliente)');
  fs.rmSync(dir, { recursive: true });
  console.log('RESUMEN', fallas ? fallas + ' FALLAS' : 'TODO BIEN');
})();

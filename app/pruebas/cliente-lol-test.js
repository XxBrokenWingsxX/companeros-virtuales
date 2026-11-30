// node pruebas/cliente-lol-test.js — en el cliente de LoL los compas siguen visibles; solo se apagan en la partida
const fs = require('fs'), os = require('os'), path = require('path');
const { ModoGaming } = require('../src/gaming');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
const m = new ModoGaming({ carpeta: dir, ajustes: () => ({ activo: true, juegos: [] }), alCambiar: () => {}, nativo: null, windows: false });
const R = 'C:\\Riot Games\\League of Legends\\';
const juego = (nombre, ruta, pantalla = 5) => m.esJuego({ pid: 1, nombre, ruta }, pantalla);

// cliente / lobby / lanzador: NO es juego, aunque viva en Riot Games y aunque Windows diga "pantalla completa"
for (const n of ['LeagueClientUx', 'LeagueClient', 'LeagueClientUxRender', 'RiotClientServices', 'RiotClientUx', 'RiotClientUxRender', 'Riot Client', 'LeagueClientUx.exe'])
  for (const p of [5, 2, 3, 7]) { m.gpuAlta = 5; ok(juego(n, R + n + '.exe', p) === null, `${n} (pantalla ${p}) no activa el modo gaming`, juego(n, R + n + '.exe', p)); }
// la partida de verdad sí
ok(!!juego('League of Legends', R + 'Game\\League of Legends.exe'), 'League of Legends.exe (partida) sí es juego');
ok(!!juego('VALORANT-Win64-Shipping', 'C:\\Riot Games\\VALORANT\\live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe'), 'VALORANT en partida sigue siendo juego');
ok(!!juego('Hades2', 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Hades II\\Hades2.exe'), 'juegos de Steam siguen igual');
// si David marca el cliente a mano como juego, se respeta
const m2 = new ModoGaming({ carpeta: dir, ajustes: () => ({ activo: true, juegos: ['LeagueClientUx'] }), alCambiar: () => {}, nativo: null, windows: false });
ok(m2.esJuego({ pid: 1, nombre: 'LeagueClientUx', ruta: R + 'x.exe' }, 5) === 'marcado', 'un juego marcado a mano se respeta');
// evaluar() con el cliente al frente no entra a modo gaming
m.ver({ estado: 3, fg: { pid: 7, nombre: 'LeagueClientUx', ruta: R + 'LeagueClientUx.exe' } });
ok(m.estado === null && !m.entrando, 'ver() con el cliente al frente no entra a modo gaming');
fs.rmSync(dir, { recursive: true });
console.log('RESUMEN', fallas ? fallas + ' FALLAS' : 'TODO BIEN');
process.exit(fallas ? 1 : 0);

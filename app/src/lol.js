// League of Legends: el resultado de la última partida, leído del cliente de LoL en ESTA compu (LCU).
// El cliente escribe un "lockfile" con su puerto y una clave; solo se habla con 127.0.0.1.
// No se usa ninguna llave de Riot ni se manda nada a internet.
const fs = require('fs');
const path = require('path');
const https = require('https');

function rutasLockfile(rutaJuego) {
  const r = [];
  if (rutaJuego) { const dir = path.dirname(rutaJuego); r.push(path.join(dir, 'lockfile'), path.join(path.dirname(dir), 'lockfile')); }
  for (const u of ['C', 'D', 'E']) r.push(`${u}:\\Riot Games\\League of Legends\\lockfile`);
  return r;
}
// "LeagueClient:1234:54321:clave:https"
function leerLockfile(rutas, leer = (f) => fs.readFileSync(f, 'utf8')) {
  for (const f of rutas) {
    try {
      const [, , puerto, clave, proto] = leer(f).trim().split(':');
      if (/^\d{2,5}$/.test(puerto) && clave && proto === 'https') return { puerto: +puerto, clave };
    } catch {}
  }
  return null;
}

function pedir(lock, ruta) {
  return new Promise((ok, mal) => {
    const req = https.get({
      host: '127.0.0.1', port: lock.puerto, path: ruta, timeout: 8000,
      headers: { Authorization: 'Basic ' + Buffer.from('riot:' + lock.clave).toString('base64'), Accept: 'application/json' },
      // el cliente usa un certificado propio de Riot; como es nuestra propia compu (127.0.0.1) no hay quién se meta en medio
      rejectUnauthorized: false,
    }, (res) => {
      let txt = ''; res.setEncoding('utf8');
      res.on('data', (c) => { txt += c; if (txt.length > 4e6) req.destroy(new Error('respuesta enorme')); });
      res.on('end', () => { if (res.statusCode !== 200) return mal(new Error('LCU ' + res.statusCode)); try { ok(JSON.parse(txt)); } catch (e) { mal(e); } });
    });
    req.on('timeout', () => req.destroy(new Error('LCU no contestó')));
    req.on('error', mal);
  });
}

// la última partida terminada: { id, gano, campeon, kills, deaths, assists, cuando }
async function ultimaPartida(lock, pedirFn = pedir) {
  const h = await pedirFn(lock, '/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=1');
  const g = h?.games?.games?.[0];
  const yo = g?.participants?.[0];
  if (!g || !yo?.stats) return null;
  let campeon = null;
  try { const lista = await pedirFn(lock, '/lol-game-data/assets/v1/champion-summary.json'); campeon = lista.find((c) => c.id === yo.championId)?.name || null; } catch {}
  return { id: String(g.gameId), gano: !!yo.stats.win, campeon, kills: yo.stats.kills | 0, deaths: yo.stats.deaths | 0, assists: yo.stats.assists | 0, cuando: (g.gameCreation || 0) + (g.gameDuration || 0) * 1000 };
}

// después de cerrar el juego, espera a que el cliente anote la partida (hasta ~3 min)
async function esperarResultado({ rutaJuego, desde, yaVista, intentos = 18, cada = 10000, pedirFn = pedir, leer, espera = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  for (let i = 0; i < intentos; i++) {
    const lock = leerLockfile(rutasLockfile(rutaJuego), leer);
    if (lock) {
      try {
        const p = await ultimaPartida(lock, pedirFn);
        if (p && p.id !== yaVista && p.cuando >= desde - 10 * 60000) return p;
      } catch {}
    }
    await espera(cada);
  }
  return null;
}

const esLol = (nombre) => /^league of legends$/i.test(String(nombre || ''));

module.exports = { rutasLockfile, leerLockfile, ultimaPartida, esperarResultado, esLol };

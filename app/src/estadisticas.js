// Estadísticas de juego de la semana: horas por juego, por día y racha de días jugando.
// Se guardan en juegos.json (solo en esta compu). Se anotan al salir del Modo gaming.
const fs = require('fs');

const BONITOS = {
  'league of legends': 'League of Legends', 'valorant-win64-shipping': 'VALORANT', 'fortniteclient-win64-shipping': 'Fortnite',
  javaw: 'Minecraft', 'minecraft.windows': 'Minecraft', robloxplayerbeta: 'Roblox', cs2: 'Counter-Strike 2', overwatch: 'Overwatch 2',
  gta5: 'GTA V', eldenring: 'Elden Ring', r5apex: 'Apex Legends', rocketleague: 'Rocket League', genshinimpact: 'Genshin Impact',
  ts4_x64: 'Los Sims 4', 'stardew valley': 'Stardew Valley', 'dota2': 'Dota 2', 'hollow_knight': 'Hollow Knight', 'among us': 'Among Us',
};
function nombreBonito(n) {
  const k = String(n || '').toLowerCase();
  if (BONITOS[k]) return BONITOS[k];
  const limpio = String(n || 'Juego').replace(/[-_ ]?(win64|win32|x64|dx11|dx12)?[-_ ]?shipping$/i, '').replace(/[-_](win64|x64|dx11|dx12)$/i, '').trim();
  return limpio || 'Juego';
}

const DIA = 86400000;
const inicioDia = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const lunesDe = (ms) => { const d = new Date(inicioDia(ms)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const claveDia = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function crearEstadisticas(archivo, ahora = Date.now) {
  let datos = { sesiones: [], lol: [] };
  try { const d = JSON.parse(fs.readFileSync(archivo, 'utf8')); datos = { sesiones: Array.isArray(d.sesiones) ? d.sesiones : [], lol: Array.isArray(d.lol) ? d.lol : [] }; } catch {}
  const guardar = () => {
    const corte = ahora() - 120 * DIA;   // guardamos ~4 meses
    datos.sesiones = datos.sesiones.filter((s) => s.desde > corte).slice(-3000);
    datos.lol = datos.lol.filter((p) => p.cuando > corte).slice(-1000);
    try { fs.writeFileSync(archivo + '.tmp', JSON.stringify(datos)); fs.renameSync(archivo + '.tmp', archivo); } catch {}
  };
  return {
    anotar({ juego, desde, minutos }) {
      if (!(minutos >= 1) || minutos > 24 * 60 || !desde) return;
      datos.sesiones.push({ juego: nombreBonito(juego), desde, minutos: Math.round(minutos) }); guardar();
    },
    anotarLol(p) {
      if (!p?.id || datos.lol.some((x) => x.id === p.id)) return false;
      datos.lol.push({ id: p.id, gano: !!p.gano, cuando: p.cuando || ahora() }); guardar(); return true;
    },
    ultimaLol: () => datos.lol.at(-1)?.id || null,
    semana() {
      const t = ahora(), lunes = lunesDe(t);
      const dias = Array(7).fill(0), porJuego = {};
      for (const s of datos.sesiones) {
        if (s.desde < lunes) continue;
        const i = Math.floor((inicioDia(s.desde) - lunes) / DIA + 0.01);   // +0.01 por el cambio de horario
        if (i < 0 || i > 6) continue;
        dias[i] += s.minutos; porJuego[s.juego] = (porJuego[s.juego] || 0) + s.minutos;
      }
      // racha: días seguidos jugando hasta hoy (o hasta ayer, si hoy todavía no)
      const jugados = new Set(datos.sesiones.map((s) => claveDia(s.desde)));
      let racha = 0, d = inicioDia(t);
      if (!jugados.has(claveDia(d))) d -= DIA;
      while (jugados.has(claveDia(d + DIA / 2))) { racha++; d -= DIA; }
      const lol = datos.lol.filter((p) => p.cuando >= lunes);
      return {
        total: dias.reduce((a, b) => a + b, 0), dias, hoy: (new Date(t).getDay() + 6) % 7,
        juegos: Object.entries(porJuego).map(([juego, min]) => ({ juego, min })).sort((a, b) => b.min - a.min),
        racha, lol: { ganadas: lol.filter((p) => p.gano).length, perdidas: lol.filter((p) => !p.gano).length },
      };
    },
  };
}

module.exports = { crearEstadisticas, nombreBonito };

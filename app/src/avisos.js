// Avisos de mensajes nuevos leyendo SOLO el título de las ventanas (WhatsApp, Discord, Telegram, Messenger).
// Nunca se lee quién escribió ni qué dice: solo si el contador del título subió.
//   "(3) WhatsApp - Google Chrome"   → WhatsApp, 3
//   "• Discord | #general | Server"  → Discord, hay algo sin leer
//   "#general | Server - Discord"    → Discord, 0
//   "Telegram (2)"                    → Telegram, 2
const APPS = ['WhatsApp', 'Discord', 'Telegram', 'Messenger'];

function leerTitulo(t) {
  t = String(t || '').trim();
  let n = 0, m;
  if ((m = t.match(/^\((\d{1,4})\)\s*/))) { n = +m[1]; t = t.slice(m[0].length); }
  else if ((m = t.match(/^[•●]\s*/))) { n = 1; t = t.slice(m[0].length); }
  if (!n && (m = t.match(/\s\((\d{1,4})\)$/))) { n = +m[1]; t = t.slice(0, -m[0].length); }
  for (const app of APPS) {
    const re = new RegExp(`^${app}(\\b|$)|[-|—–]\\s*${app}(\\s*[-|—–].*)?$`, 'i');
    if (re.test(t)) return { app, n };
  }
  return null;
}

// Recuerda lo último que vio de cada app; la primera vez solo toma nota (no avisa de lo viejo).
function crearAvisos({ calma = 120000, ahora = Date.now } = {}) {
  const antes = {}, ultimo = {};
  return {
    ver(titulos) {
      const cuenta = {};
      for (const t of titulos || []) { const r = leerTitulo(t); if (r) cuenta[r.app] = Math.max(cuenta[r.app] || 0, r.n); }
      const nuevos = [];
      for (const app of APPS) {
        if (!(app in cuenta)) { delete antes[app]; continue; }   // cerró la ventana: al volver a abrir, se toma nota otra vez
        const n = cuenta[app];
        if (app in antes && n > antes[app] && ahora() - (ultimo[app] || 0) > calma) { ultimo[app] = ahora(); nuevos.push(app); }
        antes[app] = n;
      }
      return nuevos;
    },
  };
}

// Solo la "forma" de un título de Discord (letras→a, números→0), para anotar en el log cómo avisa Discord de verdad sin guardar canales ni nombres.
const formaDeTitulo = (t) => String(t || '').replace(/\p{L}+/gu, 'a').replace(/\d+/g, '0').slice(0, 40);

module.exports = { formaDeTitulo, leerTitulo, crearAvisos, APPS };

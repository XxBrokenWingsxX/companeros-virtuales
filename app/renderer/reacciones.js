// Reacciones a lo que suena en la PC. Recibe lo que manda vigia.ps1 (o la simulación del
// menú) y decide: ¿es música o un video?, ¿tranquila o movida?, y pone a las mascotas a
// bailar con audífonos, a ver el video con palomitas o a extrañar la música en pausa.

// Navegadores: el nombre que da Windows trae "chrome", "msedge"... y Firefox solo manda un código de 16 letras.
const NAVEGADORES = /chrome|msedge|edge|firefox|brave|opera|vivaldi|\barc\b|zen|whale|yandex|chromium|^[0-9A-F]{16}$/i;
// Apps que solo ponen música, aunque el título no diga nada.
const APPS_MUSICA = /spotify|itunes|apple ?music|deezer|tidal|amazon ?music|musicbee|aimp|foobar|winamp|groove|zunemusic|soundcloud|youtube ?music|ytmdesktop|pear/i;
// Apps de puro video.
const APPS_VIDEO = /vlc|mpv|mpc-|potplayer|video\.ui|zunevideo|netflix|disney|primevideo|hbo|max\b|plex|kodi|twitch/i;
// En un navegador, YouTube también reproduce videos normales, así que solo contamos pistas fuertes de que es una canción
// ("audio", "live" o "mix" suelen salir en videos que no son música, por eso ya no cuentan).
const PISTAS_MUSICA = /official (music )?(video|audio)|\(audio\)|\[audio\]|lyric|letra|visuali[sz]er|remix|\bft\.|\bfeat\.|- topic|vevo|\bmusic video\b|video musical|en vivo|live at|\bplaylist\b|\bmix\b.*\b(hour|hora|min)|\b(lo-?fi|beats)\b/i;
const LENTO = /lo-?fi|chill|relax|sleep|ambient|piano|jazz|acoustic|ac[uú]stic|calm|study|estudiar|balada|ballad|bossa/i;
const FUERTE = /metal|rock|punk|hardcore|drum ?(and|&|n) ?bass|edm|techno|dubstep|reggaet[oó]n|cumbia|banda|corrido|perreo|trap|hyperpop|phonk|ska/i;
const APRENDER = /tutorial|curso|clase|how to|c[oó]mo hacer|aprende|explica|lecci[oó]n|programaci[oó]n|sql|python|javascript/i;
const MIEDO = /terror|horror|miedo|scary|creepy|paranormal|fantasma/i;

export function clasificar(d) {
  const texto = [d.title, d.artist, d.album, d.genres].join(' ');
  const app = d.app || '';
  const esNavegador = NAVEGADORES.test(app) && !APPS_MUSICA.test(app);
  let tipo = 'musica';
  if (APPS_VIDEO.test(app)) tipo = 'video';
  else if (esNavegador) {
    // YouTube Music y las canciones "- Topic" traen álbum o género; un video normal de YouTube no.
    const traeAlbum = !!(d.album && d.album.trim()) || !!(d.genres && d.genres.trim());
    tipo = traeAlbum || PISTAS_MUSICA.test(texto) ? 'musica' : 'video';
  }
  let estilo = 'normal';
  if (tipo === 'musica') estilo = LENTO.test(texto) ? 'lento' : FUERTE.test(texto) ? 'fuerte' : 'normal';
  else estilo = APRENDER.test(texto) ? 'aprender' : MIEDO.test(texto) ? 'miedo' : 'cine';
  const bpm = { lento: 76, normal: 112, fuerte: 148 }[estilo] || 100;
  const origen = /spotify/i.test(app) ? 'Spotify' : esNavegador ? (tipo === 'musica' ? 'YouTube Music' : 'YouTube') : 'la compu';
  return { tipo, estilo, bpm, origen };
}

const corto = (s, n = 34) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function crearReacciones(world) {
  world.media = { activo: false, tipo: null, estilo: null, bpm: 100, clave: '' };

  const anunciar = (texto, dur = 3.5) => {
    const libres = world.pets.filter((p) => !p.dragged && p.state !== 'sleep');
    const p = libres[Math.floor(Math.random() * libres.length)] || world.pets[0];
    if (p) p.say(texto, dur);
    return p;
  };

  return function onMedia(d) {
    const sonando = d.status === 'Playing' && (d.title || d.artist || d.app);
    const antes = world.media;
    if (!sonando) {
      if (antes.activo) {
        const fue = antes.tipo;
        world.media = { ...antes, activo: false };
        world.escritorioVivo?.pantallaFin();
        for (const p of world.pets) if (p.state === 'dance' || p.state === 'watch') { p.setState('idle', 1.5); p.expr = 'normal'; }
        anunciar(fue === 'video' ? '¡oye, lo estaba viendo!' : pick(['¿y la música?', 'ay, se acabó la fiesta', '*se quita los audífonos*']), 2.5);
      }
      return;
    }
    const c = clasificar(d);
    const clave = [d.app, d.title, d.artist].join('|');
    world.media = { activo: true, ...c, clave, titulo: d.title, artista: d.artist };
    if (clave !== antes.clave || !antes.activo) {
      const nombre = d.artist ? `${d.title} — ${d.artist}` : d.title || 'algo';
      anunciar(c.tipo === 'musica' ? `🎵 ${corto(nombre)}` : `📺 ¡a ver ${corto(d.title || 'un video', 28)}!`);
      // todas las que estén libres se unen enseguida
      for (const p of world.pets) {
        if (p.dragged || p.air || p.state === 'sleep' || p.mode) continue;
        if (c.tipo === 'musica') p.setState('dance', rand(6, 12));
        else p.setState('watch', rand(8, 16));
      }
      // una dormida se despierta si la música es movida
      if (c.tipo === 'musica' && c.estilo === 'fuerte') {
        const dormida = world.pets.find((p) => p.state === 'sleep');
        if (dormida) dormida.wake('¡¿qué es ese ruidazo?!');
      }
      world.escritorioVivo?.pantalla(world.media);   // S14: cocina → aplausos, reggaetón → bailecito, terror → sustito
    }
  };
}

// Ritmo real: escucha el audio que sale de la compu (solo para medir, nunca se graba ni se
// manda a ningún lado) y calcula el beat para que las mascotas bailen a tiempo.
// Si Windows no lo permite, se queda con el bpm estimado por el tipo de música.
import { crearDetector } from './beat.js';

export function crearRitmo(world) {
  let stream = null, ctx = null, analizador = null, datos = null;
  const detector = crearDetector();
  let activo = false, fallo = false, apagarEn = 0;

  let fuente = null;
  function avisar(f) { if (f !== fuente) { fuente = f; window.desk?.accion?.('ritmo-fuente', f); } }

  async function encender() {
    if (activo || fallo) return;
    activo = true;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ audio: true, video: { width: 1, height: 1, frameRate: 1 } });
      stream.getVideoTracks().forEach((t) => t.stop());
      if (!stream.getAudioTracks().length) throw new Error('sin audio');
      ctx = new AudioContext();
      const fuente = ctx.createMediaStreamSource(stream);
      const graves = ctx.createBiquadFilter(); graves.type = 'lowpass'; graves.frequency.value = 160;
      analizador = ctx.createAnalyser(); analizador.fftSize = 1024;
      fuente.connect(graves).connect(analizador);
      datos = new Float32Array(analizador.fftSize);
    } catch (e) {
      console.warn('Ritmo real no disponible, uso el estimado:', e.message);
      fallo = true; apagar();
    }
  }

  function apagar() {
    activo = false;
    stream?.getTracks().forEach((t) => t.stop()); stream = null;
    ctx?.close().catch(() => {}); ctx = null; analizador = null;
    detector.reiniciar();
    if (world.media) { world.media.ritmoReal = false; world.media.ritmoFuente = 'estimado'; }
    avisar(world.media?.activo ? 'estimado' : null);
  }

  function actualizar() {
    const m = world.media;
    const quiere = world.general?.ritmoReal !== false && !world.ajustes?.sistema?.tostadora && m?.activo && m.tipo === 'musica' && !world.dnd && !world.juego && !world.pausaGaming;
    if (quiere) { apagarEn = performance.now() + 20000; if (!activo) encender(); }
    else if (activo && performance.now() > apagarEn) apagar();
    if (!analizador) return;
    analizador.getFloatTimeDomainData(datos);
    let e = 0; for (const v of datos) e += v * v;
    e = Math.sqrt(e / datos.length);
    const r = detector.paso(e, performance.now());
    if (r.golpe && r.bpm && m) {
      m.bpm = m.bpm ? m.bpm * 0.7 + r.bpm * 0.3 : r.bpm;
      m.ritmoReal = true; m.ritmoFuente = 'real'; avisar('real');
      // acomodamos la fase: el golpe cae en un número entero de "beat"
      const frac = world.beat % 1;
      world.beat += (frac > 0.5 ? 1 - frac : -frac) * 0.5;
    }
  }

  return { actualizar, apagar };
}

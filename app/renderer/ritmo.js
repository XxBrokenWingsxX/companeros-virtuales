// Ritmo real: escucha el audio que sale de la compu (solo para medir, nunca se graba ni se
// manda a ningún lado) y calcula el beat para que las mascotas bailen a tiempo.
// Si Windows no lo permite, se queda con el bpm estimado por el tipo de música.
export function crearRitmo(world) {
  let stream = null, ctx = null, analizador = null, datos = null;
  let promedio = 0, ultimoGolpe = 0, intervalos = [], activo = false, fallo = false, apagarEn = 0;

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
    intervalos = [];
    if (world.media) world.media.ritmoReal = false;
  }

  function actualizar() {
    const m = world.media;
    const quiere = world.general?.ritmoReal !== false && !world.ajustes?.sistema?.tostadora && m?.activo && m.tipo === 'musica' && !world.dnd;
    if (quiere) { apagarEn = performance.now() + 20000; if (!activo) encender(); }
    else if (activo && performance.now() > apagarEn) apagar();
    if (!analizador) return;
    analizador.getFloatTimeDomainData(datos);
    let e = 0; for (const v of datos) e += v * v;
    e = Math.sqrt(e / datos.length);
    promedio = promedio * 0.96 + e * 0.04;
    const ahora = performance.now();
    if (e > promedio * 1.45 && e > 0.02 && ahora - ultimoGolpe > 280) {
      const dt = ahora - ultimoGolpe;
      ultimoGolpe = ahora;
      if (dt < 2000) {
        let ioi = dt;
        while (ioi < 333) ioi *= 2;      // lo llevamos al rango 70–180 bpm
        while (ioi > 857) ioi /= 2;
        intervalos.push(ioi); if (intervalos.length > 16) intervalos.shift();
      }
      if (intervalos.length >= 6 && m) {
        const ord = [...intervalos].sort((a, b) => a - b);
        const bpm = Math.round(60000 / ord[Math.floor(ord.length / 2)]);
        m.bpm = m.bpm ? m.bpm * 0.7 + bpm * 0.3 : bpm;
        m.ritmoReal = true;
        // acomodamos la fase: el golpe cae en un número entero de "beat"
        const frac = world.beat % 1;
        world.beat += (frac > 0.5 ? 1 - frac : -frac) * 0.5;
      }
    }
  }

  return { actualizar, apagar };
}

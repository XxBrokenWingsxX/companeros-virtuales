// Detector de beat puro (sin audio ni DOM, así se prueba con señales sintéticas).
// paso(nivel, ms): nivel = envolvente de graves (0..1). Devuelve { golpe, bpm } (bpm = null hasta tener ≥6 golpes).
export function crearDetector({ minGolpe = 0.02, factor = 1.45, enfriar = 280, minBpm = 70, maxBpm = 180 } = {}) {
  let promedio = 0, ultimo = -1e9, intervalos = [], bpm = null;
  const lo = 60000 / maxBpm, hi = 60000 / minBpm;
  return {
    paso(nivel, ms) {
      promedio = promedio * 0.96 + nivel * 0.04;
      let golpe = false;
      if (nivel > promedio * factor && nivel > minGolpe && ms - ultimo > enfriar) {
        const dt = ms - ultimo; ultimo = ms; golpe = true;
        if (dt < 2000) {
          let ioi = dt;
          while (ioi < lo) ioi *= 2;
          while (ioi > hi) ioi /= 2;
          intervalos.push(ioi); if (intervalos.length > 16) intervalos.shift();
        }
        if (intervalos.length >= 6) { const o = [...intervalos].sort((a, b) => a - b); bpm = Math.round(60000 / o[o.length >> 1]); }
      }
      return { golpe, bpm };
    },
    reiniciar() { promedio = 0; ultimo = -1e9; intervalos = []; bpm = null; },
  };
}

// Soniditos hechos con WebAudio (sin archivos): boing, pop, ñam, campanita...
// Volumen = volumen general × volumen de cada mascota. Con "no molestar" no suena nada.
let ctx = null;
const audio = () => (ctx ||= new AudioContext());

function tono(t0, { f0, f1 = f0, dur = 0.15, tipo = 'sine', vol = 0.3, ataque = 0.01 }) {
  const a = audio();
  const o = a.createOscillator(), g = a.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

const SONIDOS = {
  boing: (t, v, k) => tono(t, { f0: 220 * k, f1: 520 * k, dur: 0.22, tipo: 'triangle', vol: 0.25 * v }),
  pop: (t, v, k) => tono(t, { f0: 600 * k, f1: 900 * k, dur: 0.07, vol: 0.25 * v }),
  wii: (t, v, k) => tono(t, { f0: 500 * k, f1: 1100 * k, dur: 0.3, tipo: 'sine', vol: 0.18 * v }),
  nam: (t, v, k) => { tono(t, { f0: 300 * k, f1: 220 * k, dur: 0.1, tipo: 'square', vol: 0.08 * v }); tono(t + 0.16, { f0: 320 * k, f1: 230 * k, dur: 0.1, tipo: 'square', vol: 0.08 * v }); },
  campana: (t, v) => { [880, 1175, 1568].forEach((f, i) => tono(t + i * 0.12, { f0: f, dur: 0.5, vol: 0.18 * v })); },
  llega: (t, v) => { [660, 990].forEach((f, i) => tono(t + i * 0.1, { f0: f, dur: 0.25, tipo: 'triangle', vol: 0.2 * v })); },
  foto: (t, v) => { tono(t, { f0: 2400, f1: 900, dur: 0.06, tipo: 'square', vol: 0.12 * v }); tono(t + 0.08, { f0: 1800, f1: 600, dur: 0.08, tipo: 'square', vol: 0.1 * v }); },
  gana: (t, v) => { [523, 659, 784, 1046].forEach((f, i) => tono(t + i * 0.11, { f0: f, dur: 0.22, tipo: 'triangle', vol: 0.2 * v })); },
  nota0: (t, v) => tono(t, { f0: 262, dur: 0.4, tipo: 'triangle', vol: 0.22 * v }),
  nota1: (t, v) => tono(t, { f0: 330, dur: 0.4, tipo: 'triangle', vol: 0.22 * v }),
  nota2: (t, v) => tono(t, { f0: 392, dur: 0.4, tipo: 'triangle', vol: 0.22 * v }),
  nota3: (t, v) => tono(t, { f0: 523, dur: 0.4, tipo: 'triangle', vol: 0.22 * v }),
  error: (t, v) => { tono(t, { f0: 200, f1: 120, dur: 0.3, tipo: 'sawtooth', vol: 0.12 * v }); },
  cuenta: (t, v) => tono(t, { f0: 440, dur: 0.15, tipo: 'square', vol: 0.1 * v }),
};

// timbre distinto por especie: las chiquitas suenan más agudo
const AGUDO = { bolita: 1.5, yemita: 1.35, murloc: 1.2, zana: 1.15, capi: 1, flan: 0.95, cala: 0.9, tibu: 0.8, capiScan: 1, capiScan2: 1 };

export function crearSonidos(world) {
  return function sonar(nombre, pet = null) {
    const g = world.general;
    if (!g?.sonidos || world.dnd || world.protector) return;
    const f = SONIDOS[nombre];
    if (!f) return;
    try {
      const a = audio();
      if (a.state === 'suspended') a.resume();
      const v = (g.volumen ?? 60) / 100 * ((pet?.cfg?.volumen ?? 70) / 70);
      if (v <= 0.01) return;
      f(a.currentTime + 0.01, Math.min(1.5, v), AGUDO[pet?.kind] || 1);
    } catch {}
  };
}

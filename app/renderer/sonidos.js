// Soniditos hechos con WebAudio (sin archivos): boing, pop, ñam, campanita...
// Volumen = volumen general × volumen de cada mascota. Con "no molestar" no suena nada.
let ctx = null, dulce = false;
const audio = () => (ctx ||= new AudioContext());
const despertar = (a) => { if (a.state === 'suspended' && !a.startRendering) a.resume(); };   // un OfflineAudioContext (cv sonidos) no se "despierta"

function tono(t0, { f0, f1 = f0, dur = 0.15, tipo = 'sine', vol = 0.3, ataque = 0.01, vib = null, brillo = false }) {
  const a = audio();
  if (dulce && !brillo) {   // tierno: ondas redondas, entrada suavecita, menos temblor y un brillito una octava arriba
    tipo = tipo === 'square' || tipo === 'sawtooth' ? 'triangle' : 'sine';
    ataque = Math.max(ataque, Math.min(0.035, dur * 0.35));
    tono(t0, { f0: f0 * 2, f1: f1 * 2, dur: dur * 0.7, vol: vol * 0.15, ataque, brillo: true });
  }
  const o = a.createOscillator(), g = a.createGain();
  o.type = tipo;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + ataque);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  if (vib) {   // temblorcito de la voz (gorgoteo, ronroneo)
    const l = a.createOscillator(), lg = a.createGain();
    l.frequency.value = vib.hz; lg.gain.value = f0 * vib.prof;
    l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + dur + 0.02);
  }
  o.start(t0); o.stop(t0 + dur + 0.02);
}

const SONIDOS = {
  boing: (t, v, k) => tono(t, { f0: 220 * k, f1: 520 * k, dur: 0.22, tipo: 'triangle', vol: 0.25 * v }),
  pop: (t, v, k) => tono(t, { f0: 600 * k, f1: 900 * k, dur: 0.07, vol: 0.25 * v }),
  wii: (t, v, k) => tono(t, { f0: 500 * k, f1: 1100 * k, dur: 0.3, tipo: 'sine', vol: 0.18 * v }),
  nam: (t, v, k) => { tono(t, { f0: 300 * k, f1: 220 * k, dur: 0.1, tipo: 'square', vol: 0.08 * v }); tono(t + 0.16, { f0: 320 * k, f1: 230 * k, dur: 0.1, tipo: 'square', vol: 0.08 * v }); },
  guau: (t, v, k) => { for (const d of [0, 0.17]) tono(t + d, { f0: 560 * k, f1: 330 * k, dur: 0.11, tipo: 'triangle', vol: 0.26 * v, ataque: 0.008 }); },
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
const AGUDO = { mailo: 1.05, bolita: 1.5, yemita: 1.35, murloc: 1.2, zana: 1.15, capi: 1, flan: 0.95, cala: 0.9, tibu: 0.8, capiScan: 1, capiScan2: 1 };

// Voz de cada compa para el balbuceo: tono base (Hz), forma de onda, cuánto sube/baja cada sílaba, ritmo y temblor.
// Un modelo propio (o cualquiera sin voz) saca una voz propia a partir de su nombre, así cada uno suena distinto.
const VOCES = {
  capi: { f: 330, tipo: 'triangle', mov: 0.25, ritmo: 0.11, vol: 0.2 },
  capiScan: { f: 300, tipo: 'triangle', mov: 0.25, ritmo: 0.12, vol: 0.2 },
  capiScan2: { f: 340, tipo: 'triangle', mov: 0.3, ritmo: 0.11, vol: 0.2 },
  tibu: { f: 150, tipo: 'sine', mov: -0.35, ritmo: 0.16, vol: 0.26 },
  zana: { f: 560, tipo: 'square', mov: 0.3, ritmo: 0.07, vol: 0.07 },
  mailo: { f: 360, tipo: 'triangle', mov: -0.4, ritmo: 0.1, vol: 0.2 },
  cala: { f: 250, tipo: 'triangle', mov: 0.15, ritmo: 0.13, vol: 0.22 },
  flan: { f: 390, tipo: 'triangle', mov: -0.3, ritmo: 0.1, vol: 0.2 },
  yemita: { f: 640, tipo: 'sine', mov: 0.2, ritmo: 0.08, vol: 0.2 },
  bolita: { f: 760, tipo: 'sine', mov: 0.6, ritmo: 0.07, vol: 0.18 },
  serpi: { f: 230, tipo: 'sawtooth', mov: 0.1, ritmo: 0.09, vol: 0.05, vib: { hz: 30, prof: 0.18 } },
  murloc: { f: 210, tipo: 'sawtooth', mov: 0.4, ritmo: 0.09, vol: 0.07, vib: { hz: 22, prof: 0.22 } },
};
// 4.7: las voces tiernas (más agudas y dulces; lo que no se pone aquí se hereda de su voz normal)
const VOCES_TIERNAS = {
  capi: { f: 420, mov: 0.15, ritmo: 0.12 },
  capiScan: { f: 400, mov: 0.15, ritmo: 0.12 },
  capiScan2: { f: 440, mov: 0.18, ritmo: 0.12 },
  tibu: { f: 280, mov: -0.2, ritmo: 0.15 },
  zana: { f: 720, mov: 0.22, ritmo: 0.08 },
  mailo: { f: 480, mov: -0.25, ritmo: 0.11 },
  cala: { f: 350, mov: 0.12, ritmo: 0.13, vib: { hz: 6, prof: 0.04 } },
  flan: { f: 520, mov: -0.18, ritmo: 0.11, vib: { hz: 9, prof: 0.06 } },
  yemita: { f: 860, mov: 0.15, ritmo: 0.08 },
  bolita: { f: 800, mov: 0.45, ritmo: 0.12 },
  serpi: { f: 470, mov: 0.08, ritmo: 0.1, vib: { hz: 14, prof: 0.05 } },
  murloc: { f: 390, mov: 0.35, ritmo: 0.09, vib: { hz: 18, prof: 0.12 } },
};
export function vozDe(kind, nombre = '', tierna = false) {
  if (tierna) { const v = vozDe(kind, nombre); return { ...v, f: v.f * 1.25, ...VOCES_TIERNAS[kind], tipo: 'sine', vol: 0.17 }; }
  if (VOCES[kind]) return VOCES[kind];
  let h = 0; for (const c of String(kind) + nombre) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { f: 200 + (h % 260), tipo: ['triangle', 'sine', 'triangle'][h % 3], mov: ((h >> 3) % 7 - 3) / 8, ritmo: 0.08 + (h % 5) * 0.01, vol: 0.2 };
}

export function crearSonidos(world, contexto = null) {
  if (contexto) ctx = contexto;
  // balbuceo: tantas sílabas como palabras tiene lo que dice (de 2 a 7), con el tono y el ritmo de cada compa
  function habla(pet, texto) {
    const g = world.general;
    if (!g?.sonidos || g.balbuceo === false || world.dnd || world.protector || !pet || !texto) return;
    const ahora = performance.now();
    if (pet._habloT && ahora - pet._habloT < 1500) return;   // sin encimarse ni repetirse
    const letras = String(texto).replace(/[^\p{L}]/gu, '');
    if (!letras.length || /^z+$/i.test(letras)) return;
    const vol = (g.balbuceoVol ?? 60) / 100 * (g.volumen ?? 60) / 100 * ((pet.cfg?.volumen ?? 70) / 70);
    if (vol <= 0.01) return;
    if (pet.sp?.ladra && /guau/i.test(texto)) { pet._habloT = ahora; return sonar(pet.sp.ladra, pet); }   // el perrito no balbucea sus guaus: los ladra
    try {
      const a = audio();
      despertar(a);
      pet._habloT = ahora;
      dulce = !!g.sonidosTiernos;
      const voz = vozDe(pet.kind, pet.cfg?.nombre, dulce);
      const n = Math.max(2, Math.min(7, Math.round(letras.length / 5)));
      let sem = 0; for (const c of letras) sem = (sem * 31 + c.charCodeAt(0)) >>> 0;
      const t0 = a.currentTime + 0.02;
      for (let i = 0; i < n; i++) {
        sem = (sem * 1103515245 + 12345) >>> 0;
        const sube = 0.75 + (sem % 100) / 100 * 0.6;   // cada sílaba un poquito distinta
        const f0 = voz.f * sube * (pet.sp?.chiquito ? 1.1 : 1);
        tono(t0 + i * voz.ritmo * 1.25, { f0, f1: f0 * (1 + voz.mov), dur: voz.ritmo, tipo: voz.tipo, vol: voz.vol * Math.min(1.5, vol * 1.6), ataque: 0.012, vib: voz.vib });
      }
    } catch {}
  }
  function sonar(nombre, pet = null) {
    const g = world.general;
    if (!g?.sonidos || world.dnd || world.protector) return;
    const f = SONIDOS[nombre];
    if (!f) return;
    try {
      const a = audio();
      despertar(a);
      dulce = !!g.sonidosTiernos;
      const v = (g.volumen ?? 60) / 100 * ((pet?.cfg?.volumen ?? 70) / 70);
      if (v <= 0.01) return;
      f(a.currentTime + 0.01, Math.min(1.5, v), (AGUDO[pet?.kind] || 1) * (dulce ? 1.2 : 1));
    } catch {}
  }
  sonar.habla = habla;
  return sonar;
}

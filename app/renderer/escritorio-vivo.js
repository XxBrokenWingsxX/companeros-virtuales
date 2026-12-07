// 3.20.0 "Escritorio con vida": los compas se fijan en tu escritorio.
//   - Íconos: de vez en cuando uno va hasta un ícono, lo rodea, se sienta junto a él o lo "empuja" de mentiras.
//     NUNCA se mueve ni se toca un ícono real: solo es una actuación (se lee dónde están, nada más).
//   - Capturas: al sacar una captura de pantalla, un par de compas va a la esquina y posa.
// Cada cosa se apaga en Ajustes > Escritorio con vida (escritorio.iconos / escritorio.posar) y calla en "No molestar".

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

export const FRASES = {
  rodear: ['¿qué será este ícono? 🧐', 'doy una vueltita por aquí 🔍', 'sospechoso... 🕵️'],
  sentarse: ['me siento junto a este ícono 😌', 'qué buen lugar para descansar 🪑', 'aquí me quedo un ratito ✨'],
  empujar: ['¡a ver si lo muevo! 💪 (es de mentiras, no lo toco)', '¡uf, pesa! 😤 (no pasa nada, lo juro)', 'solo practico empujar 🏋️'],
};

// decide qué hacer con un ícono (rect en la capa de los compas). Pura: sirve para probar sin pantalla.
export function planIcono(rect, W, ground, ancho = 80, azar = Math.random) {
  const cx = Math.max(ancho, Math.min(W - ancho, rect.x + rect.w / 2));
  const bajo = rect.y + rect.h > ground - 160;   // casi al ras del piso: se puede empujar
  const tipo = bajo && azar() < 0.5 ? 'empujar' : azar() < 0.5 ? 'rodear' : 'sentarse';
  const lado = azar() < 0.5 ? -1 : 1;
  const junto = Math.max(ancho, Math.min(W - ancho, cx + lado * (rect.w / 2 + ancho * 0.6)));
  if (tipo === 'rodear') return { tipo, cx, pasos: [Math.max(ancho, cx - rect.w), Math.min(W - ancho, cx + rect.w)] };
  return { tipo, cx, pasos: [tipo === 'sentarse' ? junto : cx] };
}

// iconos válidos para visitar: de buen tamaño y dentro de la pantalla
export function iconosVisitables(lista, W, ground) {
  return (lista || []).filter((r) => r.w >= 32 && r.h >= 32 && r.x >= 0 && r.x + r.w <= W && r.y >= 0 && r.y < ground);
}

export function crearEscritorioVivo(world) {
  const on = (k) => world.ajustes?.escritorio?.[k] !== false;
  const calmado = () => !world.dnd && !world.protector && !world.pausado && !world.juego && !world.habitat?.silencioHasta;
  const libres = () => world.pets.filter((p) => !p.oculto && !p.visitante && !p.ocupada && !p.dragged && !p.air && p.state !== 'sleep');
  let espera = rand(60, 120), cache = { t: 0, lista: [] };

  async function iconos() {
    if (Date.now() - cache.t < 90000) return cache.lista;
    let r = null;
    try { r = await Promise.race([world.desk.escondites?.(), new Promise((res) => setTimeout(() => res(null), 1500))]); } catch { /* sin iconos */ }
    cache = { t: Date.now(), lista: iconosVisitables(r?.iconos, world.W, world.ground) };
    return cache.lista;
  }

  const soltar = (p) => { p.ocupada = false; p.carga = null; p.letrero = null; if (!p.dragged && p.state !== 'sleep') p.setState('idle', 1); };
  function actuar(p, plan, rect) {
    p.ocupada = true;
    const seguro = setTimeout(() => soltar(p), 25000);   // pase lo que pase, queda libre
    const fin = () => { clearTimeout(seguro); soltar(p); };
    const llegar = (q) => {
      q.face(plan.cx);
      if (plan.tipo === 'empujar') {
        q.carga = '💪'; q.say(pick(FRASES.empujar), 3.5, true); q.setState('espera', 3);
        let i = 0; const id = setInterval(() => { q.kick(0.5); if (++i >= 4) clearInterval(id); }, 600);
        setTimeout(fin, 3600);
      } else if (plan.tipo === 'sentarse') {
        q.carga = '😌'; q.say(pick(FRASES.sentarse), 3.5, true); q.setState('espera', 6); setTimeout(fin, 6200);
      } else { q.say(pick(FRASES.rodear), 3, true); q.setState('espera', 1.5); setTimeout(fin, 1700); }
    };
    const pasos = [...plan.pasos];
    const siguiente = () => { const x = pasos.shift(); if (x === undefined) return; p.goTo(x, pasos.length ? () => siguiente() : llegar, 1.2); };
    if (plan.tipo === 'rodear') { p.goTo(plan.pasos[0], () => p.goTo(plan.pasos[1], llegar, 1.2), 1.2); } else siguiente();
  }

  async function visitar() {
    if (!on('iconos') || !calmado()) return false;
    const lista = await iconos();
    const p = pick(libres());
    if (!p || !lista.length || !calmado()) return false;
    const rect = pick(lista);
    actuar(p, planIcono(rect, world.W, world.ground, p.w), rect);
    return true;
  }

  // captura de pantalla: hasta dos compas van a la esquina de abajo a la derecha y posan
  function posar() {
    if (!on('posar') || !calmado()) return 0;
    const ps = libres().sort(() => Math.random() - 0.5).slice(0, 2);
    ps.forEach((p, i) => {
      p.ocupada = true;
      const x = Math.max(p.w, world.W - p.w * (1.1 + i * 1.2));
      const seguro = setTimeout(() => soltar(p), 14000);
      p.goTo(x, (q) => {
        q.dir = -1; q.carga = '📸'; q.setState('happy', 4); q.say(i ? '¡yo también salgo! ✌️' : '¡pose! 📸', 3.5, true);
        world.burst?.('heart', q.x, q.top, 2); world.sonar?.('pop', q);
        setTimeout(() => { clearTimeout(seguro); soltar(q); }, 4500);
      }, 1.8);
    });
    return ps.length;
  }

  function actualizar(dt) {
    if (!world.listo || !on('iconos')) return;
    espera -= dt;
    if (espera > 0) return;
    espera = rand(150, 300);
    visitar();
  }

  return { actualizar, visitar, posar };
}

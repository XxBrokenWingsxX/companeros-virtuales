// 3.20.0 "Escritorio con vida": los compas se fijan en tu escritorio.
//   - Íconos: de vez en cuando uno va hasta un ícono, lo rodea, se sienta junto a él o lo "empuja" de mentiras.
//     NUNCA se mueve ni se toca un ícono real: solo es una actuación (se lee dónde están, nada más).
//   - Capturas: al sacar una captura de pantalla, un par de compas va a la esquina y posa.
//   - S14 (4.22+): modo concentración (escritorio.concentracion) y reaccionar a lo que ves (escritorio.pantalla). La lógica pura vive en
//     src/escritorio-vivo.mjs y los datos (frases, reglas, minutos) en escritorio-vivo.json; aquí solo se actúa.
// Cada cosa se apaga en Ajustes > Escritorio con vida (escritorio.iconos / escritorio.posar) y calla en "No molestar".
import { crearConcentracion, reaccionPantalla, proximaVez } from '../src/escritorio-vivo.mjs';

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
  const calmado = () => !world.dnd && !world.protector && !world.pausado && !world.juego && !world.habitat?.silencioHasta && !world.concentrando;
  const sinMolestar = () => !world.dnd && !world.protector && !world.pausado && !world.juego && !world.pausaGaming;   // para avisos de agua/pausa (sí suenan en concentración)
  const libres = () => world.pets.filter((p) => !p.oculto && !p.visitante && !p.ocupada && !p.dragged && !p.air && p.state !== 'sleep');
  let espera = rand(60, 120), cache = { t: 0, lista: [] };

  // ---------- S14: datos y modo concentración ----------
  let D = null, conc = null;
  if (typeof fetch === 'function' && typeof document !== 'undefined') {
    fetch('../escritorio-vivo.json').then((r) => r.json()).then((d) => { D = d; conc = crearConcentracion(d.concentracion); }).catch(() => {});
  }
  const trabajadores = () => world.pets.filter((p) => p.carga === '💻');
  function decir(lista, carga) {
    const p = pick(libres());
    if (!p || !lista?.length) return;
    p.say(pick(lista), 6, true);
    if (carga && p.free()) { p.carga = carga; setTimeout(() => { if (p.carga === carga) p.carga = null; }, 5000); }
  }
  function sentarATrabajar() {
    let ws = trabajadores();
    if (ws.length < 2) for (const p of libres().filter((q) => q.free() && q.carga !== '💻').sort(() => Math.random() - 0.5).slice(0, 2 - ws.length)) { p.carga = '💻'; ws.push(p); }
    for (const p of ws) if (p.free() && !p.ocupada) { p.setState('espera', 20); p.expr = 'normal'; }
  }
  function soltarTrabajo() {
    for (const p of trabajadores()) { p.carga = null; if (p.state === 'espera' && !p.dragged) p.setState('idle', 1); }
  }
  function evento(e) {
    const F = D.concentracion.frases;
    if (e === 'entrar') { world.concentrando = true; if (sinMolestar()) decir(F.entrar); }
    else if (e === 'salir') { world.concentrando = false; soltarTrabajo(); if (sinMolestar()) decir(F.salir); }
    else if (sinMolestar()) decir(F[e], e === 'agua' ? '💧' : '🙆');
  }
  // lo llama habitantes.js con la categoría del programa que está al frente (solo su nombre, nunca su contenido)
  function programa(categoria, ahora = Date.now()) {
    if (!conc || !on('concentracion')) return;
    conc.app(D.concentracion.categorias.includes(categoria), ahora);
  }

  // ---------- S14: reaccionar a lo que ves ----------
  let rx = null;
  function actuarPantalla(r) {
    const ps = libres();
    if (!ps.length) return;
    const dice = () => pick(r.frases);
    if (r.accion === 'aplaudir') {
      ps.forEach((p, i) => setTimeout(() => {
        if (p.dragged || p.oculto) return;
        p.carga = '👏'; p.setState('happy', 3); p.expr = 'happy'; p.exprT = 3; world.sonar?.('pop', p);
        let n = 0; const id = setInterval(() => { p.kick(0.4); if (++n >= 6) { clearInterval(id); if (p.carga === '👏') p.carga = null; } }, 420);
      }, i * 200));
      ps[0].say(dice(), 3.5, true);
    } else if (r.accion === 'bailar') {
      if (world.media) world.media.bpm = Math.max(world.media.bpm || 0, r.bpm || 130);
      ps.forEach((p) => { p.setState('dance', rand(10, 16)); p.expr = 'happy'; p.exprT = 2; p.kick(0.4); });
      ps[0].say(dice(), 3.5, true); world.burst?.('heart', ps[0].x, ps[0].top, 3);
    } else if (r.accion === 'susto') {
      const p = pick(ps);
      if (p.state === 'sleep') return;
      p.endMode?.(); p.jump(rand(520, 650), false); p.expr = 'worried'; p.exprT = 2.5; p.say(dice(), 2.5, true); world.sonar?.('pop', p);
    }
  }
  // lo llama reacciones.js cuando empieza algo nuevo en la pantalla (world.media ya tiene título y tipo)
  function pantalla(media) {
    if (!D || !on('pantalla')) { rx = null; return null; }
    const r = reaccionPantalla(media, D.pantalla.reglas);
    rx = r ? { regla: r, sig: proximaVez(r), n: 0 } : null;
    if (!r || !sinMolestar()) return null;
    if (r.accion === 'susto') setTimeout(() => { if (world.media?.activo && rx?.regla === r) actuarPantalla(r); }, rand(4000, 10000));   // el sustito llega de sorpresa
    else actuarPantalla(r);
    return r.id;
  }
  const pantallaFin = () => { rx = null; };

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

  let tPaso = 0;
  function actualizar(dt) {
    if (!world.listo) return;
    tPaso += dt;
    if (tPaso >= 5) {
      tPaso = 0;
      if (conc) {
        if (!on('concentracion')) { if (world.concentrando) { world.concentrando = false; soltarTrabajo(); } }
        else { for (const e of conc.paso(Date.now())) evento(e); if (world.concentrando && sinMolestar()) sentarATrabajar(); }
      }
    }
    if (rx?.sig != null) {
      rx.sig -= dt;
      if (rx.sig <= 0) {
        if (world.media?.activo && sinMolestar() && rx.n < (rx.regla.accion === 'aplaudir' ? 3 : 99)) { rx.n++; actuarPantalla(rx.regla); }
        rx.sig = proximaVez(rx.regla);
      }
    }
    if (!on('iconos')) return;
    espera -= dt;
    if (espera > 0) return;
    espera = rand(150, 300);
    visitar();
  }

  return { actualizar, visitar, posar, programa, pantalla, pantallaFin };
}

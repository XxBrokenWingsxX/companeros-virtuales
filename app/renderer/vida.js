import { desfase, bloqueDe } from './horario.js';
// Vida 2.0: niveles con premios, rutinas del día (desayuno, siesta, piyama) y emociones
// (celos, abrazos y abrazo grupal). Todo se guarda en vida.json, dentro de vida.pets[id].
//   xp: puntos ganados (nunca bajan), nivel: el que ya festejamos
//   rutinas: { desayuno: 'Thu Nov 26 2026', siesta: '…' } para hacerlas una vez al día

// puntos totales para llegar a cada nivel (nivel 1 = 0 puntos)
export const NIVELES = [0, 0, 30, 80, 150, 250, 380, 550, 760, 1000, 1300];
export const NIVEL_MAX = NIVELES.length - 1;
// lo que se desbloquea en cada nivel
export const PREMIOS = { 2: 'corona', 3: 'capita', 5: 'alitas', 7: 'aureola' };
const NOMBRE_PREMIO = { corona: 'la corona 👑', capita: 'la capita 🦸', alitas: 'las alitas 🪽', aureola: 'la aureola 😇' };

export function nivelDe(xp) {
  let n = 1;
  while (n < NIVEL_MAX && xp >= NIVELES[n + 1]) n++;
  return n;
}

// puntos que se pueden ganar por hora con cada cosa (para que no se suba de nivel picando sin parar)
const TOPE_HORA = { toque: 12, caricia: 15, acompañar: 6 };
const MIN = 60000;

const minutosDe = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const entre = (m, a, b) => (a <= b ? m >= a && m < b : m >= a || m < b);

export function crearVida(world) {
  const hoyStr = () => world.ahora().toDateString();
  const datos = (p) => {
    const id = p.cfg?.id;
    if (!id || p.visitante) return null;
    const v = (world.vida.pets ||= {});
    return (v[id] ||= {});
  };

  // ---------- niveles ----------
  const ventana = new Map();   // id -> { hora, cuenta: { motivo: n } }
  function ganar(p, n, motivo = 'otro') {
    const d = datos(p);
    if (!d || !n) return 0;
    const tope = TOPE_HORA[motivo];
    if (tope) {
      const h = Math.floor(Date.now() / (60 * MIN));
      let w = ventana.get(p.cfg.id);
      if (!w || w.hora !== h) { w = { hora: h, cuenta: {} }; ventana.set(p.cfg.id, w); }
      const ya = w.cuenta[motivo] || 0;
      n = Math.min(n, tope - ya);
      if (n <= 0) return 0;
      w.cuenta[motivo] = ya + n;
    }
    d.xp = (d.xp || 0) + n;
    d.nivel ||= 1;
    const nuevo = nivelDe(d.xp);
    if (nuevo > d.nivel) {
      d.nivel = nuevo;
      setTimeout(() => festejarNivel(p, nuevo), 600);
    }
    world.guardarVida();
    return n;
  }

  function festejarNivel(p, n) {
    if (p.oculto) return;
    const premio = PREMIOS[n];
    if (p.state === 'sleep') p.wake('¡¿eh?! ¡subí de nivel!');
    p.endMode();
    p.jump(780, true);
    world.burst('star', p.x, p.top, 10); world.burst('heart', p.x, p.top, 5);
    world.sonar('gana', p);
    p.say(premio ? `¡Nivel ${n}! Desbloqueé ${NOMBRE_PREMIO[premio]} ✨` : `¡Subí a nivel ${n}! ✨`, 4.5, true);
    world.desk.avisarNivel?.({ id: p.cfg.id, nombre: p.nombre, nivel: n, premio: premio || null });
  }

  const info = (p) => {
    const d = datos(p) || {};
    const xp = d.xp || 0, n = nivelDe(xp);
    return { xp, nivel: n, desde: NIVELES[n], hasta: NIVELES[n + 1] ?? null };
  };
  const desbloqueados = (xp) => Object.entries(PREMIOS).filter(([n]) => nivelDe(xp) >= +n).map(([, k]) => k);

  // ---------- emociones ----------
  // cariño reciente: cuándo la tocaste, la acariciaste o la cargaste
  const carinos = new Map();   // pet.id -> [ms]
  function carino(p) {
    const t = Date.now();
    const l = carinos.get(p.id) || [];
    l.push(t);
    while (l.length && t - l[0] > 5 * MIN) l.shift();
    carinos.set(p.id, l);
    // si estaba celosa y le hacen caso, se le pasa
    if (p.celosa && t - p.celosa < 2 * MIN) {
      p.celosa = 0;
      p.say(pick(['¡ya no estoy celoso! ♥', 'ok, ya te perdono 💕', 'jiji, así sí ♥']), 2.2, true);
      world.burst('heart', p.x, p.top, 5);
      ganar(p, 2, 'perdon');
      return true;
    }
    return false;
  }
  const recientes = (p) => (carinos.get(p.id) || []).filter((t) => Date.now() - t < 5 * MIN).length;

  function revisarCelos() {
    if (world.dnd || world.protector || world.juego) return;
    const ps = world.pets.filter((p) => !p.oculto && !p.visitante);
    if (ps.length < 2) return;
    const fav = ps.reduce((a, b) => (recientes(b) > recientes(a) ? b : a));
    if (recientes(fav) < 6) return;
    const ahora = Date.now();
    const celosa = ps.find((q) => q !== fav && recientes(q) === 0 && q.free() && q.state !== 'sleep' && !(q.proximosCelos > ahora));
    if (!celosa) return;
    celosa.proximosCelos = ahora + 12 * MIN;
    celosa.celosa = ahora;
    const lado = celosa.x < fav.x ? -1 : 1;
    const x = clamp(fav.x + lado * (fav.w + celosa.w) * 0.45, celosa.w / 2, world.W - celosa.w / 2);
    celosa.say(pick(['oye… ¿y yo qué? 😤', '¡yo también quiero cariño!', `¿${fav.nombre} otra vez? hmpf 😒`]), 2.6);
    celosa.expr = 'worried'; celosa.exprT = 3;
    celosa.goTo(x, (q) => {
      q.face(fav.x); q.expr = 'worried'; q.exprT = 3;
      q.say(pick(['¡hazme caso a mí también! 🥺', '*cruza los bracitos* 😤', 'yo también soy bonito…']), 3, true);
      q.jump(380, false);
      q.cooldown = 20;
    }, 1.4);
  }

  // abrazo entre dos amigas: se acercan, se aprietan y salen corazones
  function abrazar(a, b) {
    a.endMode(); b.endMode();
    const mid = (a.x + b.x) / 2, sep = (a.w + b.w) * 0.24;
    const [izq, der] = a.x < b.x ? [a, b] : [b, a];
    let llegaron = 0;
    const llegar = (p) => {
      p.setState('espera', 4); p.ocupada = true;
      if (++llegaron < 2) return;
      izq.face(der.x); der.face(izq.x);
      for (const p of [izq, der]) { p.expr = 'happy'; p.exprT = 2.5; p.kick(0.45); p.setState('espera', 2.2); }
      world.burst('heart', mid, Math.min(izq.top, der.top), 7);
      world.sonar('boing', izq);
      izq.say('¡abrazo! 🤗', 2);
      setTimeout(() => {
        for (const p of [izq, der]) { p.ocupada = false; p.cooldown = rand(25, 40); }
        world.sumarAmistad?.(izq, der, 0.04);
        ganar(izq, 2, 'abrazo'); ganar(der, 2, 'abrazo');
      }, 2200);
    };
    izq.goTo(clamp(mid - sep, izq.w / 2, world.W - izq.w / 2), llegar);
    der.goTo(clamp(mid + sep, der.w / 2, world.W - der.w / 2), llegar);
    // mientras van, nadie más las distrae (ni charlas ni panzazos)
    for (const p of [izq, der]) { p.ocupada = true; p.cooldown = 30; }
    // por si algo las interrumpe a medio camino
    setTimeout(() => { if (llegaron < 2) for (const p of [izq, der]) { p.ocupada = false; if (p.state === 'espera' || p.state === 'walk') p.setState('idle', 1); } }, 9000);
  }

  // abrazo grupal: cuando juntas (arrastrando) a 3 o más
  let proximoGrupal = 0;
  function revisarGrupal() {
    if (!world.ultimoArrastre || Date.now() - world.ultimoArrastre > 6000 || Date.now() < proximoGrupal) return;
    if (world.dnd || world.protector || world.juego) return;
    const ps = world.pets.filter((p) => !p.oculto && !p.air && !p.dragged && p.state !== 'sleep' && !p.ocupada).sort((a, b) => a.x - b.x);
    for (let i = 0; i < ps.length; i++) {
      const grupo = [ps[i]];
      for (let j = i + 1; j < ps.length; j++) {
        const prev = grupo[grupo.length - 1];
        if (ps[j].x - prev.x < (prev.w + ps[j].w) * 0.62) grupo.push(ps[j]); else break;
      }
      if (grupo.length >= 3) { abrazoGrupal(grupo); return; }
    }
  }
  function abrazoGrupal(grupo) {
    proximoGrupal = Date.now() + 2 * MIN;
    world.ultimoArrastre = 0;
    const cx = grupo.reduce((s, p) => s + p.x, 0) / grupo.length;
    const top = Math.min(...grupo.map((p) => p.top));
    grupo.forEach((p, i) => {
      p.endMode(); p.face(cx);
      p.ocupada = true; p.setState('espera', 2.6);
      p.expr = 'happy'; p.exprT = 2.6;
      setTimeout(() => p.kick(0.5), i * 120);
    });
    world.burst('heart', cx, top, 12); world.burst('star', cx, top - 10, 6);
    world.sonar('gana', grupo[0]);
    grupo[Math.floor(grupo.length / 2)].say('¡abrazo grupal! 🤗💕', 3, true);
    setTimeout(() => {
      for (const p of grupo) { p.ocupada = false; p.cooldown = rand(20, 35); p.setState('idle', 1); ganar(p, 5, 'grupal'); }
      for (let i = 0; i < grupo.length; i++) for (let j = i + 1; j < grupo.length; j++) world.sumarAmistad?.(grupo[i], grupo[j], 0.02);
    }, 2600);
  }

  // ---------- rutinas ----------
  function rutinas() {
    const r = world.ajustes?.rutinas;
    const ahora = world.ahora(), m = ahora.getHours() * 60 + ahora.getMinutes();
    const des = minutosDe(r?.desayuno ?? '08:00'), sie = minutosDe(r?.siesta ?? '15:00'), pij = minutosDe(r?.piyama ?? '22:00');
    // la piyama va de la hora de la piyama a la del desayuno
    world.horaNoche = entre(m, pij, des);
    world.piyama = r?.activo !== false && world.horaNoche;
    if (r?.activo === false || world.dnd || world.protector || world.juego) return;
    const hoy = hoyStr();
    for (const p of world.pets) {
      const d = datos(p);
      if (!d || p.oculto || !p.free()) continue;
      const hechas = (d.rutinas ||= {});
      // 4.11 (rutinas.porHora): cada compa corre su día con su propio desfase y suma chamba y cena; apagado = el horario de antes para todos
      const porHora = r?.porHora !== false, bl = bloqueDe(m, { desayuno: r?.desayuno, siesta: r?.siesta }, porHora ? desfase(p.cfg.id, p.cfg.personalidad) : 0);
      if (porHora && bl === 'chamba' && hechas.chamba !== hoy && !world.pomodoro?.fase && Math.random() < 0.12) {
        hechas.chamba = hoy;
        if (p.state === 'sleep') p.wake('');
        p.carga = '💻'; p.setState('trabajo'); p.expr = 'normal';
        p.say(pick(['a chambear un ratito 💻', 'toca la chamba 💼', 'revisando mis correos… 💻']), 2.6);
        setTimeout(() => { if (p.state === 'trabajo' && p.carga === '💻' && !world.pomodoro?.fase) { p.carga = null; p.setState('idle', 1); p.say('¡terminé! 🎉', 2); } }, rand(120, 240) * 1000);
        ganar(p, 2, 'chamba'); world.guardarVida();
        return;
      }
      if (porHora && bl === 'cena' && hechas.cena !== hoy && Math.random() < 0.15) {
        hechas.cena = hoy;
        if (p.state === 'sleep') p.wake('¡a cenar! 🍽️');
        p.carga = '🍽️'; p.setState('comer', 4); world.sonar('nam', p);
        p.say(pick(['¡a cenar! 🍽️', 'ñam, la cena 🍝', 'cenita rica 🥘']), 2.6);
        setTimeout(() => { if (p.carga === '🍽️') p.carga = null; }, 4500);
        p.hambre = Math.max(0, p.hambre - 0.35);
        ganar(p, 3, 'cena'); world.guardarVida();
        return;
      }
      if (bl === 'desayuno' && hechas.desayuno !== hoy && Math.random() < 0.15) {
        hechas.desayuno = hoy;
        if (p.state === 'sleep') p.wake('¡buenos días! ☀️');
        p.carga = '☕';
        p.setState('comer', 4); world.sonar('nam', p);
        p.say(pick(['¡a desayunar! ☕', 'cafecito mañanero ☕', 'buenos días ☀️ ñam']), 2.6);
        setTimeout(() => { if (p.carga === '☕') p.carga = null; }, 4500);
        p.hambre = Math.max(0, p.hambre - 0.3);
        ganar(p, 3, 'desayuno'); world.guardarVida();
        return;   // una a la vez, se ve más bonito
      }
      if (bl === 'siesta' && hechas.siesta !== hoy && Math.random() < 0.12) {
        hechas.siesta = hoy;
        p.siestaHasta = Date.now() + rand(8, 15) * MIN;
        p.sleep(pick(['siestita después de comer 😴', 'nomás cinco minutitos… 💤', 'hora de la siesta 😪']));
        ganar(p, 2, 'siesta'); world.guardarVida();
        return;
      }
      if (world.piyama && hechas.piyama !== hoy && entre(m, pij, pij + 60) && Math.random() < 0.15) {
        hechas.piyama = hoy;
        p.say(pick(['¡ya me puse la piyama! 🌙', 'piyamita puesta ✨ ¿ya vas a dormir?', 'huele a hora de dormir 🌙']), 3);
        p.jump(420, true);
        world.guardarVida();
        return;
      }
    }
  }

  // ---------- ciclo ----------
  let tSeg = 0, tCelos = 0, tAcomp = 0;
  function actualizar(dt) {
    tSeg += dt; tCelos += dt; tAcomp += dt;
    if (tSeg >= 1) { tSeg = 0; rutinas(); revisarGrupal(); }
    if (tCelos >= 20) { tCelos = 0; revisarCelos(); }
    // acompañarla: 1 punto cada 10 minutos que están en pantalla
    if (tAcomp >= 600) {
      tAcomp = 0;
      if (!world.dnd && !world.protector) for (const p of world.pets) if (!p.oculto) ganar(p, 1, 'acompañar');
    }
  }

  return { ganar, carino, info, desbloqueados, abrazar, abrazoGrupal, actualizar, revisarCelos, revisarGrupal, rutinas };
}

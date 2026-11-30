// IA de convivencia (2.2): comportamiento "de videojuego", sin nada avanzado. Son reglas sencillas
// (máquinas de estado + un poquito de dirección/steering) que se meten encima de lo que ya hacen:
//   · CHOQUES: si una camina y se topa con otra, se disculpa, dice "¡quítate!" o se da la vuelta.
//   · SALTOS: a veces, en vez de chocar, brinca por encima de la otra para cruzarla (si duerme, en silencio).
//   · CUIDADO: si alguien cae justo encima de otra, la de abajo a veces se quita.
//   · CURSOR: si tu cursor se queda quieto sobre una mascota (querías hacer clic en algo detrás),
//     se hace a un ladito; no caminan encima de tu cursor y a veces se asoman con curiosidad.
// Se apaga desde Ajustes (general.convivencia y general.dejanPasar). Para las pruebas,
// world.iaForzar = 'saltar' | 'perdon' | 'quitate' | 'hmpf' | 'vuelta' fija lo que deciden.
export function crearIA(world) {
  const G = 2300;                       // la misma gravedad que pet.js
  let t = 0;                            // reloj propio (suma los dt), así no depende del reloj de pared
  const pares = new Map();              // 'idA-idB' -> { hasta, plan }: qué decidieron al encontrarse
  const cur = { x: -9999, y: -9999, vel: 0, ult: 0, tMove: -1e9 };   // ratón (tiempos en segundos de pared)
  let quietoT = 0, curiosoListo = false, cdGlobal = 0;
  let paciencia = 0;                    // sube cuando le haces clic a una mascota: si te gusta tocarlas, se apartan menos
  const dwell = new Map();              // mascota -> cuánto "estorba" al cursor
  const info = { choques: 0, saltos: 0, apartadas: 0, curiosas: 0 };

  const FR = {
    perdon: ['¡perdón!', '¡uy, perdón!', 'lo siento, ¿te lastimé?', '¡no te vi! perdón', '¡ay, qué pena!'],
    perdonada: ['no pasa nada', '¡descuida!', 'jeje, ni lo sentí', 'tranqui, tranqui'],
    quitate: ['¡quítate!', '¡quítate, que paso!', '¡muévete, tengo prisa!', '¡ábrete!'],
    quitada: ['¡qué grosero!', '¡oye, con cariño!', '¡ya voy, ya voy!', '¡uy, qué genio!'],
    vuelta: ['¡uy!', 'mmm, mejor por allá', '¡ah, cierto!', 'por aquí no 🙈'],
    salto: ['¡con permiso!', '¡hop, hop!', '¡voy por arriba!', '¡paso por encima!', '¡wiii!'],
    asombro: ['¡wow!', '¡qué salto!', '¡ole!', '¡volaste!'],
    cuidado: ['¡cuidado!', '¡aaah, se cae!', '¡abajo!', '¡aguas!'],
    apartar: ['¡ups, te estorbo!', 'ahí te dejo pasar 😄', '¿querías hacer clic? ¡adelante!', 'permiso, ya me quito', '¡me hago a un ladito!'],
    cursor: ['¡ahí estás tú! 👀', 'te esquivo 👀', 'permisito', 'no quiero estorbar'],
    curiosa: ['👀', '¿qué haces?', '¿en qué andas?', '¿puedo ver?'],
  };

  const clave = (a, b) => (a.id < b.id ? a.id + '-' + b.id : b.id + '-' + a.id);
  const amistad = (a, b) => world.amistadEntre?.(a, b) || 0;
  const elegible = (p) => !p.oculto && !p.dragged && !p.ocupada;
  const limites = (p) => [p.w / 2 + 4, world.W - p.w / 2 - 4];

  // ---------- ratón ----------
  function cursor(x, y) {
    const ahora = performance.now() / 1000;
    if (cur.ult) {
      const dt = Math.max(0.004, ahora - cur.ult);
      cur.vel = cur.vel * 0.5 + Math.min(5000, Math.hypot(x - cur.x, y - cur.y) / dt) * 0.5;
    }
    cur.x = x; cur.y = y; cur.ult = ahora; cur.tMove = ahora;
  }
  const velCursor = () => (performance.now() / 1000 - cur.ult > 0.1 ? 0 : cur.vel);

  // ---------- cosas que comparten ----------
  // quieta un ratito (por ejemplo, para que otra le pase por encima) y luego sigue a lo que iba
  function pausar(p, seg) {
    if (!p.free()) return;
    p.rumbo = p.state === 'walk' ? p.targetX : null;
    p.setState('espera', seg);
  }
  // se da la vuelta y camina para el otro lado
  function darVuelta(p, dir, hurry = 1.15) {
    const [lo, hi] = limites(p);
    let x = clamp(p.x - dir * rand(160, 320), lo, hi);
    if (Math.abs(x - p.x) < 50) x = clamp(p.x + dir * rand(160, 320), lo, hi);
    p.rumbo = null; p.endMode();
    p.setState('walk'); p.targetX = x; p.hurry = hurry; p.face(x);
  }

  // Datos para brincar sobre `b` yendo hacia `dir`: hay que estar más arriba que su cabeza mientras
  // se cruza su ancho. Devuelve null si no se puede (muy alta, pared cerca...).
  function datosSalto(a, b, dir) {
    const D = (a.w + b.w) * 0.45;                 // mitad del ancho de las dos juntas, con margen
    const Htop = b.h * 0.9 + 14;                  // misma "cabeza" que usa el trampolín de app.js
    const Hap = Htop + 70;
    const v = Math.sqrt(2 * G * Hap);
    if (v > 1200) return null;
    const tArriba = 2 * Math.sqrt((2 * (Hap - Htop)) / G);
    const vx = (2 * D) / tArriba * 1.05;
    if (vx > 720) return null;
    const tSube = (v - Math.sqrt(v * v - 2 * G * Htop)) / G;
    const toma = D + vx * tSube;                  // desde dónde hay que despegar (y donde aterriza, al revés)
    const [lo, hi] = limites(a);
    const aterriza = b.x + dir * toma;
    if (aterriza < lo || aterriza > hi) return null;
    return { v, vx, toma, aterriza };
  }

  function saltar(a, b, dir, s, calladita = false) {
    a.rumbo = a.state === 'walk' ? a.targetX : null;
    a.endMode();
    a.setState('happy');
    a.air = true; a.vy = -s.v; a.vx = dir * s.vx; a.dir = dir; a.expr = 'happy';
    a.kick(-0.25);
    if (a.sp.is3d) a.spin = Math.PI * 2;
    a.cruzando = { q: b, hasta: t + 2.2 };
    world.sonar?.('boing', a);
    info.saltos++;
    if (b.state === 'sleep') a.say('shh... con cuidado 🤫', 1.6);
    else if (!calladita) a.say(pick(FR.salto), 1.4);
    if (b.state !== 'sleep') {
      b.face(a.x);
      pausar(b, 1.3);
      b.expr = 'happy'; b.exprT = 1.2;
      if (Math.random() < 0.4) b.pendingSay = { text: pick(FR.asombro), delay: 0.5 };
    }
    world.sumarAmistad?.(a, b, 0.005);
  }

  // ---------- choques ----------
  function decidirCruce(a, b, s) {
    const f = world.iaForzar;
    if (f) return f === 'saltar' && s ? 'saltar' : 'contacto';
    if (!s) return 'contacto';
    if (b.state === 'sleep') return Math.random() < 0.8 ? 'saltar' : 'contacto';
    let p = 0.38 * a.pers.salto * (1 + amistad(a, b) * 0.3);
    if (a.onArrive) p = 0.9;                       // va con una tarea: lo suyo es pasar
    return Math.random() < clamp(p, 0, 0.92) ? 'saltar' : 'contacto';
  }

  function resolver(a, b, dir) {
    const f = world.iaForzar;
    const am = amistad(a, b);
    let tipo;
    if (a.onArrive) { pausar(b, 0.8); return; }    // con una tarea no se devuelve: se encima y ya
    if (b.state === 'sleep') tipo = 'vuelta';
    else if (f && f !== 'saltar') tipo = f;
    else {
      const cansada = a.hambre > 0.8 || a.energy < 0.2;
      const pesos = {
        perdon: 0.5 + 0.4 * am,
        quitate: 0.3 * (1 - am) + (cansada ? 0.25 : 0) + (a.cfg.personalidad === 'dormilon' ? 0.1 : 0),
        vuelta: 0.2,
      };
      let r = Math.random() * (pesos.perdon + pesos.quitate + pesos.vuelta);
      tipo = r < pesos.perdon ? 'perdon' : r < pesos.perdon + pesos.quitate ? 'quitate' : 'vuelta';
    }
    info.choques++;
    b.kick(0.5); a.kick(0.3);
    world.sonar?.('pop', a);
    if (tipo === 'perdon') {
      a.say(pick(FR.perdon), 1.8); a.expr = 'worried'; a.exprT = 0.9;
      darVuelta(a, dir, 1);
      pausar(b, 1.4); b.face(a.x);
      b.pendingSay = { text: pick(FR.perdonada), delay: 1.0 };
      world.sumarAmistad?.(a, b, 0.01);
    } else if (tipo === 'quitate' || tipo === 'hmpf') {
      a.say(pick(FR.quitate), 1.5); a.expr = 'worried'; a.exprT = 1.2;
      const cede = tipo === 'quitate' && (f === 'quitate' || Math.random() < 0.55);
      if (cede) {
        // la otra, de mala gana, brinca por encima para dejarla pasar
        const s2 = datosSalto(b, a, -dir);
        b.pendingSay = { text: pick(FR.quitada), delay: 0.6 };
        if (s2 && b.free()) {
          pausar(a, 1.7);
          setTimeout(() => { if (!b.air && !b.dragged && !b.oculto && b.state !== 'sleep') saltar(b, a, -dir, s2, true); }, 600);
        } else {
          pausar(a, 1.2);
          if (b.free()) { const [lo, hi] = limites(b); b.rumbo = null; b.setState('walk'); b.targetX = clamp(b.x + dir * rand(200, 300), lo, hi); b.hurry = 1.4; }
        }
      } else {
        a.pendingSay = { text: '¡hmpf!', delay: 0.8 };
        darVuelta(a, dir, 1.3);
        b.pendingSay = { text: pick(FR.quitada), delay: 0.9 };
        pausar(b, 1.2);
      }
    } else {
      if (b.state === 'sleep') a.say('shh... mejor por otro lado 🤫', 1.6);
      else if (Math.random() < 0.6) a.say(pick(FR.vuelta), 1.2);
      darVuelta(a, dir);
    }
  }

  function choques() {
    const ps = world.pets.filter(elegible);
    for (const a of ps) {
      if (a.air || a.state !== 'walk' || a.targetX == null || a.mode || a.partner) continue;
      const dir = Math.sign(a.targetX - a.x);
      if (!dir) continue;
      for (const b of ps) {
        if (b === a || b.air || b.partner === a) continue;
        const gap = (b.x - a.x) * dir;
        if (gap <= 0) continue;
        const C = (a.w + b.w) * 0.4;                              // se tocan
        // si va para el mismo lado y es igual de rápida o más, no estorba
        if (b.state === 'walk' && b.targetX != null && Math.sign(b.targetX - b.x) === dir
            && b.sp.speed * b.pers.vel >= a.sp.speed * a.pers.vel * (a.hurry || 1)) continue;
        if (Math.abs(a.targetX - a.x) <= gap - C) continue;       // se queda corta: no llega a toparse
        const k = clave(a, b);
        let par = pares.get(k);
        if (par && par.hasta <= t) par = null;
        const s = datosSalto(a, b, dir);
        if (!par) {
          if (gap > (s ? s.toma + 6 : C + 4)) continue;           // todavía falta
          par = { hasta: t + 8, plan: decidirCruce(a, b, s) };
          pares.set(k, par);
          if (par.plan === 'saltar') {
            if (s && gap >= s.toma - 40) { saltar(a, b, dir, s); par.plan = 'hecho'; break; }
            par.plan = 'contacto';                                // ya está muy cerca para brincar
          }
        }
        if (par.plan === 'contacto' && gap <= C + 4) {
          resolver(a, b, dir);
          par.plan = 'hecho'; par.hasta = t + 5;
          break;
        }
      }
    }
    // al caer de un brinco, vuelven a lo que iban haciendo
    for (const p of world.pets) {
      if (p.rumbo == null) continue;
      if (p.air || ['land', 'espera', 'happy', 'fall'].includes(p.state)) continue;
      if (p.state === 'idle' && !p.dragged && !p.oculto && !p.ocupada) { p.setState('walk'); p.targetX = clamp(p.rumbo, ...limites(p)); p.hurry = 1; }
      p.rumbo = null;
    }
  }

  // alguien cae encima: la de abajo, si está despierta y libre, a veces se quita
  function cuidado() {
    for (const p of world.pets) {
      if (!p.air) { p.avisados = null; continue; }
      if (p.vy <= 0 || p.oculto || p.dragged) continue;
      for (const q of world.pets) {
        if (q === p || q.oculto || q.air || q.dragged || !q.free() || q.state === 'sleep') continue;
        if (Math.abs(p.x - q.x) > (p.w + q.w) * 0.35) continue;
        const alto = q.y - q.h * 0.9 - p.y;                       // cuánto le falta a p para llegar a su cabeza
        if (alto < 60 || alto > 420) continue;
        const av = (p.avisados ||= new Set());
        if (av.has(q.id)) continue;
        av.add(q.id);
        if (!world.iaForzar && Math.random() > 0.4) continue;     // las otras veces sirve de trampolín, como siempre
        const s = (q.x >= p.x ? 1 : -1);
        const [lo, hi] = limites(q);
        q.say(pick(FR.cuidado), 1.2); q.expr = 'worried'; q.exprT = 0.8;
        q.rumbo = null; q.endMode();
        q.setState('walk'); q.targetX = clamp(q.x + s * ((p.w + q.w) * 0.5 + 30), lo, hi); q.hurry = 2.4;
      }
    }
  }

  // ---------- cursor ----------
  const cercaDe = (p, c) => Math.abs(c.x - p.x) < p.w * 0.62 && c.y < p.y + 10 && c.y > p.y - p.h * 1.15;

  function brinquito(p, dx) {
    const alto = 430, vuelo = (2 * alto) / G;
    p.air = true; p.vy = -alto; p.vx = dx / vuelo;
    p.setState('happy'); p.dir = Math.sign(dx) || p.dir;
    p.kick(-0.2);
    world.sonar?.('boing', p);
  }

  function apartarse(p, c) {
    const [lo, hi] = limites(p);
    const margen = p.w * 0.62 + 36;
    const destino = (s) => clamp(c.x + s * margen, lo, hi);
    const sirve = (s) => {
      const x = destino(s);
      return Math.abs(x - c.x) >= p.w * 0.58 && !world.pets.some((q) => q !== p && !q.oculto && !q.air && Math.abs(q.x - x) < (p.w + q.w) * 0.3);
    };
    let s = c.x >= p.x ? -1 : 1;
    if (!sirve(s)) s = sirve(-s) ? -s : (Math.abs(destino(s) - c.x) >= Math.abs(destino(-s) - c.x) ? s : -s);
    const x = destino(s), dist = x - p.x;
    if (p.state === 'sleep') { p.enCama = false; p.wake(pick(['¡ay! ¿qué pasó?', 'mmm... ¿eh?', '¿ya es de día?'])); }
    p.rumbo = null; p.endMode();
    if (Math.abs(dist) <= 260) brinquito(p, dist);
    else { p.setState('walk'); p.targetX = x; p.hurry = 3; p.onArrive = null; }
    if (p.bubble == null && Math.random() < 0.55) p.say(pick(FR.apartar), 1.8);
    p.cdApartar = 7; cdGlobal = 1.2; dwell.set(p, 0);
    info.apartadas++;
  }

  function conCursor(dt) {
    const ahora = performance.now() / 1000;
    const c = world.cursorInfo?.();
    const v = velCursor();
    const reciente = ahora - cur.tMove < 5;      // si no llegan movimientos, no confiamos en dónde está
    const activo = c && !c.drag && !c.zona && !c.panel && reciente && cur.ult > 0;
    cdGlobal = Math.max(0, cdGlobal - dt);
    paciencia = Math.max(0, paciencia - dt * 0.02);
    quietoT = v < 25 ? quietoT + dt : 0;
    if (quietoT === 0) curiosoListo = false;

    for (const p of world.pets) {
      p.cdApartar = Math.max(0, (p.cdApartar || 0) - dt);
      p.cdCursor = Math.max(0, (p.cdCursor || 0) - dt);
      p.cdCuriosa = Math.max(0, (p.cdCuriosa || 0) - dt);
      if (!elegible(p) || p.air || !activo) { dwell.set(p, 0); continue; }
      const buenEstado = ['idle', 'walk', 'dance', 'watch', 'happy', 'sleep', 'land'].includes(p.state) && !(p.state === 'walk' && p.onArrive);
      // ¿le está estorbando al cursor? (cerca y quieto, o llegando despacito)
      const estorba = buenEstado && cercaDe(p, c) && v < 320 && p.mimoAcum < 300;
      let d = dwell.get(p) || 0;
      d = estorba ? d + dt * (v < 60 ? 2 : 1) : Math.max(0, d - dt * 2);
      dwell.set(p, d);
      if (d >= (p.state === 'sleep' ? 2.2 : 0.7) + paciencia && p.cdApartar <= 0 && cdGlobal <= 0) apartarse(p, c);
    }
    if (!activo) return;

    // no caminar encima del cursor quieto: se paran y se van para el otro lado
    if (v < 40) {
      for (const p of world.pets) {
        if (!elegible(p) || p.air || p.state !== 'walk' || p.onArrive || p.mode || p.targetX == null || p.cdCursor > 0) continue;
        if (!(c.y < p.y + 10 && c.y > p.y - p.h * 1.15)) continue;
        const dir = Math.sign(p.targetX - p.x);
        const g = (c.x - p.x) * dir;
        if (dir && g > 0 && g < p.w * 0.55 + 50) {
          if (Math.random() < 0.5) p.say(pick(FR.cursor), 1.5);
          darVuelta(p, dir); p.cdCursor = 6;
        }
      }
    }
    // el cursor lleva rato quieto: una se asoma con curiosidad (y se queda a una distancia respetuosa)
    if (quietoT > 4 && !curiosoListo && !api.sinCuriosidad) {
      curiosoListo = true;
      if (Math.random() < 0.5 || world.iaForzar) {
        const cands = world.pets.filter((p) => elegible(p) && !p.air && p.cdCuriosa <= 0 && !p.mode && ((p.state === 'idle') || (p.state === 'walk' && !p.onArrive))
          && Math.abs(p.x - c.x) > p.w * 0.62 + 150 && Math.abs(p.x - c.x) < 800);
        cands.sort((a, b) => Math.abs(a.x - c.x) - Math.abs(b.x - c.x));
        const p = cands[0];
        if (p) {
          const lado = p.x < c.x ? -1 : 1, [lo, hi] = limites(p);
          p.rumbo = null; p.endMode(); p.cdCuriosa = 60;
          p.goTo(clamp(c.x + lado * (p.w * 0.62 + 80), lo, hi), (q) => { q.face(c.x); q.say(pick(FR.curiosa), 1.8); q.setState('idle', rand(2, 4)); }, 1.3);
          info.curiosas++;
        }
      }
    }
  }

  // le hiciste clic o la agarraste: quieres a la mascota, no lo de atrás; deja de apartarse un rato
  function mimo(p) {
    p.cdApartar = Math.max(p.cdApartar || 0, 30);
    paciencia = Math.min(1.2, paciencia + 0.3);
  }

  function actualizar(dt) {
    t += dt;
    for (const p of world.pets) if (p.cruzando && t > p.cruzando.hasta) p.cruzando = null;
    if (world.dnd || world.protector) { dwell.clear(); return; }
    if (world.general?.convivencia !== false) { choques(); cuidado(); }
    if (world.general?.dejanPasar !== false) conCursor(dt);
  }

  const api = { cursor, actualizar, mimo, info, pares, datosSalto, saltar, sinCuriosidad: false,
    depurar: () => ({ cur: { ...cur }, v: velCursor(), quietoT, cdGlobal, dwell: [...dwell].map(([p, d]) => [p.kind, +d.toFixed(2), +(p.cdApartar || 0).toFixed(1), p.state, Math.round(p.mimoAcum)]), info: world.cursorInfo?.() }) };
  return api;
}

// Minijuegos: escondidas (una mascota se esconde detrás de algo y hay que encontrarla: cajas en el piso,
// iconos del escritorio o ventanas abiertas) y carreras (le apuestas a tu favorita y corren de lado a lado
// por una pista con un carril ancho para cada quien). Se ganan galletas.

const ESCONDITES = ['📦', '🪴', '🧺', '🎁', '🪣'];
const TINTA = '#3A2E39';
import { SALIDA_CENTRO, nuevaVel, nuevoEmpujon } from './carrera-logica.js';
const rand = (a, b) => a + Math.random() * (b - a);

export function crearJuegos(world) {
  let j = null;   // juego en curso
  const libres = () => world.pets.filter((p) => !p.oculto && !p.visitante && !p.dragged && !p.ocupada);

  function terminar() {
    if (!j) return;
    for (const p of j.pets || []) {
      p.ocupada = false; p.oculto = false;
      if (p.carril) { p.air = true; p.vy = 0; p.setState('fall'); }   // bajan de su carril al piso
      else if (p.state === 'carrera' || p.state === 'espera') p.setState('idle', 1);
      p.carril = null;
    }
    j = null; world.juego = null;
  }

  // ---------- escondidas ----------
  // Escondites: cajitas en el piso, iconos del escritorio (los lee el servicio nativo) y ventanas abiertas.
  // Si no hay iconos ni ventanas, solo hay cajitas, como antes.
  function elegirIconos(lista, max) {
    const buenos = (lista || []).filter((r) => r.w >= 40 && r.h >= 40 && r.y > 150 && r.y + r.h < world.ground - 20);
    const out = [];
    for (const r of buenos.sort(() => Math.random() - 0.5)) {
      if (out.length >= max) break;
      if (out.every((o) => Math.abs(o.x + o.w / 2 - (r.x + r.w / 2)) > 100 || Math.abs(o.y + o.h / 2 - (r.y + r.h / 2)) > 100)) out.push(r);
    }
    return out;
  }
  function elegirVentanas(max) {
    return [...(world.plataformas || [])].filter((r) => r.w >= 220 && r.y >= 130 && r.y <= world.ground - 60).sort(() => Math.random() - 0.5).slice(0, max);
  }

  async function escondidas() {
    if (j || world.juego) return;
    const cand = libres();
    if (!cand.length) { world.decir('¡No hay quién se esconda! Activa una mascota primero'); return; }
    const p = cand[Math.floor(Math.random() * cand.length)];
    if (p.state === 'sleep') p.wake();
    const yo = j = world.juego = { tipo: 'escondidas', pets: [p], p, lugares: [], bueno: 0, fase: 'preparando', t: 0, pista: 6 };
    p.ocupada = true;
    let iconos = [];
    try {
      const r = await Promise.race([world.desk.escondites?.(), new Promise((res) => setTimeout(() => res(null), 1200))]);
      iconos = elegirIconos(r?.iconos, 3);
    } catch { /* sin iconos: se juega con lo demás */ }
    if (j !== yo) return;   // mientras tanto lo cancelaron
    const ventanas = elegirVentanas(2);
    const especiales = [
      ...iconos.map((r) => ({ tipo: 'icono', rect: r, x: r.x + r.w / 2, y: r.y })),
      ...ventanas.map((r) => { const x = r.x + r.w * rand(0.25, 0.75); return { tipo: 'ventana', rect: r, x, y: r.y }; }),
    ];
    const base = Math.min(5, Math.max(3, Math.floor(world.W / 300)));
    const total = especiales.length ? Math.min(7, base + 1) : base;
    const nSuelo = Math.max(2, total - especiales.length);
    const tipos = [...ESCONDITES].sort(() => Math.random() - 0.5).slice(0, nSuelo);
    const suelo = tipos.map((e, i) => ({ tipo: 'suelo', e, x: world.W * (0.12 + (0.76 * i) / Math.max(1, nSuelo - 1)), y: world.ground }));
    const lugares = [...especiales, ...suelo].sort((a, b) => a.x - b.x).map((l) => ({ ...l, meneo: 0, revisado: false }));
    j.lugares = lugares; j.bueno = Math.floor(Math.random() * lugares.length);
    j.fase = 'contando'; j.t = 0;
    j.especiales = especiales.length;
    p.say('¡a las escondidas! cuenta hasta 3 👀', 2.5, true);
    world.sonar('llega', p);
  }

  // las ventanas se mueven: el escondite sigue a su ventana, y si la cierran se vuelve cajita
  function seguirVentanas() {
    for (const l of j.lugares) {
      if (l.tipo !== 'ventana') continue;
      let mejor = null, mejorPuntos = 650;
      for (const r of (world.plataformas || [])) {
        const puntos = Math.abs(r.x - l.rect.x) + Math.abs(r.y - l.rect.y) + Math.abs(r.w - l.rect.w) * 0.5;
        if (puntos < mejorPuntos) { mejor = r; mejorPuntos = puntos; }
      }
      if (mejor) { l.x += mejor.x - l.rect.x; l.rect = mejor; l.y = mejor.y; l.x = Math.min(mejor.x + mejor.w - 70, Math.max(mejor.x + 70, l.x)); }
      else { l.tipo = 'suelo'; l.e = '📦'; l.x = Math.min(world.W - 60, Math.max(60, l.x)); l.y = world.ground; }
    }
  }

  function zonaDe(l) {
    if (l.tipo === 'icono') return { x: l.rect.x - 6, y: l.rect.y - 6, w: l.rect.w + 12, h: l.rect.h + 12 };
    if (l.tipo === 'ventana') return { x: l.x - 62, y: l.rect.y - 8, w: 124, h: 40 };
    return { x: l.x - 40, y: world.ground - 72, w: 80, h: 72 };
  }

  function revisar(i) {
    if (!j || j.tipo !== 'escondidas' || j.fase !== 'buscando') return;
    const l = j.lugares[i];
    if (i === j.bueno) {
      const p = j.p;
      p.oculto = false; p.x = l.x; p.y = l.y;
      p.jump(720, true); p.say('¡me encontraste! 🎉 +6 🍪', 2.6, true);
      world.burst('heart', l.x, l.y - 60, 6); world.burst('star', l.x, l.y - 40, 5);
      world.sonar('gana', p);
      world.ganar?.(p, 5, 'juego');
      world.vida.juegos.escondidas = (world.vida.juegos.escondidas || 0) + 1; world.guardarVida(); world.desk.eco('minijuego', { base: 3 });
      j.fase = 'fin'; j.t = 0;
    } else {
      l.meneo = 0.6; l.revisado = true;
      world.decir(['¡aquí no! 🙈', 'nop 🤭', 'frío, frío 🥶'][Math.floor(Math.random() * 3)], l.x);
      world.sonar('pop');
    }
  }

  // ---------- carreras ----------
  function carreras() {
    if (j || world.juego) return;
    const ps = libres().slice(0, 5);
    if (ps.length < 2) { world.decir('Para una carrera se necesitan al menos 2 mascotas activas 🏁'); return; }
    ps.sort((a, b) => a.h - b.h);   // los más bajitos al frente: las cabezas de los altos quedan en el aire de arriba
    const meta = world.W - 130, salida = 90;
    // cada quien corre en su carril, tan ancho como el más alto de los compas (así nadie se encima),
    // y si no cabe en la pantalla los carriles se aprietan lo justo
    const altos = Math.max(...ps.map((p) => p.h));
    const carril = Math.round(Math.max(64, Math.min(altos * 0.95, (world.ground - 135) / ps.length)));
    j = world.juego = { tipo: 'carreras', pets: ps, meta, salida, carril, fase: 'formando', t: 0, apuesta: null, ganador: null };
    ps.forEach((p, i) => {
      if (p.state === 'sleep') p.wake('¿una carrera? ¡voy!');
      p.ocupada = true; p.carril = i;
      p.goTo(SALIDA_CENTRO, (q) => { q.dir = 1; q.setState('espera', 999); }, 2);
    });
    world.sonar('llega');
  }

  function apostar(p) {
    if (!j || j.tipo !== 'carreras' || (j.fase !== 'apuesta' && j.fase !== 'formando') || !j.pets.includes(p)) return false;
    j.apuesta = p;
    p.say('¡voy a ganar por ti! 💪', 1.6, true); p.kick(0.3);
    world.burst('heart', p.x, p.top, 3);
    return true;
  }

  // ---------- cada cuadro ----------
  function actualizar(dt) {
    if (!j) return;
    j.t += dt;
    if (j.tipo === 'escondidas') {
      const p = j.p;
      if (!world.pets.includes(p)) { terminar(); return; }
      if (j.fase === 'preparando') return;
      if (j.lugares.length) seguirVentanas();
      if (j.fase === 'contando' && j.t > 2.6) { p.oculto = true; j.fase = 'buscando'; j.t = 0; }
      if (j.fase === 'buscando') {
        for (const l of j.lugares) l.meneo = Math.max(0, l.meneo - dt);
        j.pista -= dt;
        if (j.pista <= 0) { j.pista = 7; j.lugares[j.bueno].meneo = 0.5; }   // el escondite bueno se mueve solito
        if (j.t > 90) {
          const l = j.lugares[j.bueno];
          p.oculto = false; p.x = l.x; p.y = l.y; p.jump(650, true);
          p.say('¡te gané! 😜 aquí estaba', 2.5, true);
          j.fase = 'fin'; j.t = 0;
        }
      }
      if (j.fase === 'fin' && j.t > 2.5) terminar();
      return;
    }
    if (j.tipo === 'carreras') {
      const ps = j.pets;
      if (ps.some((p) => !world.pets.includes(p))) { terminar(); return; }
      // cada una corre en su carril (un poquito más arriba que la anterior)
      // suben a su carril con suavidad (antes de eso caminaron por el piso)
      if (j.fase !== 'formando') for (const p of ps) {
        if (p.air || p.dragged) continue;
        const meta = world.ground - p.carril * j.carril;
        p.y += Math.abs(meta - p.y) < 1 ? meta - p.y : (meta - p.y) * Math.min(1, dt * 7);
      }
      if (j.fase === 'formando' && ps.every((p) => p.state === 'espera')) { j.fase = 'apuesta'; j.t = 0; ps.forEach((p) => world.burst('star', p.x, world.ground - p.carril * j.carril, 1)); }
      if (j.fase === 'formando' && j.t > 15) { ps.forEach((p) => { p.x = SALIDA_CENTRO; p.dir = 1; p.setState('espera', 999); }); }
      if (j.fase === 'apuesta' && (j.t > 7 || (j.apuesta && j.t > 1.5))) { j.fase = 'cuenta'; j.t = 0; j.ultimo = 4; }
      if (j.fase === 'cuenta') {
        const n = 3 - Math.floor(j.t);
        if (n !== j.ultimo && n >= 0) { j.ultimo = n; world.sonar(n === 0 ? 'gana' : 'cuenta'); }
        if (j.t >= 3.6) { j.fase = 'corriendo'; j.t = 0; ps.forEach((p) => { p.setState('carrera'); p.vel = nuevaVel(); p.empujon = 0; }); }
      }
      if (j.fase === 'corriendo') {
        for (const p of ps) {
          p.empujon -= dt;
          if (p.empujon <= 0) { p.empujon = nuevoEmpujon(); p.vel = nuevaVel(); }
          p.x += p.vel * dt; p.walkPhase += dt * p.vel * 0.11; p.dir = 1;
          if (!j.ganador && p.x >= j.meta) {
            j.ganador = p;
            p.jump(700, true); p.say('¡gané! 🏆', 2.5, true);
            world.ganar?.(p, 10, 'juego'); for (const q of ps) if (q !== p) world.ganar?.(q, 3, 'juego');
            world.burst('star', p.x, p.top, 6);
            world.sonar('gana', p);
            if (j.apuesta === p) { world.vida.juegos.carrerasGanadas = (world.vida.juegos.carrerasGanadas || 0) + 1; world.guardarVida(); world.desk.eco('minijuego', { base: 5 }); setTimeout(() => world.decir('¡Le atinaste! +10 🍪'), 900); }
            else if (j.apuesta) setTimeout(() => j?.apuesta?.say('¡casi! la próxima 😅', 2, true), 600);
          }
        }
        if (j.ganador) for (const p of ps) if (p !== j.ganador && p.state === 'carrera' && p.x >= j.meta) p.setState('espera', 1);
        if (j.ganador && (ps.every((p) => p.state !== 'carrera') || j.t > 25)) { j.fase = 'fin'; j.t = 0; }
      }
      if (j.fase === 'fin' && j.t > 3) terminar();
    }
  }

  // ---------- dibujo ----------
  function cartel(c, texto, sub) {
    c.save();
    c.font = '800 26px "Segoe UI", sans-serif';
    const w = Math.max(c.measureText(texto).width, sub ? (c.font = '600 15px "Segoe UI", sans-serif', c.measureText(sub).width) : 0) + 48;
    const x = world.W / 2 - w / 2, y = 40, h = sub ? 78 : 56;
    c.fillStyle = 'rgba(255,255,255,.94)'; c.strokeStyle = '#3A2E39'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(x, y, w, h, 18); c.fill(); c.stroke();
    c.fillStyle = '#3A2E39'; c.textAlign = 'center';
    c.font = '800 26px "Segoe UI", sans-serif'; c.fillText(texto, world.W / 2, y + 37);
    if (sub) { c.font = '600 15px "Segoe UI", sans-serif'; c.fillStyle = '#6B5B6E'; c.fillText(sub, world.W / 2, y + 62); }
    c.restore();
  }

  function dibujar(c) {
    if (!j) return;
    if (j.tipo === 'escondidas') {
      if (j.fase === 'contando') cartel(c, ['1…', '2…', '3…'][Math.min(2, Math.floor(j.t / 0.87))], `${j.p.nombre} se está escondiendo`);
      if (j.fase === 'buscando') {
        cartel(c, `¿Dónde está ${j.p.nombre}?`, j.especiales ? 'Busca en cajitas, iconos del escritorio y ventanas' : 'Haz clic en los escondites');
        const t = performance.now();
        j.lugares.forEach((l, i) => {
          c.save();
          c.globalAlpha = l.revisado ? 0.5 : 1;
          const sacude = Math.sin(t / 40) * l.meneo * 0.3;
          if (l.tipo === 'suelo') {
            c.textAlign = 'center'; c.font = '64px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
            c.translate(l.x, world.ground - 6); c.rotate(sacude); c.fillText(l.e, 0, 0);
          } else if (l.tipo === 'icono') {
            const r = l.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2, pulso = 0.5 + 0.5 * Math.sin(t / 260 + i);
            c.translate(cx, cy); c.rotate(sacude); c.translate(-cx, -cy);
            c.strokeStyle = l.revisado ? 'rgba(58,46,57,.5)' : `rgba(124,92,255,${0.55 + 0.4 * (l.meneo > 0 ? 1 : pulso)})`;
            c.lineWidth = l.meneo > 0 ? 5 : 3; c.setLineDash([9, 6]); c.lineDashOffset = -t / 70;
            c.beginPath(); c.roundRect(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 14); c.stroke(); c.setLineDash([]);
            c.fillStyle = 'rgba(255,255,255,.94)'; c.strokeStyle = TINTA; c.lineWidth = 2;
            c.beginPath(); c.arc(cx, r.y - 18, 15, 0, Math.PI * 2); c.fill(); c.stroke();
            c.textAlign = 'center'; c.font = '18px "Segoe UI Emoji", sans-serif'; c.fillStyle = '#000'; c.fillText(l.revisado ? '🙈' : '❔', cx, r.y - 11);
          } else {
            const x = l.x - 60, y = l.rect.y - 6;
            c.translate(l.x, y + 17); c.rotate(sacude); c.translate(-l.x, -(y + 17));
            c.fillStyle = 'rgba(255,255,255,.95)'; c.strokeStyle = l.revisado ? 'rgba(58,46,57,.5)' : '#7C5CFF'; c.lineWidth = 3;
            c.beginPath(); c.roundRect(x, y, 120, 34, 12); c.fill(); c.stroke();
            c.fillStyle = TINTA; c.textAlign = 'center'; c.font = '700 15px "Segoe UI", "Segoe UI Emoji", sans-serif';
            c.fillText(l.revisado ? '🙈 aquí no' : '🪟 ¿detrás?', l.x, y + 23);
          }
          c.restore();
        });
      }
    }
    if (j.tipo === 'carreras') {
      // pista de verdad: una franja ancha por carril (alternando colores), números a la salida y meta a cuadritos
      c.save();
      const n = j.pets.length, L = j.carril, x0 = j.salida - 36, x1 = j.meta + 52;
      j.pets.forEach((p, i) => {
        const yPiso = world.ground - i * L;
        c.fillStyle = i % 2 ? 'rgba(255,255,255,.20)' : 'rgba(255,236,200,.28)';
        c.beginPath(); c.roundRect(x0, yPiso - L + 6, x1 - x0, L - 2, 10); c.fill();
        c.strokeStyle = 'rgba(58,46,57,.35)'; c.lineWidth = 3; c.setLineDash([16, 10]);
        c.beginPath(); c.moveTo(x0, yPiso + 4); c.lineTo(x1, yPiso + 4); c.stroke(); c.setLineDash([]);
        c.fillStyle = 'rgba(58,46,57,.55)'; c.beginPath(); c.arc(x0 + 20, yPiso - L / 2 + 6, 13, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff'; c.font = '800 15px "Segoe UI", sans-serif'; c.textAlign = 'center'; c.fillText(String(i + 1), x0 + 20, yPiso - L / 2 + 11);
      });
      c.strokeStyle = 'rgba(58,46,57,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(j.salida, world.ground + 4); c.lineTo(j.salida, world.ground - n * L + 6); c.stroke();   // línea de salida
      const x = j.meta + 30, y0 = world.ground - n * L + 6, alto = n * L - 2, fil = Math.max(2, Math.round(alto / 10));
      for (let r = 0; r < fil; r++) for (let k = 0; k < 2; k++) { c.fillStyle = (r + k) % 2 ? '#2B2024' : '#FFFFFF'; c.fillRect(x + k * 10, y0 + r * (alto / fil), 10, alto / fil); }
      c.strokeStyle = '#2B2024'; c.lineWidth = 2; c.strokeRect(x, y0, 20, alto);
      c.font = '34px "Segoe UI Emoji", sans-serif'; c.textAlign = 'center'; c.fillText('🏁', x + 10, y0 - 8);
      c.restore();
      if (j.fase === 'formando' || j.fase === 'apuesta') cartel(c, '¿Quién va a ganar?', j.apuesta ? `Le vas a ${j.apuesta.nombre} 💪` : 'Haz clic en tu favorita');
      if (j.fase === 'cuenta') cartel(c, j.t < 3 ? String(3 - Math.floor(j.t)) : '¡YA!', j.apuesta ? `Le vas a ${j.apuesta.nombre}` : null);
      if (j.fase === 'fin' && j.ganador) cartel(c, `¡Ganó ${j.ganador.nombre}! 🏆`, j.apuesta === j.ganador ? '¡Le atinaste! +10 🍪' : null);
    }
  }

  function zonas(hit) {
    if (j?.tipo === 'escondidas' && j.fase === 'buscando') {
      j.lugares.forEach((l, i) => hit({ ...zonaDe(l), cursor: 'pointer', clic: () => revisar(i) }));
    }
  }

  return { escondidas, carreras, apostar, actualizar, dibujar, zonas, terminar, get activo() { return j; } };
}

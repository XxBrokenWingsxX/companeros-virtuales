// Minijuegos de puzles (3.2): parejas, simón, vasitos y estrellitas.
// Se juegan en un tablerito al centro de la pantalla, con clics. Dan galletas con su propio tope diario
// (evento 'puzle' de la economía): los primeros 6 del día pagan completo, después 1 🍪 por partida.

import * as P from '../src/pesca.mjs';
const PESCA = await (await fetch('../pesca.json')).json();   // datos de la pesca (app/pesca.json)
const EMOJI = { capi: '🦫', murloc: '🐟', tibu: '🦈', zana: '🥕', cala: '🎃', flan: '🍮', yemita: '🥚', bolita: '🐋', serpi: '🐍', mailo: '🐶' };
const NOMBRE = { capi: 'Capi', murloc: 'Murlocito', tibu: 'Tibu', zana: 'Salchicha', cala: 'Calabaza', flan: 'El Pomposo', yemita: 'Guevito', bolita: 'Balli', serpi: 'Serpi', mailo: 'Mailo' };
const TODOS = Object.keys(EMOJI);
const FUENTE = '"Segoe UI", sans-serif', FUENTE_EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
const TINTA = '#3A2E39', SUAVE = '#6B5B6E';
const rand = (a, b) => a + Math.random() * (b - a);
const barajar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

function rect(c, x, y, w, h, r, fill, stroke, lw = 3) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function texto(c, s, x, y, tam = 16, color = TINTA, peso = 700, alin = 'center') {
  c.font = `${peso} ${tam}px ${FUENTE}`; c.fillStyle = color; c.textAlign = alin; c.fillText(s, x, y);
}
function emoji(c, e, x, y, tam) { c.font = `${tam}px ${FUENTE_EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#000'; c.fillText(e, x, y); }

// ---------- estrellitas: distancia mínima de cada estado (luces apagadas 3x3) ----------
const MASCARAS = (() => {
  const m = [];
  for (let i = 0; i < 9; i++) {
    const x = i % 3, y = Math.floor(i / 3); let b = 1 << i;
    if (x > 0) b |= 1 << (i - 1); if (x < 2) b |= 1 << (i + 1); if (y > 0) b |= 1 << (i - 3); if (y < 2) b |= 1 << (i + 3);
    m.push(b);
  }
  return m;
})();
let DIST = null;
function distancias() {
  if (DIST) return DIST;
  DIST = new Array(512).fill(-1); DIST[0] = 0;
  const cola = [0];
  while (cola.length) { const s = cola.shift(); for (const m of MASCARAS) { const n = s ^ m; if (DIST[n] < 0) { DIST[n] = DIST[s] + 1; cola.push(n); } } }
  return DIST;
}
export const _estrellitas = { MASCARAS, distancias };

export function crearPuzles(world) {
  let g = null;   // juego en curso
  const libres = () => world.pets.filter((p) => !p.oculto && !p.visitante && !p.dragged && !p.ocupada);
  const sonar = (n, p) => world.sonar?.(n, p);

  // ---------- cada juego ----------
  const JUEGOS = {
    // ===== 1) PAREJAS: voltea cartitas y encuentra a los compas iguales =====
    parejas: {
      titulo: '🃏 Parejas', ancho: 442, alto: 364,
      init() {
        const tipos = barajar(TODOS).slice(0, 6);
        g.cartas = barajar([...tipos, ...tipos]).map((k) => ({ k, estado: 'oculta', ang: 0 }));
        Object.assign(g, { sel: [], bloqueo: 0, intentos: 0, hechas: 0 });
      },
      sub: () => `Intentos: ${g.intentos} · Parejas: ${g.hechas}/6`,
      ayuda: 'Voltea de dos en dos y encuentra a los iguales',
      actualizar(dt) {
        for (const k of g.cartas) { const meta = k.estado === 'oculta' ? 0 : 1; k.ang += Math.sign(meta - k.ang) * Math.min(Math.abs(meta - k.ang), dt * 6); }
        if (g.bloqueo > 0) {
          g.bloqueo -= dt;
          if (g.bloqueo <= 0 && g.sel.length === 2) {
            const [a, b] = g.sel.map((i) => g.cartas[i]);
            if (a.k === b.k) { a.estado = b.estado = 'hecha'; g.hechas++; } else { a.estado = b.estado = 'oculta'; }
            g.sel = [];
            if (g.hechas === 6) fin(g.intentos <= 9 ? 4 : g.intentos <= 14 ? 3 : 2, `¡Las encontraste en ${g.intentos} intentos! 🎉`, true);
          }
        }
      },
      dibujar(c) {
        g.cartas.forEach((k, i) => {
          const x = (i % 4) * 114, y = Math.floor(i / 4) * 126, cx = x + 50, escala = Math.max(0.04, Math.abs(Math.cos(k.ang * Math.PI)));
          c.save(); c.translate(cx, 0); c.scale(escala, 1); c.translate(-cx, 0);
          if (k.ang < 0.5) {
            rect(c, x, y, 100, 112, 16, '#C9B6FF', '#7C5CFF'); emoji(c, '🐾', cx, y + 70, 44);
          } else {
            rect(c, x, y, 100, 112, 16, k.estado === 'hecha' ? '#E6FAE9' : '#FFFFFF', k.estado === 'hecha' ? '#4CAF6A' : TINTA);
            emoji(c, EMOJI[k.k], cx, y + 66, 52); texto(c, NOMBRE[k.k], cx, y + 96, 13, SUAVE);
          }
          c.restore();
        });
      },
      zonas(Z) {
        g.cartas.forEach((k, i) => Z((i % 4) * 114, Math.floor(i / 4) * 126, 100, 112, () => {
          if (g.fase !== 'jugando' || g.bloqueo > 0 || k.estado !== 'oculta') return;
          k.estado = 'arriba'; g.sel.push(i); sonar('pop');
          if (g.sel.length === 2) {
            g.intentos++;
            const [a, b] = g.sel.map((n) => g.cartas[n]);
            g.bloqueo = a.k === b.k ? 0.55 : 1.0;
            if (a.k === b.k) { sonar('llega'); const l = libres(); if (l.length) { const p = pick(l); p.jump(560, true); } }
          }
        }));
      },
    },

    // ===== 2) SIMÓN: copia la secuencia que bailan los compas =====
    simon: {
      titulo: '🎵 Simón dice', ancho: 318, alto: 350, META: 7,
      init() {
        Object.assign(g, { pads: barajar(TODOS).slice(0, 4), seq: [pick([0, 1, 2, 3])], sub: 'espera', pos: 0, luz: -1, luzT: 0, ultimo: -1 });
        g.sub = 'mira'; g.t = 0;
      },
      sub: () => (g.sub === 'tu' ? `Tu turno · ${g.pos}/${g.seq.length}` : g.sub === 'mira' ? 'Mira bien…' : `Ronda ${g.seq.length}`),
      ayuda: 'Repite el orden en que se iluminan',
      pulsar(k) {
        g.luz = k; g.luzT = 0.28; sonar('nota' + k);
        const l = libres(); if (l.length) l[k % l.length].kick(0.5);
      },
      actualizar(dt) {
        if (g.luzT > 0) { g.luzT -= dt; if (g.luzT <= 0) g.luz = -1; }
        if (g.fase !== 'jugando') return;
        if (g.sub === 'mira') {
          const i = Math.floor((g.t - 0.7) / 0.75);
          if (i >= 0 && i < g.seq.length && i !== g.ultimo) { g.ultimo = i; JUEGOS.simon.pulsar(g.seq[i]); }
          if (g.t - 0.7 > g.seq.length * 0.75 + 0.1) { g.sub = 'tu'; g.pos = 0; g.ultimo = -1; }
        } else if (g.sub === 'sigue') {
          g.espera -= dt;
          if (g.espera <= 0) { g.seq.push(pick([0, 1, 2, 3])); g.sub = 'mira'; g.t = 0; g.ultimo = -1; }
        }
      },
      dibujar(c) {
        const col = ['#FF7A9A', '#5BB8FF', '#6FD08C', '#FFC857'];
        for (let k = 0; k < 4; k++) {
          const x = (k % 2) * 168, y = (k / 2 | 0) * 168, on = g.luz === k;
          c.save(); c.globalAlpha = on ? 1 : 0.55;
          rect(c, x, y, 150, 150, 26, col[k], on ? '#FFFFFF' : TINTA, on ? 6 : 3);
          if (on) { c.shadowColor = col[k]; c.shadowBlur = 28; rect(c, x, y, 150, 150, 26, col[k]); }
          c.restore();
          emoji(c, EMOJI[g.pads[k]], x + 75, y + 96, on ? 74 : 62);
        }
      },
      zonas(Z) {
        for (let k = 0; k < 4; k++) Z((k % 2) * 168, (k / 2 | 0) * 168, 150, 150, () => {
          if (g.fase !== 'jugando' || g.sub !== 'tu') return;
          JUEGOS.simon.pulsar(k);
          if (k !== g.seq[g.pos]) { sonar('error'); const hechas = g.seq.length - 1; fin(hechas >= 7 ? 4 : hechas >= 5 ? 3 : hechas >= 3 ? 2 : hechas >= 2 ? 1 : 0, hechas ? `¡Llegaste a la ronda ${hechas}!` : '¡Uy! Casi. Otra vez 💪', false); return; }
          g.pos++;
          if (g.pos === g.seq.length) {
            if (g.seq.length >= JUEGOS.simon.META) { fin(4, '¡Te sabes toda la secuencia! 🎉', true); return; }
            g.sub = 'sigue'; g.espera = 0.9; sonar('llega');
          }
        });
      },
    },

    // ===== 3) VASITOS: ¿dónde quedó la galleta? =====
    // 5 rondas que se ponen difíciles: más cambios, más rápido, a veces 4 vasos con cambios dobles, y la
    // galleta cada vez se ve menos. En algunas rondas la galleta SALTA de un vaso a otro por debajo (se ve
    // volar un ratito, o solo un destello si la ronda es de las difíciles) y hay fintas: vasos que se
    // levantan vacíos para distraer.
    vasitos: {
      titulo: '🥤 Vasitos', ancho: 480, alto: 270,
      POS: { 3: [70, 240, 410], 4: [60, 180, 300, 420] },
      RONDAS: [
        { vasos: 3, cambios: 5, dur: 0.52, muestra: 1.5, saltos: 0, fintas: 0 },
        { vasos: 3, cambios: 8, dur: 0.40, muestra: 1.0, saltos: 1, fintas: 0 },
        { vasos: 3, cambios: 10, dur: 0.30, muestra: 0.6, saltos: 2, fintas: 1 },
        { vasos: 4, cambios: 11, dur: 0.30, muestra: 0.5, saltos: 2, fintas: 2, dobles: true },
        { vasos: 4, cambios: 14, dur: 0.22, muestra: 0.4, saltos: 3, fintas: 3, dobles: true, sutil: true },
      ],
      init() {
        Object.assign(g, { ronda: 0, aciertos: 0 });
        JUEGOS.vasitos.ronda();
      },
      cfg: () => JUEGOS.vasitos.RONDAS[Math.min(g.ronda, JUEGOS.vasitos.RONDAS.length - 1)],
      slots: () => JUEGOS.vasitos.POS[JUEGOS.vasitos.cfg().vasos],
      ronda() {
        const V = JUEGOS.vasitos, C = V.cfg();
        g.vasos = Array.from({ length: C.vasos }, (_, i) => ({ slot: i, x: V.slots()[i], alz: 0 }));
        g.gal = Math.floor(Math.random() * C.vasos); g.sub = 'intro'; g.t = 0; g.cola = []; g.mov = null; g.elegido = -1;
      },
      // la lista de movimientos de la ronda: cambios de lugar (a veces dos a la vez), saltos de la galleta y fintas
      armarCola(C) {
        const cola = []; let ultimo = '';
        for (let i = 0; i < C.cambios; i++) {
          if (C.dobles && Math.random() < 0.35) {
            const o = barajar([0, 1, 2, 3]); cola.push({ tipo: 'doble', sw: [[o[0], o[1]], [o[2], o[3]]] }); ultimo = '';
          } else {
            let par; do { par = barajar(Array.from({ length: C.vasos }, (_, k) => k)).slice(0, 2).sort(); } while (par.join() === ultimo);
            ultimo = par.join(); cola.push({ tipo: 'cambio', sw: [par] });
          }
        }
        const meter = (m) => cola.splice(1 + Math.floor(Math.random() * (cola.length - 1)), 0, m);
        for (let i = 0; i < C.saltos; i++) meter({ tipo: 'salto' });
        for (let i = 0; i < C.fintas; i++) meter({ tipo: 'finta' });
        return cola;
      },
      sub: () => `Ronda ${Math.min(JUEGOS.vasitos.RONDAS.length, g.ronda + 1)}/${JUEGOS.vasitos.RONDAS.length} · Aciertos: ${g.aciertos}`,
      ayuda: () => {
        const C = JUEGOS.vasitos.cfg();
        if (g.sub === 'elige') return '¿Dónde está la galleta? 🍪';
        if (g.sub === 'revela') return '';
        return C.saltos ? '¡Ojo! A veces la galleta salta a otro vaso 👀' : 'Sigue con la mirada la galleta…';
      },
      actualizar(dt) {
        const V = JUEGOS.vasitos, C = V.cfg(), P = V.slots(), vasoDe = (s) => g.vasos.find((v) => v.slot === s);
        const alzar = (v, meta) => { v.alz += Math.sign(meta - v.alz) * Math.min(Math.abs(meta - v.alz), dt * 260); };
        for (const v of g.vasos) if (!g.mov || !g.mov.vasos.includes(v)) v.x = P[v.slot];
        if (g.fase !== 'jugando') return;
        if (g.sub === 'intro' && g.t > 0.6) { g.sub = 'muestra'; g.t = 0; }
        else if (g.sub === 'muestra') {
          alzar(g.vasos[g.gal], g.t < C.muestra ? 70 : 0);
          if (g.t > C.muestra + 0.5) { g.sub = 'baraja'; g.t = 0; g.cola = V.armarCola(C); g.hechos = 0; }
        } else if (g.sub === 'baraja') {
          if (!g.mov) {
            if (!g.cola.length) { g.sub = 'elige'; g.t = 0; return; }
            const e = g.cola.shift(), ramp = 1 - 0.3 * (g.hechos / Math.max(1, C.cambios));   // cada vez más rápido
            let m;
            if (e.tipo === 'salto') {
              const b = barajar(g.vasos.map((_, i) => i).filter((i) => i !== g.gal))[0];
              m = { tipo: 'salto', de: g.gal, a: b, vasos: [g.vasos[g.gal], g.vasos[b]], dur: C.dur * 1.5 * ramp };
              sonar('pop');
            } else if (e.tipo === 'finta') {
              const v = pick(g.vasos); m = { tipo: 'finta', vasos: [v], v, dur: C.dur * 1.2 * ramp };
            } else {
              m = { tipo: e.tipo, sw: e.sw.map(([sa, sb]) => ({ a: vasoDe(sa), b: vasoDe(sb), sa, sb })), dur: C.dur * ramp };
              m.vasos = m.sw.flatMap((x) => [x.a, x.b]);
            }
            m.t = 0; g.mov = m; g.hechos++;
          }
          const m = g.mov; m.t += dt / m.dur;
          const u = Math.min(1, m.t), e = u * u * (3 - 2 * u), arco = Math.sin(u * Math.PI);
          if (m.tipo === 'salto') { m.vasos[0].alz = arco * 26; m.vasos[1].alz = arco * 26; m.u = u; }
          else if (m.tipo === 'finta') m.v.alz = arco * 38;
          else for (const x of m.sw) {
            x.a.x = P[x.sa] + (P[x.sb] - P[x.sa]) * e; x.b.x = P[x.sb] + (P[x.sa] - P[x.sb]) * e;
            x.a.alz = arco * 40; x.b.alz = 0;
          }
          if (m.t >= 1) {
            for (const v of m.vasos) v.alz = 0;
            if (m.tipo === 'salto') g.gal = m.a;
            else if (m.tipo !== 'finta') for (const x of m.sw) { x.a.slot = x.sb; x.b.slot = x.sa; x.a.x = P[x.a.slot]; x.b.x = P[x.b.slot]; }
            g.mov = null; if (m.tipo === 'cambio' || m.tipo === 'doble') sonar('pop');
          }
        } else if (g.sub === 'revela') {
          alzar(g.vasos[g.elegido], 70); alzar(g.vasos[g.gal], 70);
          if (g.t > 1.8) {
            g.ronda++;
            const N = V.RONDAS.length, a = g.aciertos;
            if (g.ronda >= N) fin(a === N ? 4 : a === N - 1 ? 3 : a === N - 2 ? 2 : a === N - 3 ? 1 : 0, a === N ? `¡Ojo de águila! ${N} de ${N} 🦅` : a >= 3 ? `Atinaste ${a} de ${N}` : a ? `Atinaste ${a} de ${N}, ¡practica! 🥤` : '¡Se movieron muy rápido! 😅', a >= 3);
            else JUEGOS.vasitos.ronda();
          }
        }
      },
      dibujar(c) {
        const V = JUEGOS.vasitos, C = V.cfg(), col = ['#FF9AB8', '#8FD3FF', '#9AE0A6', '#FFD27A'], esc = C.vasos === 4 ? 0.88 : 1;
        c.save(); c.fillStyle = 'rgba(58,46,57,.12)'; c.beginPath(); c.roundRect(0, 190, 480, 14, 7); c.fill(); c.restore();
        const gv = g.vasos[g.gal], m = g.mov;
        // la galleta solo se ve al enseñarla o al revelar (si no, se vería al levantar el vaso para cambiarlo)
        if ((g.sub === 'muestra' && gv.alz > 8) || g.sub === 'revela') emoji(c, '🍪', gv.x, 196, 46);
        if (m?.tipo === 'salto') {
          const A = m.vasos[0].x, B = m.vasos[1].x, u = m.u || 0, x = A + (B - A) * u, y = 196 - Math.sin(u * Math.PI) * 120 - 20;
          if (C.sutil) { c.save(); c.globalAlpha = Math.sin(u * Math.PI) * 0.9; emoji(c, '✨', x, y + 10, 26); c.restore(); }   // en las rondas difíciles solo un destello
          else emoji(c, '🍪', x, y, 34);
        }
        g.vasos.forEach((v, i) => {
          const y = 196 - v.alz, w = 96 * esc;
          c.save(); c.translate(v.x, y);
          c.beginPath(); c.moveTo(-w * 0.42, -92 * esc); c.lineTo(w * 0.42, -92 * esc); c.lineTo(w * 0.56, 0); c.lineTo(-w * 0.56, 0); c.closePath();
          c.fillStyle = col[i % col.length]; c.fill(); c.strokeStyle = TINTA; c.lineWidth = 3; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-w * 0.4, -62 * esc, w * 0.8, 10);
          c.restore();
          if (g.sub === 'elige') emoji(c, '❔', v.x, y - 36 * esc, 30);
        });
      },
      zonas(Z) {
        const V = JUEGOS.vasitos, P = V.slots();
        for (let s = 0; s < P.length; s++) Z(P[s] - 54, 90, 108, 110, () => {
          if (g.fase !== 'jugando' || g.sub !== 'elige') return;
          const i = g.vasos.findIndex((v) => v.slot === s); g.elegido = i;
          g.sub = 'revela'; g.t = 0;
          if (i === g.gal) { g.aciertos++; sonar('gana'); world.burst('star', world.W / 2, world.ground - 200, 5); } else sonar('error');
        });
      },
    },

    // ===== 4) ESTRELLITAS: apaga todas las estrellas (cada clic cambia la vecindad) =====
    estrellitas: {
      titulo: '⭐ Estrellitas', ancho: 328, alto: 366,
      init() {
        const d = distancias(), buenos = [];
        for (let s = 1; s < 512; s++) if (d[s] >= 3 && d[s] <= 5) buenos.push(s);
        g.inicio = pick(buenos); g.estado = g.inicio; g.min = d[g.inicio]; g.mov = 0; g.brillo = Array(9).fill(0);
      },
      sub: () => `Toques: ${g.mov} · se puede en ${g.min}`,
      ayuda: 'Cada toque cambia esa estrella y las vecinas',
      actualizar(dt) {
        for (let i = 0; i < 9; i++) { const meta = (g.estado >> i) & 1; g.brillo[i] += Math.sign(meta - g.brillo[i]) * Math.min(Math.abs(meta - g.brillo[i]), dt * 7); }
      },
      dibujar(c) {
        for (let i = 0; i < 9; i++) {
          const x = (i % 3) * 114, y = (i / 3 | 0) * 114, b = g.brillo[i];
          rect(c, x, y, 100, 100, 22, b > 0.5 ? '#FFE27A' : '#4B3F68', b > 0.5 ? '#E0A800' : '#2A2140');
          c.save(); c.globalAlpha = 0.35 + 0.65 * b; emoji(c, b > 0.5 ? '⭐' : '🌑', x + 50, y + 68, 50 + b * 6); c.restore();
        }
        rect(c, 100, 336, 128, 26, 14, '#F1ECF7', TINTA, 2); texto(c, '↺ Reiniciar', 164, 354, 15, TINTA, 700);
      },
      zonas(Z) {
        for (let i = 0; i < 9; i++) Z((i % 3) * 114, (i / 3 | 0) * 114, 100, 100, () => {
          if (g.fase !== 'jugando') return;
          g.estado ^= MASCARAS[i]; g.mov++; sonar('pop');
          if (g.estado === 0) { const ex = g.mov - g.min; fin(ex <= 0 ? 4 : ex <= 3 ? 3 : 2, ex <= 0 ? `¡Perfecto! en ${g.mov} toques ✨` : `¡Todas apagadas en ${g.mov} toques!`, true); }
        });
        // reiniciar el tablero
        Z(100, 336, 128, 26, () => { if (g.fase === 'jugando') { g.estado = g.inicio; g.mov = 0; sonar('pop'); } });
      },
    },
    // ===== 5) PESCA TRANQUILA: espera, tira cuando pique y para el marcador en la zona verde (reglas en src/pesca.mjs) =====
    pesca: {
      titulo: '🎣 Pesca tranquila', ancho: 442, alto: 300,
      init() {
        const hora = new Date().getHours();
        Object.assign(g, { fa: 'listo', ft: 0, lanz: PESCA.lanzamientos, puntos: 0, capturas: [], hora, noche: P.esNoche(hora), nuevos: 0, pez: null, zona: null, espera: 0, texto: pick(PESCA.textos.espera), libro: world.vida.pesca || {} });
      },
      sub: () => `Caña ${Math.min(PESCA.lanzamientos, PESCA.lanzamientos - g.lanz + (g.fa === 'listo' ? 1 : 0))}/${PESCA.lanzamientos} · Puntos: ${g.puntos}`,
      ayuda: () => ({ listo: 'Toca para lanzar la caña', espera: 'Espera con calma… (si tiras antes, no pasa nada)', pica: '¡Toca YA!', carrete: 'Toca cuando el marcador esté en lo verde', fin: '' }[g.fa === 'res' ? 'fin' : g.fa]),
      // un intento termina: cuenta la caña, guarda el pez (si lo hubo) y deja ver el resultado un ratito
      resolver(pez, texto) {
        g.lanz--; g.fa = 'res'; g.ft = 0; g.texto = texto; g.res = pez;
        if (pez) {
          g.puntos += pez.puntos; g.capturas.push(pez.id);
          const r = P.registrar(g.libro, pez); g.libro = r.libro; if (r.nuevo) g.nuevos++;
          g.texto = `${pez.emoji} ${pez.nombre}${r.nuevo ? ' · ¡nuevo en tu libro! 📖' : ''}${pez.puntos ? ` · +${pez.puntos}` : ''}`;
          sonar(pez.puntos ? 'gana' : 'boing'); world.burst('star', world.W / 2, world.ground - 200, pez.puntos > 3 ? 7 : 3);
        } else sonar('error');
      },
      // se acabaron las cañas: guarda el libro de peces y paga según los puntos
      cerrar() {
        const v = world.vida; v.pesca = P.mejorar(g.libro, g.puntos); world.guardarVida?.();
        const base = P.baseDePremio(PESCA, g.puntos);
        fin(base, base > 0 ? `¡${g.capturas.filter((id) => PESCA.peces.find((p) => p.id === id)?.puntos).length} peces en ${PESCA.lanzamientos} cañas! ${g.nuevos ? `· ${g.nuevos} nuevo(s) en tu libro 📖` : ''}`.trim() : PESCA.textos.nada, base > 0);
      },
      actualizar(dt) {
        if (g.fase !== 'jugando') return;
        g.ft += dt;
        if (g.fa === 'espera' && g.ft >= g.espera) { g.pez = P.elegirPez(PESCA, { hora: g.hora }); g.zona = P.zonaCarrete(PESCA, g.pez); g.fa = 'pica'; g.ft = 0; sonar('llega'); }
        else if (g.fa === 'pica' && g.ft > PESCA.ventanaPica) JUEGOS.pesca.resolver(null, pick(PESCA.textos.escapa));
        else if (g.fa === 'carrete' && g.ft > PESCA.carrete.vuelta * 3.2) JUEGOS.pesca.resolver(null, pick(PESCA.textos.escapa));
        else if (g.fa === 'res' && g.ft > 1.7) {
          if (g.lanz <= 0) { JUEGOS.pesca.cerrar(); } else { g.fa = 'listo'; g.ft = 0; g.texto = pick(PESCA.textos.espera); }
        }
      },
      dibujar(c) {
        const W = 442, H = 300, t = g.t, noche = g.noche;
        // cielo y agua
        const cielo = c.createLinearGradient(0, 0, 0, 110); cielo.addColorStop(0, noche ? '#2A2650' : '#9ED8FF'); cielo.addColorStop(1, noche ? '#4B3F7A' : '#E4F6FF');
        c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 20); c.clip();
        c.fillStyle = cielo; c.fillRect(0, 0, W, 112);
        emoji(c, noche ? '🌙' : '☀️', 360, 62, 44);
        c.fillStyle = noche ? '#2F5D3B' : '#7CCB7A'; c.fillRect(0, 96, W, 22);
        const agua = c.createLinearGradient(0, 112, 0, H); agua.addColorStop(0, noche ? '#2C5F8F' : '#6EC6F0'); agua.addColorStop(1, noche ? '#16335C' : '#3A93D1');
        c.fillStyle = agua; c.fillRect(0, 112, W, H - 112);
        c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2;
        for (let k = 0; k < 7; k++) { const y = 135 + k * 24, o = Math.sin(t * 0.8 + k) * 10; c.beginPath(); c.moveTo(20 + o + k * 37 % 90, y); c.quadraticCurveTo(50 + o + k * 37 % 90, y - 5, 80 + o + k * 37 % 90, y); c.stroke(); }
        if (noche) for (let k = 0; k < 6; k++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + k * 1.7); emoji(c, '✨', 40 + k * 70, 150 + (k * 53) % 110, 14); c.globalAlpha = 1; }
        // boya, hilo y pescador
        const bx = 250, hundida = g.fa === 'pica' ? 10 + Math.sin(g.ft * 30) * 4 : 0, by = 168 + Math.sin(t * 2.4) * 2.5 + hundida;
        const pe = libres()[0], quien = pe ? (EMOJI[pe.cfg?.kind] || '🐾') : '🎣';
        emoji(c, quien, 56, 104, 56);
        c.strokeStyle = '#5A4632'; c.lineWidth = 4; c.beginPath(); c.moveTo(70, 100); c.lineTo(122, 38); c.stroke();
        c.strokeStyle = 'rgba(40,30,40,.75)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(122, 38);
        if (g.fa === 'listo') c.lineTo(122, 70); else c.quadraticCurveTo(190, 60, bx, by - 8);
        c.stroke();
        if (g.fa !== 'listo' && g.fa !== 'res') {
          for (let k = 0; k < 2; k++) { const r = ((t * 0.6 + k * 0.5) % 1); c.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r)})`; c.lineWidth = 2; c.beginPath(); c.ellipse(bx, 176, 10 + r * (g.fa === 'pica' ? 34 : 18), 4 + r * (g.fa === 'pica' ? 10 : 5), 0, 0, Math.PI * 2); c.stroke(); }
          c.fillStyle = '#FF5470'; c.beginPath(); c.arc(bx, by, 7, Math.PI, 0); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(bx, by, 7, 0, Math.PI); c.fill();
        }
        if (g.fa === 'pica') { texto(c, '❗', bx, by - 22, 30, '#E0301E', 800); }
        if (g.fa === 'carrete') {   // la barra del carrete: el pez tira de un lado a otro
          const bx0 = 41, bw = 360, by0 = 250, pos = P.marcador(PESCA, g.pez, g.ft);
          rect(c, bx0 - 4, by0 - 6, bw + 8, 34, 14, 'rgba(255,255,255,.92)', TINTA, 2);
          rect(c, bx0 + g.zona.inicio * bw, by0, g.zona.ancho * bw, 22, 8, '#6FD08C', '#2F8F4F', 2);
          rect(c, bx0 + pos * bw - 4, by0 - 4, 8, 30, 4, '#3A2E39');
          emoji(c, '🐟', bx0 + pos * bw, by0 - 12, 22);
        }
        if (g.fa === 'listo') { rect(c, 146, 236, 150, 40, 20, '#FFFFFF', TINTA, 3); texto(c, '🎣 Lanzar', 221, 262, 20, TINTA, 800); }
        if (g.fa === 'res' || g.fa === 'listo' || g.fa === 'espera') {
          rect(c, 70, 14, 302, 34, 17, 'rgba(255,255,255,.9)', null); texto(c, g.texto, 221, 37, 15, TINTA, 700);
        }
        if (g.fa === 'res' && g.res) { c.save(); c.globalAlpha = Math.min(1, g.ft * 3); emoji(c, g.res.emoji, bx, 200 - Math.min(1, g.ft * 2) * 70 + 40, 54 + 10 * Math.min(1, g.ft * 2)); c.restore(); }
        // peces de la pecera: lo que llevas
        g.capturas.forEach((id, i) => emoji(c, PESCA.peces.find((p) => p.id === id)?.emoji || '🐟', 22 + i * 26, 292, 20));
        c.restore();
      },
      zonas(Z) {
        Z(0, 0, 442, 300, () => {
          if (g.fase !== 'jugando') return;
          const J = JUEGOS.pesca;
          if (g.fa === 'listo') { g.fa = 'espera'; g.ft = 0; g.espera = P.esperar(PESCA); g.texto = pick(PESCA.textos.espera); sonar('pop'); }
          else if (g.fa === 'espera') { g.fa = 'listo'; g.ft = 0; g.texto = 'ups, ¡muy pronto! la recoges y la lanzas otra vez 🌿'; sonar('pop'); }
          else if (g.fa === 'pica') { g.fa = 'carrete'; g.ft = 0; sonar('pop'); if (!g.pez.dificultad) { J.resolver(g.pez, ''); } }
          else if (g.fa === 'carrete') { P.acierta(P.marcador(PESCA, g.pez, g.ft), g.zona) ? J.resolver(g.pez, '') : J.resolver(null, pick(PESCA.textos.escapa)); }
        });
      },
    },
  };

  // ---------- control ----------
  function empezar(tipo) {
    if (g || world.juego) return;
    const J = JUEGOS[tipo];
    g = { tipo, fase: 'jugando', t: 0, premio: null, msg: '' };
    world.juego = { tipo: 'puzle', puzle: tipo };
    J.init(); g.t = 0;
    sonar('llega');
  }
  function terminar() { g = null; world.juego = null; }

  function fin(base, msg, gana) {
    g.fase = 'fin'; g.t = 0; g.msg = msg; g.base = base;
    const l = libres();
    if (gana) {
      sonar('gana'); world.burst('star', world.W / 2, world.ground - 220, 8);
      l.slice(0, 3).forEach((p, i) => setTimeout(() => { if (!p.dragged && !p.ocupada && !p.oculto) { if (p.state === 'sleep') p.wake(); p.jump(720, true); p.say(pick(['¡bien hecho! 🎉', '¡eres genial! ✨', '¡lo lograste! 🙌']), 2.2, true); } }, i * 220));
    } else if (l.length) pick(l).say('¡casi! otra vez 💪', 2, true);
    if (base > 0) {
      const v = world.vida; v.juegos ||= {}; v.juegos[g.tipo] = (v.juegos[g.tipo] || 0) + 1; world.guardarVida?.();
      const yo = g;
      world.desk.eco('puzle', { base }).then((r) => {
        if (g === yo) g.premio = r?.galletas ?? base;
        for (const t of r?.textos || []) setTimeout(() => world.decir(t), 2600);
      }).catch(() => { if (g === yo) g.premio = base * 2; });
      if (l.length) world.ganar?.(pick(l), 3, 'juego');
    } else g.premio = 0;
  }

  function actualizar(dt) {
    if (!g) return;
    g.t += dt;
    if (g.fase === 'fin' && world.pets.length === 0) { terminar(); return; }
    JUEGOS[g.tipo].actualizar(dt);
  }

  // ---------- dibujo (tablero al centro, con escala si la pantalla es chica) ----------
  const ENCABEZADO = 64, PIE = 62, LADO = 30;
  function geom() {
    const J = JUEGOS[g.tipo], pw = J.ancho + LADO * 2, ph = J.alto + ENCABEZADO + PIE;
    const s = Math.min(1, (world.ground - 30) / ph);
    return { pw, ph, s, ox: world.W / 2 - (pw * s) / 2, oy: Math.max(14, (world.ground - ph * s) / 2 - 8) };
  }

  function dibujar(c) {
    if (!g) return;
    const J = JUEGOS[g.tipo], { pw, ph, s, ox, oy } = geom();
    c.save(); c.translate(ox, oy); c.scale(s, s);
    c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
    rect(c, 0, 0, pw, ph, 28, 'rgba(255,255,255,.96)', TINTA); c.shadowColor = 'transparent';
    texto(c, J.titulo, pw / 2, 36, 26, TINTA, 800);
    const sub = g.fase === 'fin' ? g.msg : J.sub();
    texto(c, sub, pw / 2, 58, 15, SUAVE, 600);
    c.save(); c.translate(LADO, ENCABEZADO + 8); J.dibujar(c); c.restore();
    const ay = typeof J.ayuda === 'function' ? J.ayuda() : J.ayuda;
    if (g.fase === 'jugando' && ay) texto(c, ay, pw / 2, ph - 40, 14, SUAVE, 600);
    if (g.fase === 'fin') {
      const p = g.premio;
      texto(c, g.base > 0 ? (p == null ? '…' : p > 0 ? `+${p} 🍪` : '¡Gracias por jugar!') : 'Sin galletas esta vez', pw / 2, ph - 38, 22, '#B8651B', 800);
    }
    // botones del pie
    const botones = botonesPie();
    for (const b of botones) { rect(c, b.x, b.y, b.w, b.h, 14, b.primario ? '#7C5CFF' : '#F1ECF7', TINTA, 2); texto(c, b.txt, b.x + b.w / 2, b.y + b.h / 2 + 6, 15, b.primario ? '#FFFFFF' : TINTA, 700); }
    c.restore();
  }
  function botonesPie() {
    const J = JUEGOS[g.tipo], pw = J.ancho + LADO * 2, ph = J.alto + ENCABEZADO + PIE, y = ph - 36;
    if (g.fase === 'fin') return [{ x: pw / 2 - 150, y: ph - 30, w: 140, h: 26, txt: '🔁 Otra vez', primario: true, clic: () => { const t = g.tipo; terminar(); empezar(t); } }, { x: pw / 2 + 10, y: ph - 30, w: 140, h: 26, txt: '✖ Salir', clic: terminar }];
    return [{ x: pw - 46, y: 12, w: 30, h: 30, txt: '✖', clic: terminar }];
  }

  function zonas(hit) {
    if (!g) return;
    const J = JUEGOS[g.tipo], { s, ox, oy } = geom();
    g.zs = [];   // (las guarda para las pruebas automáticas)
    const hit0 = hit; hit = (z) => { g.zs.push(z); hit0(z); };
    const Z = (x, y, w, h, clic) => hit({ x: ox + (LADO + x) * s, y: oy + (ENCABEZADO + 8 + y) * s, w: w * s, h: h * s, cursor: 'pointer', clic });
    // el tablero entero tapa los clics hacia el escritorio (va primero: gana la última zona)
    const { pw, ph } = geom(); hit({ x: ox, y: oy, w: pw * s, h: ph * s, cursor: 'default', clic: () => {} });
    if (g.fase === 'jugando') J.zonas(Z);
    for (const b of botonesPie()) hit({ x: ox + b.x * s, y: oy + b.y * s, w: b.w * s, h: b.h * s, cursor: 'pointer', clic: b.clic });
  }

  return {
    parejas: () => empezar('parejas'), simon: () => empezar('simon'), vasitos: () => empezar('vasitos'), estrellitas: () => empezar('estrellitas'), pesca: () => empezar('pesca'),
    actualizar, dibujar, zonas, terminar, dbg: { MASCARAS, distancias }, get activo() { return g; },
  };
}

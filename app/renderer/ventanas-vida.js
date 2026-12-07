// 3.17.0 "Metidos en las ventanas": además de pararse en el borde de tus ventanas, los compas
//   - se SIENTAN un rato encima (anim. sentado; siguen la ventana si la mueves),
//   - se ASOMAN: se hunden "dentro" de la ventana y solo se les ve de la panza para arriba,
//   - se ESCONDEN detrás: caminan hacia una ventana grande, se meten detrás de su borde y salen después.
// La capa de los compas siempre va encima de todo, así que "detrás" es un recorte: p.recorte = {lado, v}
// (izq/der: se corta todo lo que pasa de x = v; arriba: se corta todo lo que queda debajo de y = v).
// escena3d.js, app.js (2D y sombras) y petAt() usan ese recorte. Cada cosa se apaga en Ajustes > Viven en tu PC.

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

export const FRASES = {
  sentar: ['aquí se está bien 🪟', 'qué buen asiento 😌', 'a ver pasar tus ventanas 👀'],
  asomo: ['👀', 'cucú 👀', 'shhh, no me ves 🤫'],
  asomoFin: ['¡buu! 👻', '¡te asusté! 😝'],
  esconder: ['shhh, me escondo 🤫', 'voy a jugar a las escondidas 🙈'],
  salir: ['¡buu! 👻', '¡aquí estoy! 🙌'],
  perdio: ['¡me destaparon! 🙈', '¡se movió mi escondite! 😅'],
};

// ¿el punto (x, y) cae en la parte recortada (la que queda "detrás")?
export function tapado(rec, x, y) {
  if (!rec) return false;
  if (rec.lado === 'izq') return x >= rec.v;
  if (rec.lado === 'der') return x <= rec.v;
  return y >= rec.v;   // 'arriba': desde el borde de arriba de la ventana hacia abajo
}

// ¿sirve esta ventana para esconderse detrás? Llega hasta el piso, es más alta que el compa y tiene sitio afuera.
export function ventanaParaEsconderse(r, p, piso, anchoPantalla) {
  if (!r || r.y + r.h < piso - 24 || r.y > piso - p.h * 1.05 || r.w < p.w + 80) return null;
  if (p.x < r.x - p.w * 0.6 && r.x > p.w + 30) return 'izq';
  if (p.x > r.x + r.w + p.w * 0.6 && anchoPantalla - (r.x + r.w) > p.w + 30) return 'der';
  return null;
}

export function crearVentanasVida(world, { on, calmado, visibles }) {
  const sub = (k) => on('ventanas') && on(k);

  const quedito = (p) => {   // que no se ponga a pasear mientras se sienta o se asoma
    if (p.state !== 'idle') p.setState('idle', 1);
    p.timer = Math.max(p.timer || 0, 0.6);
  };

  function soltar(p, frase) {
    const habia = p.vida || p.detras;
    p.vida = null; p.detras = null; p.sentado = false; p.hundido = 0; p.recorte = null;
    if (habia && frase) p.say(pick(frase), 1.6, true);
  }

  // ---------- encima de la ventana: sentarse / asomarse ----------
  function empezarEncima(p) {
    const asomar = sub('ventanasAsomarse') && p.h > 60;
    const sentar = sub('ventanasSentarse');
    if (!asomar && !sentar) return;
    const qs = sentar && (!asomar || Math.random() < 0.55);
    p.proximoVida = Date.now() + rand(30, 80) * 1000;
    if (qs) { p.vida = { tipo: 'sentado', hasta: Date.now() + rand(15, 40) * 1000 }; p.sentado = true; p.say(pick(FRASES.sentar), 2, true); }
    else { p.vida = { tipo: 'asomo', hasta: Date.now() + rand(9, 18) * 1000 }; p.say(pick(FRASES.asomo), 1.6, true); }
    p.nuevoSalto = Math.max(p.nuevoSalto || 0, p.vida.hasta + 4000);   // que no se baje en plena escena
  }

  function tickEncima(p, dt) {
    const v = p.vida;
    if (!v) {
      if (p.proximoVida == null) p.proximoVida = Date.now() + rand(8, 25) * 1000;   // primero disfruta la vista un rato
      if (!p.air && !p.dragged && !p.ocupada && p.state === 'idle' && Date.now() > p.proximoVida && Math.random() < 0.25) empezarEncima(p);
      return;
    }
    if (p.air || p.dragged || p.ocupada || p.state === 'sleep') { soltar(p); return; }
    quedito(p);
    if (v.tipo === 'asomo') {
      const meta = Date.now() < v.hasta ? p.h * 0.55 : 0;
      p.hundido = (p.hundido || 0) + (meta - (p.hundido || 0)) * Math.min(1, dt * 3);
      if (meta === 0 && p.hundido < 1.5) { soltar(p, FRASES.asomoFin); p.kick(0.3); world.burst?.('star', p.x, p.y - p.h * 0.5, 2); }
    } else if (Date.now() > v.hasta) soltar(p);
  }

  // ---------- esconderse detrás ----------
  function empezarEscondida(p) {
    const piso = world.ground;
    const lista = world.plataformas.map((r) => ({ r, lado: ventanaParaEsconderse(r, p, piso, world.W) })).filter((o) => o.lado);
    if (!lista.length) return;
    const { r, lado } = pick(lista);
    const dentro = lado === 'izq' ? r.x + p.w * 0.9 + 24 : r.x + r.w - p.w * 0.9 - 24;
    p.proximoVida = Date.now() + rand(60, 140) * 1000;
    p.detras = { r, lado, fase: 'entrando', hasta: 0 };
    p.say(pick(FRASES.esconder), 1.6, true);
    p.goTo(dentro, (q) => {
      if (!q.detras) return;
      q.detras.fase = 'oculto'; q.detras.hasta = Date.now() + rand(10, 25) * 1000;
      q.setState('idle', 1);
    }, 1.2);
  }

  function salirDeDetras(p) {
    const d = p.detras;
    d.fase = 'saliendo';
    const fuera = d.lado === 'izq' ? d.r.x - p.w * 0.8 : d.r.x + d.r.w + p.w * 0.8;
    p.goTo(fuera, (q) => { soltar(q, FRASES.salir); q.kick(0.3); }, 1.1);
  }

  function tickDetras(p) {
    const d = p.detras;
    if (p.air || p.dragged || p.oculto) { soltar(p); return; }
    if (d.fase === 'entrando' || d.fase === 'saliendo') { if (p.targetX == null) soltar(p); return; }   // alguien lo mandó a otro lado
    // oculto: debe seguir dentro de la ventana
    if (p.x < d.r.x + 4 || p.x > d.r.x + d.r.w - 4) { soltar(p); return; }
    quedito(p);
    if (Date.now() > d.hasta || !calmado()) salirDeDetras(p);
  }

  // ---------- cada cuadro ----------
  function actualizar(dt) {
    const activo = on('ventanas') && !world.protector;
    for (const p of world.pets) {
      if (!activo || p.oculto || p.visitante) { if (p.vida || p.detras || p.recorte) soltar(p); continue; }
      if (p.sobre) {
        if (p.detras) soltar(p);
        tickEncima(p, dt);
      } else {
        if (p.vida) soltar(p);
        if (p.detras) tickDetras(p);
      }
      // el recorte que ven escena3d, app.js y petAt()
      if (p.sobre && p.vida?.tipo === 'asomo' && p.hundido > 1) p.recorte = { lado: 'arriba', v: p.sobre.y };
      else if (p.detras) p.recorte = { lado: p.detras.lado, v: p.detras.lado === 'izq' ? p.detras.r.x : p.detras.r.x + p.detras.r.w };
      else p.recorte = null;
    }
  }

  // una vez por segundo: ¿alguien en el piso quiere esconderse?
  function pensar() {
    if (!calmado() || !sub('ventanasEsconderse') || !world.plataformas.length) return;
    for (const p of visibles()) {
      if (p.sobre || p.detras || !p.free() || p.state === 'sleep' || Date.now() < (p.proximoVida || 0)) continue;
      if (Math.random() > 0.08) continue;
      empezarEscondida(p);
      return;   // uno a la vez
    }
  }

  // la lista de ventanas cambió: las ventanas de los escondidos se siguen igual que las de quien está encima
  function ventanasCambiaron(nuevas) {
    for (const p of world.pets) {
      const d = p.detras;
      if (!d) continue;
      let mejor = null, mejorPuntos = 650;
      for (const r of nuevas) {
        const pt = Math.abs(r.x - d.r.x) + Math.abs(r.y - d.r.y) + Math.abs(r.w - d.r.w) * 0.5;
        if (pt < mejorPuntos) { mejor = r; mejorPuntos = pt; }
      }
      if (!mejor || mejor.y + mejor.h < world.ground - 24) { soltar(p, FRASES.perdio); continue; }
      const dx = mejor.x - d.r.x;
      if (d.fase === 'oculto') { p.x += dx; }
      else if (p.targetX != null) p.targetX += dx;
      d.r = mejor;
    }
  }

  return { actualizar, pensar, ventanasCambiaron, soltar };
}

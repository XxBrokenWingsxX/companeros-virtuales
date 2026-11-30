// Juguetes del escritorio: pelota (se avienta y las mascotas la patean), camita (ahí duermen
// más a gusto) y comedero (un clic le pone una galleta). Hambre y sueño son suavecitos:
// nunca se enferman ni se van; si tienen mucha hambre solo caminan un poquito más lento.

export function crearJuguetes(world) {
  const J = {
    pelota: { x: 0, y: 0, vx: 0, vy: 0, r: 17, giro: 0, arrastrada: false, ultimoPatadon: 0 },
    camita: { x: 0, w: 156, h: 34, ocupantes: new Set() },
    comedero: { x: 0, w: 74, h: 30, comida: 1 },
  };
  let colocados = false;

  const activos = () => world.ajustes?.juguetes || {};
  const posGuardada = (k, def) => (activos().pos?.[k] ?? def) * world.W;

  function colocar() {
    if (!world.W) return;
    J.camita.x = posGuardada('camita', 0.12);
    J.comedero.x = posGuardada('comedero', 0.86);
    if (!colocados) { J.pelota.x = world.W * 0.5; J.pelota.y = world.ground - J.pelota.r; }
    colocados = true;
  }

  // ---------- lo que una mascota quiere hacer por su cuenta ----------
  world.quiereAlgo = (p) => {
    if (p.visitante || world.juego) return false;
    const a = activos();
    if (a.comedero && p.hambre > 0.6) {
      const c = J.comedero;
      if (c.comida > 0) {
        p.goTo(c.x + (p.x < c.x ? -1 : 1) * (c.w / 2 + p.w * 0.35), (q) => {
          if (c.comida <= 0) { q.say('¡alguien se la comió! 😢', 1.8); q.setState('idle', 1); return; }
          c.comida--; q.face(c.x);
          q.setState('comer', 2.6); world.sonar('nam', q);
        }, 1.2);
        return true;
      }
      if (p.hambre > 0.75 && Math.random() < 0.35) { p.say(pick(['tengo hambre... 🍪', '¿me pones una galletita en el plato?', 'pancita vacía 🥺']), 2.4); p.setState('idle', 2); return true; }
    }
    if (a.camita && p.energy < 0.35 && J.camita.ocupantes.size < 2) {
      const c = J.camita;
      const lado = c.ocupantes.size ? 1 : -1;
      c.ocupantes.add(p);
      p.goTo(c.x + lado * c.w * 0.2, (q) => { q.enCama = true; q.sleep('a mi camita 💤'); }, 1.1);
      return true;
    }
    if (a.pelota && !J.pelota.arrastrada && Math.random() < 0.18 * p.pers.salto) {
      const b = J.pelota;
      p.goTo(b.x + (p.x < b.x ? -1 : 1) * (p.w * 0.45 + b.r), (q) => { q.face(b.x); patear(q, 1); q.setState('idle', 1); }, 1.4);
      return true;
    }
    return false;
  };

  function patear(p, fuerza) {
    const b = J.pelota;
    if (performance.now() - b.ultimoPatadon < 300) return;
    b.ultimoPatadon = performance.now();
    b.vx = (Math.sign(b.x - p.x) || p.dir) * (300 + Math.random() * 260) * fuerza;
    b.vy = -(260 + Math.random() * 220) * fuerza;
    p.kick(0.25);
    if (Math.random() < 0.4) p.say(pick(['¡gol!', '¡patadón!', '¡atrápala!']), 1.2);
    world.sonar('pop', p);
  }

  // ---------- física de la pelota ----------
  function actualizar(dt) {
    if (!colocados) colocar();
    for (const p of [...J.camita.ocupantes]) if ((p.state !== 'sleep' && !p.onArrive) || !world.pets.includes(p)) { J.camita.ocupantes.delete(p); p.enCama = false; }
    const b = J.pelota;
    if (!activos().pelota || b.arrastrada) return;
    b.vy += 1500 * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.giro += (b.vx * dt) / b.r;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.7; }
    if (b.x > world.W - b.r) { b.x = world.W - b.r; b.vx = -Math.abs(b.vx) * 0.7; }
    const piso = world.ground - b.r;
    if (b.y > piso) {
      b.y = piso;
      if (Math.abs(b.vy) > 120) b.vy = -b.vy * 0.55; else b.vy = 0;
      b.vx *= Math.pow(0.35, dt);   // se va frenando al rodar
      if (Math.abs(b.vx) < 4) b.vx = 0;
    }
    // si una mascota caminando la toca, la empuja
    for (const p of world.pets) {
      if (p.oculto || p.air || p.state === 'sleep') continue;
      if (Math.abs(p.x - b.x) < p.w * 0.45 + b.r && b.y > world.ground - p.h * 0.6) {
        if (p.state === 'walk' || p.state === 'approach' || p.state === 'dance') patear(p, 0.7);
        else b.x += Math.sign(b.x - p.x || 1) * 2;
      }
    }
  }

  // ---------- dibujo ----------
  function dibujarFondo(c) {   // camita y comedero van detrás de las mascotas
    const a = activos();
    if (a.camita) {
      const { x, w, h } = J.camita, y = world.ground;
      c.save();
      c.fillStyle = 'rgba(30,20,25,.18)'; c.beginPath(); c.ellipse(x, y - 2, w * 0.55, 8, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#B9A3F5'; c.strokeStyle = '#6F59B8'; c.lineWidth = 3;
      c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, 16); c.fill(); c.stroke();
      c.fillStyle = '#E6DCFF'; c.beginPath(); c.roundRect(x - w / 2 + 10, y - h + 8, w - 20, h - 14, 10); c.fill();
      c.fillStyle = '#FFF4FB'; c.strokeStyle = '#C9B6F2'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x - w * 0.33, y - h + 9, 20, 10, -0.1, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
    }
    if (a.comedero) {
      const { x, w, h, comida } = J.comedero, y = world.ground;
      c.save();
      c.fillStyle = 'rgba(30,20,25,.18)'; c.beginPath(); c.ellipse(x, y - 2, w * 0.55, 6, 0, 0, Math.PI * 2); c.fill();
      // galletas asomando
      for (let i = 0; i < comida; i++) {
        const gx = x + (i - (comida - 1) / 2) * 18, gy = y - h + 4 - (i % 2) * 4;
        c.fillStyle = '#D9A066'; c.strokeStyle = '#8A5A2B'; c.lineWidth = 2;
        c.beginPath(); c.arc(gx, gy, 10, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = '#5A3A1E'; for (const [dx, dy] of [[-3, -2], [3, 1], [0, 4]]) { c.beginPath(); c.arc(gx + dx, gy + dy, 1.8, 0, Math.PI * 2); c.fill(); }
      }
      c.fillStyle = '#FF8FB1'; c.strokeStyle = '#C2416A'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x - w / 2, y - h); c.lineTo(x + w / 2, y - h); c.lineTo(x + w * 0.36, y - 1); c.lineTo(x - w * 0.36, y - 1); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#FFFFFF'; c.font = '700 12px "Segoe UI", sans-serif'; c.textAlign = 'center';
      c.fillText(world.vida?.galletas > 0 ? `🍪 ${world.vida.galletas}` : '🍪 0', x, y - h / 2 + 5);
      c.textAlign = 'left';
      c.restore();
    }
  }

  function dibujarFrente(c) {
    if (!activos().pelota) return;
    const { x, y, r, giro } = J.pelota;
    c.save();
    const alto = Math.max(0, world.ground - y - r);
    c.fillStyle = `rgba(30,20,25,${0.2 * Math.max(0.3, 1 - alto / 300)})`;
    c.beginPath(); c.ellipse(x, world.ground - 1, r * 0.9, 5, 0, 0, Math.PI * 2); c.fill();
    c.translate(x, y); c.rotate(giro);
    const colores = ['#FF5C8A', '#FFD23F', '#3ECF8E', '#4D96FF'];
    for (let i = 0; i < 4; i++) { c.fillStyle = colores[i]; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2); c.closePath(); c.fill(); }
    c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(0, 0, r * 0.28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#3A2E39'; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  // ---------- zonas para el ratón ----------
  function zonas(hit) {
    const a = activos();
    if (a.pelota) {
      const b = J.pelota;
      hit({ x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2, cursor: 'grab',
        arrastrar: { inicio: () => { b.arrastrada = true; }, mover: (x, y) => { b.x = x; b.y = Math.min(world.ground - b.r, y); }, soltar: (vx, vy) => { b.arrastrada = false; b.vx = vx * 0.8; b.vy = vy * 0.8; } },
        clic: () => { b.vy = -520; b.vx = (Math.random() - 0.5) * 300; world.sonar('pop'); } });
    }
    const mover = (k, obj) => ({ mover: (x) => { obj.x = Math.max(obj.w / 2, Math.min(world.W - obj.w / 2, x)); }, soltar: () => { world.desk.poner(`juguetes.pos.${k}`, obj.x / world.W); } });
    if (a.comedero) {
      const c = J.comedero;
      hit({ x: c.x - c.w / 2, y: world.ground - c.h - 22, w: c.w, h: c.h + 22, cursor: 'pointer', arrastrar: mover('comedero', c), clic: () => ponerGalleta() });
    }
    if (a.camita) {
      const c = J.camita;
      hit({ x: c.x - c.w / 2, y: world.ground - c.h, w: c.w, h: c.h, cursor: 'grab', arrastrar: mover('camita', c) });
    }
  }

  function ponerGalleta() {
    const c = J.comedero, v = world.vida;
    if (c.comida >= 3) { world.decir('¡el plato ya está lleno! 🍪', c.x); return; }
    if (!v || v.galletas <= 0) { world.decir('¡ya no hay galletas! Gana más jugando 🎮', c.x); return; }
    v.galletas--; c.comida++;
    world.sonar('pop');
    world.burst('heart', c.x, world.ground - c.h - 10, 2);
    world.guardarVida(); world.desk.eco('comer').then((r) => { for (const t of r.textos || []) world.decir(t); });
  }

  return { J, actualizar, dibujarFondo, dibujarFrente, zonas, colocar, ponerGalleta };
}

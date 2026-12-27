// Dibujo 2D de la ventana de los compas: sombras, partículas, globos, botones, etiquetas y el aviso flotante.
// 4.38: sacado de app.js. Solo dibuja: recibe los lienzos y el mundo; no guarda estado propio (Norma 3).
export function crearDibujo({ ctx, sctx, world }) {
  function drawShadow(p) {
    // la sombra cae en el piso de abajo: la ventana donde está parada o, si no, la pantalla
    const piso = p.sobre ? p.sobre.y : (p.air && world.habitantes?.pisoBajo(p)) || world.ground;
    const hgt = Math.max(0, piso - p.y);
    const s = clamp(1 - hgt / 500, 0.35, 1);
    sctx.fillStyle = `rgba(30,20,25,${0.22 * s})`;
    sctx.beginPath(); sctx.ellipse(p.x, piso, p.w * 0.42 * s, 7 * s, 0, 0, Math.PI * 2); sctx.fill();
  }

  function heartPath(c, x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.3);
    c.bezierCurveTo(x - s * 1.1, y - s * 0.5, x - s * 0.5, y - s * 1.2, x, y - s * 0.55);
    c.bezierCurveTo(x + s * 0.5, y - s * 1.2, x + s * 1.1, y - s * 0.5, x, y + s * 0.3);
  }
  function starPath(c, x, y, r, rot) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath();
  }

  function updateParticles(dt) {
    const ps = world.particles;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life += dt;
      if (p.life >= p.max || p.y > world.H + 20) { ps.splice(i, 1); continue; }
      if (p.type === 'star' || p.type === 'gota') p.vy += 500 * dt;
      if (p.type === 'heart' || p.type === 'note') p.vx = Math.sin(p.life * 5 + p.rot * 10) * 25;
      if (p.type === 'copo') p.vx = Math.sin(p.life * 1.5 + p.rot * 10) * 20;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * (p.type === 'star' ? 6 : 0);
    }
  }

  function drawParticles() {
    for (const p of world.particles) {
      const k = p.life / p.max;
      ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (p.type === 'heart') {
        heartPath(ctx, p.x, p.y, p.size * (0.6 + Math.min(1, p.life * 4) * 0.4));
        ctx.fillStyle = '#FF6F91'; ctx.fill(); ctx.strokeStyle = '#C2416A'; ctx.lineWidth = 2; ctx.stroke();
      } else if (p.type === 'star') {
        starPath(ctx, p.x, p.y, 8, p.rot); ctx.fillStyle = '#FFD45C'; ctx.fill(); ctx.strokeStyle = '#C99412'; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (p.type === 'note') {
        ctx.font = `bold ${Math.round(p.size)}px "Segoe UI Symbol", "Segoe UI", sans-serif`;
        ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = p.color;
        ctx.strokeText(p.glyph, p.x, p.y); ctx.fillText(p.glyph, p.x, p.y);
      } else if (p.type === 'z') {
        ctx.font = `bold ${Math.round(p.size + k * 10)}px "Segoe UI", sans-serif`;
        ctx.fillStyle = '#6C7BD9'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
        ctx.strokeText('z', p.x, p.y); ctx.fillText('z', p.x, p.y);
      } else if (p.type === 'gota') {
        ctx.fillStyle = '#7CC8FF'; ctx.strokeStyle = '#2B7BB9'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - p.size * 1.6); ctx.quadraticCurveTo(p.x + p.size, p.y, p.x, p.y + p.size * 0.6); ctx.quadraticCurveTo(p.x - p.size, p.y, p.x, p.y - p.size * 1.6); ctx.fill(); ctx.stroke();
      } else if (p.type === 'polvo') {
        ctx.globalAlpha *= 0.55; ctx.fillStyle = '#C9BBA8';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k), 0, Math.PI * 2); ctx.fill();
      } else if (p.type === 'copo') {
        ctx.font = `${Math.round(p.size)}px "Segoe UI Symbol", sans-serif`; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#9CC9F0'; ctx.lineWidth = 2;
        ctx.strokeText('❄', p.x, p.y); ctx.fillText('❄', p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawBubble(p, hit) {
    const b = p.bubble;
    ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(b.text).width;
    const bw = tw + 24, bh = 32;
    const { sy } = p.pose();
    const extra = p.letrero ? 60 : 0;
    let bx = clamp(p.x - bw / 2, 6, world.W - bw - 6);
    let by = Math.max(6, p.y - p.h * sy - bh - 18 - extra);
    const a = Math.min(1, b.t * 4);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3A2E39'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();
    const tx = clamp(p.x, bx + 16, bx + bw - 16);
    ctx.beginPath(); ctx.moveTo(tx - 7, by + bh - 1); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh - 1);
    ctx.fill(); ctx.beginPath(); ctx.moveTo(tx - 7, by + bh); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh); ctx.stroke();
    ctx.fillStyle = '#3A2E39'; ctx.textBaseline = 'middle';
    ctx.fillText(b.text, bx + 12, by + bh / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
    return { bx, by, bw, bh };
  }

  // botones debajo del globo (recibir un archivo, etc.)
  function drawBotones(p, hit) {
    const { sy } = p.pose();
    ctx.font = '700 14px "Segoe UI", sans-serif';
    const anchos = p.botones.map((b) => ctx.measureText(b.texto).width + 26);
    const total = anchos.reduce((a, b) => a + b, 0) + (anchos.length - 1) * 8;
    let x = clamp(p.x - total / 2, 6, world.W - total - 6);
    const y = Math.max(46, p.y - p.h * sy - 14 - 34 + 44);
    p.botones.forEach((b, i) => {
      const w = anchos[i];
      ctx.fillStyle = b.color; ctx.strokeStyle = '#3A2E39'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x, y, w, 30, 15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#20161F'; ctx.textAlign = 'center'; ctx.fillText(b.texto, x + w / 2, y + 20); ctx.textAlign = 'left';
      hit({ x, y, w, h: 30, cursor: 'pointer', clic: b.clic });
      x += w + 8;
    });
  }

  function drawEtiqueta(p) {
    const texto = p.visitante ? `${p.nombre} · de ${p.visitante.de.nombre}` : p.nombre;
    ctx.font = '700 12px "Segoe UI", sans-serif';
    const w = ctx.measureText(texto).width + 16, x = clamp(p.x - w / 2, 4, world.W - w - 4), y = p.y - 26;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = p.visitante ? '#7C5CFF' : '#3A2E39'; ctx.beginPath(); ctx.roundRect(x, y, w, 20, 10); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(texto, x + 8, y + 14);
    ctx.globalAlpha = 1;
  }

  function drawToast(dt) {
    const t = world.toast;
    if (!t) return;
    t.t -= dt; if (t.t <= 0) { world.toast = null; return; }
    ctx.font = '600 15px "Segoe UI", sans-serif';
    const w = ctx.measureText(t.texto).width + 32, x = world.W / 2 - w / 2, y = world.H - 70;
    ctx.globalAlpha = Math.min(1, t.t * 3);
    ctx.fillStyle = 'rgba(58,46,57,.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, 38, 19); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(t.texto, x + 16, y + 24);
    ctx.globalAlpha = 1;
  }

  return { drawShadow, updateParticles, drawParticles, drawBubble, drawBotones, drawEtiqueta, drawToast };
}

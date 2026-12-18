// Amistades vivas (4.11, ajuste general.amistades): los compas que ya son mejores amigos (vida.amistad >= 0.4) se buscan,
// juegan, comen y duermen juntos. La cercanía vive en world.vida.amistad (la sube app.js al convivir).
const MEJORES = 0.4, ENTRE_VISITAS = 150;   // segundos entre una visita y otra del mismo par
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];

export function crearAmistades(world) {
  let t = 0, espera = 20;
  const cd = new Map();   // 'idA|idB' -> t de la última vez
  const libre = (p) => p.free() || (p.state === 'sleep' && !p.ocupada && !p.dragged && !p.oculto);
  const activo = () => world.general?.amistades !== false && !world.dnd && !world.protector && !world.juego && world.listo;
  const ids = (p) => p.cfg.id;
  const clave = (a, b) => [ids(a), ids(b)].sort().join('|');

  function candidatas() {
    const r = [], ps = world.pets.filter((p) => !p.oculto && !p.visitante && !p.dragged && !p.ocupada && ids(p));
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], k = clave(a, b);
      if ((world.vida.amistad?.[k] || 0) >= MEJORES && t - (cd.get(k) || -1e9) > ENTRE_VISITAS && libre(a) && libre(b)) r.push([a, b, k]);
    }
    return r;
  }

  // qué hacen juntos: dormir si es de noche o están cansados, comer si tienen hambre, jugar si no
  function planear(a, b) {
    const sue = (world.horaNoche && (a.energy < 0.6 || b.energy < 0.6)) || a.energy < 0.25 || b.energy < 0.25;
    if (sue) return 'dormir';
    if (a.hambre > 0.55 || b.hambre > 0.55) return 'comer';
    return 'jugar';
  }

  function juntar(a, b, k) {
    cd.set(k, t);
    const plan = planear(a, b);
    const quien = a.state === 'sleep' && b.state !== 'sleep' ? b : a, otra = quien === a ? b : a;
    if (quien.state === 'sleep') quien.wake('');
    quien.endMode(); quien.rumbo = null;
    const lado = quien.x < otra.x ? -1 : 1, lo = quien.w / 2 + 4, hi = world.W - quien.w / 2 - 4;
    const x = Math.max(lo, Math.min(hi, otra.x + lado * (quien.w * 0.5 + otra.w * 0.5 + 12)));
    quien.say(pick({ dormir: ['¿dormimos juntitos? 💤', 'sueño… ¿me acompañas?'], comer: ['¿comemos juntos? 🍪', '¿una galletita contigo?'], jugar: ['¡vamos a jugar! 🎈', '¡te busqué! 💞'] }[plan]), 2);
    quien.goTo(x, (q) => {
      q.face(otra.x); otra.face(q.x);
      if (plan === 'dormir') { q.sleep('a dormir contigo 💤'); if (otra.state !== 'sleep') otra.sleep('juntitos 💤'); }
      else if (plan === 'comer') {
        for (const p of [q, otra]) { if (p.state === 'sleep') p.wake(''); p.carga = '🍪'; p.setState('comer', 4); p.hambre = Math.max(0, p.hambre - 0.3); world.sonar?.('nam', p); setTimeout(() => { if (p.carga === '🍪') p.carga = null; }, 4500); }
      } else {
        for (const p of [q, otra]) { if (p.state === 'sleep') p.wake(''); p.endMode(); p.jump(rand(500, 700), true); world.burst?.('heart', p.x, p.top, 3); }
        world.sonar?.('boing', q);
      }
      world.sumarAmistad?.(q, otra, 0.01);
      world.ganar?.(q, 2, 'acompañar'); world.ganar?.(otra, 2, 'acompañar');
    }, 1.1);
  }

  function actualizar(dt) {
    t += dt; espera -= dt;
    if (espera > 0) return;
    espera = rand(25, 50);
    if (!activo()) return;
    const c = candidatas();
    if (c.length) juntar(...pick(c));
  }
  return { actualizar, candidatas, juntar };
}

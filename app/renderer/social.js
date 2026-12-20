// Vida social (4.21, ajuste general.vidaSocial): capa fina que ejecuta lo que decide src/social.mjs. Se extiende con amistades.js (4.11), sin duplicarlo.
import { semilla, decidirPeleita, peleita, siguienteRevision, siguienteAntojo, antojo, frase, clavePar } from '../src/social.mjs';
const DATOS = await fetch('../src/social.json').then((r) => r.json()).catch(() => ({}));

export function crearSocial(world) {
  let t = 0, revision = 30, esperaAntojo = 120;
  const peleas = new Map();   // clave del par -> { hasta, a, b }
  const sembrados = new Set();
  const idDe = (p) => p.cfg.id;
  const activo = () => world.general?.vidaSocial !== false && !world.dnd && !world.protector && !world.juego && world.listo;
  const libre = (p) => !p.oculto && !p.visitante && !p.dragged && !p.ocupada && p.free();
  const clave = (a, b) => [idDe(a), idDe(b)].sort().join('|');

  // amistades de arranque (una vez por par; solo sube hasta la semilla, nunca baja lo ya ganado)
  function sembrar() {
    const ps = world.pets.filter((p) => !p.visitante && idDe(p));
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const k = clave(ps[i], ps[j]); if (sembrados.has(k)) continue;
      sembrados.add(k);
      const s = semilla(DATOS, ps[i].kind, ps[j].kind), ya = world.vida.amistad?.[k] || 0;
      if (s > ya) { world.vida.amistad[k] = s; world.guardarVida?.(); }
    }
  }

  function empezarPeleita(a, b, q) {
    const r = peleita(DATOS, Math.random()), k = clave(a, b);
    peleas.set(k, { hasta: t + r.dura, a, b, r });
    if ((world.vida.amistad?.[k] || 0) > r.castigo) world.sumarAmistad?.(a, b, -r.castigo);
    a.say(frase(DATOS.peleita.frasesPicarse, Math.random()), 2.2); b.face?.(a.x); a.face?.(b.x);
    setTimeout(() => b.say(frase(DATOS.peleita.frasesPicarse, Math.random()), 2.2), 900);
    for (const x of [a, b]) { x.expr = 'worried'; x.exprT = Math.min(8, r.dura); }
  }
  function reconciliar(k, e) {
    peleas.delete(k);
    const { a, b } = e;
    if (!libre(a) || !libre(b)) return;
    a.expr = b.expr = 'happy'; a.exprT = b.exprT = 2;
    a.say(frase(DATOS.peleita.frasesPerdon, Math.random()), 2.4);
    a.goTo(Math.max(a.w / 2 + 4, Math.min(world.W - a.w / 2 - 4, b.x + (a.x < b.x ? -1 : 1) * (a.w * 0.5 + b.w * 0.5 + 8))), (q) => {
      q.face(b.x); b.face(q.x);
      b.say(frase(DATOS.peleita.frasesContentos, Math.random()), 2.4);
      for (const p of [q, b]) world.burst?.('heart', p.x, p.top, 3);
      world.sumarAmistad?.(q, b, e.r.premio);
    }, 1.1);
  }

  function revisarPeleas() {
    const ps = world.pets.filter(libre);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], k = clave(a, b);
      const d = decidirPeleita(DATOS, { kindA: a.kind, kindB: b.kind, amistad: world.vida.amistad?.[k] || 0, peleados: peleas.has(k), azar: Math.random() });
      if (d) { empezarPeleita(a, b, d); return; }
    }
  }

  function darAntojo() {
    const ps = world.pets.filter(libre); if (!ps.length) return;
    const p = ps[Math.floor(Math.random() * ps.length)];
    const a = antojo(DATOS, { clima: world.clima?.tipo, noche: !!world.horaNoche, hambre: p.hambre || 0, azar: Math.random() });
    if (!a) return;
    p.say(a.texto, 3.2);
    p.carga = a.emoji; p.setState('comer', 4); world.sonar?.('nam', p);
    p.hambre = a.hambreDespues;
    setTimeout(() => { if (p.carga === a.emoji) p.carga = null; }, 4500);
  }

  function actualizar(dt) {
    t += dt;
    if (!activo()) return;
    sembrar();
    for (const [k, e] of peleas) if (t >= e.hasta) reconciliar(k, e);
    revision -= dt; if (revision <= 0) { revision = siguienteRevision(DATOS, Math.random()); revisarPeleas(); }
    esperaAntojo -= dt; if (esperaAntojo <= 0) { esperaAntojo = siguienteAntojo(DATOS, Math.random()); darAntojo(); }
  }
  return { actualizar, peleas, sembrar, empezarPeleita, reconciliar, darAntojo };
}

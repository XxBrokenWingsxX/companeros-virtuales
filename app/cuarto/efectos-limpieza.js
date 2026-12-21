// Animación de una limpieza sobre la casita (4.29). Solo dibuja: el guion (qué sale, cuándo, hacia dónde) lo arma src/pantalla.js guion().
// Capa #efectos (sin clics) sobre la escena; usa la Web Animations API, sin hojas de estilo ni temporizadores sueltos.
const capa = () => document.querySelector('#efectos');
const pieza = (txt, px = 30) => Object.assign(document.createElement('span'), { textContent: txt, className: 'efecto', style: `font-size:${px}px` });

// ancla = { x, y } en píxeles de pantalla (donde está la pantalla de la compu). Devuelve una promesa que termina con la animación.
export function correr({ guion, ancla, destino, herramienta, ms }) {
  const c = capa(); if (!c) return Promise.resolve();
  const todo = [], poner = (e, x, y) => { e.style.left = x + 'px'; e.style.top = y + 'px'; c.append(e); todo.push(e); return e; };
  // el bote (o la escoba) que acompaña la limpieza
  const bote = destino ? poner(pieza(destino, 52), ancla.x + 190, ancla.y + 120) : null;
  if (bote) bote.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.15)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 350, fill: 'forwards', easing: 'ease-out' });
  const pant = poner(pieza('✨', 26), ancla.x, ancla.y); pant.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.4)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }], { duration: 700, iterations: Math.max(1, Math.floor(ms / 700)) });
  const fin = [];
  for (const p of guion) {
    const e = pieza(p.emoji, 24 + Math.round(Math.random() * 10)); e.style.opacity = 0;
    poner(e, ancla.x + p.desde[0], ancla.y + p.desde[1]);
    const dx = p.hasta[0] - p.desde[0], dy = p.hasta[1] - p.desde[1];
    const a = e.animate([
      { opacity: 0, transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)', offset: 0 },
      { opacity: 1, transform: `translate(calc(-50% + ${dx * .15}px), calc(-50% + ${dy * .15 + p.arco * .5}px)) scale(1) rotate(${p.giro * .2}deg)`, offset: .15 },
      { opacity: 1, transform: `translate(calc(-50% + ${dx * .6}px), calc(-50% + ${dy * .6 + p.arco}px)) scale(1) rotate(${p.giro * .7}deg)`, offset: .6 },
      { opacity: destino ? 1 : 0, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${destino ? .6 : .3}) rotate(${p.giro}deg)`, offset: 1 },
    ], { duration: p.dur, delay: p.t, fill: 'both', easing: 'ease-in-out' });
    if (bote) a.finished.then(() => { e.style.opacity = 0; bote.animate([{ transform: 'translate(-50%,-50%) rotate(0deg) scale(1)' }, { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1.12)' }, { transform: 'translate(-50%,-50%) rotate(8deg) scale(1)' }], { duration: 260 }); }).catch(() => {});
    fin.push(a.finished.catch(() => {}));
  }
  const limpiar = () => todo.forEach((e) => e.remove());
  // al final, un estallidito de estrellitas donde estaba la pantalla
  return Promise.all([...fin, new Promise((r) => setTimeout(r, ms))]).then(() => {
    for (let i = 0; i < 7; i++) { const e = poner(pieza(i % 2 ? '✨' : '⭐', 22), ancla.x, ancla.y), ang = (i / 7) * Math.PI * 2; e.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.6)' }, { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(ang) * 70}px), calc(-50% + ${Math.sin(ang) * 70}px)) scale(1.2)` }], { duration: 700, fill: 'forwards' }); }
    if (bote) bote.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(0)', opacity: 0 }], { duration: 500, delay: 250, fill: 'forwards' });
    return new Promise((r) => setTimeout(() => { limpiar(); r(); }, 900));
  });
}

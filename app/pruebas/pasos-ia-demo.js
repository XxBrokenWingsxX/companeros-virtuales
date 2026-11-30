// Saca cuadros sueltos de la IA para armar GIFs de demostración (los arma un script aparte).
// Uso: OUT=/tmp/out PASOS=./pasos-ia-demo.js ... (crea OUT/demo/<escena>-NNN.png y OUT/demo/<escena>.json)
const fs = require('fs'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel?.hide(); await espera(500);
  const OUT = process.env.OUT || '/tmp'; fs.mkdirSync(path.join(OUT, 'demo'), { recursive: true });
  await O(`(async () => { await desk.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })()`); await espera(1500);
  await O(`(() => {
    const W = __mascotas, K = (k) => W.pets.find((p) => p.kind === k);
    W.ia.sinCuriosidad = true; W.disfraz = null;
    window.addEventListener('mousemove', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    window.__d = {
      W, K,
      pon(p, x, estado = 'idle') { p.x = x; p.y = W.ground; p.air = false; p.vx = 0; p.vy = 0; p.dragged = false; p.ocupada = false; p.oculto = false; p.rumbo = null; p.cruzando = null; p.bubble = null; p.pendingSay = null; p.endMode(); p.expr = 'normal'; p.cooldown = 999; p.cdApartar = 0; p.energy = 0.9; p.setState(estado, 999); },
      camina(p, x, hurry = 1.6) { p.setState('walk'); p.targetX = x; p.hurry = hurry; },
      mueve(x, y) { window.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, buttons: 0 })); },
    };
    W.pets.forEach((p) => { p.oculto = !['capi', 'flan', 'tibu'].includes(p.kind); });
    0; })()`);
  const ground = await O(`__d.W.ground`);
  const grabar = async (nombre, ms, prep, cursor = null) => {
    await O(`__d.W.iaForzar = null; __d.W.pets.forEach((p) => { p.bubble = null; p.pendingSay = null; }); 0`);
    await espera(2500);   // que se calme lo de la escena anterior
    await O(prep); await espera(300);
    const t0 = Date.now(), meta = [];
    let n = 0;
    while (Date.now() - t0 < ms) {
      const t = Date.now() - t0;
      const c = cursor ? cursor(t) : null;
      if (c) await O(`__d.mueve(${c.x}, ${c.y}); 0`);
      const f = nombre + '-' + String(n).padStart(3, '0');
      await foto(overlay, 'demo/' + f);
      meta.push({ f, t: Date.now() - t0, cursor: c });
      n++;
    }
    fs.writeFileSync(path.join(OUT, 'demo', nombre + '.json'), JSON.stringify(meta));
  };

  // 1) Capi quiere ir a la derecha y brinca por encima de El Pomposo
  await grabar('salto', 5500, `__d.W.iaForzar = 'saltar'; __d.pon(__d.K('capi'), 330); __d.pon(__d.K('flan'), 700, 'trabajo'); __d.pon(__d.K('tibu'), 1150); __d.camina(__d.K('capi'), 1050, 1.8); 0`);
  // 2) choque: perdón
  await grabar('perdon', 4500, `__d.W.iaForzar = 'perdon'; __d.pon(__d.K('capi'), 330); __d.pon(__d.K('flan'), 700); __d.camina(__d.K('capi'), 1050, 1.8); 0`);
  // 3) choque: quítate y la otra cede
  await grabar('quitate', 7000, `__d.W.iaForzar = 'quitate'; __d.pon(__d.K('capi'), 330); __d.pon(__d.K('flan'), 700); __d.camina(__d.K('capi'), 1050, 1.8); 0`);
  // 4) el cursor llega, se queda quieto encima de El Pomposo y él se hace a un lado
  const cy = ground - 70;
  await grabar('cursor', 4000, `__d.pon(__d.K('flan'), 760); __d.pon(__d.K('capi'), 250); __d.pon(__d.K('tibu'), 1150); 0`, (t) => (t < 1200 ? { x: Math.round(300 + (760 - 300) * (t / 1200)), y: cy } : { x: 760, y: cy }));
  console.log('listo');
};

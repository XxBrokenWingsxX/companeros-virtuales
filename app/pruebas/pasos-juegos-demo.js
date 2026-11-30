// Cuadros sueltos de carrera, escondidas y vasitos para armar GIFs (los arma un script aparte con PIL).
// OUT=/tmp/out PASOS=./pasos-juegos-demo.js  → OUT/demo/<juego>-NNN.png + <juego>.json (tiempos)
const fs = require('fs'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await O(`desk.poner('mascotas', ['capi','tibu','zana','cala','flan'].map((k, i) => ({ id: 'd' + i, kind: k, nombre: k, activo: true, tam: i === 0 ? 'grande' : 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 }))).then(() => 0)`); await espera(2500);
  const OUT = process.env.OUT || '/tmp'; fs.mkdirSync(path.join(OUT, 'demo'), { recursive: true });
  const wc = overlay.webContents;
  const clicEn = async (x, y) => { x = Math.round(x); y = Math.round(y); wc.sendInputEvent({ type: 'mouseMove', x, y }); await espera(60); wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); await espera(40); wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); await espera(60); };
  const hasta = async (cond, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await O(`(() => { const j = __mascotas.juego; return !!(j && (${cond})); })()`)) return true; await espera(60); } return false; };
  const grabar = async (nombre, accion, { desde = null, extra = 4 } = {}) => {
    const meta = []; let n = 0, listo = false; const t0 = Date.now();
    const a = accion().then(() => { listo = true; });
    while (!listo && Date.now() - t0 < 90000) {
      if (desde && !(await O(desde))) { await espera(80); continue; }
      const f = nombre + '-' + String(n++).padStart(3, '0'); await foto(overlay, 'demo/' + f); meta.push({ f, t: Date.now() - t0 });
    }
    await a; for (let i = 0; i < extra; i++) { const f = nombre + '-' + String(n++).padStart(3, '0'); await foto(overlay, 'demo/' + f); meta.push({ f, t: Date.now() - t0 }); await espera(150); }
    fs.writeFileSync(path.join(OUT, 'demo', nombre + '.json'), JSON.stringify(meta));
  };

  // ---- escondidas ----
  await O(`(() => { const w = __mascotas; w.desk = Object.assign({}, w.desk, { escondites: async () => ({ iconos: [ {x: 30, y: 200, w: 76, h: 90}, {x: 30, y: 330, w: 76, h: 90}, {x: 30, y: 460, w: 76, h: 90} ] }) }); w.plataformas = [{ x: 420, y: 330, w: 520, h: 360 }, { x: 760, y: 200, w: 380, h: 300 }]; })()`);
  const centro = (l) => O(`(() => { const l = __mascotas.juego.lugares[${l}], g = __mascotas.ground; return l.tipo === 'icono' ? { x: l.rect.x + l.rect.w / 2, y: l.rect.y + l.rect.h / 2 } : l.tipo === 'ventana' ? { x: l.x, y: l.rect.y + 11 } : { x: l.x, y: g - 36 }; })()`);
  await P(`app.accion('escondidas'); 0`);
  await grabar('escondidas', async () => {
    await hasta(`j.fase === 'buscando'`); await espera(900);
    const { bueno, n } = await O(`({ bueno: __mascotas.juego.bueno, n: __mascotas.juego.lugares.length })`);
    const malos = [...Array(n).keys()].filter((i) => i !== bueno).slice(0, 3);
    for (const i of malos) { const c = await centro(i); await clicEn(c.x, c.y); await espera(700); }
    const c = await centro(bueno); await clicEn(c.x, c.y); await hasta(`!__mascotas.juego`, 8000);
  }, { desde: `!!__mascotas.juego` });
  await espera(800);

  // ---- carrera ----
  await P(`app.accion('carreras'); 0`);
  await grabar('carrera', async () => {
    await hasta(`j.fase === 'apuesta'`, 40000); await espera(1200);
    const p0 = await O(`(() => { const p = __mascotas.juego.pets[1]; return { x: p.x, y: p.y - p.h / 2 }; })()`);
    await O(`(() => { const ev = (t) => window.dispatchEvent(new MouseEvent(t, {clientX: ${p0.x}, clientY: ${p0.y}, button: 0})); ev('mousemove'); ev('mousedown'); ev('mouseup'); })()`);
    await hasta(`!__mascotas.juego`, 60000);
  }, { desde: `!!__mascotas.juego` });
  await espera(800);

  // ---- vasitos (solo se graba desde la ronda 4: 4 vasos con saltos y cambios dobles) ----
  await O(`__mascotas.puzles.vasitos(); 0`); await espera(500);
  const G = () => O(`(() => { const g = __mascotas.puzles.activo; return g && JSON.parse(JSON.stringify({ ...g, zs: undefined, nz: g.zs?.length })); })()`);
  const Z = (i) => O(`(() => { const z = __mascotas.puzles.activo.zs[${i}]; return z && { x: z.x + z.w / 2, y: z.y + z.h / 2 }; })()`);
  await grabar('vasitos', async () => {
    for (let r = 0; r < 5; r++) {
      const t0 = Date.now(); let g;
      while (Date.now() - t0 < 60000) { g = await G(); if (g?.sub === 'elige') break; await espera(80); }
      g = await G(); const slot = g.vasos[g.gal].slot; const z = await Z(1 + slot); await clicEn(z.x, z.y);
      await espera(2200);
    }
  }, { desde: `(__mascotas.puzles.activo?.ronda || 0) >= 3` });
  await O(`__mascotas.puzles.terminar(); 0`);
  console.log('LISTO');
};

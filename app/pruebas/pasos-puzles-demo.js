// Cuadros sueltos de los puzles para armar GIFs (los arma un script aparte con PIL).
// OUT=/tmp/out PASOS=./pasos-puzles-demo.js  → OUT/demo/<juego>-NNN.png + <juego>.json (tiempos)
const fs = require('fs'), path = require('path');
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await O(`(async () => { await desk.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); __mascotas.pets.forEach((p) => { p.oculto = !['capi','tibu','flan'].includes(p.kind); }); })()`);
  panel?.hide(); await espera(1500);
  const OUT = process.env.OUT || '/tmp'; fs.mkdirSync(path.join(OUT, 'demo'), { recursive: true });
  const wc = overlay.webContents;
  const Z = (i) => O(`(() => { const z = __mascotas.puzles.activo.zs[${i}]; return z && { x: z.x + z.w / 2, y: z.y + z.h / 2 }; })()`);
  const clic = async (i) => { const z = await Z(i); wc.sendInputEvent({ type: 'mouseMove', x: Math.round(z.x), y: Math.round(z.y) }); await espera(40); wc.sendInputEvent({ type: 'mouseDown', x: Math.round(z.x), y: Math.round(z.y), button: 'left', clickCount: 1 }); await espera(30); wc.sendInputEvent({ type: 'mouseUp', x: Math.round(z.x), y: Math.round(z.y), button: 'left', clickCount: 1 }); };
  const hasta = async (cond, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await O(`(() => { const g = __mascotas.puzles.activo; return !!(g && (${cond})); })()`)) return true; await espera(60); } return false; };
  const G = () => O(`(() => { const g = __mascotas.puzles.activo; return g && JSON.parse(JSON.stringify({ ...g, zs: undefined })); })()`);
  // saca cuadros en paralelo a "accion" (una promesa)
  const grabar = async (nombre, accion) => {
    const meta = []; let n = 0, listo = false; const t0 = Date.now();
    const a = accion().then(() => { listo = true; });
    while (!listo && Date.now() - t0 < 60000) { const f = nombre + '-' + String(n++).padStart(3, '0'); await foto(overlay, 'demo/' + f); meta.push({ f, t: Date.now() - t0 }); }
    await a; for (let i = 0; i < 4; i++) { const f = nombre + '-' + String(n++).padStart(3, '0'); await foto(overlay, 'demo/' + f); meta.push({ f, t: Date.now() - t0 }); await espera(150); }
    fs.writeFileSync(path.join(OUT, 'demo', nombre + '.json'), JSON.stringify(meta));
    await O(`__mascotas.puzles.terminar(); 0`); await espera(500);
  };
  await O(`__mascotas.puzles.parejas(); 0`); await espera(500);
  await grabar('parejas', async () => {
    const ks = (await G()).cartas.map((c) => c.k); const hechas = new Set(); let falla = true;
    for (let i = 0; i < 12; i++) {
      if (hechas.has(i)) continue;
      const j = ks.findIndex((k, n) => n !== i && k === ks[i] && !hechas.has(n));
      if (falla && i === 2) { const x = ks.findIndex((k, n) => !hechas.has(n) && k !== ks[i]); await clic(1 + i); await espera(500); await clic(1 + x); await espera(1500); falla = false; }
      await clic(1 + i); await espera(450); await clic(1 + j); hechas.add(i); hechas.add(j); await espera(1100);
    }
  });
  await O(`__mascotas.puzles.simon(); 0`); await espera(300);
  await grabar('simon', async () => {
    for (let r = 1; r <= 3; r++) { await hasta(`g.sub === 'tu'`); const seq = (await G()).seq; for (const k of seq) { await clic(1 + k); await espera(450); } await espera(400); }
  });
  await O(`__mascotas.puzles.vasitos(); 0`); await espera(300);
  await grabar('vasitos', async () => {
    await hasta(`g.sub === 'elige'`); const gg = await G(); await espera(500); await clic(1 + gg.vasos[gg.gal].slot); await espera(2200);
  });
  await O(`__mascotas.puzles.estrellitas(); 0`); await espera(300);
  await grabar('estrellitas', async () => {
    const mov = await O(`(() => { const d = __mascotas.puzles.dbg, D = d.distancias(), g = __mascotas.puzles.activo; const out = []; let s = g.estado; while (s) { const i = d.MASCARAS.findIndex((m) => D[s ^ m] < D[s]); out.push(i); s ^= d.MASCARAS[i]; } return out; })()`);
    await espera(900); for (const i of mov) { await clic(1 + i); await espera(900); } await espera(1200);
  });
};

// 3.2: los 4 minijuegos de puzles. Los juega solos (con clics reales a las zonas) y saca capturas.
// OUT=/tmp/out PASOS=./pasos-puzles.js  (con HOME limpio)
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay } = ventanas(); const P = (c) => js(ventanas().panel, c).catch((e) => (/disposed|destroyed/.test(String(e)) ? 0 : Promise.reject(e))), O = (c) => js(overlay, c);   // 3.8.0: el panel se cierra de verdad al jugar y se abre solo al terminar
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await O(`(async () => { await desk.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); __mascotas.pets.forEach((p) => { p.oculto = !['capi','tibu','flan'].includes(p.kind); }); })()`);
  // 3.2.1: con el panel abierto (como lo usa David) el botón "Jugar" debe esconderlo y los clics deben llegar al tablero
  const panel = ventanas().panel; panel?.show(); await espera(800);
  ok('el panel está a la vista antes de jugar', panel?.isVisible());
  await P(`document.querySelector('#btn-parejas').click(); 0`); await espera(1500);
  ok('al tocar Jugar el panel se esconde', (!ventanas().panel || !ventanas().panel.isVisible()));
  ok('y el puzle arrancó', !!(await O(`!!__mascotas.puzles.activo`)));
  ok('el overlay ya no cree que el panel tapa el centro', (await O(`__mascotas.panelRect`)) === null);
  await O(`__mascotas.puzles.terminar(); 0`); await espera(300);
  ok('al terminar el puzle el panel vuelve solo', await (async () => { for (let i = 0; i < 40; i++) { if (ventanas().panel?.isVisible()) return true; await espera(150); } return false; })());
  ventanas().panel?.close(); await espera(800);   // para que no tape el tablero de los siguientes
  const wc = overlay.webContents;
  const G = () => O(`(() => { const g = __mascotas.puzles.activo; return g && JSON.parse(JSON.stringify({ ...g, zs: undefined, nz: g.zs?.length })); })()`);
  const Z = (i) => O(`(() => { const z = __mascotas.puzles.activo.zs[${i}]; return z && { x: z.x + z.w / 2, y: z.y + z.h / 2 }; })()`);
  const clic = async (i) => { const z = await Z(i); if (!z) { console.log('  sin zona', i); return; } wc.sendInputEvent({ type: 'mouseMove', x: Math.round(z.x), y: Math.round(z.y) }); await espera(60); wc.sendInputEvent({ type: 'mouseDown', x: Math.round(z.x), y: Math.round(z.y), button: 'left', clickCount: 1 }); await espera(40); wc.sendInputEvent({ type: 'mouseUp', x: Math.round(z.x), y: Math.round(z.y), button: 'left', clickCount: 1 }); await espera(80); };
  const hasta = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await O(`(() => { const g = __mascotas.puzles.activo; return !!(g && (${cond})); })()`)) return true; await espera(120); } return false; };
  const salir = async () => { await O(`__mascotas.puzles.terminar(); 0`); await espera(300); };
  const premio = async () => { await hasta(`g.fase === 'fin' && g.premio != null`, 4000); return O(`__mascotas.puzles.activo?.premio`); };

  // ---- PAREJAS ----
  await O(`__mascotas.puzles.parejas(); 0`); await espera(600);
  ok('parejas arranca y bloquea otros juegos', (await G())?.tipo === 'parejas' && (await O(`!!__mascotas.juego`)));
  await O(`__mascotas.juegosDbg = 1; 0`);
  // falla a propósito una vez
  let g = await G(); const ks = g.cartas.map((c) => c.k);
  const a = 0, b = ks.findIndex((k, i) => i > 0 && k !== ks[0]);
  await clic(1 + a); await clic(1 + b); await espera(1500);
  g = await G(); ok('dos distintas se vuelven a tapar', g.cartas.every((c) => c.estado === 'oculta') && g.intentos === 1, JSON.stringify(g.cartas.map((c) => c.estado)));
  await clic(1 + a); await clic(1 + b); await espera(400);
  await foto(overlay, 'parejas-volteando');
  await espera(1200);
  const hechas = new Set();
  for (let i = 0; i < 12; i++) {
    if (hechas.has(i)) continue;
    const j = ks.findIndex((k, n) => n !== i && k === ks[i] && !hechas.has(n));
    await clic(1 + i); await clic(1 + j); hechas.add(i); hechas.add(j); await espera(i === 10 ? 300 : 800);
    if (hechas.size === 8) await foto(overlay, 'parejas-a-medias');
  }
  await espera(300);
  g = await G(); ok('parejas se completa', g?.fase === 'fin' && g.hechas === 6, g && g.fase + ' ' + g.hechas);
  const p1 = await premio(); ok('parejas da galletas', p1 >= 4 && p1 <= 8, p1); await espera(600); await foto(overlay, 'parejas-fin'); await salir();
  ok('al salir se libera el juego', !(await O(`!!__mascotas.juego`)));

  // ---- SIMÓN ----
  await O(`__mascotas.puzles.simon(); 0`); await espera(500);
  ok('simón arranca', (await G())?.tipo === 'simon');
  let rondas = 0;
  for (let r = 1; r <= 7; r++) {
    if (!await hasta(`g.sub === 'tu'`, 20000)) { ok('simón llega a "tu turno" ronda ' + r, false); break; }
    if (r === 3) await foto(overlay, 'simon-tu-turno');
    const seq = (await G()).seq;
    for (const k of seq) await clic(1 + k);
    rondas = r; await espera(300);
    if (r === 3) await foto(overlay, 'simon-copiando');
  }
  await espera(500); g = await G(); ok('simón se gana en 7 rondas', g?.fase === 'fin' && g.seq.length === 7, g && g.fase + ' ' + g.seq.length);
  const p2 = await premio(); ok('simón da hasta 8 🍪 (o el tope)', p2 >= 2 && p2 <= 8, p2); await espera(500); await foto(overlay, 'simon-fin'); await salir();
  // equivocarse
  await O(`__mascotas.puzles.simon(); 0`); await hasta(`g.sub === 'tu'`, 8000);
  const mal = ((await G()).seq[0] + 1) % 4; await clic(1 + mal); await espera(400);
  g = await G(); ok('simón: equivocarse termina sin romper nada', g?.fase === 'fin' && !(g.premio > 0), g && g.fase); await salir();

  // ---- VASITOS ----
  await O(`__mascotas.puzles.vasitos(); 0`); await espera(500);
  ok('vasitos arranca', (await G())?.tipo === 'vasitos');
  await hasta(`g.sub === 'muestra'`); await espera(900); await foto(overlay, 'vasitos-muestra');
  for (let r = 0; r < 5; r++) {
    if (!await hasta(`g.sub === 'elige'`, 40000)) { ok('vasitos llega a elegir ronda ' + r, false); break; }
    if (r === 0) await foto(overlay, 'vasitos-elige');
    const gg = await G(); const slot = gg.vasos[gg.gal].slot;
    await clic(1 + slot); await espera(400); if (r === 3) await foto(overlay, 'vasitos-revela');
    await hasta(`g.sub === 'baraja' || g.fase === 'fin'`, 8000);
  }
  g = await G(); ok('vasitos: 5 de 5 y termina', g?.fase === 'fin' && g.aciertos === 5, g && g.aciertos);
  const p3 = await premio(); ok('vasitos da galletas', p3 >= 2 && p3 <= 8, p3); await espera(400); await foto(overlay, 'vasitos-fin'); await salir();

  // ---- ESTRELLITAS ----
  await O(`__mascotas.puzles.estrellitas(); 0`); await espera(500);
  g = await G(); ok('estrellitas arranca con solución posible', g?.tipo === 'estrellitas' && g.min >= 3 && g.min <= 5, g && g.min);
  await foto(overlay, 'estrellitas-inicio');
  const mov = await O(`(() => { const d = __mascotas.puzles.dbg, D = d.distancias(), g = __mascotas.puzles.activo; const out = []; let s = g.estado; while (s) { const i = d.MASCARAS.findIndex((m) => D[s ^ m] < D[s]); out.push(i); s ^= d.MASCARAS[i]; } return out; })()`);
  let n = 0; for (const i of mov) { await clic(1 + i); n++; if (n === 1) { await espera(400); await foto(overlay, 'estrellitas-medio'); } }
  await espera(500); g = await G(); ok('estrellitas se apaga todo con el mínimo', g?.fase === 'fin' && g.mov === g.min && g.estado === 0, g && `${g.mov}/${g.min}`);
  const p4 = await premio(); ok('estrellitas perfecto = 8 (o tope)', p4 >= 2 && p4 <= 8, p4); await espera(500); await foto(overlay, 'estrellitas-fin');
  // "Otra vez" y "Salir" del pie
  const nz = (await G()).nz; await clic(nz - 2); await espera(500);
  g = await G(); ok('"Otra vez" empieza una partida nueva', g?.fase === 'jugando' && g.tipo === 'estrellitas', g && g.fase);
  await salir();

  // ---- sin tope diario (3.12): todas pagan 2×base ----
  const pagos = await O(`(async () => { const o = []; for (let i = 0; i < 8; i++) o.push((await desk.eco('puzle', { base: 4 })).galletas); return o; })()`);
  console.log('  pagos seguidos', pagos.join());
  ok('sin tope diario: todas las partidas pagan 8', pagos.every((x) => x === 8), pagos.join());
  ok('al terminar todo el overlay sigue vivo', await O(`!__mascotas.juego && __mascotas.pets.length > 0`));
  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS ' + res.filter((x) => !x).length);
};

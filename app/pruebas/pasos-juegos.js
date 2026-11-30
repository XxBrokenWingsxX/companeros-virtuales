// Escondidas (cajitas + iconos + ventanas) y carrera (pista ancha). Con clics reales y capturas.
// OUT=/tmp/out PASOS=./pasos-juegos.js  (con HOME limpio)
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay } = ventanas(); const P = (c) => js(ventanas().panel, c).catch((e) => (/disposed|destroyed/.test(String(e)) ? 0 : Promise.reject(e))), O = (c) => js(overlay, c);   // 3.8.0: el panel se cierra de verdad al jugar y se abre solo al terminar
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('rutinas.activo', false); 0`);
  await O(`desk.poner('mascotas', ['capi','tibu','zana','cala','flan'].map((k, i) => ({ id: 'd' + i, kind: k, nombre: k, activo: true, tam: i === 0 ? 'grande' : 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 }))).then(() => 0)`); await espera(2500);
  console.log('  mascotas', await O(`__mascotas.pets.length`));
  await O(`(async () => { await desk.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); __mascotas.pets.forEach((p) => { p.oculto = false; }); })()`);
  await espera(1500);
  const wc = overlay.webContents;
  const clicEn = async (x, y) => { x = Math.round(x); y = Math.round(y); wc.sendInputEvent({ type: 'mouseMove', x, y }); await espera(80); wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); await espera(50); wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); await espera(120); };
  const hasta = async (cond, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await O(`(() => { const j = __mascotas.juego; return !!(j && (${cond})); })()`)) return true; await espera(100); } return false; };
  const centro = (l) => O(`(() => { const l = __mascotas.juego.lugares[${l}], g = __mascotas.ground; return l.tipo === 'icono' ? { x: l.rect.x + l.rect.w / 2, y: l.rect.y + l.rect.h / 2 } : l.tipo === 'ventana' ? { x: l.x, y: l.rect.y + 11 } : { x: l.x, y: g - 36 }; })()`);

  // ---- ESCONDIDAS con iconos y ventanas falsos ----
  await O(`(() => { const w = __mascotas; w.desk = Object.assign({}, w.desk, { escondites: async () => ({ iconos: [ {x: 30, y: 200, w: 76, h: 90}, {x: 30, y: 330, w: 76, h: 90}, {x: 30, y: 460, w: 76, h: 90}, {x: 140, y: 200, w: 76, h: 90} ] }) }); w.plataformas = [{ x: 420, y: 330, w: 520, h: 360 }, { x: 760, y: 200, w: 380, h: 300 }]; })()`);
  await O(`__mascotas.juegos?.escondidas?.(); 0`).catch(() => {});
  await P(`app.accion('escondidas'); 0`);
  ok('escondidas llega a buscar', await hasta(`j.fase === 'buscando'`));
  const info = await O(`(() => { const j = __mascotas.juego; return { tipos: j.lugares.map((l) => l.tipo), bueno: j.bueno, n: j.lugares.length }; })()`);
  console.log('  escondites', info.tipos.join());
  ok('hay iconos, ventanas y cajitas', ['icono', 'ventana', 'suelo'].every((t) => info.tipos.includes(t)), info.tipos.join());
  await espera(400); await foto(overlay, 'escondidas-buscando');
  const malo = info.tipos.findIndex((_, i) => i !== info.bueno);
  let c = await centro(malo); await clicEn(c.x, c.y); await espera(300);
  ok('uno equivocado se marca revisado', await O(`__mascotas.juego.lugares[${malo}].revisado === true`));
  await foto(overlay, 'escondidas-revisado');
  // revisa todos los malos y luego el bueno
  for (let i = 0; i < info.n; i++) { if (i === info.bueno || i === malo) continue; c = await centro(i); await clicEn(c.x, c.y); }
  await espera(300); await foto(overlay, 'escondidas-casi');
  c = await centro(info.bueno); await clicEn(c.x, c.y); await espera(500);
  ok('al acertar la mascota sale del escondite', await O(`__mascotas.juego?.fase === 'fin' && !__mascotas.juego.p.oculto`));
  await foto(overlay, 'escondidas-encontrada');
  await hasta(`false`, 3500); await espera(500);
  ok('escondidas termina y se libera', await O(`!__mascotas.juego`));

  // ---- ESCONDIDAS sin iconos ni ventanas (como antes) ----
  await O(`(() => { __mascotas.desk = Object.assign({}, __mascotas.desk, { escondites: async () => ({ iconos: [] }) }); __mascotas.plataformas = []; })()`);
  await P(`app.accion('escondidas'); 0`);
  ok('sin iconos: solo cajitas', await hasta(`j.fase === 'buscando' && j.lugares.length >= 3 && j.lugares.every((l) => l.tipo === 'suelo')`));
  await O(`__mascotas.juego && (__mascotas.juego.t = 999, 0)`); await hasta(`j.fase === 'fin'`, 5000); await hasta(`false`, 3500); await espera(400);
  ok('termina por tiempo sin trabarse', await O(`!__mascotas.juego`));

  // ---- ventana que se cierra: el escondite se vuelve cajita ----
  await O(`(() => { __mascotas.desk = Object.assign({}, __mascotas.desk, { escondites: async () => ({ iconos: [] }) }); __mascotas.plataformas = [{ x: 420, y: 330, w: 520, h: 360 }]; })()`);
  await P(`app.accion('escondidas'); 0`);
  await hasta(`j.fase === 'buscando'`);
  const antes = await O(`__mascotas.juego.lugares.filter((l) => l.tipo === 'ventana').length`);
  await O(`__mascotas.plataformas = []; 0`); await espera(300);
  const despues = await O(`__mascotas.juego.lugares.filter((l) => l.tipo === 'ventana').length`);
  ok('si cierran la ventana el escondite sigue existiendo', antes === 1 && despues === 0, `${antes}->${despues}`);
  await O(`__mascotas.juego.t = 999; 0`); await hasta(`false`, 6500); await espera(300);

  // ---- CARRERA con 5 ----
  await O(`__mascotas.pets.forEach((p) => { p.oculto = false; p.ocupada = false; }); 0`);
  await P(`app.accion('carreras'); 0`);
  ok('carrera llega a la apuesta', await hasta(`j.fase === 'apuesta'`, 40000));
  await espera(900);
  const pista = await O(`(() => { const j = __mascotas.juego; const ys = j.pets.map((p) => p.y); const hs = j.pets.map((p) => p.h); return { n: j.pets.length, carril: j.carril, ys, hs, ground: __mascotas.ground }; })()`);
  console.log('  pista', JSON.stringify(pista));
  const sep = Math.min(...pista.ys.slice(1).map((y, i) => Math.abs(pista.ys[i] - y)));
  ok('carriles más anchos (antes 38 px)', pista.carril >= 64 && sep >= 64, `carril ${pista.carril}, separación ${Math.round(sep)}`);
  ok('nadie se encima: cada carril ≥ 90% del más alto', sep >= Math.min(Math.max(...pista.hs) * 0.9, (pista.ground - 150) / pista.n) - 2, `${Math.round(sep)} vs alto ${Math.max(...pista.hs)}`);
  await foto(overlay, 'carrera-apuesta');
  const p0 = await O(`(() => { const p = __mascotas.juego.pets[2]; return { x: p.x, y: p.y - p.h / 2 }; })()`);
  await O(`(() => { const ev = (t) => window.dispatchEvent(new MouseEvent(t, {clientX: ${p0.x}, clientY: ${p0.y}, button: 0})); ev('mousemove'); ev('mousedown'); ev('mouseup'); })()`); await espera(300);
  ok('se puede apostar con clic', await O(`!!__mascotas.juego.apuesta`));
  ok('corriendo', await hasta(`j.fase === 'corriendo'`, 20000)); await espera(2500); await foto(overlay, 'carrera-corriendo');
  await hasta(`j.fase === 'fin'`, 40000); await espera(300); await foto(overlay, 'carrera-meta');
  await hasta(`false`, 3500); await espera(800);
  ok('carrera termina y se libera', await O(`!__mascotas.juego && __mascotas.pets.every((p) => !p.ocupada && !p.carril)`));
  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS ' + res.filter((x) => !x).length);
};

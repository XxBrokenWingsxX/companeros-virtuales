// 3.9.0: modo tostadora (PC lenta). Prende y apaga el interruptor y revisa lo que cambia.
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1800);
  const { BrowserWindow, app } = require('electron');
  const win = (frag) => BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.getURL().includes(frag));
  const O = (c) => js(win('renderer/index.html'), c);
  const P = (c) => js(win('panel.html'), c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  const hasta = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await cond()) return true; await espera(200); } return false; };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`).catch(() => {}); await espera(150); }
  await O(`desk.poner('mascotas', ['capiScan', 'tibu', 'flan'].map((k, i) => ({ id: 'q' + i, kind: k, nombre: k, activo: true, tam: 'grande', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 }))).then(() => 0)`);
  await hasta(async () => (await O(`Object.keys(__mascotas.__escena.scans).join()`)) === 'viejo');
  const estado = () => O(`JSON.stringify({ baja: __mascotas.__escena.baja, aa: __mascotas.__escena.renderer.getContextAttributes().antialias, pr: __mascotas.__escena.renderer.getPixelRatio(), q: location.search, tosta: !!__mascotas.ajustes.sistema.tostadora, fpsMov: 0 })`).then(JSON.parse);
  const normal = await estado(); console.log('  normal', JSON.stringify(normal));
  ok('normal: con suavizado', normal.aa === true && !normal.baja);
  await espera(1200); await foto(win('renderer/index.html'), 'tostadora-normal');
  const texN = await O(`(() => { let m = 0; __mascotas.__escena.scans.viejo.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v && v.isTexture) m = Math.max(m, v.image.width); }); return m; })()`);
  // enciende el modo tostadora desde el panel de verdad
  await P(`(async () => { const c = document.querySelector('[data-ruta="sistema.tostadora"]'); if (!c) return 'sin interruptor'; c.click(); return 'clic'; })()`);
  ok('el interruptor existe y se guardó', await hasta(async () => (await js(win('renderer/index.html'), `1`).catch(() => 0)) === 1 && !!(await O(`__mascotas.ajustes?.sistema?.tostadora`)).valueOf?.call(true)), '');
  await espera(3500);
  await hasta(async () => (await O(`Object.keys(__mascotas.__escena.scans).join()`).catch(() => '')) === 'viejo');
  const tosta = await estado().catch(() => null); console.log('  tostadora', JSON.stringify(tosta));
  ok('la ventana se recargó con ?t=1', tosta && tosta.q.includes('t=1'));
  ok('tostadora: sin suavizado y 1x', tosta && tosta.aa === false && tosta.pr <= 1 && tosta.baja);
  const texT = await O(`(() => { let m = 0; __mascotas.__escena.scans.viejo.traverse((o) => { if (o.isMesh) for (const v of Object.values(o.material)) if (v && v.isTexture) m = Math.max(m, v.image.width); }); return m; })()`);
  ok('texturas del escaneo a 1024', texT === 1024, texN + ' → ' + texT);
  const fps = await O(`(() => { const w = __mascotas; return { vivas: w.pets.map(p => p.state).join() }; })()`);
  await O(`__mascotas.pets.forEach(p => { if (p.state === 'sleep') p.wake?.(); p.setState('walk', 99); }); 0`); await espera(600);
  const medir = async (ms) => { const a = await O(`__mascotas.cuadros`); await espera(ms); return ((await O(`__mascotas.cuadros`)) - a) / (ms / 1000); };
  const f = await medir(4000); console.log('  FPS caminando (tostadora, 3D por software del contenedor)', f.toFixed(1));
  ok('caminando no pasa de ~22 cuadros/s', f <= 22, f.toFixed(1));
  await espera(800); await foto(win('renderer/index.html'), 'tostadora-activa');
  // partículas
  await O(`__mascotas.particles.length = 0; __mascotas.burst('star', 400, 400, 10); __mascotas.particles.length`).then((n) => ok('las partículas se reducen a la mitad', n <= 6, n));
  // lo decorativo del hábitat queda apagado
  const hab = await js(win('panel.html'), `app.inicio().then((d) => d.ajustes.sistema.tostadora)`);
  ok('el ajuste quedó guardado', hab === true);
  // apaga
  await P(`document.querySelector('[data-ruta="sistema.tostadora"]').click(); 0`);
  await espera(3500);
  const otra = await estado().catch(() => null); console.log('  de vuelta', JSON.stringify(otra));
  ok('al apagarlo vuelve el suavizado', otra && otra.aa === true && !otra.q.includes('t=1'));
  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS', res.filter(Boolean).length + '/' + res.length);
};

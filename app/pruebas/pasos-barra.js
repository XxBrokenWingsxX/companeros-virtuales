// Barra de tareas en cada lado (y oculta): la ventana de mascotas debe ocupar justo el área libre
// y las mascotas quedarse dentro, paradas en el piso.
const { screen } = require('electron');
module.exports = async ({ ventanas, js, espera, foto }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel?.hide();
  const real = screen.getPrimaryDisplay.bind(screen);
  const B = { x: 0, y: 0, width: 1600, height: 900 };
  const casos = {
    abajo: { x: 0, y: 0, width: 1600, height: 852 },
    izquierda: { x: 62, y: 0, width: 1538, height: 900 },
    derecha: { x: 0, y: 0, width: 1538, height: 900 },
    arriba: { x: 0, y: 48, width: 1600, height: 852 },
    oculta: { x: 0, y: 0, width: 1600, height: 900 },
  };
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (const [lado, wa] of Object.entries(casos)) {
    screen.getPrimaryDisplay = () => ({ ...real(), bounds: B, workArea: wa, scaleFactor: 1 });
    screen.emit('display-metrics-changed', {}, screen.getPrimaryDisplay(), ['workArea']);
    await espera(2600);
    const b = overlay.getBounds();
    const esperado = lado === 'oculta' ? { ...wa, height: wa.height - 2 } : wa;
    ok(`barra ${lado}: ventana en el área libre`, b.x === esperado.x && b.y === esperado.y && b.width === esperado.width && b.height === esperado.height, JSON.stringify(b));
    const w = JSON.parse(await O(`JSON.stringify({ W: __mascotas.W, H: __mascotas.H, fuera: __mascotas.pets.filter(p => !p.oculto && !p.ausente && (p.x - p.w / 2 < -1 || p.x + p.w / 2 > __mascotas.W + 1)).length })`));
    ok(`barra ${lado}: el dibujo se ajustó y nadie quedó afuera`, w.W === esperado.width && w.H === esperado.height && w.fuera === 0, JSON.stringify(w));
    if (lado === 'izquierda') await foto(overlay, 'barra-izquierda');
  }
  screen.getPrimaryDisplay = real;
  // el escritorio vacío o el menú Inicio no cuentan como pantalla completa
  const pc = global.__pantallaCompleta;
  ok('escritorio vacío no es pantalla completa', pc(true, { estado: 2, fg: { pid: 4321, nombre: 'explorer' } }) === false);
  ok('menú Inicio no es pantalla completa', pc(true, { estado: 2, fg: { pid: 4321, nombre: 'StartMenuExperienceHost' } }) === false);
  ok('nuestra propia ventana no cuenta', pc(true, { estado: 2, fg: { pid: process.pid, nombre: 'Compañeros virtuales' } }) === false);
  ok('el cliente de LoL no cuenta como pantalla completa', pc(true, { estado: 2, fg: { pid: 4321, nombre: 'LeagueClientUx' } }) === false);
  ok('el lanzador de Riot no cuenta como pantalla completa', pc(true, { estado: 2, fg: { pid: 4321, nombre: 'RiotClientServices' } }) === false);
  ok('la partida de LoL en pantalla completa sí cuenta', pc(true, { estado: 3, fg: { pid: 4321, nombre: 'League of Legends' } }) === true);
  ok('una peli en pantalla completa sí cuenta', pc(true, { estado: 2, fg: { pid: 4321, nombre: 'vlc' } }) === true);
  // esconder y volver a mostrar: se tienen que poder agarrar y lanzar
  await P(`app.accion('esconder', true)`); await espera(800); await P(`app.accion('esconder', false)`); await espera(1500);
  const b = overlay.getBounds();
  await O(`__mascotas.pets.forEach(p => { p.oculto = false; }); 0`);
  // la mascota puede echar a caminar justo antes del clic: hasta 3 intentos
  let agarrada = false, lanzada = false;
  for (let intento = 0; intento < 3 && !(agarrada && lanzada); intento++) {
    const pt = JSON.parse(await O(`(() => { const p = __mascotas.pets.find(q => !q.oculto && !q.air); p.setState?.('idle', 30); p.vx = 0; return JSON.stringify({ x: Math.round(p.x), y: Math.round(p.y - p.h * 0.5), id: p.id }); })()`));
    const wc = overlay.webContents;
    wc.sendInputEvent({ type: 'mouseMove', x: pt.x, y: pt.y }); await espera(120);
    wc.sendInputEvent({ type: 'mouseDown', x: pt.x, y: pt.y, button: 'left', clickCount: 1 }); await espera(60);
    for (let i = 1; i <= 8; i++) { wc.sendInputEvent({ type: 'mouseMove', x: pt.x + i * 25, y: pt.y - i * 30, button: 'left', modifiers: ['leftButtonDown'] }); await espera(16); }
    agarrada = await O(`__mascotas.pets.find(p => p.id === ${JSON.stringify(pt.id)}).dragged === true || __mascotas.pets.find(p => p.id === ${JSON.stringify(pt.id)}).state === 'drag'`);
    wc.sendInputEvent({ type: 'mouseUp', x: pt.x + 200, y: pt.y - 240, button: 'left', clickCount: 1 }); await espera(80);
    lanzada = await O(`(() => { const p = __mascotas.pets.find(p => p.id === ${JSON.stringify(pt.id)}); return !!p.air && Math.abs(p.vx) + Math.abs(p.vy || 0) > 50; })()`);
    await espera(1500);
  }
  ok('tras esconder y mostrar: se puede agarrar', agarrada);
  ok('tras esconder y mostrar: se puede lanzar', lanzada);
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

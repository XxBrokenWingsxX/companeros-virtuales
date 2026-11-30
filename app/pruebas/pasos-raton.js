// Vigilante del ratón: si el cursor se mueve sobre la ventana pero ella no recibe nada, se reinstala el gancho.
const { screen } = require('electron');
module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  panel?.hide(); await espera(500);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  const R = global.__raton;
  const b = overlay.getBounds();
  const real = screen.getCursorScreenPoint.bind(screen);
  let n = 0;
  screen.getCursorScreenPoint = () => ({ x: b.x + 100 + (n++ % 2) * 40, y: b.y + 200 });   // el cursor se mueve sobre la ventana
  const base = R.rescates();
  // 1) la ventana sí recibe movimientos: no hace nada
  R.pulso(); R.vigilar(); R.vigilar();
  ok('con el ratón llegando no reinstala', R.rescates() === base);
  // 2) lleva más de 3 s sin pulsos y el cursor se mueve: reinstala
  R.viejo(); R.vigilar(); R.vigilar();
  ok('sin pulsos y con el cursor moviéndose reinstala', R.rescates() === base + 1, 'rescates=' + R.rescates());
  // 3) no repite enseguida (espera 10 s)
  R.viejo(); R.vigilar(); R.vigilar();
  ok('no se repite antes de 10 s', R.rescates() === base + 1);
  // 4) cursor quieto: no cuenta
  screen.getCursorScreenPoint = () => ({ x: b.x + 100, y: b.y + 200 });
  R.viejo(); R.vigilar(); R.vigilar();
  ok('cursor quieto no reinstala', R.rescates() === base + 1);
  // 5) cursor fuera de la ventana: no cuenta
  let m = 0; screen.getCursorScreenPoint = () => ({ x: b.x + b.width + 50 + (m++ % 2) * 30, y: b.y });
  R.viejo(); R.vigilar(); R.vigilar();
  ok('cursor fuera de la ventana no reinstala', R.rescates() === base + 1);
  screen.getCursorScreenPoint = real;
  // 6) el renderer sí manda pulsos reales
  R.viejo();
  await O(`window.dispatchEvent(new MouseEvent('mousemove', { clientX: 5, clientY: 5 })); 0`); await espera(300);
  await O(`window.dispatchEvent(new MouseEvent('mousemove', { clientX: 9, clientY: 9 })); 0`); await espera(900);
  let k = 0; screen.getCursorScreenPoint = () => ({ x: b.x + 100 + (k++ % 2) * 40, y: b.y + 200 });
  const antes = R.rescates(); R.vigilar(); R.vigilar();
  ok('un mousemove real del renderer cuenta como pulso', R.rescates() === antes);
  screen.getCursorScreenPoint = real;
  // 7) soltar perdido: el drag se suelta si llegan movimientos sin botón
  const r = await O(`(() => { const p = __mascotas.pets[0]; const x = p.x, y = p.y - 10; window.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y, button: 0, buttons: 1 })); window.dispatchEvent(new MouseEvent('mousemove', { clientX: x + 30, clientY: y, buttons: 0 })); return 'ok'; })()`);
  ok('el renderer sigue vivo tras mousedown/mousemove sin botón', r === 'ok');
  // 8) sondeo propio: con el gancho "muerto" (sin pulsos), el cursor sobre un compa suelta el ratón
  const S = global.__sondeo;
  await espera(900);
  const z = await O(`(() => { const p = __mascotas.pets.find((q) => !q.oculto); return JSON.stringify({ x: p.x, y: p.y - p.h * 0.5 }); })()`).then(JSON.parse);
  await O(`(() => { const d = document; return 0; })()`);
  S.zonas([{ x: z.x - 30, y: z.y - 30, w: 60, h: 60 }]);
  R.viejo();
  screen.getCursorScreenPoint = () => ({ x: b.x + z.x, y: b.y + z.y });
  const antesS = S.rescates();
  S.correr();
  ok('sondeo: cursor sobre un compa deja de ignorar el ratón', S.ignorando() === false);
  ok('sondeo: cuenta que el gancho no avisaba', S.rescates() === antesS + 1);
  // lejos del compa vuelve a ignorar
  screen.getCursorScreenPoint = () => ({ x: b.x + z.x + 400, y: b.y + z.y });
  S.correr();
  ok('sondeo: cursor lejos vuelve a dejar pasar los clics', S.ignorando() === true);
  // arrastrando no se mete
  global.__sondeo.zonas([{ x: z.x - 30, y: z.y - 30, w: 60, h: 60 }]);
  screen.getCursorScreenPoint = () => ({ x: b.x + z.x, y: b.y + z.y });
  S.correr(); const dentro = S.ignorando() === false;
  screen.getCursorScreenPoint = () => ({ x: b.x + z.x + 400, y: b.y + z.y });
  ok('sondeo: no se queda "tocable" con el cursor lejos', (S.correr(), S.ignorando() === true) && dentro);
  screen.getCursorScreenPoint = real; S.zonas([]);
  // 9) el renderer manda sus zonas y el ciclo de dibujo se reinicia
  await espera(400);
  const nz = await O(`new Promise((r) => { let n = 0; const o = desk.zonasRaton; r(typeof o) })`);
  ok('el renderer expone zonasRaton', nz === 'function');
  const cuadros0 = await O(`__mascotas.cuadros || 0`);
  await O(`window.__cicloMuerto = 1; 0`);
  await espera(800);
  const cuadros1 = await O(`__mascotas.cuadros || 0`);
  ok('el dibujo sigue avanzando', cuadros1 > cuadros0, cuadros0 + '→' + cuadros1);
  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS', res.filter(Boolean).length + '/' + res.length);
};

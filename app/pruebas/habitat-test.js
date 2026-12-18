// 3.4.0: las cuentas de "Viven en la PC" que no necesitan Electron ni Windows.
const assert = require('assert');
const { Uso, ventanasADip, nombreApp, discoPrincipal, habitat, activa, migrar } = require('../src/habitat');
let n = 0;
const ok = (nombre, f) => { try { f(); n++; console.log('OK   ', nombre); } catch (e) { console.log('FALLA', nombre, e.message); process.exitCode = 1; } };

const MIN = 60000, T0 = 1_000_000_000_000;

ok('uso: avisa de descansar a la hora de uso seguido y no antes', () => {
  const u = new Uso(60); let r;
  for (let m = 0; m <= 59; m++) { r = u.tic(5, T0 + m * MIN); assert.strictEqual(r.avisarDescanso, false, 'minuto ' + m); }
  r = u.tic(5, T0 + 60 * MIN); assert.strictEqual(r.avisarDescanso, true); assert.ok(r.minutos >= 60);
  r = u.tic(5, T0 + 61 * MIN); assert.strictEqual(r.avisarDescanso, false, 'no repite enseguida');
  r = u.tic(5, T0 + 120 * MIN); assert.strictEqual(r.avisarDescanso, true, 'a la siguiente hora vuelve a avisar');
});
ok('uso: una pausa corta no reinicia la cuenta', () => {
  const u = new Uso(60); u.tic(5, T0);
  const r = u.tic(200, T0 + 30 * MIN);   // 200 s sin tocar nada: sigue contando
  assert.ok(r.minutos >= 29.9, String(r.minutos));
});
ok('uso: 5 minutos sin tocar nada es un descanso de verdad y avisa "volviste"', () => {
  const u = new Uso(60); u.tic(5, T0); u.tic(5, T0 + 50 * MIN);
  let r = u.tic(20 * 60, T0 + 70 * MIN); assert.strictEqual(r.minutos, 0);
  r = u.tic(2, T0 + 71 * MIN);
  assert.strictEqual(r.volvio, 20); assert.ok(r.minutos < 1); assert.strictEqual(r.avisarDescanso, false);
  r = u.tic(2, T0 + 72 * MIN); assert.strictEqual(r.volvio, 0, 'solo una vez');
});
ok('uso: sin haber usado la compu no hay minutos ni avisos', () => {
  const u = new Uso(30); const r = u.tic(900, T0); assert.deepStrictEqual(r, { minutos: 0, avisarDescanso: false, volvio: 0 });
});
ok('uso: posponer retrasa el siguiente aviso (para no repetir con el recordatorio de estirarse)', () => {
  const u = new Uso(60); u.tic(5, T0); u.tic(5, T0 + 55 * MIN); u.posponer(T0 + 55 * MIN);
  assert.strictEqual(u.tic(5, T0 + 61 * MIN).avisarDescanso, false);
  assert.strictEqual(u.tic(5, T0 + 116 * MIN).avisarDescanso, true);
});
ok('uso: cambiar a descansos cada 30 min funciona', () => {
  const u = new Uso(30); u.tic(5, T0);
  assert.strictEqual(u.tic(5, T0 + 31 * MIN).avisarDescanso, true);
});

ok('ventanas: se convierten a las coordenadas de la capa de los compas', () => {
  const aDip = (p) => ({ x: p.x / 1.5, y: p.y / 1.5 });   // pantalla al 150 %
  const r = ventanasADip([{ x: 300, y: 600, w: 1200, h: 900 }], aDip, { x: 0, y: 0 });
  assert.deepStrictEqual(r, [{ x: 200, y: 400, w: 800, h: 600 }]);
  const r2 = ventanasADip([{ x: 300, y: 600, w: 1200, h: 900 }], (p) => p, { x: 100, y: 50 });
  assert.deepStrictEqual(r2, [{ x: 200, y: 550, w: 1200, h: 900 }]);
});
ok('ventanas: lo raro se ignora (no se cae con basura)', () => {
  assert.deepStrictEqual(ventanasADip(null, (p) => p), []);
  assert.deepStrictEqual(ventanasADip([{ x: 'a', y: 1, w: 2, h: 3 }, null, { x: 1, y: 2, w: NaN, h: 3 }], (p) => p), []);
  assert.strictEqual(ventanasADip(Array.from({ length: 30 }, () => ({ x: 1, y: 2, w: 3, h: 4 })), (p) => p).length, 8);
});

ok('apps: solo el nombre del programa, nada de rutas ni títulos', () => {
  assert.strictEqual(nombreApp({ pid: 10, nombre: 'Chrome', ruta: 'C:\\Program Files\\Google\\chrome.exe' }, 99), 'chrome');
  assert.strictEqual(nombreApp({ pid: 10, nombre: 'WINWORD.EXE' }, 99), 'winword');
  assert.strictEqual(nombreApp({ pid: 99, nombre: 'electron' }, 99), '', 'nuestras propias ventanas no cuentan');
  assert.strictEqual(nombreApp({ pid: 0, nombre: 'x' }, 99), '');
  assert.strictEqual(nombreApp(null, 99), '');
  assert.ok(nombreApp({ pid: 1, nombre: 'a'.repeat(500) }, 2).length <= 60);
  assert.strictEqual(nombreApp({ pid: 1, nombre: 'mi<script>app' }, 2), 'miscriptapp');
});

ok('disco: toma la unidad del sistema', () => {
  assert.strictEqual(discoPrincipal([{ nombre: 'D:', pct: 10 }, { nombre: 'C:', pct: 93 }], 'C:'), 93);
  assert.strictEqual(discoPrincipal([{ nombre: 'D:', pct: 10 }], 'C:'), 10);
  assert.strictEqual(discoPrincipal([], 'C:'), 0);
});

ok('ajustes: valores por defecto y el interruptor general apaga todo', () => {
  assert.strictEqual(activa({}, 'cuerpo'), true);
  assert.strictEqual(activa({ habitat: { activo: false } }, 'cuerpo'), false);
  assert.strictEqual(activa({ habitat: { cuerpo: false } }, 'cuerpo'), false);
  assert.strictEqual(activa({ habitat: { cuerpo: false } }, 'ventanas'), true);
  assert.strictEqual(habitat({}).charla, 'normal');
});
ok('ajustes: lo que tenías apagado antes se respeta (una sola vez)', () => {
  const a = { habitat: { migrado: false, bateriaRed: true, cuerpo: true, descansos: true }, sistema: { bateria: false, cpu: false }, recordatorios: { estirar: { activo: false } } };
  assert.strictEqual(migrar(a), true);
  assert.deepStrictEqual([a.habitat.bateriaRed, a.habitat.cuerpo, a.habitat.descansos, a.habitat.migrado], [false, false, false, true]);
  a.habitat.cuerpo = true;
  assert.strictEqual(migrar(a), false);
  assert.strictEqual(a.habitat.cuerpo, true, 'la segunda vez no pisa lo que elijas');
  const b = { habitat: { migrado: false, bateriaRed: true, cuerpo: true, descansos: true }, sistema: { bateria: true, cpu: true }, recordatorios: { estirar: { activo: true } } };
  migrar(b); assert.deepStrictEqual([b.habitat.bateriaRed, b.habitat.cuerpo, b.habitat.descansos], [true, true, true]);
});
ok('ajustes: ajustes.js trae la sección nueva y mezcla con guardados viejos', () => {
  const { ajustesIniciales } = require('../src/ajustes');
  const h = ajustesIniciales().habitat;
  assert.ok(h.activo && h.cuerpo && h.bateriaRed && h.hora && h.descansos && h.ventanas && h.apps && h.callarReuniones);
  assert.strictEqual(h.descansoCada, 60); assert.strictEqual(h.charla, 'normal');
});
ok('ritmoPosiciones: 300 activo, 0 si escondidos o ventanas apagadas, 300 con el ahorro apagado', () => {
  const { ritmoPosiciones } = require('../src/habitat');
  const a = { habitat: { activo: true }, sistema: {} };
  assert.strictEqual(ritmoPosiciones(a), 300);
  assert.strictEqual(ritmoPosiciones(a, true), 0);
  assert.strictEqual(ritmoPosiciones({ habitat: { ventanas: false }, sistema: {} }), 0);
  assert.strictEqual(ritmoPosiciones({ habitat: {}, sistema: { tostadora: true } }), 0);
  assert.strictEqual(ritmoPosiciones({ habitat: { ventanas: false }, sistema: { ahorroVigilante: false } }), 300);
  assert.strictEqual(ritmoPosiciones({ sistema: { ahorroVigilante: false } }, true), 300);
});
console.log(`${n} pruebas pasaron`);

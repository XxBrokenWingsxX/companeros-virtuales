// 3.20.0 (E3/E5): detector de capturas de pantalla (solo mira si hay imagen, nunca el contenido).
const assert = require('assert');
const { crearDetector, hayImagen } = require('../src/captura');
let n = 0;
const ok = (nombre, f) => { try { f(); n++; console.log('OK   ', nombre); } catch (e) { console.log('FALLA', nombre, e.message); process.exitCode = 1; } };
const mk = () => { let t = 1e6; const v = []; const d = crearDetector((o) => v.push(o), { ahora: () => t, enfriar: 8000 }); return { d, v, av: (ms) => { t += ms; } }; };

ok('hayImagen reconoce formatos de imagen y nada más', () => { assert.ok(hayImagen(['text/plain', 'image/png'])); assert.ok(!hayImagen(['text/plain'])); assert.ok(!hayImagen(null)); });
ok('una imagen que ya estaba al arrancar no cuenta como captura', () => { const { d, v } = mk(); d.portapapeles(['image/png']); d.portapapeles(['image/png']); assert.deepStrictEqual(v, []); });
ok('sin imagen → con imagen dispara una vez', () => { const { d, v, av } = mk(); d.portapapeles([]); av(1500); d.portapapeles(['image/png']); av(1500); d.portapapeles(['image/png']); assert.deepStrictEqual(v, ['portapapeles']); });
ok('enfriamiento: dos capturas seguidas pasan después de 8 s, no antes', () => {
  const { d, v, av } = mk(); d.portapapeles([]); d.portapapeles(['image/png']);
  av(1500); d.portapapeles(['text/plain']); av(1500); d.portapapeles(['image/png']); assert.strictEqual(v.length, 1);
  av(8000); d.portapapeles([]); d.portapapeles(['image/png']); assert.strictEqual(v.length, 2);
});
ok('archivo nuevo en Capturas dispara, y no duplica con el portapapeles', () => { const { d, v, av } = mk(); d.portapapeles([]); d.portapapeles(['image/png']); av(500); d.archivo(); assert.deepStrictEqual(v, ['portapapeles']); av(9000); d.archivo(); assert.deepStrictEqual(v, ['portapapeles', 'archivo']); });
ok('la tecla de captura posa al instante, una sola vez por pulsación y sin duplicar con el portapapeles', () => {
  const { d, v, av } = mk(); d.tecla(false); d.tecla(true); d.tecla(true); d.tecla(true); assert.deepStrictEqual(v, ['tecla']);
  av(300); d.portapapeles([]); d.portapapeles(['image/png']); assert.deepStrictEqual(v, ['tecla']);
  d.tecla(false); av(9000); d.tecla(true); assert.deepStrictEqual(v, ['tecla', 'tecla']);
});
console.log(process.exitCode ? 'HAY FALLAS' : `TODO BIEN ${n}/${n}`);

// Letreros de zonas en pantalla chica: ninguno se encima con otro tras acomodarlos (src/rotulos.mjs).
(async () => {
const R = await import('../src/rotulos.mjs');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
const base = [{ x: 100, y: 300, w: 130, h: 30 }, { x: 140, y: 310, w: 130, h: 30 }, { x: 120, y: 305, w: 130, h: 30 }, { x: 330, y: 200, w: 130, h: 30 }];
ok(R.encimados(base).length > 0, 'de entrada sí se encimaban');
const s = R.acomodar(base), fin = base.map((b, i) => ({ ...b, y: b.y - s[i] }));
ok(R.encimados(fin).length === 0, 'después de acomodar no se encima ninguno', JSON.stringify(s));
ok(s[3] === 0, 'uno que no choca no se mueve');
ok(R.acomodar([]).length === 0, 'sin letreros no truena');
process.exit(mal ? 1 : 0);
})();

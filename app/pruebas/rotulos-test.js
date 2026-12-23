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
const bl = [{ x: 200, y: 20, w: 300, h: 40 }], it = [{ x: 200, y: 30, w: 130, h: 30 }, { x: 220, y: 40, w: 130, h: 30 }];
const t = R.acomodar(it, { alto: 400, bloqueos: bl }), r2 = it.map((b, i) => ({ ...b, y: b.y - t[i] }));
ok(r2.every((b) => R.encimados([b, bl[0]]).length === 0 && b.y - b.h / 2 >= 0) && R.encimados(r2).length === 0, 'respeta controles fijos y el borde', JSON.stringify(t));
process.exit(mal ? 1 : 0);
})();

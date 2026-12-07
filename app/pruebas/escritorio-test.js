// 3.20.0 (E2/E5): decisiones puras de "escritorio con vida" (sin pantalla): qué hacen con un ícono.
(async () => {
  const assert = require('assert');
  const { planIcono, iconosVisitables, FRASES } = await import('../renderer/escritorio-vivo.js');
  let n = 0;
  const ok = (nombre, f) => { try { f(); n++; console.log('OK   ', nombre); } catch (e) { console.log('FALLA', nombre, e.message); process.exitCode = 1; } };
  const W = 1920, G = 1076;
  ok('un ícono alto nunca se "empuja" (solo rodear o sentarse)', () => { for (let i = 0; i < 300; i++) assert.notStrictEqual(planIcono({ x: 100, y: 200, w: 64, h: 64 }, W, G, 80).tipo, 'empujar'); });
  ok('un ícono al ras del piso sí puede empujarse', () => { const t = new Set(); for (let i = 0; i < 300; i++) t.add(planIcono({ x: 100, y: 1000, w: 64, h: 64 }, W, G, 80).tipo); assert.ok(t.has('empujar')); });
  ok('los pasos siempre quedan dentro de la pantalla, aun con íconos en las orillas', () => {
    for (const x of [0, 10, 1850, 1856]) for (let i = 0; i < 100; i++) { const p = planIcono({ x, y: 900, w: 64, h: 64 }, W, G, 80); for (const s of [...p.pasos, p.cx]) assert.ok(s >= 80 && s <= W - 80, String(s)); }
  });
  ok('rodear da dos pasos (a cada lado); lo demás, uno', () => {
    const azar = (v) => { let i = 0; return () => v[i++ % v.length]; };
    const r = planIcono({ x: 500, y: 300, w: 64, h: 64 }, W, G, 80, azar([0.2, 0.5]));   // alto: 0.2 → rodear
    assert.strictEqual(r.tipo, 'rodear'); assert.strictEqual(r.pasos.length, 2); assert.ok(r.pasos[0] < r.cx && r.pasos[1] > r.cx);
    const s = planIcono({ x: 500, y: 300, w: 64, h: 64 }, W, G, 80, azar([0.9, 0.5]));    // 0.9 → sentarse
    assert.strictEqual(s.tipo, 'sentarse'); assert.strictEqual(s.pasos.length, 1);
  });
  ok('iconosVisitables descarta los diminutos, los fuera de pantalla y los de debajo del piso', () => {
    const l = iconosVisitables([{ x: 10, y: 10, w: 64, h: 64 }, { x: 10, y: 10, w: 10, h: 10 }, { x: 1900, y: 10, w: 64, h: 64 }, { x: 10, y: 1200, w: 64, h: 64 }, { x: -5, y: 10, w: 64, h: 64 }], W, G);
    assert.strictEqual(l.length, 1);
  });
  ok('hay frases para cada actuación y avisan que es de mentiras al empujar', () => { assert.ok(FRASES.rodear.length && FRASES.sentarse.length && FRASES.empujar.every((f) => /mentiras|no pasa nada|practico/.test(f))); });
  console.log(process.exitCode ? 'HAY FALLAS' : `TODO BIEN ${n}/${n}`);
})();

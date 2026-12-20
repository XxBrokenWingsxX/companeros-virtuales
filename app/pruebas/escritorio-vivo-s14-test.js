// S14: lógica pura del modo concentración y de reaccionar a lo que ves (src/escritorio-vivo.mjs + escritorio-vivo.json).
(async () => {
  const assert = require('assert');
  const fs = require('fs'), path = require('path');
  const { crearConcentracion, reaccionPantalla, proximaVez } = await import('../src/escritorio-vivo.mjs');
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'escritorio-vivo.json'), 'utf8'));
  let n = 0;
  const ok = (nombre, f) => { try { f(); n++; console.log('OK   ', nombre); } catch (e) { console.log('FALLA', nombre, e.message); process.exitCode = 1; } };
  const M = 60000;
  // recorre el tiempo de 5 s en 5 s (como el renderer) y junta los eventos con su minuto
  const correr = (c, desde, hasta, trabajo) => { const out = []; for (let t = desde; t <= hasta; t += 5000) { for (const e of c.paso(t)) out.push([e, Math.round(t / M)]); } return out; };

  ok('el JSON trae categorías, frases de cada evento y reglas con acción', () => {
    for (const k of ['entrar', 'agua', 'pausa', 'salir']) assert.ok(D.concentracion.frases[k].length >= 2, k);
    assert.ok(D.concentracion.categorias.includes('documento'));
    for (const r of D.pantalla.reglas) { assert.ok(['aplaudir', 'bailar', 'susto'].includes(r.accion), r.id); assert.ok(r.frases.length && new RegExp(r.re, 'i')); }
  });
  ok('no entra antes de 5 minutos de trabajo y entra después', () => {
    const c = crearConcentracion(D.concentracion); c.app(true, 0);
    assert.deepStrictEqual(correr(c, 0, 4.9 * M), []); assert.strictEqual(c.dentro, false);
    assert.deepStrictEqual(correr(c, 4.9 * M + 5000, 5.1 * M), [['entrar', 5]]); assert.strictEqual(c.dentro, true);
  });
  ok('recuerda el agua cada 45 min y la pausa a los 90 (la pausa reemplaza al agua)', () => {
    const c = crearConcentracion(D.concentracion); c.app(true, 0);
    const ev = correr(c, 0, 100 * M);
    assert.deepStrictEqual(ev.map((e) => e[0]), ['entrar', 'agua', 'pausa']);
    assert.ok(Math.abs(ev[1][1] - 50) <= 1 && Math.abs(ev[2][1] - 95) <= 1, JSON.stringify(ev));   // 5 + 45 y 5 + 90
  });
  ok('un salto breve a otro programa no rompe la racha; irse más de 2 min sí (y avisa al salir)', () => {
    const c = crearConcentracion(D.concentracion); c.app(true, 0);
    correr(c, 0, 6 * M);
    c.app(false, 6 * M);                                  // abre el navegador un minuto
    assert.deepStrictEqual(correr(c, 6 * M + 5000, 7 * M), []); assert.strictEqual(c.dentro, true);
    c.app(true, 7 * M); assert.deepStrictEqual(correr(c, 7 * M + 5000, 9 * M), []);
    c.app(false, 9 * M);
    const ev = correr(c, 9 * M + 5000, 12 * M);
    assert.deepStrictEqual(ev.map((e) => e[0]), ['salir']); assert.strictEqual(c.dentro, false);
  });
  ok('picos de trabajo cortos (menos de 5 min) nunca entran', () => {
    const c = crearConcentracion(D.concentracion);
    for (let i = 0; i < 6; i++) { c.app(true, i * 10 * M); correr(c, i * 10 * M, i * 10 * M + 3 * M); c.app(false, i * 10 * M + 3 * M); const e = correr(c, i * 10 * M + 3 * M, i * 10 * M + 9 * M); assert.ok(!e.some((x) => x[0] === 'entrar')); }
  });
  const media = (tipo, titulo, artista = '') => ({ activo: true, tipo, titulo, artista });
  ok('cocina en un video → aplaudir; reggaetón en música → bailar; terror en un video → susto', () => {
    assert.strictEqual(reaccionPantalla(media('video', 'Receta fácil de pastel de chocolate'), D.pantalla.reglas)?.accion, 'aplaudir');
    assert.strictEqual(reaccionPantalla(media('musica', 'Un Verano Sin Ti', 'Bad Bunny'), D.pantalla.reglas)?.accion, 'bailar');
    assert.strictEqual(reaccionPantalla(media('musica', 'Mix de reggaetón viejo'), D.pantalla.reglas)?.id, 'reggaeton');
    assert.strictEqual(reaccionPantalla(media('video', 'Historia de terror: la casa embrujada'), D.pantalla.reglas)?.accion, 'susto');
  });
  ok('el tipo importa (música de cocina no aplaude), y sin título o sin nada sonando no pasa nada', () => {
    assert.strictEqual(reaccionPantalla(media('musica', 'Música para cocinar jazz'), D.pantalla.reglas), null);
    assert.strictEqual(reaccionPantalla({ activo: false, tipo: 'video', titulo: 'receta' }, D.pantalla.reglas), null);
    assert.strictEqual(reaccionPantalla(media('video', ''), D.pantalla.reglas), null);
    assert.strictEqual(reaccionPantalla(media('video', 'Tutorial de SQL'), D.pantalla.reglas), null);
  });
  ok('proximaVez: el susto y los aplausos se repiten dentro de su rango; bailar no se repite', () => {
    const [s, b, a] = [D.pantalla.reglas[2], D.pantalla.reglas[1], D.pantalla.reglas[0]];
    for (let i = 0; i < 50; i++) { const v = proximaVez(s); assert.ok(v >= 25 && v <= 55); const w = proximaVez(a); assert.ok(w >= 45 && w <= 90); }
    assert.strictEqual(proximaVez(b), null);
  });
  console.log(process.exitCode ? 'HAY FALLAS' : `TODO BIEN ${n}/${n}`);
})();

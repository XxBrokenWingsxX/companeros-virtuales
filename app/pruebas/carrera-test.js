// node pruebas/carrera-test.js — la carrera es pareja: simula miles de carreras y revisa que nadie tenga ventaja
const fs = require('fs'), path = require('path');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? x : x); if (!c) fallas++; };
(async () => {
  const { simular } = await import('../renderer/carrera-logica.js');
  for (const n of [2, 5]) {
    const N = 20000, g = Array(n).fill(0);
    for (let i = 0; i < N; i++) g[simular(n)]++;
    const pct = g.map((v) => (100 * v / N).toFixed(1));
    const esperado = 100 / n;
    ok(pct.every((p) => Math.abs(p - esperado) < 2.5), `${n} corredores: reparto parejo`, pct.join('% / ') + '% (ideal ' + esperado + '%)');
  }
  // el código real no debe darle ventaja por tamaño ni especie
  const src = fs.readFileSync(path.join(__dirname, '../renderer/juegos.js'), 'utf8');
  const carr = src.slice(src.indexOf('function carreras'), src.indexOf('function apostar'));
  ok(!/salida \+ p\.w/.test(src), 'todos salen del mismo punto (no depende del ancho)');
  ok(!/sp\.speed/.test(src), 'la velocidad no depende de la especie');
  ok(/SALIDA_CENTRO/.test(carr), 'la salida usa el punto común');
  process.exit(fallas ? 1 : 0);
})();

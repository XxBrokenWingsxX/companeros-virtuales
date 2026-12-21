// Pesca tranquila: lógica pura (src/pesca.mjs) con datos reales (pesca.json) y números fijos.
(async () => {
const P = await import('../src/pesca.mjs'), D = require('../pesca.json');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
ok(P.validar(D).length === 0, 'los datos cuadran', P.validar(D).join('; '));
ok(P.validar({ ...D, premio: [[0, 0], [3, 9]] }).length > 0, 'detecta un premio que rompería la economía');
ok(P.validar({ ...D, ventanaPica: 0.2 }).length > 0, 'detecta ventana imposible');
ok(!P.esNoche(12) && P.esNoche(23) && P.esNoche(3) && !P.esNoche(6) && P.esNoche(20), 'noche = 20:00 a 5:59');
const rngs = (n) => () => (n = (n * 9301 + 49297) % 233280) / 233280;
let noche = 0, dia = 0; const r = rngs(7);
for (let i = 0; i < 400; i++) { if (P.elegirPez(D, { hora: 12 }, r).noche) dia++; if (P.elegirPez(D, { hora: 23 }, r).noche) noche++; }
ok(dia === 0, 'de día no salen peces nocturnos');
ok(noche > 30, 'de noche sí salen', String(noche));
ok(P.elegirPez(D, { hora: 12 }, () => 0).id === D.peces[0].id && P.elegirPez(D, { hora: 12 }, () => 0.9999).id, 'los extremos del sorteo existen');
const e = P.esperar(D, () => 0), f = P.esperar(D, () => 1);
ok(e === D.espera[0] && f === D.espera[1], 'la espera cae en su rango');
const facil = P.zonaCarrete(D, { dificultad: 0 }, () => 0.5), dura = P.zonaCarrete(D, { dificultad: 1 }, () => 0.5);
ok(facil.ancho > dura.ancho && facil.inicio >= 0 && facil.inicio + facil.ancho <= 1 && dura.inicio + dura.ancho <= 1, 'zona más angosta con peces difíciles y siempre dentro de la barra');
ok(P.marcador(D, null, 0) === 0 && Math.abs(P.marcador(D, null, D.carrete.vuelta) - 1) < 1e-9 && Math.abs(P.marcador(D, null, D.carrete.vuelta * 2)) < 1e-9, 'el marcador va y viene entre 0 y 1');
ok(P.acierta(0.5, { inicio: 0.4, ancho: 0.2 }) && !P.acierta(0.7, { inicio: 0.4, ancho: 0.2 }), 'acierta solo dentro de la zona');
ok(P.baseDePremio(D, 0) === 0 && P.baseDePremio(D, 1) === 1 && P.baseDePremio(D, 5) === 2 && P.baseDePremio(D, 99) === 4, 'premio por tramos, tope 4 (hasta +8 🍪)');
const a = P.registrar(undefined, D.peces[0]), b = P.registrar(a.libro, D.peces[0]), c = P.registrar(b.libro, D.peces[1]);
ok(a.nuevo && !b.nuevo && c.nuevo && b.libro.peces.sardina === 2 && P.completo(D, c.libro) === 2, 'el libro cuenta peces y avisa los nuevos');
ok(P.mejorar({ mejor: 9 }, 4).mejor === 9 && P.mejorar({}, 4).mejor === 4, 'guarda la mejor pesca');
console.log(mal ? `\n${mal} fallaron` : '\nTodo bien'); process.exit(mal ? 1 : 0);
})();

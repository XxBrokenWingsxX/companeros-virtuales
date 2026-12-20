// 4.25.0: lógica pura de adornos de temporada (src/adornos.mjs + adornos.json): qué va en cada zona, quieto, apagado, festivos, determinismo.
(async () => {
const A = await import('../src/adornos.mjs');
const D = require('./../adornos.json'), CAT = require('../cuarto/catalogo.json');
let mal = 0;
const ok = (c, m) => { console.log((c ? '✔ ' : '✘ ') + m); if (!c) mal++; };
ok(A.validar(D, CAT.cuartos).length === 0, 'adornos.json cumple el contrato ' + A.validar(D, CAT.cuartos).join('; '));
ok(Object.keys(CAT.cuartos).every((c) => D.temas.otono[c] && D.temas.invierno[c]), 'cada cuarto tiene adornos propios en otoño e invierno');
ok(A.plan(D, { tema: 'ahora', zona: 'sala' }).length === 0, '"ahora" no pone adornos');
ok(A.plan(D, { tema: 'otono', zona: 'sala', activo: false }).length === 0, 'apagado no pone nada');
const oto = A.plan(D, { tema: 'otono', zona: 'jardin' }), inv = A.plan(D, { tema: 'invierno', zona: 'jardin' });
ok(oto.some((a) => a.forma === 'hongo') && oto.some((a) => a.forma === 'hoja' && a.lugar === 'cae'), 'otoño: honguitos y hojas que caen');
ok(inv.some((a) => a.forma === 'copo') && inv.some((a) => a.forma === 'luz' && a.lugar === 'arriba'), 'invierno: nieve y lucecitas');
ok(JSON.stringify(A.plan(D, { tema: 'otono', zona: 'jardin' })) === JSON.stringify(oto), 'es determinista (misma semilla, mismas posiciones)');
ok(oto.length > A.plan(D, { tema: 'otono', zona: 'dormitorio' }).length, 'el jardín tiene más adornos que el dormitorio');
const q = A.plan(D, { tema: 'invierno', zona: 'jardin', quieto: true });
ok(q.length > 0 && q.every((a) => !a.anima && a.lugar !== 'cae'), 'quieto (tostadora): nada cae ni se anima');
ok(A.plan(D, { tema: 'otono', zona: 'zonaRara' }).length > 0, 'una zona sin entrada usa _base');
ok([...oto, ...inv].every((a) => a.x >= 0 && a.x <= 100), 'todo cae dentro de la ventana en horizontal');
ok(oto.filter((a) => a.lugar === 'suelo').every((a) => a.x < 25 || a.x > 75), 'lo del piso queda a los lados, no tapa el centro');
const nav = A.plan(D, { tema: 'invierno', zona: 'sala', festivos: ['navidad'] });
ok(nav.some((a) => a.forma === 'regalo') && nav.length > A.plan(D, { tema: 'invierno', zona: 'sala' }).length, 'navidad suma regalos y más luces');
ok(Object.keys(CAT.cuartos).every((c) => ['otono', 'invierno'].every((t) => A.plan(D, { tema: t, zona: c, festivos: ['navidad'] }).length <= D.max)), 'nunca pasa del tope (RAM/GPU)');
const f = (m, d) => A.festivosDe(new Date(2026, m - 1, d), CAT.temporadas, D);
ok(f(12, 25).join() === 'navidad' && f(1, 5).join() === 'navidad' && f(1, 7).length === 0 && f(6, 1).length === 0, 'festivos por fecha (1/12 a 6/1)');
process.exit(mal ? 1 : 0);
})();

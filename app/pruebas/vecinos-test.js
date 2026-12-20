// 4.20.0: lógica pura de cuartos vecinos (src/vecinos.mjs): quién se asoma, cuándo se refresca la foto viva y por dónde se cruza.
(async () => {
const V = await import('../src/vecinos.mjs');
const C = require('../cuarto/catalogo.json').cuartos;
let mal = 0;
const igual = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { mal++; console.log('✘', m, JSON.stringify(a), '≠', JSON.stringify(b)); } else console.log('✔', m); };
const ok = (c, m) => igual(!!c, true, m);
const todos = () => true;

// plano: arriba Dormitorio-Spa, abajo Cocina-Sala-Videojuegos-Jardín
igual(V.vecinosDe(C, 'sala').map((v) => v.id), ['juegos', 'cocina', 'salaCompas', 'spa'], 'vecinos de la sala: juegos, cocina, spa y, abajo, la Sala de compañeros');
igual(V.vecinosDe(C, 'jardin').map((v) => v.id), ['juegos', 'tienda'], 'el jardín pega con videojuegos y, arriba, con la Tienda');
igual(V.vecinosDe(C, 'sala', (id) => id !== 'juegos').map((v) => v.id), ['cocina', 'salaCompas', 'spa'], 'los cerrados no cuentan');
igual(V.vecinosDe({}, 'x'), [], 'sin plano: sin vecinos');

igual(V.asomo(C, 'sala', { abierto: todos, anterior: 'cocina' }), 'cocina', 'se asoma el cuarto que acabas de dejar');
igual(V.asomo(C, 'sala', { abierto: todos, anterior: 'jardin' }), 'juegos', 'si el anterior no pega, el vecino más cercano');
igual(V.asomo(C, 'jardin', { abierto: (id) => id === 'jardin' || id === 'dormitorio' }), 'dormitorio', 'sin vecinos abiertos: el abierto más cercano');
igual(V.asomo(C, 'dormitorio', { abierto: (id) => id === 'dormitorio' }), null, 'solo un cuarto abierto: nadie se asoma');

const r = V.ritmo({}, false), rc = V.ritmo({}, true);
ok(rc.cadaMs < r.cadaMs && rc.maxFotos > r.maxFotos, 'casa completa refresca más seguido y guarda más fotos');
igual(V.ritmo({ normal: { cadaMs: 5 } }, false).cadaMs, 5, 'el catálogo puede cambiar el ritmo');
ok(V.debeRefrescar(null, 0, r, 'a'), 'sin foto: se toma');
ok(!V.debeRefrescar({ t: 0, version: 'a' }, 100, r, 'b'), 'recién tomada: espera aunque cambie');
ok(V.debeRefrescar({ t: 0, version: 'a' }, r.minMs, r, 'b'), 'cambió lo de adentro: se vuelve a tomar');
ok(!V.debeRefrescar({ t: 0, version: 'a' }, r.cadaMs + 1, r, 'a', false), 'nada cambió y nadie se mueve: no se gasta');
ok(V.debeRefrescar({ t: 0, version: 'a' }, r.cadaMs, r, 'a', true), 'hay compas despiertos: se refresca cada tanto');

const fotos = new Map([['a', { usada: 1 }], ['b', { usada: 5 }], ['c', { usada: 3 }]]);
igual(V.sobrantes(fotos, 2), ['a'], 'sobra la menos usada');
igual(V.sobrantes(fotos, 1, new Set(['a'])), ['c', 'b'], 'la que se está viendo nunca sobra');

igual(V.puntosPuerta({ lado: 'fondo', x: 1 }), { frente: { x: 1, z: -2.9 }, tras: { x: 1, z: -4.5 } }, 'puerta del fondo: frente y detrás de la pared');
igual(V.puntosPuerta({ lado: 'izq', z: .5 }).tras, { x: -6, z: .5 }, 'puerta lateral: detrás de la pared izquierda');
const P = { sala: { lado: 'fondo', x: 2 }, cocina: { lado: 'izq', z: 0 } }, pd = (id) => P[id];
const ruta = V.rutaCruce('sala', 'cocina', pd);
igual(ruta.length, 4, 'cruce a la vista: entra, pasa, sale y se aleja de la puerta');
igual(ruta[2].cambia, 'cocina', 'cambia de cuarto detrás de la pared');
ok(ruta[1].z < V.PARED.fondo && ruta[2].x < V.PARED.izq, 'el cambio pasa donde no se ve');
igual(V.rutaCruce('sala', 'cocina', pd, false), [{ x: 2, z: -2.9 }, { cambia: 'cocina', x: -4.3, z: 0 }], 'apagado: igual que antes (aparece en la puerta)');
igual(V.rutaCruce('sala', 'sala', pd), [], 'mismo cuarto: sin ruta');

const E = { piezas: [{ id: 1, cuarto: 'sala', tipo: 'sofa', x: 0, z: 0 }], cuartos: { sala: { papel: 'a', piso: 'b' } } };
const v1 = V.versionCuarto(E, 'sala', ['capi']);
ok(v1 !== V.versionCuarto(E, 'sala', []), 'la foto envejece si un compa entra o sale');
ok(v1 !== V.versionCuarto({ ...E, piezas: [{ ...E.piezas[0], x: 1 }] }, 'sala', ['capi']), 'y si se mueve un mueble');
ok(v1 === V.versionCuarto({ ...E, piezas: [...E.piezas, { id: 2, cuarto: 'cocina', tipo: 'horno' }] }, 'sala', ['capi']), 'lo de otros cuartos no cuenta');
for (const id of Object.keys(C)) if (!C[id].plano) { mal++; console.log('✘ falta plano en', id); }
process.exitCode = mal ? 1 : 0;
})();

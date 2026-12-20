// 4.21.0: lógica pura de la Tienda (src/tienda.mjs) + reglas de casa.js para cuartos fijos, compra al baúl y mostrador devuelto.
(async () => {
const T = await import('../src/tienda.mjs');
const { crearCasa, CAT } = require('../src/casa');
const tienda = require('../cuarto/tienda.json'), zonas = require('../zonas.json');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
const temps = [{ id: 'navidad', activa: false, nombre: 'Navidad', emoji: '🎄', faltan: 300 }];

// estantes: una por categoría de la zona, sin muebles fijos, lo de otra temporada con candadito
const piezas = CAT.piezas, lista = T.estantes(tienda, piezas, temps);
ok(lista.length === Object.keys(tienda.estantes).length, 'un estante por categoría');
const ids = new Set(zonas.zonas.tienda.objetos.map((o) => o.estante).filter(Boolean));
ok(Object.keys(tienda.estantes).every((e) => ids.has(e)), 'cada estante rotulado tiene su objeto en zonas.json', [...ids].join());
ok(!lista.flatMap((e) => e.items).some((i) => piezas[i.tipo].fijo), 'lo fijo (mostrador, estantes) no se vende');
ok(lista.find((e) => e.id === 'descanso').items.length === Object.values(piezas).filter((p) => p.cat === 'descanso' && !p.temporada).length, 'descanso trae todo lo suyo');

// vendedores: con «vendedor» en el nombre atienden David y Lizbeth; si no hay, el respaldo (Capi)
const compas = [{ id: 'a', nombre: 'David (vendedor)', kind: 'x' }, { id: 'b', nombre: 'Lizbeth vendedora', kind: 'y' }, { id: 'c', nombre: 'Capi', kind: 'capi' }, { id: 'd', nombre: 'Tibu', kind: 'tibu' }];
ok(JSON.stringify(T.vendedores(tienda, compas)) === '{"ids":["a","b"],"respaldo":false}', 'atienden David y Lizbeth');
const sin = T.vendedores(tienda, compas.slice(2));
ok(sin.respaldo && sin.ids[0] === 'c' && sin.nombre === 'Capi', 'sin vendedores atiende Capi', JSON.stringify(sin));
ok(T.vendedores(tienda, [{ id: 'd', nombre: 'Tibu', kind: 'tibu' }]).ids.length === 0, 'sin vendedores ni Capi: nadie');
ok(T.cargador(compas, ['a', 'b']).id === 'c', 'carga uno que no atiende');
ok(T.cargador(compas.slice(0, 2), ['a', 'b']) === null, 'si todos atienden, la caja llega sola');

// plática
const ctx = (extra) => ({ tienda, piezas, temporadas: temps, galletas: 100, cuartos: [{ id: 'sala', nombre: 'Sala', emoji: '🛋️', lleno: false }, { id: 'cocina', nombre: 'Cocina', emoji: '🍳', lleno: true }], azar: () => 0, ...extra });
let r = T.charla({ en: 'saludo' }, ctx());
ok(r.dice === tienda.dice.saludo[0] && r.opciones.length === 2, 'saludo con dos opciones (estantes / lista)');
ok(T.charla({ en: 'estantes' }, ctx()).opciones.length === lista.length, 'un botón por estante');
const barato = lista.find((e) => e.id === 'descanso').items[0];
r = T.charla({ en: 'destino', tipo: barato.tipo, estante: 'descanso' }, ctx());
ok(r.opciones.some((o) => o.accion.cuarto === 'sala') && !r.opciones.some((o) => o.accion.cuarto === 'cocina'), 'destino: solo cuartos con lugar');
ok(r.opciones.some((o) => o.accion.comprar && o.accion.cuarto === null), 'destino: también al baúl');
r = T.charla({ en: 'destino', tipo: barato.tipo }, ctx({ galletas: 0 }));
ok(/te faltan/.test(r.dice) && !r.opciones.some((o) => o.accion.comprar), 'sin galletas: avisa y no deja comprar');
const fuera = lista.find((e) => e.id === 'temporada').items.find((i) => i.fuera);
if (fuera) { r = T.charla({ en: 'destino', tipo: fuera.tipo }, ctx()); ok(/Navidad/.test(r.dice), 'fuera de temporada lo dice'); }

// casa: cuartos fijos, compra al baúl, mostrador viejo
const vida = { casa: null, galletas: 500, datos: {} };
const casa = crearCasa({ vida: () => vida, guardar() {} });
ok(casa.casa().cuartos.tienda.abierto === true, 'la Tienda siempre está abierta');
ok(!!casa.comprar('mostrador', 'dormitorio').error, 'el mostrador ya no se compra');
ok(!!casa.comprar('estanteTienda', 'dormitorio').error, 'el estante tampoco');
const b = casa.comprar('cama', 'baul'), cama = casa.casa().piezas.find((p) => p.id === b.nuevo);
ok(b.nuevo && cama && cama.cuarto === null, 'compra con cuarto «baul»: queda en el baúl');
ok(!!casa.ponerDesdeBaul(b.nuevo, 'tienda').error, 'no se puede decorar la Tienda');
ok(casa.ponerDesdeBaul(b.nuevo, 'dormitorio').ok, 'el baúl sí va a un cuarto normal');
ok(casa.comprar('cama', 'tienda').nuevo && casa.casa().piezas.at(-1).cuarto === 'dormitorio', 'comprar «para la Tienda» lo manda al dormitorio');
ok(!!casa.estilo('tienda', 'papel', 'rosa').error, 'la Tienda no cambia de papel');
const v2 = { casa: { v: 3, cuartos: {}, estilos: [], piezas: [{ id: 'm1', tipo: 'mostrador', cuarto: 'sala', x: 0, y: 0, z: 0, rot: 0, esc: 1, sobre: null }], eco: { dia: '', ultimoDia: '', racha: 0, hoy: { fuentes: {}, total: 0 }, misiones: [], topes: {}, mudanza: true, regalo315: true } }, galletas: 10, datos: {} };
const c2 = crearCasa({ vida: () => v2, guardar() {} });
c2.casa();
ok(!v2.casa.piezas.some((p) => p.tipo === 'mostrador') && v2.galletas === 70, 'mostrador de 4.17: se quita y devuelve 60 🍪', v2.galletas);
c2.casa(); ok(v2.galletas === 70, 'la devolución es de una sola vez');
process.exitCode = mal ? 1 : 0;
})();

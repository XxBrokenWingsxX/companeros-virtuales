// Mezcla de progreso PC <-> Android (sin Electron).  node app/pruebas/mezcla-progreso-test.js
const { mezclar } = require('../src/mezcla-progreso');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
const pz = (id, extra = {}) => ({ id, tipo: 'cama', cuarto: 'dormitorio', x: 0, z: 0, rot: 0, esc: 1, ...extra });
const cuartos = () => ({ dormitorio: { abierto: true, papel: 'a' }, sala: { abierto: false, papel: 'a' } });
const vida = (galletas, piezas, extra = {}) => ({ galletas, amistad: { capi: 3 }, juegos: { carrerasGanadas: 1 }, casa: { v: 3, cuartos: cuartos(), estilos: [], piezas, eco: { ultimoDia: '2026-12-01' }, ...extra } });
const base = vida(100, [pz('a'), pz('b')]);

// galletas: cada lado ganó y gastó distinto
let r = mezclar(vida(130, [pz('a'), pz('b')]), vida(70, [pz('a'), pz('b')]), base);
ok('galletas = base + cambios de cada lado (100 +30 -30)', r.vida.galletas === 100, r.vida.galletas);
r = mezclar(vida(150, [pz('a'), pz('b')]), vida(120, [pz('a'), pz('b')]), base);
ok('las ganancias de los dos lados se suman (100 +50 +20)', r.vida.galletas === 170, r.vida.galletas);
ok('primera vez sin base: gana la mayor, no se duplica', mezclar(vida(50, []), vida(80, []), null).vida.galletas === 80);
ok('nunca queda en negativo', mezclar(vida(0, []), vida(0, []), vida(500, [])).vida.galletas === 0);

// muebles
r = mezclar(vida(100, [pz('a'), pz('b'), pz('c')]), vida(100, [pz('a'), pz('b'), pz('d')]), base);
ok('un mueble nuevo en cada lado: se quedan los dos', r.vida.casa.piezas.map((p) => p.id).sort().join() === 'a,b,c,d' && r.resumen.mueblesNuevos === 2);
r = mezclar(vida(100, [pz('a', { x: 3 }), pz('b')]), vida(100, [pz('a'), pz('b', { x: 2 })]), base);
ok('cada lado movió uno distinto: se respetan los dos', r.vida.casa.piezas.find((p) => p.id === 'a').x === 3 && r.vida.casa.piezas.find((p) => p.id === 'b').x === 2);
r = mezclar(vida(100, [pz('a', { x: 3 }), pz('b')]), vida(100, [pz('a', { x: 9 }), pz('b')]), base, { preferir: 'remoto' });
ok('si los dos movieron el mismo, gana quien se prefiere', r.vida.casa.piezas.find((p) => p.id === 'a').x === 9);
r = mezclar(vida(100, [pz('a'), pz('b')]), vida(100, [pz('a')]), base);
ok('si el otro lado lo vendió y este no lo tocó, se va', r.vida.casa.piezas.map((p) => p.id).join() === 'a' && r.resumen.mueblesQuitados === 1);
r = mezclar(vida(100, [pz('a'), pz('b', { x: 5 })]), vida(100, [pz('a')]), base);
ok('si lo vendió el otro pero este lo movió, se conserva', r.vida.casa.piezas.some((p) => p.id === 'b'));

// huerto, cuartos, estilos, amistad
r = mezclar(vida(100, [pz('h', { cultivo: { tipo: 'zanahoria', fin: 2000 } })]), vida(100, [pz('h', { cultivo: { tipo: 'zanahoria', fin: 1000 } })]), vida(100, [pz('h')]));
ok('el cultivo más avanzado gana', r.vida.casa.piezas[0].cultivo.fin === 1000);
const L = vida(100, [], { cuartos: { dormitorio: { abierto: true }, sala: { abierto: true } }, estilos: ['x'] }), R = vida(100, [], { cuartos: { dormitorio: { abierto: true }, sala: { abierto: false }, cocina: { abierto: true } }, estilos: ['y'] });
r = mezclar(L, R, vida(100, []));
ok('los cuartos abiertos se suman', r.vida.casa.cuartos.sala.abierto && r.vida.casa.cuartos.cocina.abierto);
ok('los estilos comprados se unen', r.vida.casa.estilos.join() === 'x,y');
ok('amistad y juegos: el mayor', mezclar({ ...vida(1, []), amistad: { capi: 9 }, juegos: { carrerasGanadas: 2 } }, vida(1, []), null).vida.amistad.capi === 9);

// ventanas: la lista viaja entera, también si el otro lado es una versión anterior (solo conoce `ventana`)
const conV = (c) => vida(100, [], { cuartos: { dormitorio: { abierto: true, ...c } } });
const v1 = { estilo: 'clasica', lado: 'izq', a: -0.6 }, lista = [v1, { estilo: 'arco', lado: 'fondo', a: -3 }];
ok('la lista nueva de ventanas viaja', mezclar(conV({ ventana: v1 }), conV({ ventana: v1, ventanas: lista }), conV({ ventana: v1 })).vida.casa.cuartos.dormitorio.ventanas.length === 2);
const mv = mezclar(conV({ ventana: v1, ventanas: lista }), conV({ ventana: { ...v1, a: 1 } }), conV({ ventana: v1 })).vida.casa.cuartos.dormitorio;
ok('una versión anterior que movió la suya no borra la lista', mv.ventanas.length === 2 && mv.ventana.a === 1, JSON.stringify(mv));

// fondos de ventana: viajan validados, y una versión anterior (que no los conoce) no los borra
const foto = { ...v1, fondo: 'imagen', img: 'data:image/webp;base64,UklGRAAAA' };
const fondoMezclado = (l, r, b) => mezclar(conV({ ventanas: [l] }), conV({ ventanas: [r] }), conV({ ventanas: [b] })).vida.casa.cuartos.dormitorio.ventanas[0];
ok('el dibujo viaja desde el otro lado', fondoMezclado(v1, foto, v1).img === foto.img);
ok('quitar el fondo también viaja', fondoMezclado(foto, { ...v1, fondo: 'ninguno' }, foto).fondo === 'ninguno');
ok('una versión anterior no borra el dibujo', fondoMezclado(foto, v1, foto).img === foto.img);
ok('una imagen rara no entra', !('img' in fondoMezclado(v1, { ...foto, img: 'file:///c:/secreto.png' }, v1)));

// iluminación: el día/noche a mano lo gana quien lo cambió; la lámpara apagada viaja con su pieza
const conLuz = (luz, p = pz('a')) => vida(100, [p], luz ? { luz } : {});
ok('el día/noche a mano viaja desde el otro lado', mezclar(conLuz(), conLuz('noche'), conLuz()).vida.casa.luz === 'noche');
ok('volver a automático también viaja', !('luz' in mezclar(conLuz('noche'), conLuz(), conLuz('noche')).vida.casa));
ok('una luz rara no entra', !('luz' in mezclar(conLuz(), conLuz('disco'), conLuz()).vida.casa));
ok('la lámpara apagada viaja', mezclar(conLuz(), conLuz(null, pz('a', { apagada: true })), conLuz()).vida.casa.piezas[0].apagada === true);

// 4.5: jardín más hondo y muebles nuevos
const parc = (extra = {}) => pz('p', { tipo: 'parcela', cuarto: 'jardin', ...extra }), fresa = { tipo: 'fresa', inicio: 1, fin: 9 };
const movida = mezclar(vida(100, [parc({ z: 4.5 })], { jardinAmplio: true }), vida(100, [parc({ cultivo: fresa })]), vida(100, [parc()])).vida.casa;
ok('4.5: mudar la parcela de un lado no borra lo sembrado en el otro', movida.piezas[0].z === 4.5 && movida.piezas[0].cultivo?.tipo === 'fresa', JSON.stringify(movida.piezas[0]));
ok('4.5: lo cosechado no revive', !mezclar(vida(100, [parc({ cultivo: null })]), vida(100, [parc({ cultivo: fresa, z: 1 })]), vida(100, [parc({ cultivo: fresa })])).vida.casa.piezas[0].cultivo);
ok('4.5: la marca de la mudanza viaja desde el otro lado', mezclar(vida(100, []), vida(100, [], { jardinAmplio: true }), null).vida.casa.jardinAmplio === true);
const { atender, SABE } = require('../src/sincronizar');
const pc = vida(100, [pz('a'), pz('wc', { tipo: 'inodoro' })]), cel = vida(100, [pz('a')]);
const viejo = atender(pc, { t: 'progreso-sync', vida: cel });
ok('4.5: a un cel sin actualizar no le llegan muebles que no conoce (la PC los conserva)', viejo.respuesta.vida.casa.piezas.length === 1 && viejo.vidaNueva.casa.piezas.length === 2);
ok('4.5: y a la siguiente no se dan por vendidos', atender(viejo.vidaNueva, { t: 'progreso-sync', vida: viejo.respuesta.vida }, viejo.base).vidaNueva.casa.piezas.length === 2);
ok('4.5: a un cel actualizado sí le llegan', atender(pc, { t: 'progreso-sync', vida: cel, sabe: SABE }).respuesta.vida.casa.piezas.length === 2);

// 4.6: colores de la cama y muebles de recámara
const lecho = (extra = {}) => pz('c', { tipo: 'cama', ...extra });
const colores = mezclar(vida(100, [lecho({ x: 2 })]), vida(100, [lecho({ sabana: 'rosa' })]), vida(100, [lecho()])).vida.casa.piezas[0];
ok('4.6: mover la cama en un lado no borra el color elegido en el otro', colores.x === 2 && colores.sabana === 'rosa', JSON.stringify(colores));
const rec = vida(100, [pz('a'), pz('g', { tipo: 'camagrande' })]);
const a450 = atender(rec, { t: 'progreso-sync', vida: vida(100, [pz('a')]), sabe: 450 });
ok('4.6: a un cel 4.5 no le llegan los muebles de recámara (la PC los conserva)', a450.respuesta.vida.casa.piezas.length === 1 && a450.vidaNueva.casa.piezas.length === 2);
// 4.7: climatización y terracita
const ter = vida(100, [pz('a'), pz('v', { tipo: 'ventiladorTecho' }), pz('m', { tipo: 'minisplit' }), pz('s', { tipo: 'asador', apagada: true })]);
const a460 = atender(ter, { t: 'progreso-sync', vida: vida(100, [pz('a')]), sabe: 460 });
ok('4.7: a un cel 4.6 no le llegan ventiladores ni asador (la PC los conserva)', a460.respuesta.vida.casa.piezas.length === 1 && a460.vidaNueva.casa.piezas.length === 4);
const a470 = atender(ter, { t: 'progreso-sync', vida: vida(100, [pz('a')]), sabe: SABE }).respuesta.vida.casa.piezas;
ok('4.7: a un cel actualizado sí, con el asador apagado', SABE === 470 && a470.length === 4 && a470.find((p) => p.id === 's').apagada === true);

// no se modifican los originales y es estable
const A = vida(130, [pz('a')]), snapshot = JSON.stringify(A);
mezclar(A, vida(70, [pz('a')]), base);
ok('no modifica lo que recibe', JSON.stringify(A) === snapshot);
const m1 = mezclar(vida(130, [pz('a'), pz('c')]), vida(70, [pz('a'), pz('d')]), base).vida;
ok('mezclar otra vez con el resultado no cambia nada (idempotente)', JSON.stringify(mezclar(m1, m1, m1).vida) === JSON.stringify(m1));
console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN');
process.exit(fallas ? 1 : 0);

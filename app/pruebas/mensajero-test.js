// Compa mensajero (src/mensajero.js) y fechas especiales (src/fechas.js): lógica pura.
const M = require('../src/mensajero'), F = require('../src/fechas');
const datos = require('../mensajero.json'), zonas = require('../zonas.json'), pub = require('../fechas-especiales.json');
const fs = require('fs'), os = require('os'), path = require('path');
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };

ok('datos válidos', M.validar(datos, zonas).length === 0);
ok('destino cae en gestión mientras no exista recuerdos', M.destino(datos, zonas)?.zona === 'gestion');
const conRec = { zonas: { ...zonas.zonas, recuerdos: { cuarto: 'recuerdos', objetos: [{ id: 'buzon', mueble: 'x', x: 1, z: -2 }] } } };
ok('con sala de recuerdos va allá', M.destino(datos, conRec)?.cuarto === 'recuerdos');
const L = [{ id: 'a', tipo: 'mensaje', de: 'Liz', texto: 'hola', t: 2, leido: false }, { id: 'b', tipo: 'cartita', de: '', texto: 'mía', t: 1, leido: false }, { id: 'c', tipo: 'mensaje', de: 'Liz', t: 3, leido: true }, { id: 'd', tipo: 'archivo', de: 'Liz', t: 1, leido: false }];
ok('pendientes: solo de afuera, sin leer, viejas primero', M.pendientes(L, [], datos).map((e) => e.id).join() === 'd,a');
ok('pendientes: no repite las ya entregadas', M.pendientes(L, ['d'], datos).map((e) => e.id).join() === 'a');
const compas = [{ id: 'h1', nombre: 'Capi', activo: true }, { id: 'h2', nombre: 'Tibu', activo: false, enCasa: true }, { id: 'h3', nombre: 'Serpi', activo: false, enCasa: false }];
const q = M.elegirMensajero(compas, 'a');
ok('mensajero: prefiere al que vive en la casita, nunca uno guardado, siempre el mismo', q.id === 'h2' && M.elegirMensajero(compas, 'a').id === q.id && M.elegirMensajero([compas[0], compas[2]], 'a').id === 'h1');
ok('sin compas, nadie', M.elegirMensajero([compas[2]], 'a') === null);
const v = M.viaje(M.pendientes(L, [], datos), q, M.destino(datos, zonas), datos);
ok('viaje: cartas, nombre y pasos en orden', v.n === 2 && v.pasos.map((p) => p.hacer).join() === 'decir,cruzar,caminar,dejar,decir,aviso' && /2 cartas/.test(v.pasos[5].texto));
ok('tope por viaje', M.viaje(Array.from({ length: 9 }, (_, i) => ({ id: 'x' + i })), q, M.destino(datos, zonas), datos).n === datos.maxPorViaje);
let on = true;
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'mens-'));
const m = M.crearMensajero({ carpeta, activo: () => on, datos, zonas });
ok('siguiente lleva las dos', m.siguiente(L, compas)?.cartas.join() === 'd,a');
m.entregadas(['d', 'a']);
ok('tras entregar ya no hay viaje', m.siguiente(L, compas) === null);
on = false; fs.unlinkSync(path.join(carpeta, 'mensajero.json'));
ok('apagado no lleva nada', m.siguiente(L, compas) === null);

// fechas
const cfg = { cumple: { dia: 5, mes: 3, nombre: 'Liz' }, especiales: [{ dia: 14, mes: 6, texto: 'nuestro aniversario', anio: 2020 }] };
const f = (y, mo, d, c = cfg) => F.deHoy(pub, c, new Date(y, mo - 1, d));
ok('cumple propio con fiesta y tarjeta', f(2026, 3, 5).fiesta && f(2026, 3, 5).tarjeta && /Liz/.test(f(2026, 3, 5).texto));
ok('aniversario cuenta años', /6 años/.test(f(2026, 6, 14).texto) && f(2026, 6, 14).tarjeta);
ok('Navidad pública, sin tarjeta', f(2026, 12, 25).disfraz === 'santa' && !f(2026, 12, 25).tarjeta);
ok('año nuevo con fiesta', f(2026, 1, 1).fiesta && f(2026, 12, 31).fiesta);
ok('Reyes, Halloween, Muertos, 14 feb, 15 sep', [[1, 6, 'santa'], [10, 30, 'bruja'], [11, 2, 'flor'], [2, 14, 'corazon'], [9, 16, 'sombrero']].every(([mo, d, dis]) => f(2026, mo, d).disfraz === dis));
ok('día normal: nada', f(2026, 7, 20) === null && f(2026, 1, 7) === null && f(2026, 11, 3) === null);
ok('lo propio gana a lo público', F.deHoy(pub, { especiales: [{ dia: 25, mes: 12, texto: 'x' }] }, new Date(2026, 11, 25)).tipo === 'especial');
ok('fiestas apagadas: sin fiesta ni tarjeta pero con disfraz', (() => { const a = F.conAjustes(f(2026, 3, 5), false); return !a.fiesta && !a.tarjeta && a.disfraz === 'fiesta'; })());
ok('tarjeta con clave estable por día', F.tarjeta(f(2026, 3, 5)).clave === F.tarjeta(f(2026, 3, 5)).clave && F.tarjeta(f(2026, 12, 25)) === null);
process.exit(mal ? 1 : 0);

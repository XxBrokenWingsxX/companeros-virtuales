// node pruebas/pack-b-test.js — 4.11: estaciones del huerto, platillos, logros, amistades y horario por compa (todo sin Electron)
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
const { crearCasa, estacionDe } = require('../src/casa');
const { nivelDe, parejas, conteos } = require('../src/amistades');
const { LOGROS } = require('../src/logros');

(async () => {
  const { desfase, bloqueDe, entre, minutosDe } = await import('../renderer/horario.js');
  let t = new Date('2026-12-25T10:00:00');
  const vida = { galletas: 2000 }, avisos = [], aj = { galletasAuto: false };
  const C = crearCasa({ vida: () => vida, guardar: () => {}, ahora: () => t, avisar: (x) => avisos.push(x), ajuste: () => aj, mascotas: () => [{ id: 'a', nombre: 'Capi' }, { id: 'b', nombre: 'Tibu' }, { id: 'c', nombre: 'Balli' }] });
  C.casa();
  // ---- estaciones ----
  ok('estación según la fecha', estacionDe(new Date('2026-04-10')) === 'primavera' && estacionDe(new Date('2026-07-01')) === 'verano' && estacionDe(new Date('2026-10-20')) === 'otono' && estacionDe(new Date('2026-12-25')) === 'invierno' && estacionDe(new Date('2027-02-01')) === 'invierno');
  C.desbloquear('jardin');
  const parc = C.comprar('parcela', 'jardin').nuevo;
  ok('hay parcela', !!parc);
  ok('en invierno no se siembra tulipán', /primavera/.test(C.sembrar(parc, 'tulipan').error || ''));
  aj.estaciones = false; ok('con casa.estaciones apagado tampoco se siembra la mandarina', !!C.sembrar(parc, 'mandarina').error); delete aj.estaciones;
  ok('la mandarina sí en invierno', C.sembrar(parc, 'mandarina').ok);
  ok('estacion y despensa en la vista', C.vista().estacion === 'invierno' && C.vista().despensa && typeof C.vista().despensa === 'object');
  // ---- cosecha -> despensa + logros ----
  const lista = () => { t = new Date(t.getTime() + 3 * 3600000); };
  lista();
  const r = C.cosechar(parc);
  ok('cosecha y guarda ingrediente', r.ok && C.vista().despensa.mandarina === 1);
  ok('logro de primera cosecha', C.vista().logros.find((g) => g.id === 'primeraCosecha').hecho && avisos.some((a) => /Manitas verdes/.test(a)));
  // ---- platillos ----
  ok('sin horno no cocina', /horno/.test(C.cocinar('ensalada').error));
  C.desbloquear('cocina'); C.comprar('horno', 'cocina');
  ok('faltan ingredientes', /falta/i.test(C.cocinar('ensalada').error));
  ok('hornear no acepta platillos', !!C.hornear('ensalada').error);
  const sembrarYCosechar = (tipo) => { C.sembrar(parc, tipo); lista(); return C.cosechar(parc); };
  sembrarYCosechar('zanahoria'); sembrarYCosechar('zanahoria'); sembrarYCosechar('fresa');
  ok('despensa: 2 zanahorias 1 fresa', C.vista().despensa.zanahoria === 2 && C.vista().despensa.fresa === 1);
  ok('cocina ensalada', C.cocinar('ensalada').ok && C.vista().despensa.zanahoria === 0 && C.vista().eco.horno.platillo);
  ok('no se cobra antes de tiempo', !!C.cobrarHorno().error);
  const antes = vida.galletas; t = new Date(t.getTime() + 11 * 60000);
  const cobro = C.cobrarHorno();
  ok('cobra el platillo y se comparte', cobro.ok && cobro.comparten && vida.galletas >= antes + 24, `${antes} -> ${vida.galletas}`);
  ok('logro primer platillo', C.vista().logros.find((g) => g.id === 'primerPlatillo').hecho);
  aj.recetas = false; ok('apagado: no cocina', !!C.cocinar('sopa').error); delete aj.recetas;
  // ---- logros apagados ----
  C.desbloquear('spa'); C.comprar('tina', 'spa');
  aj.logros = false; const n0 = C.vista().logros.filter((g) => g.hecho).length; C.banar(); ok('con casa.logros apagado no se suman logros', C.vista().logros.filter((g) => g.hecho).length === n0 && !C.vista().logros.find((g) => g.id === 'primerSpa').hecho); delete aj.logros;
  t = new Date(t.getTime() + 60000); C.banar(); ok('prendido: primer spa', C.vista().logros.find((g) => g.id === 'primerSpa').hecho);
  ok('logros únicos y con premio', new Set(LOGROS.map((g) => g.id)).size === LOGROS.length && LOGROS.every((g) => g.premio > 0 && g.meta > 0));
  // ---- amistades ----
  ok('niveles de amistad', nivelDe(0).nivel === 0 && nivelDe(0.12).nivel === 1 && nivelDe(0.4).nivel === 2 && nivelDe(0.9).nivel === 3);
  const am = { 'a|b': 0.5, 'b|c': 0.2, 'a|zzz': 0.9 }, nombres = { a: 'Capi', b: 'Tibu', c: 'Balli' };
  ok('parejas ordenadas y sin compas borrados', parejas(am, nombres).length === 2 && parejas(am, nombres)[0].nombre === 'Mejores amigos');
  ok('conteos', JSON.stringify(conteos(am, nombres)) === '{"amigos":2,"mejores":1,"inseparables":0}');
  vida.amistad = { 'a|b': 0.8 }; C.tick();
  ok('logros de amistad por tick', ['primerAmigo', 'mejoresAmigos', 'inseparables'].every((id) => C.vista().logros.find((g) => g.id === id).hecho));
  ok('la vista trae las amistades', C.vista().amistades[0].nombreA === 'Capi' || C.vista().amistades[0].nombreB === 'Capi');
  // ---- horario por compa ----
  const ids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9'];
  const ds = ids.map((i) => desfase(i, 'normal'));
  ok('desfase estable y en rango', ds.every((d, i) => d === desfase(ids[i], 'normal') && d >= -30 && d <= 30) && new Set(ds).size >= 5, ds.join(','));
  ok('el dormilón se retrasa', desfase('x', 'dormilon') === desfase('x', 'normal') + 40);
  const base = { desayuno: '08:00', siesta: '15:00' };
  ok('bloques del día', bloqueDe(8 * 60 + 10, base) === 'desayuno' && bloqueDe(10 * 60 + 40, base) === 'chamba' && bloqueDe(15 * 60 + 5, base) === 'siesta' && bloqueDe(20 * 60 + 30, base) === 'cena' && bloqueDe(13 * 60, base) === null);
  ok('con desfase se corre', bloqueDe(8 * 60 + 10, base, 30) === null && bloqueDe(8 * 60 + 40, base, 30) === 'desayuno');
  ok('entre cruza la medianoche', entre(23 * 60, minutosDe('22:00'), minutosDe('07:00')) && entre(60, minutosDe('22:00'), minutosDe('07:00')) && !entre(12 * 60, minutosDe('22:00'), minutosDe('07:00')));
  process.exit(fallas ? 1 : 0);
})();

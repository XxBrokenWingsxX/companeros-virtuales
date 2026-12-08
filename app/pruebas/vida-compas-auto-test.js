// 4.8: galletas automáticas (rinden menos que a mano, tope diario, apagable), la mezcla compu-celular sin saltarse el tope,
// y que una versión anterior no se tope con Mailo (ni guardado ni de visita).
const fs = require('fs'), os = require('os'), path = require('path');
const { crearCasa, CAT, TOPE_AUTO } = require('../src/casa');
const { mezclar } = require('../src/mezcla-progreso');
const { Almacen, ajustesIniciales } = require('../src/ajustes');
const { crearVisitas } = require('../src/visitas');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };

let t = new Date('2026-12-08T08:00:00'), aj = {};
const nueva = () => {
  const vida = { galletas: 1000 }, avisos = [];
  const C = crearCasa({ vida: () => vida, guardar: () => {}, ahora: () => t, avisar: (x, pet, que) => { if (que === 'auto') avisos.push(x); }, ajuste: () => aj });
  C.desbloquear('jardin'); C.desbloquear('cocina');
  return { C, vida, avisos };
};
const pasar = (min) => { t = new Date(t.getTime() + min * 60000); };

const a = nueva(), parcela = a.C.comprar('parcela', 'jardin').nuevo;
a.C.sembrar(parcela, 'calabaza'); a.C.nuevoDia();
let antes = a.vida.galletas;
pasar(CAT.cultivos.calabaza.minutos + 30); a.C.tick();
ok('recién lista no la tocan (te dan chance de cosechar a mano)', !!a.C.casa().piezas.find((p) => p.id === parcela).cultivo && a.vida.galletas === antes);
pasar(31); a.C.tick();
ok('pasada una hora cosechan y te dan la mitad', !a.C.casa().piezas.find((p) => p.id === parcela).cultivo && a.vida.galletas - antes === CAT.cultivos.calabaza.premio / 2, a.vida.galletas - antes);
ok('avisan y queda anotado para la animación', a.avisos.length === 1 && a.C.vista().eco.auto.ultimo.que === 'cosechar');

// horno: a lo largo de todo el día no pasan el tope
a.C.comprar('horno', 'cocina'); antes = a.vida.galletas;
const yaTraian = a.C.vista().eco.auto.n;
for (let i = 0; i < 40; i++) { pasar(11); a.C.tick(); }
const auto = a.C.vista().eco.auto;
ok('tope diario: nunca pasan de ' + TOPE_AUTO, auto.n <= TOPE_AUTO && auto.n >= TOPE_AUTO - 4, auto.n);
ok('con horno rinde la mitad y paga ingredientes', a.vida.galletas - antes <= TOPE_AUTO - yaTraian, a.vida.galletas - antes);
ok('con el tope lleno ya no usan el horno', a.C.casa().eco.horno === null);
a.C.sembrar(parcela, 'zanahoria'); pasar(100); a.C.tick();
ok('la cosecha solo completa lo que falta del tope', a.C.vista().eco.auto.n === TOPE_AUTO, a.C.vista().eco.auto.n);
a.C.sembrar(parcela, 'zanahoria'); pasar(100); a.C.tick();
ok('con el tope lleno te dejan la cosecha', !!a.C.casa().piezas.find((p) => p.id === parcela).cultivo);
antes = a.vida.galletas;
ok('a mano sigue pagando completo', a.C.cosechar(parcela).ganado === CAT.cultivos.zanahoria.premio);
pasar(24 * 60); a.C.tick();
ok('al día siguiente vuelven a trabajar', a.C.casa().eco.horno?.auto === true && a.C.vista().eco.auto.n === 0);
a.C.nuevoDia(); antes = a.vida.galletas;
ok('tu receta les quita el horno y devuelve sus ingredientes', a.C.hornear('tarta').ok && !a.C.casa().eco.horno.auto && a.vida.galletas === antes + CAT.recetas.galletas.costo - CAT.recetas.tarta.costo);
pasar(60); a.C.tick();
ok('no sacan lo que horneaste tú', a.C.casa().eco.horno?.receta === 'tarta');

aj = { galletasAuto: false };
const off = nueva(), q = off.C.comprar('parcela', 'jardin').nuevo; off.C.comprar('horno', 'cocina'); off.C.sembrar(q, 'fresa');
antes = off.vida.galletas; pasar(500); off.C.tick();
ok('apagado no cosechan ni hornean', !!off.C.casa().piezas.find((p) => p.id === q).cultivo && !off.C.casa().eco.horno && off.vida.galletas === antes);
aj = {};

// mezcla compu-celular
const v = (galletas, n, dia = '2026-12-08') => ({ galletas, casa: { cuartos: {}, piezas: [], eco: { ultimoDia: 'x', ...(n === undefined ? {} : { auto: { dia, n } }) } } });
let m = mezclar(v(124, 24), v(120, 20), v(100, 0)).vida;
ok('sumando los dos lados no se salta el tope', m.galletas === 100 + TOPE_AUTO && m.casa.eco.auto.n === TOPE_AUTO, m.galletas);
m = mezclar(v(110, 10), v(105, 5), v(100, 0)).vida;
ok('bajo el tope se suma todo', m.galletas === 115 && m.casa.eco.auto.n === 15);
const m2 = mezclar(m, m, m).vida;
ok('sincronizar otra vez no cambia nada', m2.galletas === 115 && m2.casa.eco.auto.n === 15);
m = mezclar(v(124, 24), v(100), v(100, 0)).vida;
ok('un celular sin actualizar no borra la cuenta', m.galletas === 124 && m.casa.eco.auto.n === 24);
m = mezclar(v(124, 24), v(120, 20), null).vida;
ok('primera vez: la mayor, sin sumar', m.galletas === 124 && m.casa.eco.auto.n === 24);
m = mezclar(v(120, 20, '2026-12-09'), v(124, 24), v(100, 0)).vida;
ok('días distintos: cada uno con su tope', m.galletas === 144 && m.casa.eco.auto.dia === '2026-12-09' && m.casa.eco.auto.n === 20);

// guardado: una versión anterior no ve a Mailo en `mascotas`, y no se pierde
const archivo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cv-')), 'ajustes.json');
const alm = new Almacen(archivo, ajustesIniciales);
Object.assign(alm.datos.mascotas.find((x) => x.kind === 'mailo'), { activo: true, nombre: 'Mailito' });
alm.guardar(true);
const crudo = JSON.parse(fs.readFileSync(archivo, 'utf8'));
ok('en el archivo Mailo va aparte', !crudo.mascotas.some((x) => x.kind === 'mailo') && crudo.compasNuevos[0].nombre === 'Mailito');
const otra = new Almacen(archivo, ajustesIniciales).datos;
ok('al leerlo vuelve a la lista', otra.mascotas.filter((x) => x.kind === 'mailo').length === 1 && !otra.compasNuevos);

// visitas: a una compu sin actualizar no le llega Mailo
const visita = (sabe) => {
  let llego = null;
  const red = { mandar: (_id, x) => { llego = x; return true; }, emparejados: () => [{ id: 'otra' }], conectados: () => ['otra'] };
  const vis = crearVisitas({ red, snapshot: () => ({ mascotas: [{ id: 'm1', kind: 'mailo' }, { id: 'm2', kind: 'capi' }] }) });
  vis.recibir({ de: { id: 'otra', nombre: 'Otra' }, m: { t: 'casa-pide', sabe } });
  return llego.casa.mascotas.map((x) => x.kind).join();
};
ok('una 4.7 no recibe a Mailo', visita(undefined) === 'capi', visita(undefined));
ok('una 4.8 sí', visita(480) === 'mailo,capi');

console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien'); process.exit(fallas ? 1 : 0);

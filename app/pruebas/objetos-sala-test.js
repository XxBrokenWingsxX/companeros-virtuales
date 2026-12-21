// 4.30.0: cajita de adopción, corcho y baúl (src/objetos-sala.js).
const O = require('../src/objetos-sala'), zonas = require('../zonas.json'), cat = require('../cuarto/catalogo.json');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
const A = () => ({ mascotas: [{ id: 'a', nombre: 'Capi', activo: true }, { id: 'b', nombre: 'Tibu', activo: false }], notas: [], juguetes: { pelota: true, camita: false, comedero: true, pos: {} } });
const crear = (kind) => ({ id: 'n' + kind, kind, nombre: kind });
let a = A();
ok(O.hacer(a, 'estado').compas.length === 1 && O.hacer(a, 'estado').juguetes.pelota, 'estado: solo compas activos y juguetes');
ok(O.hacer(a, 'adoptar', { kind: 'flan' }, crear).ok && a.mascotas.at(-1).kind === 'flan' && a.mascotas.at(-1).activo, 'adoptar suma un compa activo');
ok(O.hacer(a, 'adoptar', { kind: 'dragon' }, crear).error, 'especie desconocida: error');
ok(O.hacer(a, 'nota', { texto: '  ', color: '#fff3a8' }).error, 'nota vacía: error');
let r = O.hacer(a, 'nota', { texto: 'Comprar leche', color: 'x', mascotaId: 'b' });
ok(r.ok && r.nota.color === O.D.colores[0] && r.nota.mascotaId === null, 'color raro y compa dormido: se corrigen', JSON.stringify(r));
for (let i = 0; i < 20; i++) O.hacer(a, 'nota', { texto: 'n' + i }, i);
ok(a.notas.length === O.D.maxNotas, 'el corcho tiene tope', a.notas.length);
ok(O.hacer(a, 'quitarNota', { id: a.notas[0].id }).ok && !O.hacer(a, 'quitarNota', { id: 'zzz' }).ok, 'quitar nota');
ok(O.hacer(a, 'juguete', { cual: 'camita', valor: true }).ok && a.juguetes.camita === true && a.juguetes.pos, 'juguete prendido sin perder posiciones');
ok(O.hacer(a, 'juguete', { cual: 'bomba', valor: true }).error && O.hacer(a, 'volar').error, 'cosas raras: error');
// el mundo trae los 4 objetos y sus muebles son fijos
const objs = Object.fromEntries(zonas.zonas.salaCompas.objetos.map((o) => [o.id, o]));
ok(['fiesta', 'adoptar', 'notas', 'juguetes'].every((x) => Object.values(objs).some((o) => o.accion === x)), 'sala: cada acción tiene su objeto');
ok(['cajaAdopcion', 'corchoNotas', 'baulJuguetes'].every((k) => cat.piezas[k]?.fijo && cat.piezas[k].precio === 0), 'muebles fijos y gratis');
console.log(mal ? 'HAY FALLAS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);

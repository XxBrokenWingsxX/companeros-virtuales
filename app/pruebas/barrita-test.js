// 4.30.0: la barrita de la casita (src/barrita.mjs + cuarto/barrita.json).
(async () => {
const B = await import('../src/barrita.mjs'), datos = require('../cuarto/barrita.json');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
let l = B.items(datos, { escondidos: false, noMolestar: false, galletas: 12, buzonNuevos: 0 });
ok(l.map((i) => i.id).join() === 'esconder,noMolestar,foto,galletas', 'sin mensajes no sale la insignia', l.map((i) => i.id).join());
ok(l[0].valor === true && l[0].accion === 'esconder', 'esconder manda true');
l = B.items(datos, { escondidos: true, noMolestar: true, galletas: 3, buzonNuevos: 2 });
ok(l[0].valor === false && l[0].titulo === 'Mostrar a todos' && l[0].activo, 'escondidos: ofrece mostrar');
ok(l[1].activo && l.find((i) => i.id === 'galletas').texto === '🍪 3' && l.find((i) => i.id === 'buzon').abre === 'red', 'dnd activo, galletas y buzón');
ok(B.visible({ mundo: 'unico' }) && !B.visible({ mundo: 'clasico' }) && !B.visible({ mundo: 'unico', barrita: false }) && !B.visible({ mundo: 'unico', visita: {} }), 'solo mundo único, prendida y sin visita');
console.log(mal ? 'HAY FALLAS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})();

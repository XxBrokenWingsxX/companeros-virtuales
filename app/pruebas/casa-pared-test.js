// 4.10: cuadros, puerta y ventanas no se enciman (ajuste casa.sinEncimar).
const { crearCasa } = require('../src/casa');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
let aj = {};
const vida = { galletas: 5000 };
const C = crearCasa({ vida: () => vida, guardar: () => {}, ahora: () => new Date('2026-06-10T10:00:00'), avisar: () => {}, ajuste: () => aj });
const k = () => C.casa().cuartos.dormitorio;
C.moverVentana('dormitorio', { lado: 'fondo', a: 0 });
const w = k().ventanas[0], mitad = 1.0;
ok('la ventana quedó en el fondo en x=0', w.lado === 'fondo' && w.a === 0, JSON.stringify(w));
// puerta: no se deja caer sobre la ventana
const antes = JSON.stringify(k().puerta);
let r = C.moverPuerta('dormitorio', { lado: 'fondo', x: 0 });
ok('la puerta no se encima con la ventana', !!r.error && /ventana/.test(r.error) && JSON.stringify(k().puerta) === antes, r.error);
r = C.moverPuerta('dormitorio', { lado: 'fondo', x: 4 }); ok('la puerta sí va a un lugar libre', r.ok && k().puerta.x === 4, JSON.stringify(r));
// cuadros: nuevos van a un hueco libre; moverlos encima de la ventana o la puerta se rechaza
const cuadros = Object.entries(C.catalogo.piezas).filter(([, d]) => d.pared).map(([id]) => id);
ok('hay piezas de pared en el catálogo', cuadros.length > 0, cuadros.join());
const q = C.comprar('cuadro', 'dormitorio'); const p = C.casa().piezas.find((x) => x.id === q.nuevo);
const d = C.catalogo.piezas.cuadro, ancho = d.ancho;
const choca = (x) => (x + ancho / 2 > w.a - 1.2 && x - ancho / 2 < w.a + 1.2) || (x + ancho / 2 > k().puerta.x - 0.75 && x - ancho / 2 < k().puerta.x + 0.75);
ok('el cuadro nuevo no cae sobre la ventana ni la puerta', p.lado === 'fondo' && !(Math.abs(p.x - 0) < ancho / 2 + 0.2), `x=${p.x}`);
const xAntes = p.x;
r = C.mover(p.id, { lado: 'fondo', x: 0 });
ok('mover el cuadro sobre la ventana se rechaza y no cambia nada', !!r.error && p.x === xAntes, r.error);
r = C.mover(p.id, { lado: 'fondo', x: -2.5 }); ok('mover a un lugar libre sí', r.ok && p.x === -2.5, JSON.stringify(r) + p.x);
// apagado: vuelve a ser libre
aj = { sinEncimar: false };
r = C.mover(p.id, { lado: 'fondo', x: 0 }); ok('con el ajuste apagado se puede encimar', r.ok && p.x === 0, JSON.stringify(r));
r = C.moverPuerta('dormitorio', { lado: 'fondo', x: 0 }); ok('y la puerta también', r.ok);
console.log(fallas ? `FALLARON ${fallas}` : 'TODO OK'); process.exit(fallas ? 1 : 0);

// 4.29.0: el menú lateral solo edita en el mundo único (src/edicion.mjs + cuarto/edicion.json).
(async () => {
const E = await import('../src/edicion.mjs'), datos = require('../cuarto/edicion.json');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
let m = E.menu(datos, { mundo: 'unico', comprarHablando: true });
ok(m.modo === 'edicion' && !m.pestanas.includes('tienda') && m.pestanas.includes('baul') && m.pestanas.includes('estilo'), 'mundo único: sin pestaña Tienda', m.pestanas.join());
ok(m.actual === 'baul' && m.irTienda, 'arranca en el baúl y ofrece ir a la Tienda');
ok(E.menu(datos, { mundo: 'unico', comprarHablando: true }, 'tienda').actual === 'baul', 'si estaba en Tienda cae al baúl');
ok(E.menu(datos, { mundo: 'unico', comprarHablando: true }, 'estilo').actual === 'estilo', 'respeta la pestaña abierta');
m = E.menu(datos, { mundo: 'clasico', comprarHablando: true });
ok(m.modo === 'clasico' && m.pestanas[0] === 'tienda' && m.actual === 'tienda' && !m.irTienda, 'mundo clásico: todo como siempre');
ok(E.menu(datos, { mundo: 'unico', comprarHablando: false }).pestanas.includes('tienda'), 'comprarHablando apagado: la lista de siempre');
ok(E.menu(datos, {}).modo === 'clasico', 'sin datos = clásico (la PC de la esposa no cambia)');
console.log(mal ? 'HAY FALLAS' : 'TODO BIEN'); process.exit(mal ? 1 : 0);
})();

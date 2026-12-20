(async () => {
const { direccion } = await import('../src/plano.mjs');
const C = require('../cuarto/catalogo.json').cuartos;
let mal = 0;
const igual = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) { mal++; console.log('✘', m, JSON.stringify(a), '≠', JSON.stringify(b)); } else console.log('✔', m); };
igual(direccion(C, 'cocina', 'sala'), { dx: 1, dy: 0 }, 'cocina → sala: a la derecha');
igual(direccion(C, 'sala', 'cocina'), { dx: -1, dy: 0 }, 'sala → cocina: a la izquierda');
igual(direccion(C, 'cocina', 'dormitorio'), { dx: 0, dy: -1 }, 'cocina → dormitorio: arriba');
igual(direccion(C, 'dormitorio', 'jardin'), { dx: 1, dy: 0 }, 'dormitorio → jardín: a la derecha (manda el eje más lejano)');
igual(direccion(C, 'sala', 'sala'), { dx: 0, dy: 0 }, 'mismo cuarto: quieto');
igual(direccion({}, 'a', 'b'), { dx: 0, dy: 0 }, 'sin plano: quieto');
for (const id of Object.keys(C)) if (!C[id].plano) { mal++; console.log('✘ falta plano en', id); }
process.exitCode = mal ? 1 : 0;
})();

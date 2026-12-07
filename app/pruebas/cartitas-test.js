const { elegir } = require('../src/cartitas');
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
const cs = [{ texto: 'a', fecha: '' }, { texto: 'b', fecha: '' }, { texto: 'especial', fecha: '12-25' }];
const e = {};
ok('una por día en orden', elegir(cs, e, new Date(2026, 11, 7)) === 'a' && elegir(cs, e, new Date(2026, 11, 7)) === null && elegir(cs, e, new Date(2026, 11, 8)) === 'b' && elegir(cs, e, new Date(2026, 11, 9)) === 'a');
ok('la de fecha gana ese día', elegir(cs, {}, new Date(2026, 11, 25)) === 'especial');
ok('sin cartas no hace nada', elegir([], {}) === null);
process.exit(mal ? 1 : 0);

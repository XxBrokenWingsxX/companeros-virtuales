// 4.10: cumpleaños de los compas y álbum del año (lógica pura, sin Electron).
const fs = require('fs'), os = require('os'), path = require('path');
const { crearAnual } = require('../src/anual');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anual-')), f = path.join(dir, 'anual.json');
let t = new Date('2025-03-14T10:00:00');
const A = crearAnual(f, () => t);
const compas = [{ id: 'a1', nombre: 'Capi' }, { id: 'a2', nombre: 'Tibu' }];
A.registrar(compas);
ok('anota la llegada de cada compa', A.datos().cumples.a1 === '2025-03-14' && A.datos().cumples.a2 === '2025-03-14');
t = new Date('2025-03-20T10:00:00'); A.registrar([...compas, { id: 'a3', nombre: 'Balli' }]);
ok('no pisa la fecha de los que ya tenían; el nuevo lleva la suya', A.datos().cumples.a1 === '2025-03-14' && A.datos().cumples.a3 === '2025-03-20');
t = new Date('2025-03-14T09:00:00'); ok('el mismo día de llegada no es cumpleaños', A.cumpleaneros(compas).length === 0);
t = new Date('2026-03-14T09:00:00');
const c = A.cumpleaneros([...compas, { id: 'a3', nombre: 'Balli' }]);
ok('al año cumplen Capi y Tibu (1 año), Balli no', c.length === 2 && c.every((x) => x.anios === 1), JSON.stringify(c));
ok('se felicita una vez al día', !A.yaFelicitado() && (A.felicitado(), A.yaFelicitado()));
t = new Date('2026-03-15T09:00:00'); ok('al día siguiente se puede de nuevo', !A.yaFelicitado() && A.cumpleaneros(compas).length === 0);
ok('cambiar la fecha a mano', A.ponerFecha('a2', '2024-12-18') && !A.ponerFecha('a2', 'ayer') && !A.ponerFecha('zz', '2024-01-01'));
// álbum
t = new Date('2026-12-10T10:00:00'); A.encendida(); A.encendida(); A.galletas('minijuegos', 30); A.galletas('regalo diario', 12); A.jugado(90); A.minijuego(); A.racha(5);
t = new Date('2026-12-11T10:00:00'); A.encendida(); A.galletas('minijuegos', 20); A.minijuego(); A.racha(3);
t = new Date('2026-11-01T10:00:00'); A.encendida(); A.galletas('huerto', 100);
t = new Date('2025-12-31T10:00:00'); A.galletas('huerto', 999);
const al = A.album(2026, compas);
ok('suma galletas del año (no del anterior)', al.galletas === 162, al.galletas);
ok('cuenta días encendida', al.diasEncendida === 3, al.diasEncendida);
ok('minutos jugados, minijuegos y mejor racha', al.minutosJugados === 90 && al.minijuegos === 2 && al.racha === 5);
ok('top de fuentes', al.top[0].nombre === 'huerto' && al.top[1].nombre === 'minijuegos' && al.top.length === 3, JSON.stringify(al.top));
ok('mejor mes', al.mejorMes.mes === 'noviembre' && al.mejorMes.galletas === 100, JSON.stringify(al.mejorMes));
ok('año vacío sin datos', !A.album(2020).hayDatos);
// persistencia y poda
A.guardar(); const B = crearAnual(f, () => t);
ok('se guarda y se lee', B.album(2026).galletas === 162 && B.datos().cumples.a1 === '2025-03-14');
t = new Date('2027-06-01T10:00:00'); B.poda();
ok('poda lo muy viejo (>14 meses)', !B.datos().dias['2025-12-31'] && !!B.datos().dias['2026-12-10']);
fs.writeFileSync(f, '{roto'); ok('archivo roto no tumba', crearAnual(f, () => t).album(2026).galletas === 0);
fs.rmSync(dir, { recursive: true, force: true });
console.log(fallas ? `FALLARON ${fallas}` : 'TODO OK'); process.exit(fallas ? 1 : 0);

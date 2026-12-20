const { recuerdosDelDia, fechaDeFoto, hace, MAX } = require('../src/recuerdos');
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
const hoy = new Date(2026, 11, 20, 10);
const foto = (d) => ({ nombre: `foto-${d.toISOString().replace(/[:.]/g, '-')}.png`, url: 'file:///x' });

ok('lee la fecha del nombre de la foto', +fechaDeFoto(foto(new Date(2025, 11, 20, 9)).nombre) === +new Date(2025, 11, 20, 9));
ok('nombre raro = sin fecha', fechaDeFoto('captura.png') === null);
ok('hace un año', hace(new Date(2025, 11, 20), hoy).texto === 'hace un año');
ok('hace 2 años', hace(new Date(2024, 11, 20), hoy).texto === 'hace 2 años');
ok('hace un mes', hace(new Date(2026, 10, 20), hoy).texto === 'hace un mes');
ok('hace 3 meses', hace(new Date(2026, 8, 20), hoy).texto === 'hace 3 meses');
ok('hace una semana', hace(new Date(2026, 11, 13), hoy).texto === 'hace una semana');
ok('hoy no es recuerdo', hace(new Date(2026, 11, 20, 8), hoy) === null);
ok('un día cualquiera no', hace(new Date(2026, 11, 2), hoy) === null);

const r = recuerdosDelDia({
  fotos: [foto(new Date(2025, 11, 20, 18)), foto(new Date(2026, 11, 5))],
  diario: [{ id: 'a', cuando: +new Date(2026, 10, 20, 21), texto: 'Fuimos por tamales', autorNombre: 'Liz' }],
  buzon: [{ id: 'b', t: +new Date(2026, 11, 13, 9), de: 'David', texto: 'te quiero', tipo: 'mensaje' }, { id: 'c', t: +new Date(2026, 11, 13), de: 'x', texto: 'f.zip', tipo: 'archivo' }],
  dias: { '2025-12-20': { g: 40, m: 2, j: 0 }, '2026-12-19': { g: 9 } },
}, hoy);
ok('junta foto, día, diario y carta', r.map((x) => x.tipo).join() === 'foto,dia,diario,carta');
ok('lo más viejo primero', r[0].hace === 'hace un año' && r[r.length - 1].hace === 'hace una semana');
ok('cada recuerdo dice qué objeto abre', r.every((x) => ['album', 'diario', 'buzon'].includes(x.abre)));
ok('archivos del buzón no son recuerdos', !r.some((x) => x.ref === 'c'));
ok('el día trae el resumen', r[1].texto === '40 galletas, 2 minijuegos');
ok('sin datos = lista vacía', recuerdosDelDia({}, hoy).length === 0 && recuerdosDelDia(undefined, hoy).length === 0);
const muchas = Array.from({ length: 20 }, (_, i) => foto(new Date(2025 - i, 11, 20)));
ok('con tope', recuerdosDelDia({ fotos: muchas }, hoy).length === MAX);
process.exit(mal ? 1 : 0);

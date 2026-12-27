// 4.38.0 S4: acciones de zona sacadas de main.js (src/zona-album.js, src/zona-descargas.js), probadas sin Electron.
const A = require('../src/zona-album'), D = require('../src/zona-descargas'), path = require('path');
let mal = 0; const ok = (c, m) => { if (!c) mal++; console.log(c ? '✔' : '✘', m); };
const ajus = { gaming: { juegos: ['Dota'], activo: true }, mascotas: [{ id: 'a', nombre: 'Capi' }], fechas: { albumAnual: false } };
const ab = A.crear({ A: () => ajus, fs: {}, path, shell: {}, carpetaAlbum: () => '/x', listaAlbum: () => [1], guardarPNG() {}, anual: {} });
ok(ab.lista().fotos.length === 1 && ab.anual().apagado === true, 'álbum: lista y año apagado');
ok(ab.stickers([]).error, 'álbum: sin compas no hay stickers');
const ps = []; const g = D.gaming({ A: () => ajus, gaming: () => null, estadisticas: { semana: () => [] }, path, guardar() {}, avisarAjustes() {}, ponerAjuste: (r, v) => ps.push([r, v]), elegirExe: async () => '/x/Lol.exe' });
(async () => {
  const r = await g.elegir(); ok(r.aviso.includes('Lol') && ajus.gaming.juegos.includes('Lol'), 'gaming: elegir agrega el juego');
  g.quitarJuego('Dota'); ok(ps[0][0] === 'gaming.juegos' && !ps[0][1].includes('Dota'), 'gaming: quitar juego');
  const d = D.descargas({ ordenar: {}, guardian: {}, carpeta: () => '/d', deshacerOrden: () => ({}), shell: {}, avisar() {} });
  ok((await d.guardianLimpiar('no')).enviados === 0 && d.ordenar('no').movidos === 0, 'descargas: entradas inválidas no hacen nada');
  const R = require('../src/zona-recordatorios').crear({ A: () => ({ recordatorios: { citas: [] }, pomodoro: {}, fechas: { especiales: [] }, avisos: { calendario: {} } }), pantallaCompu: {}, ponerAjuste() {}, pomodoro: () => null, empezarPomodoro() {}, pararPomodoro() {}, catalogo: [], calendario: { estado: () => 'ok' } });
  ok(R.abrir().pomodoroAhora === null && R.calendario().estado === 'ok' && (await R.calendarioProbar('x')).error, 'recordatorios: abre, calendario y dirección mala');
  const B = require('../src/zona-buzon'), cartas = [1, 2]; let avis = 0;
  ok(B.buzon({ buzon: { lista: () => cartas, marcarLeidos() {} }, avisarBuzon: () => avis++ }).leer(['a']).cartas.length === 2 && avis === 1, 'buzón: leer avisa');
  ok(B.novedades({ novedades: { entradas: (x, v) => [x, v] }, datos: () => 'd', version: () => '9' }).lista()[1] === '9', 'novedades: pasa la versión');
  const T = require('../src/zona-telefono').crear({ A: () => ({ mascotas: [], red: {} }), red: () => null, ipsLocales: () => [], cartasPropias: () => [], enviar() {}, nombreDe: () => 'x', ponerAjuste() {}, OPCIONES_RED: ['red.activo'], elegirArchivos: async () => [] });
  ok(T.mensaje('p', 1, 'hola').error && T.opcion('mala', 1).error && T.lista().equipos.length === 0, 'teléfono: sin red avisa y rechaza opciones raras');
  process.exit(mal ? 1 : 0);
})();

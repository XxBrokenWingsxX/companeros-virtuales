// Pantalla de la compu dentro de la casita: lógica pura (src/pantalla.js) y catálogo de ajustes al día con el panel.
const P = require('../src/pantalla'), M = require('../ajustes-mundo.json'), fs = require('fs'), path = require('path');
let mal = 0; const ok = (n, c, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', n, x); };
const html = fs.readFileSync(path.join(__dirname, '../panel/panel.html'), 'utf8');
const { leer, leerRecordatorios, leerCompu } = require('../src/leer-ajustes-panel');
ok('ajustes-mundo.json está al día con panel.html (cv ajustes-mundo)', JSON.stringify([...leer(html), ...leerCompu(html)]) === JSON.stringify(M.grupos) && JSON.stringify(leerRecordatorios(html)) === JSON.stringify(M.recordatorios));
ok('todo ajuste del catálogo existe en el panel', P.controles().every((c) => html.includes(`data-ruta="${c.ruta}"`)));
const A = { general: { sonidos: true, volumen: 40 }, habitat: {} };
const lista = P.ajustes(A);
ok('ajustes: trae el valor de ahora', P.controles({ grupos: lista }).find((c) => c.ruta === 'general.volumen')?.valor === 40);
ok('validar: bool', P.validar('general.sonidos', 0).valor === false);
ok('validar: rango se acota', P.validar('general.volumen', 900).valor === 100 && P.validar('general.volumen', -5).valor === 0);
ok('validar: rechaza rutas fuera de la lista', !P.validar('red.activo', true).ok && !P.validar('__proto__.x', 1).ok);
ok('validar: opción inválida', !P.validar('interfaz.tema', 'hacker').ok && P.validar('interfaz.tema', 'otono').ok);
ok('validar: número en lista', P.validar('habitat.descansoCada', '45').valor === 45);
ok('limpiezas: solo memoria, papelera y temporales', P.LIMPIEZAS.join() === 'memoria,papelera,temporales');
ok('frase: memoria con y sin cambio', /120 MB/.test(P.frase('memoria', { ok: true, liberado: 120e6 })) && /casi no/.test(P.frase('memoria', { ok: true, liberado: 1e6 })));
ok('frase: ocupado y error', /espera/.test(P.frase('memoria', { ok: false, ocupado: true })) && /No pude/.test(P.frase('papelera', { ok: false })));
ok('resumen: no truena con datos vacíos', P.resumen({}).dias === 0 && P.resumen({ memoria: { pct: 50 }, discos: [{ nombre: 'C:', libre: 5, total: 10 }] }).discos[0].libre === 50);
const rnd = (() => { let x = 7; return () => ((x = (x * 16807) % 2147483647) / 2147483647); })();
for (const ic of P.PANT.iconos.filter((i) => i.limpia)) {
  const g = P.guion(ic.anim, rnd);
  ok(`animación de ${ic.limpia}: tiene partículas, dentro del tiempo y con emojis del guion`, g.length >= 5 && g.every((p) => p.t + p.dur <= ic.anim.ms + 200 && ic.anim.props.includes(p.emoji)), g.length);
}
ok('guion: sin animación no hay partículas', P.guion(null).length === 0);
ok('la papelera lleva su bote y su escoba cada limpieza', P.PANT.iconos.find((i) => i.limpia === 'papelera').anim.destino === '🗑️' && P.PANT.iconos.every((i) => !i.limpia || i.anim.herramienta));
ok('cita: valida fecha, hora y texto', P.cita({ fecha: '2026-12-25', hora: '09:30', texto: ' Dentista ' }).cita.texto === 'Dentista' && P.cita({ fecha: '25/12', hora: '9', texto: 'x' }).error && P.cita({ fecha: '2026-12-25', hora: '25:00', texto: 'x' }).error && P.cita({ fecha: '2026-12-25', hora: '09:30', texto: '  ' }).error);
ok('fechas: no existen el 31 de febrero ni el mes 13', P.fechaEspecial({ dia: 31, mes: 2, texto: 'x' }).error && P.fechaEspecial({ dia: 1, mes: 13, texto: 'x' }).error && P.fechaEspecial({ dia: 29, mes: 2, texto: 'Bisiesto' }).ok);
ok('cumple: vacío lo quita y un día raro se rechaza', P.cumple({ dia: 0, mes: 0, nombre: '' }).cumple.dia === 0 && P.cumple({ dia: 31, mes: 4 }).error);
ok('recordatorios: agua, estirar, pomodoro y fechas están en el catálogo', ['recordatorios.agua.cada', 'recordatorios.estirar.activo', 'pomodoro.trabajo', 'fechas.fiestas'].every((r) => P.validar(r, r.endsWith('cada') ? 60 : r.startsWith('pomodoro') ? 25 : true).ok));
process.exitCode = mal ? 1 : 0;

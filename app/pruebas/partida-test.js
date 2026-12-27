// Guardar y restaurar la partida, copias automáticas (src/partida.js, sin Electron).   node app/pruebas/partida-test.js
const fs = require('fs'), path = require('path'), os = require('os');
const P = require('../src/partida');
let fallas = 0, n = 0; const ok = (nom, c, x = '') => { n++; if (!c) { fallas++; console.log('FALLA', nom, x); } };
const nueva = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cv-partida-'));
const j = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
const poner = (d, f, o) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), JSON.stringify(o)); };
const hora = (s) => () => new Date(s);
function sembrar(d, galletas = 100, nombre = 'Capi') {
  poner(d, 'ajustes.json', { mascotas: [{ id: 'a', kind: 'capi', nombre }], red: { activo: true, nombreEquipo: 'PC-DE-AQUI', emparejados: [{ id: 'cel', nombre: 'Cel' }] }, general: { volumen: 40 } });
  poner(d, 'vida.json', { galletas, casa: { v: 3, piezas: [] } });
  poner(d, 'diario/diario.json', { entradas: [{ id: 1, texto: 'hola' }] });
  poner(d, 'identidad.json', { privada: 'NO SALE' });
}

// --- exportar / guardar / leer ---
let a = nueva(); sembrar(a);
let p = P.exportar(a, { version: '4.38.0', ahora: hora('2026-12-27T10:00:00Z') });
ok('exporta lo de la partida', ['ajustes.json', 'vida.json', 'diario/diario.json'].every((x) => p.archivos[x]));
ok('no lleva la identidad ni las claves de red', !p.archivos['identidad.json'] && !JSON.stringify(p).includes('NO SALE'));
ok('no lleva con quién está emparejada ni el nombre del equipo', !p.archivos['ajustes.json'].red.emparejados && !p.archivos['ajustes.json'].red.nombreEquipo && p.archivos['ajustes.json'].red.activo === true);
ok('valida', P.validar(p).ok);
ok('nombre sugerido', P.nombreSugerido(hora('2026-12-27T10:00:00Z')) === 'partida-companeros-2026-12-27.json');
const arch = path.join(nueva(), 'mi-partida.json');
ok('guarda el archivo', P.guardarArchivo(a, arch, { version: '4.38.0' }).ok && fs.existsSync(arch));
ok('lo lee y valida', P.leerArchivo(arch).ok);
ok('carpeta vacía: avisa', !P.guardarArchivo(nueva(), path.join(nueva(), 'x.json')).ok);

// --- cosas que NO deben pasar ---
const mal = (nom, f) => { const q = JSON.parse(JSON.stringify(p)); f(q); ok(nom, !P.validar(q).ok, P.validar(q).error); };
mal('rechaza otro formato', (q) => { q.formato = 'otra-cosa'; });
mal('rechaza versión de formato más nueva', (q) => { q.version = 99; });
mal('rechaza un archivo editado (huella)', (q) => { q.archivos['vida.json'].galletas = 999999; });
mal('rechaza rutas raras (../)', (q) => { q.archivos['../../evil.json'] = {}; q.sha256 = P.exportar(a).sha256; });
mal('rechaza archivos desconocidos', (q) => { q.archivos['identidad.json'] = { x: 1 }; });
mal('rechaza sin compañeros', (q) => { delete q.archivos['ajustes.json'].mascotas; });
ok('rechaza null / texto', !P.validar(null).ok && !P.validar('hola').ok && !P.validar([]).ok);
const basura = path.join(nueva(), 'b.json'); fs.writeFileSync(basura, '{no es json');
ok('rechaza un archivo que no es JSON', !P.leerArchivo(basura).ok && !P.leerArchivo(path.join(nueva(), 'no-existe.json')).ok);

// --- restaurar (pendiente → se aplica al arrancar) ---
const b = nueva(); sembrar(b, 5, 'Otro Capi'); poner(b, 'ajustes.json.bak', { viejo: true });
const r = P.programarRestauracion(b, p);
ok('programa la restauración', r.ok && fs.existsSync(path.join(b, 'restaurar-pendiente', 'vida.json')));
ok('todavía no pisa nada (se aplica al arrancar)', j(b, 'vida.json').galletas === 5);
const ap = P.aplicarPendiente(b, { version: '4.38.0', ahora: hora('2026-12-27T11:00:00Z') });
ok('aplica al arrancar', ap.aplicado && j(b, 'vida.json').galletas === 100 && j(b, 'ajustes.json').mascotas[0].nombre === 'Capi');
ok('conserva las compus emparejadas y el nombre de ESTE equipo', j(b, 'ajustes.json').red.nombreEquipo === 'PC-DE-AQUI' && j(b, 'ajustes.json').red.emparejados[0].id === 'cel');
ok('guarda copia de lo de antes de pisarlo', ap.respaldo && j(path.join(b, 'respaldos', ap.respaldo), 'vida.json').galletas === 5);
ok('limpia lo pendiente y el .bak viejo', !fs.existsSync(path.join(b, 'restaurar-pendiente')) && !fs.existsSync(path.join(b, 'ajustes.json.bak')));
ok('no toca la identidad', j(b, 'identidad.json').privada === 'NO SALE');
ok('sin pendiente no hace nada', !P.aplicarPendiente(b).aplicado);
// restaurar una partida que NO trae diario no borra el diario de aquí
const c = nueva(); sembrar(c); const chica = P.exportar(c); delete chica.archivos['diario/diario.json']; chica.sha256 = require('crypto').createHash('sha256').update(JSON.stringify(chica.archivos)).digest('hex');
P.programarRestauracion(c, chica); P.aplicarPendiente(c);
ok('lo que la partida no trae se queda como está', j(c, 'diario/diario.json').entradas.length === 1);

// --- copias automáticas ---
const d = nueva(); sembrar(d, 10);
let r1 = P.respaldarSiCambioVersion(d, '4.37.0', { ahora: hora('2026-12-20T10:00:00Z') });
ok('primera vez con datos de antes: hace copia', r1.ok && r1.cambio, JSON.stringify(r1));
ok('misma versión otra vez: no copia', !P.respaldarSiCambioVersion(d, '4.37.0').ok);
poner(d, 'vida.json', { galletas: 20 });
const r2 = P.respaldarSiCambioVersion(d, '4.38.0', { ahora: hora('2026-12-27T10:00:00Z') });
ok('al cambiar de versión copia lo de la versión vieja', r2.ok && r2.previa === '4.37.0' && j(path.join(d, 'respaldos', r2.nombre), 'vida.json').galletas === 20);
const e = nueva(); ok('instalación nueva (sin datos): no copia', !P.respaldarSiCambioVersion(e, '4.38.0').ok && fs.readFileSync(path.join(e, 'version-previa.txt'), 'utf8') === '4.38.0');
let lista = P.listarRespaldos(d);
ok('lista las copias, la más nueva primero', lista.length === 2 && lista[0].nombre === r2.nombre && lista[0].app === '4.37.0' && lista[0].archivos.includes('vida.json'), JSON.stringify(lista[0]));
// tope de copias
const f = nueva(); sembrar(f);
for (let i = 0; i < 9; i++) P.respaldar(f, { motivo: 'prueba', ahora: hora(`2026-12-${10 + i}T10:00:00Z`) });
lista = P.listarRespaldos(f);
ok(`solo guarda las últimas ${P.MAX_RESPALDOS}`, lista.length === P.MAX_RESPALDOS && lista[0].nombre.startsWith('20261218'), lista.length);
ok('dos copias en el mismo segundo no se pisan', (() => { const g = nueva(); sembrar(g); const x = P.respaldar(g, { ahora: hora('2026-12-27T10:00:00Z') }), y = P.respaldar(g, { ahora: hora('2026-12-27T10:00:00Z') }); return x.nombre !== y.nombre; })());
// restaurar desde una copia automática
poner(d, 'vida.json', { galletas: 1 });
ok('restaura desde una copia automática', P.restaurarRespaldo(d, r2.nombre).ok && P.aplicarPendiente(d).aplicado && j(d, 'vida.json').galletas === 20);
ok('nombres de copia con rutas se rechazan', !P.restaurarRespaldo(d, '../../etc').ok && !P.restaurarRespaldo(d, '20260101-000000-no-existe').ok);
console.log(fallas ? `HAY FALLAS ${fallas}/${n}` : `TODO BIEN ${n}/${n}`);
process.exit(fallas ? 1 : 0);

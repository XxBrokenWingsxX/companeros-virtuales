// Cuarto de la compu (4.22.0): lógica pura de diagnóstico y reparto de compas.
const cc = require('../src/cuarto-compu');
let mal = 0; const ok = (n, c) => { console.log((c ? '✔ ' : '✘ ') + n); if (!c) mal++; };
const bien = { memoria: { pct: 50 }, discos: [{ nombre: 'C:', libre: 400e9, total: 500e9 }], pila: null, gpu: { temp: 60 }, tempZona: 55, encendida: 3600 };
ok('todo bien = sin problemas ni foquito', (() => { const d = cc.diagnosticar(bien); const a = cc.aviso(d.problemas); return d.problemas.length === 0 && !a.foquito && a.n === 0; })());
// memoria: solo tras 3 vueltas seguidas altas
const alta = { ...bien, memoria: { pct: 94 } };
let prev = {};
for (let i = 0; i < 2; i++) prev = cc.diagnosticar(alta, prev);
ok('memoria alta 2 vueltas: todavía no avisa', prev.problemas.length === 0 && prev.memAlta === 2);
prev = cc.diagnosticar(alta, prev);
ok('memoria alta 3 vueltas: avisa con el %', prev.problemas[0]?.id === 'memoria' && prev.problemas[0].texto.includes('94'));
ok('una vuelta normal reinicia la cuenta', cc.diagnosticar(bien, prev).memAlta === 0);
ok('pila baja sin cargar avisa', cc.diagnosticar({ ...bien, pila: { nivel: 0.18, cargando: false } }).problemas[0]?.texto.includes('18'));
ok('pila baja cargando NO avisa', cc.diagnosticar({ ...bien, pila: { nivel: 0.1, cargando: true } }).problemas.length === 0);
ok('compu de escritorio (sin pila) NO avisa', cc.diagnosticar({ ...bien, pila: null }).problemas.length === 0);
ok('disco casi lleno avisa con GB', cc.diagnosticar({ ...bien, discos: [{ nombre: 'D:', libre: 20e9, total: 500e9 }] }).problemas[0]?.texto.includes('20.0'));
ok('calor de GPU y CPU', (() => { const p = cc.diagnosticar({ ...bien, gpu: { temp: 88 }, tempZona: 93 }).problemas.map((x) => x.id); return p.join() === 'gpu,cpu'; })());
ok('días sin reiniciar', cc.diagnosticar({ ...bien, encendida: 9 * 86400 }).problemas[0]?.texto.includes('9 días'));
ok('lectura vacía o rara no truena', cc.diagnosticar({}).problemas.length === 0 && cc.diagnosticar({ memoria: { pct: 'x' }, gpu: { temp: null } }).problemas.length === 0);
// varios a la vez, en orden, y reparto
const todos = cc.diagnosticar({ ...alta, pila: { nivel: 0.1, cargando: false }, gpu: { temp: 90 }, discos: [{ nombre: 'C:', libre: 1e9, total: 500e9 }] }, { memAlta: 5 }).problemas;
ok('orden: memoria, pila, disco, gpu', todos.map((p) => p.id).join() === 'memoria,pila,disco,gpu');
const rep = cc.repartir(todos, ['capi', 'tibu', 'serpi', 'balli']);
ok('un compa por lugar (memoria y disco comparten la compu)', rep.length === 3 && rep[0].compa === 'capi' && rep[0].tarea === 'entrar-pantalla' && rep[1].lugar === 'cargador' && rep[2].lugar === 'termometro');
ok('sin compas no reparte', cc.repartir(todos, []).length === 0);
ok('aviso con varios', cc.aviso(todos).texto === '4 cosas por revisar en la compu' && cc.aviso(todos).foquito);
ok('aviso con uno usa su texto', cc.aviso(todos.slice(0, 1)).texto === todos[0].texto);
ok('solo memoria y disco tienen acción', cc.accionDe('memoria') === 'memoria' && cc.accionDe('disco') === 'temporales' && cc.accionDe('pila') === null && cc.accionDe('nada') === null);
ok('acciones que piden permiso preguntan', todos.filter((p) => p.accion).every((p) => p.pregunta === true));
ok('frase de listo con MB', cc.frase('listo', { liberado: 300e6 }).includes('300') && cc.frase('listo', { liberado: 1e6 }) === cc.CFG.frases.sinCambio);
ok('acciones declaradas', Object.keys(cc.ACCIONES).join() === 'revisar,arreglar');
const zs = require('../zonas.json').zonas[cc.ZONA];
ok('cada lugar de problema existe como objeto de la zona', Object.values(cc.CFG.problemas).every((p) => zs.objetos.some((o) => o.id === p.lugar)) && Object.keys(cc.CFG.tareas).every((l) => zs.objetos.some((o) => o.id === l)));
console.log(mal ? `✘ ${mal} fallaron` : '✔ cuarto-compu ok');
process.exit(mal ? 1 : 0);

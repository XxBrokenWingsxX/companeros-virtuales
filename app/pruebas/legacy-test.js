// 4.38.0: puente Legacy → casita (src/legacy.js + legacy.json) y la auditoría `cv auditoria-legacy`.
const L = require('../src/legacy'), datos = require('../legacy.json'), zonas = require('../zonas.json'), { spawnSync } = require('child_process'), path = require('path');
let mal = 0;
const ok = (c, m, x = '') => { if (!c) mal++; console.log(c ? '✔' : '✘', m, c ? '' : x); };
ok(L.destino(datos, 'red', true)?.pantalla === 'buzon', 'red → buzón dentro de la casita');
ok(L.destino(datos, 'mascotas', true)?.cuarto === 'salaCompas', 'mascotas → Sala de compañeros');
ok(L.destino(datos, 'novedades', true)?.pantalla === 'novedades', 'novedades → pantalla de novedades');
ok(L.destino(datos, 'cuarto', true)?.cuarto === 'dormitorio', 'cuarto → la casita');
ok(L.destino(datos, 'red', false) === null && L.destino(datos, undefined, true) === null && L.destino(datos, 'nada', true) === null, 'modo clásico, sin pestaña o pestaña desconocida: nada (panel.html de respaldo)');
ok(!L.clasicoVisible({ mundo: 'unico' }) && !L.clasicoVisible({ mundo: 'unico', clasicoVisible: false }) && !L.clasicoVisible(undefined), '5.0.0: el modo clásico va oculto por defecto');
ok(L.clasicoVisible({ mundo: 'unico', clasicoVisible: true }) && L.clasicoVisible({ mundo: 'clasico' }), 'el respaldo escondido (o quien ya vive en clásico) lo ve');
{ const P = require('../src/pantalla'), hay = (A) => P.ajustes(A).some((g) => g.cajas.some((c) => c.controles.some((x) => x.ruta === 'interfaz.mundo')));
  ok(!hay({ interfaz: { mundo: 'unico' } }) && hay({ interfaz: { mundo: 'unico', clasicoVisible: true } }), 'el selector «Cómo se ve la app» sale solo con el respaldo'); }
const cuartos = new Set(Object.values(zonas.zonas).map((z) => z.cuarto).concat(Object.keys(require('../cuarto/catalogo.json').cuartos)));
ok(Object.values(datos.cuartoDePestana).every((c) => cuartos.has(c)), 'cada cuarto de legacy.json existe');
const cv = path.join(__dirname, '..', '..', 'herramientas', 'cv.js');
if (!require('fs').existsSync(cv)) console.log('· sin herramientas/ en esta copia: la auditoría se corre con cv auditoria-legacy --revisar');
else { const r = spawnSync(process.execPath, [cv, 'auditoria-legacy', '--revisar'], { encoding: 'utf8' });
ok(r.status === 0, 'cv auditoria-legacy --revisar: ningún objeto abre panel.html por error', (r.stdout + r.stderr).slice(-400)); }
process.exit(mal ? 1 : 0);

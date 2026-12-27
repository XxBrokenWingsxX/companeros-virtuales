// Actualización de datos: lo que guardó CADA versión vieja (3.x a mano, 4.x desde el git con `cv datos-viejos`)
// se abre con el código de hoy sin perder nada.   node app/pruebas/migracion-datos-test.js
const fs = require('fs'), path = require('path'), os = require('os');
const { Almacen, ajustesIniciales, vidaInicial } = require('../src/ajustes');
const { datosAlDia } = require('../src/datos-al-dia');
const { crearCasa } = require('../src/casa');
const PARTIDA = require('../src/partida');
let fallas = 0, n = 0; const ok = (nom, c, x = '') => { n++; if (!c) { fallas++; console.log('FALLA', nom, x); } };

// todas las llaves (hasta 2 niveles) que trae una instalación nueva deben existir después de actualizar
const llaves = (o, p = '', nivel = 0) => Object.entries(o || {}).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) && nivel < 1 ? llaves(v, p + k + '.', nivel + 1) : [p + k]);
const hoy = llaves(ajustesIniciales()).filter((k) => !k.startsWith('mascotas') && k !== 'primeraVez');

const raiz = path.join(__dirname, 'datos-viejos');
const versiones = fs.readdirSync(raiz).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
ok('hay datos viejos de 3.x y de 4.x', versiones.some((v) => v.startsWith('3.')) && versiones.filter((v) => v.startsWith('4.')).length >= 20, versiones.join());

for (const v of versiones) {
  const dir = path.join(raiz, v), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-mig-'));
  fs.copyFileSync(path.join(dir, 'ajustes.json'), path.join(tmp, 'ajustes.json')); fs.copyFileSync(path.join(dir, 'vida.json'), path.join(tmp, 'vida.json'));
  const esp = { galletas: 777, piezaId: 'compra-de-la-persona', nombre: 'Capi de David', tibuNombre: 'Tibu querido', ...(fs.existsSync(path.join(dir, 'esperado.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'esperado.json'), 'utf8')) : {}) };
  try {
    // exactamente lo que hace main.js al arrancar: copia por si acaso → leer → poner al día → abrir la casita
    PARTIDA.respaldarSiCambioVersion(tmp, '9.9.9');
    const aj = new Almacen(path.join(tmp, 'ajustes.json'), ajustesIniciales), vi = new Almacen(path.join(tmp, 'vida.json'), vidaInicial);
    ok(`${v}: no lo toma por instalación nueva`, !aj.nuevo && !vi.nuevo);
    datosAlDia(aj.datos);
    const casa = crearCasa({ vida: () => vi.datos, guardar() {} }); casa.casa();
    const A = aj.datos, V = vi.datos;
    ok(`${v}: conserva compas y nombres`, A.mascotas.find((m) => m.nombre === esp.nombre) && (!esp.tibuNombre || A.mascotas.find((m) => m.nombre === esp.tibuNombre)), A.mascotas.map((m) => m.nombre).join());
    ok(`${v}: Serpi y Mailo aparecen`, ['serpi', 'mailo'].every((k) => A.mascotas.some((m) => m.kind === k)));
    // 3.x: la casa regala 60 + 450 galletas al mudarse (regalos de la 3.0 y la 3.15), por eso esperado.json de 3.x dice 1287
    ok(`${v}: conserva galletas`, V.galletas === esp.galletas, V.galletas);
    ok(`${v}: conserva el mueble de la persona`, V.casa.piezas.some((p) => p.id === esp.piezaId), V.casa.piezas.map((p) => p.id).slice(0, 5).join());
    ok(`${v}: casa en formato actual`, V.casa.v === 3 && V.casa.cuartos.dormitorio && V.casa.eco);
    const faltan = hoy.filter((k) => k.split('.').reduce((o, p) => (o == null ? o : o[p]), A) === undefined);
    ok(`${v}: trae todos los ajustes de hoy`, !faltan.length, faltan.slice(0, 6).join());
    ok(`${v}: pasa al mundo único`, A.interfaz.mundo === 'unico' && A.interfaz.mundoMigrado === true);
    ok(`${v}: lo que ya había elegido se respeta`, A.general.volumen === 33, A.general.volumen);
    // guardar y volver a abrir da lo mismo (nada se rompe al reescribir)
    aj.guardar(true); vi.guardar(true);
    const aj2 = new Almacen(path.join(tmp, 'ajustes.json'), ajustesIniciales);
    ok(`${v}: guarda y reabre igual`, JSON.stringify(aj2.datos.mascotas) === JSON.stringify(A.mascotas) && !aj2.nuevo);
    if (v === '3.0.0') ok('3.0.0: lo de batería/CPU/estirarse pasa a Viven en tu PC', A.habitat.bateriaRed === false && A.habitat.cuerpo === false && A.habitat.descansos === false);
    if (v === '3.0.0') ok('3.0.0: el mueble guardado en el baúl sigue guardado', V.casa.piezas.find((p) => p.id === 'mueble-guardado')?.cuarto === null);
    if (v === '3.10.0') ok('3.10.0: juegos y red se quedan', A.gaming.juegos.length === 1 && A.red.emparejados.length === 1);
    // y una copia de partida de ese guardado también se puede exportar y volver a validar
    const p = PARTIDA.exportar(tmp, { version: v }); ok(`${v}: se puede exportar como partida`, PARTIDA.validar(p).ok, PARTIDA.validar(p).error);
  } catch (e) { ok(`${v}: abre sin errores`, false, e.stack.split('\n').slice(0, 3).join(' | ')); }
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(fallas ? `HAY FALLAS ${fallas}/${n}` : `TODO BIEN ${n}/${n}`);
process.exit(fallas ? 1 : 0);

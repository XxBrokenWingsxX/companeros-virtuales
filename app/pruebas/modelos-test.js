// node pruebas/modelos-test.js — modelos .glb propios: importar, validar, editar, quitar (sin Electron)
const fs = require('fs'), os = require('os'), path = require('path');
const { Modelos } = require('../src/modelos');
let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
const glb = () => { const b = Buffer.alloc(64, 1); b.write('glTF'); return b; };
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'modelos-')), datos = path.join(base, 'datos'), origen = path.join(base, 'origen');
fs.mkdirSync(origen);
fs.writeFileSync(path.join(origen, 'Mi Compa.glb'), glb());
fs.writeFileSync(path.join(origen, 'Mi Compa.json'), JSON.stringify({ nombre: 'Pepe<b>', giro: 90, cabezaFrac: 0.4, alto: 999, frases: ['hola'], colores: { body: '#112233', belly: 'rojo' } }));
fs.writeFileSync(path.join(origen, 'malo.glb'), Buffer.from('esto no es un glb nada'));
fs.writeFileSync(path.join(origen, 'texto.txt'), 'x');
const m = new Modelos(datos);
const r = m.importar([path.join(origen, 'Mi Compa.glb'), path.join(origen, 'malo.glb'), path.join(origen, 'texto.txt')]);
ok(r.nuevos.length === 1 && r.errores.length === 2, 'importa el bueno y rechaza lo que no es .glb', JSON.stringify(r.errores));
const n = r.nuevos[0];
ok(n.nombre === 'Pepeb' && n.giro === 90 && n.cabezaFrac === 0.4, 'lee el json de al lado y limpia el nombre', JSON.stringify(n));
ok(n.alto === 170, 'una altura absurda vuelve al valor normal');
ok(n.colores.body === '#112233' && n.colores.belly === '#F1D8BD', 'colores inválidos usan el valor por defecto');
ok(fs.existsSync(path.join(datos, 'modelos', n.id + '.glb')), 'el archivo se copia a la carpeta de datos');
ok(m.bytes(n.id).toString('latin1', 0, 4) === 'glTF', 'bytes() devuelve el archivo');
let cayo = false; try { m.bytes('../../etc/passwd'); } catch { cayo = true; } ok(cayo, 'no se puede salir de la carpeta con un id raro');
ok(new Modelos(datos).lista.length === 1, 'se acuerda de los modelos al reabrir');
ok(m.editar(n.id, { giro: 180, nombre: 'Lupe' }).giro === 180 && m.lista[0].nombre === 'Lupe', 'editar cambia giro y nombre');
ok(m.editar(n.id, { giro: 45 }).giro === 180, 'un giro raro se ignora');
ok(m.quitar(n.id) && !fs.existsSync(path.join(datos, 'modelos', n.id + '.glb')) && m.lista.length === 0, 'quitar borra el archivo y el registro');
// sprites 2D (.png)
const png = (w, h) => { const b = Buffer.alloc(40, 0); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
fs.writeFileSync(path.join(origen, 'sprite.png'), png(300, 600));
fs.writeFileSync(path.join(origen, 'sprite.json'), JSON.stringify({ nombre: 'Peque', alto: 200 }));
fs.writeFileSync(path.join(origen, 'falso.png'), Buffer.from('no soy png de verdad, nada que ver'));
const r2 = m.importar([path.join(origen, 'sprite.png'), path.join(origen, 'falso.png')]);
ok(r2.nuevos.length === 1 && r2.errores.length === 1, 'importa un .png y rechaza uno falso', JSON.stringify(r2.errores));
const sp = r2.nuevos[0];
ok(sp.tipo === 'sprite' && Math.abs(sp.aspecto - 0.5) < 1e-6 && sp.nombre === 'Peque' && sp.alto === 200, 'el sprite guarda su tipo y proporción', JSON.stringify(sp));
ok(fs.existsSync(path.join(datos, 'modelos', sp.id + '.png')) && m.bytes(sp.id).readUInt32BE(0) === 0x89504e47, 'se copia como .png y se lee de vuelta');
ok(new Modelos(datos).lista.find((x) => x.id === sp.id)?.tipo === 'sprite', 'el tipo sobrevive al reabrir');
ok(m.quitar(sp.id) && !fs.existsSync(path.join(datos, 'modelos', sp.id + '.png')), 'quitar borra el .png');
// .zip: se abre solo, ignora rutas raras y archivos que no son modelos, y empareja el .json
const { execFileSync } = require('child_process');
const zdir = path.join(origen, 'z'); fs.mkdirSync(path.join(zdir, 'carpeta'), { recursive: true });
fs.writeFileSync(path.join(zdir, 'carpeta', 'ana.png'), png(100, 200)); fs.writeFileSync(path.join(zdir, 'carpeta', 'ana.json'), JSON.stringify({ nombre: 'Ana', alto: 150 }));
fs.writeFileSync(path.join(zdir, 'virus.exe'), 'x'); fs.writeFileSync(path.join(zdir, 'falso.png'), 'no es png de verdad, nada que ver aqui');
const zip = path.join(origen, 'paquete.zip');
try { execFileSync('zip', ['-qr', zip, '.'], { cwd: zdir }); } catch { console.log('(sin zip en este sistema, se omite la prueba del .zip)'); }
if (fs.existsSync(zip)) {
  const r3 = m.importar([zip]);
  ok(r3.nuevos.length === 1 && r3.nuevos[0].nombre === 'Ana' && r3.nuevos[0].alto === 150 && r3.errores.length === 1, 'un .zip trae sus modelos con su .json y rechaza el falso', JSON.stringify(r3));
  fs.writeFileSync(path.join(origen, 'vacio.txt'), 'x'); const zv = path.join(origen, 'vacio.zip'); execFileSync('zip', ['-q', zv, 'vacio.txt'], { cwd: origen });
  ok(m.importar([zv]).errores.length === 1, 'un .zip sin modelos avisa');
  fs.writeFileSync(path.join(origen, 'roto.zip'), 'esto no es un zip'); ok(m.importar([path.join(origen, 'roto.zip')]).errores.length === 1, 'un .zip roto avisa sin tronar');
}
// nada de esto debe viajar al repo ni al instalador: el código solo escribe en la carpeta de datos
const src = fs.readFileSync(path.join(__dirname, '../src/modelos.js'), 'utf8');
ok(!/https?:\/\//.test(src), 'el módulo no habla con internet');
console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN');
process.exit(fallas ? 1 : 0);

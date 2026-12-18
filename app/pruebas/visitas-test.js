// Visitas a la casita: dos Red reales en localhost + el módulo src/visitas.js (sin Electron).
// Uso: node pruebas/visitas-test.js   (con ws instalado, p. ej. NODE_PATH=<copia>/node_modules)
const { Red } = require('../src/red.js');
const { crearVisitas, sanear } = require('../src/visitas.js');
const fs = require('fs'), os = require('os'), path = require('path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'visitas-'));
let fallas = 0;
const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

function hacer(n, puerto) {
  const aj = { red: { nombreEquipo: n, portapapeles: true, emparejados: [] } };
  const r = new Red({ carpeta: path.join(tmp, n), ajustes: () => aj, guardar: () => {}, descargas: path.join(tmp, n, 'desc'), puerto });
  r.on('emparejar', () => setTimeout(() => r.confirmarEmparejar(true), 100));
  r.iniciar();
  return r;
}
const cat = require('../cuarto/catalogo.json');
const tipos = Object.keys(cat.piezas);

(async () => {
  // 4.5: muebles nuevos y el fondo del jardín viajan en las visitas
  const n45 = ['inodoro', 'lavabo', 'champu', 'jabon', 'cepillos', 'garrafon'];
  const v45 = sanear({ cuartos: {}, piezas: n45.map((tipo, i) => ({ id: 'n' + i, tipo, cuarto: 'jardin', x: 0, y: 0, z: 6.4, rot: 0, esc: 1 })) });
  ok('4.5: los muebles nuevos pasan y conservan su fondo', v45.piezas.length === 6 && v45.piezas.every((p) => p.z === 6.4));
  // 4.6: muebles de recámara, colores de la cama y ropa de los compas
  const v46 = sanear({ cuartos: {}, piezas: [{ id: 'c1', tipo: 'camagrande', cuarto: 'dormitorio', sabana: 'rosa', almohada: 'javascript:1' }, { id: 'c2', tipo: 'perchero', cuarto: 'dormitorio' }, { id: 'c3', tipo: 'cajonera', cuarto: 'dormitorio' }],
    mascotas: [{ id: 'm1', kind: 'capi', nombre: 'a', accesorio: 'sombreroJardinero', cuerpo: 'bata', pies: 'pantuflas', premio: 'corona' }, { id: 'm2', kind: 'tibu', nombre: 'b', accesorio: 'constructor', cuerpo: 'pantuflas', pies: 7, premio: '__proto__' }] });
  ok('4.6: pasan los muebles nuevos y solo colores y ropa conocidos', v46.piezas.length === 3 && v46.piezas[0].sabana === 'rosa' && !('almohada' in v46.piezas[0]) && v46.mascotas[0].accesorio === 'sombreroJardinero' && v46.mascotas[0].cuerpo === 'bata' && v46.mascotas[0].pies === 'pantuflas' && v46.mascotas[0].premio === 'corona' && ['accesorio', 'cuerpo', 'pies', 'premio'].every((k) => !(k in v46.mascotas[1])), JSON.stringify(v46.mascotas));
  // ---------- saneado puro ----------
  const sucia = {
    nombre: 'N'.repeat(500) + '<b>', noche: 'si', extra: 'x', __proto__: { malo: 1 },
    cuartos: { dormitorio: { abierto: true, papel: 'inexistente', piso: 'gris', otro: 1 }, fantasma: { abierto: true, papel: 'crema', piso: 'madera' }, sala: { abierto: 1, papel: 'lila', piso: 'madera' } },
    piezas: [
      { id: 'a1', tipo: tipos[0], cuarto: 'dormitorio', x: 999, y: -4, z: NaN, rot: Infinity, esc: 50, sobre: 'nada', hack: '<script>' },
      { id: 'a2', tipo: 'no-existe', cuarto: 'dormitorio', x: 0, y: 0, z: 0, rot: 0, esc: 1 },
      { id: 'a3', tipo: tipos[1], cuarto: 'cuarto-falso', x: 0, y: 0, z: 0, rot: 0, esc: 1 },
      { id: 'a4', tipo: tipos[1], cuarto: null, x: 0, y: 0, z: 0, rot: 0, esc: 1 },
      { id: 'a5', tipo: 'parcela', cuarto: 'jardin', x: '3', y: 1, z: 2, rot: 0, esc: 1, sobre: 'a1', cultivo: { tipo: 'fresa', etapa: 2, extra: 1 } },
      { id: 'a6', tipo: 'parcela', cuarto: 'jardin', x: 1, y: 0, z: 1, rot: 0, esc: 1, cultivo: { tipo: 'bitcoin', etapa: 1 } },
      { id: 'a7', tipo: 'parcela', cuarto: 'jardin', x: 1, y: 0, z: 1, rot: 0, esc: 1, cultivo: { tipo: 'fresa', etapa: 7 } },
      { id: '../../x', tipo: tipos[0], cuarto: 'sala', x: 0, y: 0, z: 0, rot: 0, esc: 1 },
    ],
    mascotas: [{ id: 'm1', kind: 'capi', nombre: 'Q'.repeat(300) }, { id: 'm2', kind: 'Capi!!', nombre: 'x' }, ...Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, kind: 'zana', nombre: 'z' }))],
  };
  const s = sanear(sucia);
  ok('nombre recortado a 40 y sin <>', s.nombre.length <= 40 && !/[<>]/.test(s.nombre));
  ok('noche solo booleano estricto', s.noche === false);
  ok('cuartos: solo ids del catálogo', Object.keys(s.cuartos).sort().join() === 'dormitorio,sala', Object.keys(s.cuartos).join());
  ok('papel inválido cae al del catálogo', s.cuartos.dormitorio.papel === cat.cuartos.dormitorio.papel && s.cuartos.dormitorio.piso === 'gris');
  ok('abierto solo true estricto', s.cuartos.sala.abierto === false);
  ok('no hay campos desconocidos en cuartos', Object.keys(s.cuartos.dormitorio).sort().join() === 'abierto,papel,piso,puerta,ventana');
  ok('la ventana de la visita se sanea', JSON.stringify(s.cuartos.dormitorio.ventana) === JSON.stringify({ estilo: 'clasica', lado: 'izq', a: -0.6 }), JSON.stringify(s.cuartos.dormitorio.ventana));
  ok('la puerta de la visita se sanea (lado y límites)', s.cuartos.dormitorio.puerta.lado === 'fondo' && Math.abs(s.cuartos.dormitorio.puerta.x) <= 4.15 && sanear({ cuartos: { dormitorio: { abierto: true, puerta: { lado: 'izq', z: 99 } } }, piezas: [{ id: 'abc1', tipo: 'cuadro', cuarto: 'dormitorio', lado: 'izq', z: 1 }] }, cat).cuartos.dormitorio.puerta.z === 2.65);
  const fv = sanear({ cuartos: { dormitorio: { ventanas: [{ fondo: 'colina' }, { fondo: 'imagen', img: 'data:image/webp;base64,UklGRAAAA' }, { fondo: 'https://x.com', img: 'x' }] } } }, cat).cuartos.dormitorio.ventanas;
  ok('de los fondos solo viajan las escenas conocidas', fv[0].fondo === 'colina' && !JSON.stringify(fv.slice(1)).includes('fondo') && !JSON.stringify(fv).includes('img'), JSON.stringify(fv));
  const sv = sanear({ cuartos: { dormitorio: { ventanas: [{ estilo: 'arco', lado: 'fondo', a: 99, w: 50, cortina: 'menta', hack: 1 }, null, ...Array(20).fill({ cortina: 'zzz' })] } } }, cat).cuartos.dormitorio.ventanas;
  ok('la lista de ventanas de la visita se sanea', sv.length === 6 && JSON.stringify(sv[0]) === JSON.stringify({ estilo: 'arco', lado: 'fondo', a: 4.15, w: 1.4, cortina: 'menta' }) && sv[1].estilo === 'clasica' && !('cortina' in sv[2]), JSON.stringify(sv.slice(0, 3)));
  const a1 = s.piezas.find((p) => p.id === 'a1');
  ok('números acotados', a1 && a1.x === 6 && a1.y === 0 && a1.z === 0 && a1.rot === 0 && a1.esc === 1.4, JSON.stringify(a1));
  ok('sobre inexistente se descarta', a1.sobre === null && !('hack' in a1));
  ok('tipo inexistente, cuarto falso, cuarto null e id raro se descartan', s.piezas.map((p) => p.id).sort().join() === 'a1,a5,a6,a7', s.piezas.map((p) => p.id).join());
  const a5 = s.piezas.find((p) => p.id === 'a5');
  ok('cultivo válido se queda, x en texto -> 0, sobre válido', a5.cultivo.tipo === 'fresa' && a5.cultivo.etapa === 2 && !('extra' in a5.cultivo) && a5.x === 0 && a5.sobre === 'a1');
  ok('cultivo inválido se descarta', !s.piezas.find((p) => p.id === 'a6').cultivo && !s.piezas.find((p) => p.id === 'a7').cultivo);
  ok('mascotas: máx 12, kind válido, nombre ≤ 40', s.mascotas.length === 12 && s.mascotas[0].nombre.length === 40 && !s.mascotas.some((m) => m.id === 'm2'));
  ok('sin contaminar prototipos', ({}).malo === undefined && s.malo === undefined);
  const muchas = { nombre: 'x', cuartos: {}, piezas: Array.from({ length: 500 }, (_, i) => ({ id: 'p' + i, tipo: tipos[0], cuarto: 'sala', x: 1, y: 0, z: 1, rot: 0, esc: 1 })), mascotas: [] };
  ok('500 piezas -> 150', sanear(muchas).piezas.length === 150);
  ok('150 piezas pesan poco para la red (< 60 KB)', JSON.stringify(sanear(muchas)).length < 60000, JSON.stringify(sanear(muchas)).length + ' bytes');
  const v47 = sanear({ cuartos: {}, piezas: ['ventiladorTecho', 'ventiladorPie', 'ventiladorPared', 'minisplit', 'asador', 'mesaterraza', 'deck'].map((tipo, i) => ({ id: 'k' + i, tipo, cuarto: 'jardin', apagada: tipo === 'asador' })) }, cat);
  ok('4.7: la climatización y la terracita viajan en las visitas (con lo apagado)', v47.piezas.length === 7 && v47.piezas.find((p) => p.tipo === 'asador').apagada === true);
  const sl = sanear({ luz: 'noche', piezas: [{ id: 'abc1', tipo: 'aplique', cuarto: 'dormitorio', apagada: true }, { id: 'abc2', tipo: 'foco', cuarto: 'dormitorio', apagada: 'si' }] }, cat);
  ok('la iluminación de la visita viaja saneada', sl.luz === 'noche' && sl.piezas[0].apagada === true && !('apagada' in sl.piezas[1]) && !('luz' in sanear({ luz: '<b>' }, cat)));
  ok('basura total -> null', sanear(null) === null && sanear('x') === null && sanear([]) === null);

  // ---------- con red de verdad ----------
  const A = hacer('Compu-A', 47931), B = hacer('Compu-B', 47932), C = hacer('Compu-C', 47933);
  let casaB = { nombre: 'Casa de B', noche: true, cuartos: { dormitorio: { abierto: true, papel: 'crema', piso: 'madera' } }, piezas: [{ id: 'k1', tipo: tipos[0], cuarto: 'dormitorio', x: 1, y: 0, z: -1, rot: 0.5, esc: 1, sobre: null }], mascotas: [{ id: 'm1', kind: 'capi', nombre: 'Capi' }] };
  const vA = crearVisitas({ red: A, ajustes: () => A.ajustes(), snapshot: () => ({ nombre: 'Casa de A', cuartos: {}, piezas: [], mascotas: [] }), espera: 1500, ritmo: 1200 });
  const vB = crearVisitas({ red: B, ajustes: () => B.ajustes(), snapshot: () => casaB, espera: 1500, ritmo: 1200, avisoCada: 600000 });
  const vC = crearVisitas({ red: C, ajustes: () => C.ajustes(), snapshot: () => casaB, espera: 1500 });
  const avisos = [], hechas = [];
  vB.on('visitante', (v) => avisos.push(v));
  vA.on('visita-hecha', (v) => hechas.push(v));

  // sin emparejar
  let r = await vA.pedir(B.identidad.id);
  ok('sin emparejar: error amable', r.error && /emparejada/.test(r.error), r.error);

  await dormir(300);
  A.emparejar('127.0.0.1:47932');
  for (let i = 0; i < 40 && !(A.conectados().includes(B.identidad.id) && B.conectados().includes(A.identidad.id)); i++) await dormir(250);
  ok('A y B conectadas', A.conectados().includes(B.identidad.id));

  // visita feliz
  r = await vA.pedir(B.identidad.id);
  ok('visita feliz', r.ok === true && r.casa.nombre === 'Casa de B' && r.casa.noche === true && r.casa.piezas.length === 1 && r.casa.mascotas[0].kind === 'capi', JSON.stringify(r).slice(0, 120));
  ok('anfitrión avisa visitante', avisos.length === 1 && avisos[0].de === A.identidad.id && avisos[0].nombre === 'Compu-A', JSON.stringify(avisos));
  ok('visitante emite visita-hecha', hechas.length === 1);

  // ritmo: segunda petición inmediata
  r = await vA.pedir(B.identidad.id);
  ok('límite de ritmo en el anfitrión', r.error && /segundos/.test(r.error), r.error);
  await dormir(1300);
  casaB = { ...casaB, piezas: [] };
  r = await vA.pedir(B.identidad.id);
  ok('pasado el ritmo vuelve a funcionar', r.ok === true && r.casa.piezas.length === 0);
  ok('aviso "visitó" solo 1 vez en 10 min', avisos.length === 1, String(avisos.length));

  // una petición saliente a la vez
  await dormir(1300);
  const p1 = vA.pedir(B.identidad.id), p2 = vA.pedir(B.identidad.id);
  const [r1, r2] = await Promise.all([p1, p2]);
  ok('1 petición saliente a la vez', r1.ok === true && r2.error && /puerta/.test(r2.error), JSON.stringify([r1.ok, r2.error]));

  // datos sucios desde el anfitrión (se saneó en el emisor, pero probamos también el lado receptor con mensajes crudos)
  await dormir(1300);
  const pend = vA.pedir(B.identidad.id);
  B.mandar(A.identidad.id, { t: 'casa-datos', casa: sucia });   // se adelanta a la respuesta real: llega sucia
  r = await pend;
  ok('lado visitante sanea lo que llega', r.ok && r.casa.piezas.length <= 150 && r.casa.nombre.length <= 40 && r.casa.piezas.every((p) => tipos.includes(p.tipo)), r.error || '');

  // casa-datos sin que se haya pedido: se ignora
  hechas.length = 0;
  B.mandar(A.identidad.id, { t: 'casa-datos', casa: casaB });
  await dormir(400);
  ok('datos no pedidos se ignoran', hechas.length === 0);

  // casa gigante desde el anfitrión: se corta a 150 y cabe en el límite de red
  await dormir(1300);
  casaB = muchas;
  r = await vA.pedir(B.identidad.id);
  ok('casa de 500 piezas llega recortada a 150', r.ok && r.casa.piezas.length === 150, r.error || String(r.casa?.piezas.length));

  // desconocida: C no está emparejada con B; B ignora su casa-pide aunque la mande
  const antes = avisos.length;
  C.mandar(B.identidad.id, { t: 'casa-pide' });   // no hay conexión -> false, y aun así probamos el módulo directo:
  vB.recibir({ de: { id: C.identidad.id, nombre: 'Intrusa' }, m: { t: 'casa-pide' } });
  await dormir(300);
  ok('compu no emparejada: sin respuesta ni aviso', avisos.length === antes);
  r = await vC.pedir(B.identidad.id);
  ok('compu no emparejada no puede pedir', r.error && /emparejada/.test(r.error));

  // timeout: el anfitrión no contesta
  const vMudo = crearVisitas({ red: { emparejados: () => [{ id: B.identidad.id }], conectados: () => [B.identidad.id], mandar: () => true, on() {} }, snapshot: () => ({}), espera: 400 });
  const t0 = Date.now();
  r = await vMudo.pedir(B.identidad.id);
  ok('timeout amable cuando no contesta', r.error && /Nadie abrió/.test(r.error) && Date.now() - t0 >= 380, r.error);

  // desconectada
  B.parar(); await dormir(800);
  r = await vA.pedir(B.identidad.id);
  ok('no conectada: error amable', r.error && /no está conectada/.test(r.error), r.error);

  A.parar(); C.parar();
  console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien');
  process.exit(fallas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });

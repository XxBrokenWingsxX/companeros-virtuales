// Lógica de la casita sin Electron: migración, compras, mover/apilar, economía, chamba y horno.
const { crearCasa, CAT } = require('../src/casa');
let fallas = 0; const ok = (n, c, x = '') => { if (!c) fallas++; console.log(c ? 'OK   ' : 'FALLA', n, x); };
let t = new Date('2026-11-29T10:00:00');
const vida = { galletas: 12, cuarto: { muebles: [{ id: 'a1', tipo: 'cama', x: -2, z: -1, rot: 0 }, { id: 'a2', tipo: 'sillon', x: 2, z: 1, rot: 0, guardado: true }] } };
const avisos = [];
let guardados = 0;
const C = crearCasa({ vida: () => vida, guardar: () => guardados++, ahora: () => t, avisar: (x) => avisos.push(x), ajuste: () => ({ galletasAuto: false, logros: false, sinEncimar: false }) });   // aquí se mide la economía a mano (lo automático: vida-compas-auto-test.js)

let c = C.casa();
const setos = c.piezas.filter((p) => p.seto);
ok('migra los muebles de antes', c.piezas.length === 2 + setos.length + 2 && c.piezas[0].cuarto === 'dormitorio' && c.piezas[1].cuarto === null);
ok('3.16.1: los setos del jardín son piezas arbusto movibles', setos.length >= 10 && setos.every((p) => p.tipo === 'arbusto' && p.cuarto === 'jardin' && p.esc >= 0.7 && p.esc <= 1.4));
ok('los setos no se duplican', (C.casa(), C.casa().piezas.filter((p) => p.seto).length === setos.length));
ok('un seto se puede quitar uno por uno', C.vender(setos[0].id).ok !== false && C.casa().piezas.filter((p) => p.seto).length === setos.length - 1);
ok('regalos de mudanza (60) y de la 3.15 (450)', vida.galletas === 522, vida.galletas);
ok('solo el dormitorio está abierto', c.cuartos.dormitorio.abierto && !c.cuartos.sala.abierto);
ok('no se repite el regalo', (C.casa(), vida.galletas === 522));

// comprar / cuartos cerrados
vida.galletas = 100;
let r = C.comprar('refri', 'dormitorio'); ok('compra refri (55)', r.nuevo && vida.galletas === 45);
r = C.comprar('arcade', 'dormitorio'); ok('sin galletas no compra', /faltan/.test(r.error));
r = C.desbloquear('cocina'); ok('cocina cuesta 120', /faltan/.test(r.error));
vida.galletas = 400;
ok('desbloquea la cocina', C.desbloquear('cocina').ok && C.casa().cuartos.cocina.abierto && vida.galletas === 280);
ok('papel de paga cuesta y queda', C.estilo('cocina', 'papel', 'rayas').ok && vida.galletas === 250 && C.casa().estilos.includes('papel:rayas'));
ok('cambiar a uno ya comprado es gratis', C.estilo('dormitorio', 'papel', 'rayas').ok && vida.galletas === 250);
ok('estilo inexistente falla', !!C.estilo('cocina', 'papel', 'zzz').error);

// mover, límites, apilar, guardar, vender
const mesa = C.comprar('mesa', 'cocina').nuevo; const taza = C.comprar('taza', 'cocina').nuevo;
C.mover(mesa, { x: 99, z: -99 }); let m = C.casa().piezas.find((p) => p.id === mesa);
ok('límites por tamaño', m.x < 5 && m.x > 3.5 && m.z > -3.5, `${m.x},${m.z}`);
C.mover(mesa, { x: 1, z: 0 });
C.mover(taza, { x: 1.2, z: 0.1, y: 0.82, sobre: mesa });
let tz = C.casa().piezas.find((p) => p.id === taza);
ok('apila la taza en la mesa', tz.sobre === mesa && tz.y === 0.82);
C.mover(mesa, { x: -1, z: 1 });
tz = C.casa().piezas.find((p) => p.id === taza);
ok('la taza viaja con la mesa', Math.abs(tz.x - -0.8) < 0.01 && Math.abs(tz.z - 1.1) < 0.01, `${tz.x},${tz.z}`);
ok('lo que no es apilable no se apila', (C.mover(mesa, { sobre: taza }), C.casa().piezas.find((p) => p.id === mesa).sobre === null));
C.mover(mesa, { cuarto: 'dormitorio' }); tz = C.casa().piezas.find((p) => p.id === taza);
ok('cambiar de cuarto lleva lo apilado', tz.cuarto === 'dormitorio');
ok('no se muda a un cuarto cerrado', !!C.mover(mesa, { cuarto: 'juegos' }).error);
C.guardarEnBaul(mesa, true); tz = C.casa().piezas.find((p) => p.id === taza);
ok('al guardar la mesa la taza baja al piso', tz.sobre === null && tz.y === 0 && tz.cuarto === 'dormitorio');
ok('poner desde el baúl', C.ponerDesdeBaul(mesa, 'cocina').ok);
const antes = vida.galletas; ok('vender da el 50%', C.vender(mesa).ganado === 17 && vida.galletas === antes + 17);
ok('rotar y escalar con tope', (C.mover(taza, { esc: 5, rot: Math.PI / 4 }), C.casa().piezas.find((p) => p.id === taza).esc === 1.4));
const cuadro = C.comprar('cuadro', 'dormitorio').nuevo; C.mover(cuadro, { x: 1, y: 99 });
ok('lo de pared sube y se limita', C.casa().piezas.find((p) => p.id === cuadro).y === 3.7);
for (let i = 0; i < 70; i++) { vida.galletas = 999; C.comprar('cojin', 'dormitorio'); }
ok('tope de 60 por cuarto', C.casa().piezas.filter((p) => p.cuarto === 'dormitorio').length === 60);

// economía
vida.galletas = 0;
let d = C.nuevoDia(); ok('regalo diario día 1 = 10', d.galletas === 10 && d.racha === 1 && vida.galletas === 10);
ok('no se repite el mismo día', C.nuevoDia() === null);
ok('3 misiones del día', C.casa().eco.misiones.length === 3);
t = new Date('2026-11-30T10:00:00'); d = C.nuevoDia(); ok('racha sube y regalo 12', d.racha === 2 && d.galletas === 12);
t = new Date('2026-12-02T10:00:00'); d = C.nuevoDia(); ok('si falla un día, la racha reinicia', d.racha === 1);
for (let k = 3; k <= 7; k++) { t = new Date(`2026-12-0${k}T10:00:00`); d = C.nuevoDia(); }
ok('día 7 de racha da extra', d.racha === 6 || d.racha === 7, JSON.stringify(d));
t = new Date('2026-12-08T10:00:00'); d = C.nuevoDia(); ok('racha de 7 = +20', d.racha === 7 && d.galletas === 36, JSON.stringify(d));
vida.galletas = 0;
let g = C.evento('pomodoro').galletas; ok('pomodoro +6', g === 6);
C.evento('pomodoro'); C.evento('pomodoro'); const g4 = C.evento('pomodoro').galletas; ok('4º pomodoro con bonus', g4 === 16, g4);
vida.galletas = 0; const pagos = []; for (let k = 0; k < 7; k++) pagos.push(C.evento('minijuego', { base: 4 }).galletas);
ok('minijuegos: siempre pagan completo (sin límite diario)', pagos.every((x) => x === 8), pagos.join());
vida.galletas = 0; const muchos = []; for (let k = 0; k < 40; k++) muchos.push(C.evento('minijuego', { base: 5 }).galletas); ok('40 carreras acertadas: 10 🍪 cada una', muchos.every((x) => x === 10));
vida.galletas = 0; const pzs = []; for (let k = 0; k < 8; k++) pzs.push(C.evento('puzle', { base: 4 }).galletas);
ok('puzles: siempre completos (sin límite diario)', pzs.every((x) => x === 8), pzs.join());
vida.galletas = 0; ok('escondidas paga 6', C.evento('minijuego', { base: 3 }).galletas === 6);
ok('puzle con base absurda se recorta a 8', (() => { C.nuevoDia(); const r = C.evento('puzle', { base: 999 }); return r.galletas <= 8; })());
vida.galletas = 0; for (let k = 0; k < 5; k++) C.evento('victoria'); ok('victorias: +6 cada una, sin tope', vida.galletas === 30, vida.galletas);
// misiones se pagan
const mis = C.casa().eco.misiones[0]; vida.galletas = 0; let textos = [];
for (let k = 0; k < mis.meta; k++) textos.push(...C.evento(mis.clave).textos);
ok('misión cumplida paga y avisa', vida.galletas >= mis.premio && textos.some((x) => /Misión cumplida/.test(x)), textos.join('|'));

// chamba
ok('chamba inválida', !!C.chambear('capi', 45).error);
ok('manda a chambear', C.chambear('capi', 60).ok);
ok('solo uno a la vez', !!C.chambear('tibu', 30).error);
vida.galletas = 0; t = new Date(t.getTime() + 30 * 60000); C.tick(); ok('aún no regresa', vida.galletas === 0 && !avisos.length);
t = new Date(t.getTime() + 31 * 60000); C.tick(); ok('regresa y paga 14', vida.galletas === 14 && avisos.length === 1, vida.galletas);
C.chambear('capi', 120); t = new Date(t.getTime() + 121 * 60000); vida.galletas = 0; C.tick(); ok('chamba de 2 h paga 32', vida.galletas === 32, vida.galletas);
for (let k = 0; k < 4; k++) { C.chambear('capi', 120); t = new Date(t.getTime() + 121 * 60000); C.tick(); } ok('chamba sin tope diario: 5 de 2 h = 160', vida.galletas === 160, vida.galletas);
vida.galletas = 0; C.chambear('capi', 30); t = new Date(t.getTime() + 31 * 60000); C.tick(); ok('chamba de 30 min paga 6', vida.galletas === 6, vida.galletas);

// horno
vida.galletas = 100; ok('sin horno no hornea', /horno/.test(C.hornear('galletas').error));
const horno = C.comprar('horno', 'cocina'); ok('compra horno', !!horno.nuevo);
vida.galletas = 100; ok('hornea galletas (cuesta 1)', C.hornear('galletas').ok && vida.galletas === 99);
ok('horno ocupado', !!C.hornear('tarta').error);
ok('aún no se puede sacar', /Todavía/.test(C.cobrarHorno().error));
t = new Date(t.getTime() + 6 * 60000); C.tick(); ok('avisa que está listo', avisos.some((x) => /listo/.test(x)));
ok('cobra 8', C.cobrarHorno().ganado === 8 && vida.galletas === 107);
ok('catálogo coherente', Object.keys(CAT.piezas).length >= 38 && Object.values(CAT.cuartos).every((q) => !q.puertas));
const hoy = C.vista().eco.hoy; ok('registro de dónde vienen las galletas', Object.keys(hoy.fuentes).length >= 3 && hoy.total > 0, JSON.stringify(hoy));

// ---------- 3.1: jardín, huerto, spa, temporadas ----------
const { enTemporada, etapaCultivo } = require('../src/casa');
ok('el catálogo trae jardín y spa', CAT.cuartos.jardin && CAT.cuartos.spa);
const T = (m, d) => new Date(2026, m - 1, d, 12);
ok('Navidad cruza el año', enTemporada('navidad', T(12, 25)) && enTemporada('navidad', T(1, 3)) && !enTemporada('navidad', T(1, 8)) && !enTemporada('navidad', T(11, 29)));
ok('Día de muertos y Halloween se traslapan', enTemporada('muertos', T(11, 1)) && enTemporada('halloween', T(11, 1)) && !enTemporada('halloween', T(11, 3)));
t = T(11, 29); vida.galletas = 1000; vida.casa.cuartos.jardin.abierto = true; vida.casa.cuartos.spa.abierto = true;
let r2 = C.comprar('arbol-navidad', 'dormitorio'); ok('fuera de temporada no se vende', /solo se vende en Navidad/.test(r2.error), r2.error);
const vt = C.vista().temporadas; ok('la vista dice cuál viene', vt.find((x) => x.id === 'navidad').faltan === 2 && !vt.find((x) => x.id === 'navidad').activa, JSON.stringify(vt.find((x) => x.id === 'navidad')));
t = T(12, 2); r2 = C.comprar('arbol-navidad', 'jardin'); ok('en temporada sí', !!r2.nuevo, JSON.stringify(r2));
t = T(2, 20); ok('lo comprado se queda aunque pase la temporada', C.casa().piezas.some((p) => p.tipo === 'arbol-navidad'));

t = new Date('2026-12-03T09:00:00'); C.nuevoDia();
const par = [1, 2, 3, 4, 5, 6].map(() => C.comprar('parcela', 'jardin'));
ok('máx 6 parcelas', par.filter((x) => x.nuevo).length === 6 && /caben/.test(C.comprar('parcela', 'jardin').error));
const p1 = par[0].nuevo, p2 = par[1].nuevo;
vida.galletas = 50; r2 = C.sembrar(p1, 'zanahoria'); ok('siembra (cuesta 1)', r2.ok && vida.galletas === 49);
ok('no se siembra encima', /ya hay/.test(C.sembrar(p1, 'fresa').error));
ok('semilla inventada falla', !!C.sembrar(p2, 'bitcoin').error);
const pz = () => C.casa().piezas.find((p) => p.id === p1);
ok('empieza en etapa 0', etapaCultivo(pz().cultivo, t.getTime()) === 0);
ok('no se cosecha cruda', /falta/.test(C.cosechar(p1).error));
ok('no se vende ni guarda con cultivo', /cosecha/.test(C.vender(p1).error) && /cosecha/.test(C.guardarEnBaul(p1, true).error));
const fin0 = pz().cultivo.fin; ok('regar adelanta 25%', C.regar(p1).ok && pz().cultivo.fin < fin0 && Math.abs((fin0 - t.getTime()) * 0.75 - (pz().cultivo.fin - t.getTime())) < 2);
ok('solo se riega una vez', /Ya la regaste/.test(C.regar(p1).error));
t = new Date(t.getTime() + 12 * 60000); ok('a los 12 min es brote', etapaCultivo(pz().cultivo, t.getTime()) === 1);
t = new Date(t.getTime() + 20 * 60000); C.tick(); ok('avisa que está lista', avisos.some((x) => /lista para cosechar/.test(x)) && etapaCultivo(pz().cultivo, t.getTime()) === 2);
vida.galletas = 0; r2 = C.cosechar(p1); ok('cosecha 6 y libera la parcela', r2.ganado === 6 && vida.galletas === 6 && !pz().cultivo);
// sin tope: la calabaza siempre rinde completo
vida.galletas = 100; let sumas = [];
for (let i = 0; i < 6; i++) { const q = par[i % 6].nuevo; C.sembrar(q, 'calabaza'); t = new Date(t.getTime() + 181 * 60000); const g = C.cosechar(q); sumas.push(g.ganado); }
ok('calabaza siempre paga lo anunciado (sin tope)', sumas.every((x) => x === 26), sumas.join());
// misiones con parcela/spa disponibles
const tipos = new Set(); for (let d = 5; d < 60; d++) { t = new Date(2026, 11, d, 9); C.nuevoDia(); C.casa().eco.misiones.forEach((m) => tipos.add(m.clave)); }
ok('salen misiones del huerto y del spa cuando se puede', tipos.has('huerto') || tipos.has('regar'), [...tipos].join());

// spa
t = new Date('2027-03-01T09:00:00'); C.nuevoDia(); vida.galletas = 500;
ok('sin tina no hay baño', /necesitas/.test(C.banar().error));
C.comprar('tina', 'spa'); vida.galletas = 10; const sp = C.banar(); ok('baño da +4 el primero del día', sp.ok && sp.ganado === 4 && vida.galletas === 14);
ok('no se encima el baño', /Ya se están/.test(C.banar().error));
t = new Date(t.getTime() + 50000); C.tick(); ok('avisa que salieron del spa', avisos.some((x) => /spa/.test(x)) && !C.vista().eco.spa);
C.banar(); ok('el segundo baño del día no da galletas', vida.galletas === 14);
// visitas
vida.galletas = 0; t = new Date('2027-03-02T09:00:00'); C.nuevoDia(); vida.galletas = 0;
ok('visita hecha da 2 (una vez al día)', C.evento('visita-hecha').galletas === 2 && C.evento('visita-hecha').galletas === 0);
ok('visita recibida da 2 (dos al día)', C.evento('visita-recibida').galletas === 2 && C.evento('visita-recibida').galletas === 2 && C.evento('visita-recibida').galletas === 0);
// ---------- 3.10: una puerta por cuarto y la pared lateral ----------
{
  const cs = C.casa().cuartos;
  ok('cada cuarto tiene una sola puerta, en la pared del fondo', Object.values(cs).every((q) => q.puerta && q.puerta.lado === 'fondo' && Math.abs(q.puerta.x) <= 4.15), JSON.stringify(cs.sala.puerta));
  ok('al estrenar la puerta (casa de la versión anterior) no tapa los cuadros', (() => { const v2 = { galletas: 0, cuarto: { muebles: [] } }, C2 = crearCasa({ vida: () => v2, guardar: () => {}, ahora: () => t }); const c2 = C2.casa(); c2.piezas.push({ id: 'q1', tipo: 'cuadro', cuarto: 'dormitorio', x: 3.3, y: 2.9, z: 0, rot: 0, esc: 1, sobre: null }); for (const q of Object.values(c2.cuartos)) delete q.puerta; const x = C2.casa().cuartos.dormitorio.puerta.x, y = C2.casa().cuartos.sala.puerta.x; return Math.abs(x - 3.3) >= 1.45 && y === 3.3; })());
  ok('abre la puerta de un cuarto cerrado no se mueve', /cerrado/.test(C.moverPuerta('juegos', { x: 1 }).error));
  ok('mueve la puerta del dormitorio', C.moverPuerta('dormitorio', { lado: 'fondo', x: -2 }).ok && C.casa().cuartos.dormitorio.puerta.x === -2);
  C.moverPuerta('dormitorio', { lado: 'fondo', x: 99 }); ok('la puerta no se sale de la pared', C.casa().cuartos.dormitorio.puerta.x === 4.15, C.casa().cuartos.dormitorio.puerta.x);
  C.moverPuerta('dormitorio', { lado: 'izq', z: -99 }); let pq = C.casa().cuartos.dormitorio.puerta;
  ok('también va en la pared lateral', pq.lado === 'izq' && pq.z === -2.65 && pq.x === undefined, JSON.stringify(pq));
  ok('la puerta basura se sanea', (() => { vida.casa.cuartos.cocina.puerta = { lado: 'techo', x: 'hola' }; const q = C.casa().cuartos.cocina.puerta; return q.lado === 'fondo' && Number.isFinite(q.x); })());
  // la pared lateral
  vida.galletas = 500; const v3 = { galletas: 500, cuarto: { muebles: [] } }, K = crearCasa({ vida: () => v3, guardar: () => {}, ahora: () => t, ajuste: () => ({ sinEncimar: false }) });
  const cd = K.comprar('cuadro', 'dormitorio').nuevo, rp = K.comprar('repisa', 'dormitorio').nuevo;
  const pz = (i) => K.casa().piezas.find((p) => p.id === i);
  ok('los cuadros nuevos nacen en la pared del fondo', pz(cd).lado === 'fondo' && pz(cd).z === 0);
  ok('un cuadro pasa a la pared lateral', K.mover(cd, { lado: 'izq', z: 1.2, y: 2.5 }).ok && pz(cd).lado === 'izq' && pz(cd).z === 1.2 && pz(cd).x === 0 && pz(cd).y === 2.5, JSON.stringify(pz(cd)));
  K.mover(cd, { z: 99 }); ok('en la lateral se limita por su ancho (3.5)', pz(cd).z > 2.5 && pz(cd).z < 2.8, pz(cd).z);
  K.mover(rp, { lado: 'izq', z: -1 }); K.mover(rp, { lado: 'fondo', x: 2 });
  ok('y regresa a la del fondo', pz(rp).lado === 'fondo' && pz(rp).x === 2 && pz(rp).z === 0, JSON.stringify(pz(rp)));
  ok('lado inválido se ignora', (K.mover(rp, { lado: 'techo' }), pz(rp).lado === 'fondo'));
  K.guardarEnBaul(cd, true); const pb = K.ponerDesdeBaul(cd, 'dormitorio');
  ok('al sacar del baúl vuelve a la pared del fondo', pb.ok && pz(cd).lado === 'fondo' && pz(cd).z === 0, JSON.stringify([pb, pz(cd)]));
}

// 3.11: apilar con libertad (apagable) y ventanas con varios diseños
{
  const v2 = { galletas: 900 }; let aj = { apilarLibre: true };
  const K = crearCasa({ vida: () => v2, guardar() {}, ahora: () => t, avisar() {}, ajuste: () => aj });
  const cama = K.comprar('cama', 'dormitorio').nuevo, coj = K.comprar('cojin', 'dormitorio').nuevo, lam = K.comprar('lampara', 'dormitorio').nuevo, tele = K.comprar('tele', 'dormitorio').nuevo, arc = K.comprar('arcade', 'dormitorio').nuevo;
  const pz = (i) => K.casa().piezas.find((p) => p.id === i);
  K.mover(cama, { x: -1, z: 0 });
  ok('el cojín se apila en la cama', K.mover(coj, { x: -1, z: 0, y: 0.92, sobre: cama }).ok && pz(coj).sobre === cama && pz(coj).y === 0.92);
  ok('la lámpara también', (K.mover(lam, { x: -0.5, z: 0.2, y: 0.92, sobre: cama }), pz(lam).sobre === cama));
  ok('lo de encima viaja con la cama', (K.mover(cama, { x: 1, z: 0 }), Math.abs(pz(coj).x - 1) < 0.01 && pz(coj).sobre === cama));
  ok('sin superficie no se apila (tele)', (K.mover(arc, { sobre: tele }), pz(arc).sobre === null));
  ok('una cosa grande no se apila (cama sobre cojín)', (K.mover(cama, { sobre: coj }), pz(cama).sobre === null));
  K.vender(cama); ok('al vender la cama lo de encima baja al piso', pz(coj).sobre === null && pz(coj).y === 0 && pz(lam).sobre === null);
  aj = { apilarLibre: false };
  const cama2 = K.comprar('cama', 'dormitorio').nuevo, coj2 = K.comprar('cojin', 'dormitorio').nuevo;
  ok('con el ajuste apagado el cojín ya no se apila en la cama', (K.mover(coj2, { sobre: cama2 }), pz(coj2).sobre === null));
  const taza2 = K.comprar('taza', 'dormitorio').nuevo, mesita = K.comprar('mesita', 'dormitorio').nuevo;
  ok('apagado, lo de siempre sigue (taza en mesita)', (K.mover(taza2, { sobre: mesita }), pz(taza2).sobre === mesita));

  const k = () => K.casa().cuartos.dormitorio.ventana;
  ok('cada cuarto tiene su ventana clásica en la pared lateral', Object.values(K.casa().cuartos).every((q) => q.ventana.estilo === 'clasica' && q.ventana.lado === 'izq'), JSON.stringify(k()));
  ok('cambia de diseño', K.moverVentana('dormitorio', { estilo: 'arco' }).ok && k().estilo === 'arco');
  ok('diseño inexistente falla', !!K.moverVentana('dormitorio', { estilo: 'zzz' }).error && k().estilo === 'arco');
  K.moverPuerta('dormitorio', { x: -2 });
  K.moverVentana('dormitorio', { lado: 'fondo', a: 99 });
  ok('se pasa a la pared del fondo y se limita por su ancho', k().lado === 'fondo' && k().a < 4.1 && k().a > 3.5, JSON.stringify(k()));
  K.moverVentana('dormitorio', { estilo: 'grande', lado: 'izq', a: -99 });
  ok('la grande en la lateral se limita más', k().lado === 'izq' && k().a > -1.95 && k().a < -1.5, JSON.stringify(k()));
  ok('cuarto cerrado no se toca', !!K.moverVentana('cocina', { estilo: 'redonda' }).error);
  v2.casa.cuartos.sala.ventana = { estilo: 'basura', lado: 'techo', a: 'x' };
  ok('datos raros se sanean', (K.casa(), JSON.stringify(v2.casa.cuartos.sala.ventana) === JSON.stringify({ estilo: 'clasica', lado: 'izq', a: -0.6 })), JSON.stringify(v2.casa.cuartos.sala.ventana));
}
// 4.3: ventanas editables (varias, ancho, cortinas, deshacer) y lo del spa como piezas
{
  const v4 = { galletas: 900 }; let aj = {};
  const K = crearCasa({ vida: () => v4, guardar() {}, ahora: () => t, ajuste: () => aj });
  const k = () => K.casa().cuartos.dormitorio, V = (x) => K.moverVentana('dormitorio', x);
  ok('estrena la lista con su ventana de siempre', k().ventanas.length === 1 && k().ventanas[0].cortina === 'rosa' && k().ventanas[0].a === -0.6);
  ok('agrega otra sin encimarse con la puerta', V({ agregar: 'redonda' }).ok && k().ventanas.length === 2 && k().ventanas[1].lado === 'fondo' && k().ventanas[1].a + 0.8 <= 2.55, JSON.stringify(k().ventanas[1]));
  ok('no se mueve encima de la puerta', /puerta/.test(V({ i: 1, a: 3.3 }).error));
  ok('ni encima de otra ventana', /otra ventana/.test(V({ i: 1, lado: 'izq', a: -0.6 }).error) && k().ventanas[1].lado === 'fondo');
  const cd = K.comprar('cuadro', 'dormitorio').nuevo; K.mover(cd, { x: 0.5, y: 2.9 });
  V({ i: 1, a: -3 });
  ok('ni encima de un cuadro', /pared/.test(V({ i: 1, a: 0.5 }).error) && k().ventanas[1].a === -3);
  ok('ensancha y angosta con tope', V({ i: 1, w: 9 }).ok && k().ventanas[1].w === 1.4 && V({ i: 1, w: 0.1 }).ok && k().ventanas[1].w === 0.7);
  ok('ensanchar hasta encimarse se rechaza', V({ i: 1, w: 1, a: -1.1 }).ok && !!V({ i: 1, w: 1.4 }).error);
  ok('unas cortinas que no caben se rechazan', !!V({ i: 1, cortina: 'menta' }).error);
  V({ i: 1, a: -3 });
  ok('pone cortinas', V({ i: 1, cortina: 'menta' }).ok && k().ventanas[1].cortina === 'menta' && !!V({ i: 1, cortina: 'zzz' }).error);
  ok('deshace el último cambio', V({ deshacer: true }).ok && k().ventanas[1].cortina === 'ninguna');
  ok('quita una y la vuelve con deshacer', V({ quitar: true, i: 0 }).ok && k().ventanas.length === 1 && V({ deshacer: true }).ok && k().ventanas.length === 2 && K.vista().deshacerVentanas.includes('dormitorio'));
  V({ quitar: true, i: 1 }); V({ quitar: true, i: 0 });
  ok('sin ventanas se queda sin ventanas', k().ventanas.length === 0 && k().ventana === undefined && k().ventanas.length === 0);
  k().ventana = { estilo: 'clasica', lado: 'izq', a: -0.6 };
  ok('una versión anterior no las resucita', k().ventanas.length === 0);
  v4.casa.cuartos.dormitorio.ventanas = [{ estilo: 'arco', lado: 'izq', a: 0, w: 1.2, cortina: 'lila' }]; delete v4.casa.cuartos.dormitorio.ventana; K.casa();
  v4.casa.cuartos.dormitorio.ventana = { estilo: 'arco', lado: 'izq', a: 1 };
  ok('si una versión anterior la mueve, se respeta sin perder ancho ni cortinas', k().ventanas[0].a === 1 && k().ventanas[0].w === 1.2 && k().ventanas[0].cortina === 'lila', JSON.stringify(k().ventanas));
  const v5 = { galletas: 0, casa: JSON.parse(JSON.stringify(v4.casa)) }; delete v5.casa.cuartos.sala.ventanas; v5.casa.cuartos.sala.ventana = { estilo: 'vitral', lado: 'fondo', a: -2 };
  ok('migra la ventana que ya tenía cada cuarto', (() => { const q = crearCasa({ vida: () => v5, guardar() {}, ahora: () => t }).casa().cuartos.sala.ventanas; return q.length === 1 && q[0].estilo === 'vitral' && q[0].lado === 'fondo' && q[0].a === -2; })());

  const spa = () => K.casa().piezas.filter((p) => p.spaFijo);
  ok('la orquídea y la toalla del spa son piezas', spa().map((p) => p.tipo).join() === 'orquidea,toallagancho' && spa()[0].x === -4 && spa()[1].x === 4.55);
  ok('se mueven', K.mover('spa-orquidea', { x: 1 }).ok && spa()[0].x === 1);
  const g0 = v4.galletas; ok('se quitan sin dar galletas y no regresan', K.vender('spa-toalla').ganado === 0 && v4.galletas === g0 && spa().length === 1);
  v4.casa.cuartos.spa.abierto = true; ok('se compran más (y también arbustos)', !!K.comprar('toallagancho', 'spa').nuevo && !!K.comprar('orquidea', 'spa').nuevo && !!K.comprar('arbusto', 'dormitorio').nuevo);
}
// iluminación a mano: día/noche y cada lámpara
{
  const t = new Date(2026, 11, 7, 12), v6 = { galletas: 500 };
  const K = crearCasa({ vida: () => v6, guardar() {}, ahora: () => t });
  const id = K.comprar('aplique', 'dormitorio').nuevo, p = () => K.casa().piezas.find((q) => q.id === id);
  ok('el aplique es de pared', p().lado === 'fondo' && p().y === 2.5);
  ok('la luz arranca en automático', K.vista().luz === 'auto');
  ok('se fuerza y se regresa a automático', K.luz('noche').ok && K.vista().luz === 'noche' && !!K.luz('disco').error && K.luz('auto').ok && !('luz' in v6.casa));
  ok('apaga y prende una lámpara sin moverla', K.mover(id, { apagada: true }).ok && p().apagada === true && p().y === 2.5 && K.mover(id, { apagada: false }).ok && !('apagada' in p()));
  v6.casa.luz = 'x'; p().apagada = 'si';
  ok('datos raros de luz se sanean', K.vista().luz === 'auto' && !('apagada' in p()));
}
// fondos de ventana: solo escenas conocidas o imágenes chicas, con tope para toda la casa
{
  const v7 = { galletas: 900 };
  const K = crearCasa({ vida: () => v7, guardar() {}, ahora: () => new Date(2026, 11, 7, 12) });
  const k = () => K.casa().cuartos.dormitorio, V = (x) => K.moverVentana('dormitorio', x);
  const img = (n) => 'data:image/webp;base64,UklGR' + 'A'.repeat(n);
  ok('pone una escena y se conserva al cambiar de diseño', V({ fondo: 'jardin' }).ok && V({ estilo: 'arco' }).ok && k().ventanas[0].fondo === 'jardin' && !('img' in k().ventanas[0]) && !('fondo' in k().ventana));
  ok('guarda una imagen y deshacer la quita', V({ fondo: 'imagen', img: img(100) }).ok && k().ventanas[0].img === img(100) && V({ deshacer: true }).ok && k().ventanas[0].fondo === 'jardin' && !('img' in k().ventanas[0]));
  const malas = [{ fondo: 'mar' }, { fondo: 'imagen' }, { fondo: 'imagen', img: 'https://x.com/a.png' }, { fondo: 'imagen', img: 'data:image/svg+xml;base64,PHN2Zz4=' }, { fondo: 'imagen', img: 'data:image/png;base64,aG9sYQ==' }, { fondo: 'imagen', img: img(90000) }];
  ok('rechaza fondos raros, enlaces, SVG, png falso y enormes', malas.every((x) => !!V(x).error) && k().ventanas[0].fondo === 'jardin');
  for (let n = 0; n < 5; n++) V({ agregar: 'redonda', w: 0.7 });
  const puestas = k().ventanas.map((_, i) => V({ i, fondo: 'imagen', img: img(80000) }));
  ok('todas las imágenes juntas tienen tope', puestas.filter((r) => r.ok).length === 4 && /muchas imágenes/.test(puestas.find((r) => r.error).error), JSON.stringify(puestas));
  k().ventanas.forEach((q) => Object.assign(q, { fondo: 'imagen', img: img(80000) })); K.casa();
  ok('si llegan de más (mezcla), se recortan', k().ventanas.filter((q) => q.img).length === 4 && k().ventanas.at(-1).fondo === 'ninguno');
  Object.assign(k().ventanas[0], { fondo: 'imagen', img: 'javascript:1' });
  ok('datos raros guardados se limpian', !('img' in k().ventanas[0]) && !('fondo' in k().ventanas[0]));
}
// 4.5: jardín más hondo. Un guardado viejo conserva todo, dentro de límites y sin encimarse si antes no lo hacía
{
  const par = (i, x, z, extra = {}) => ({ id: i, tipo: 'parcela', cuarto: 'jardin', x, y: 0, z, rot: 0, esc: 1, sobre: null, ...extra });
  const cultivo = { tipo: 'fresa', inicio: 1, fin: 2, regada: true, avisado: true };
  const viejas = [
    ...[[-3, 1.6], [-1.8, 1.6], [-0.6, 1.6], [0.6, 1.6], [1.8, 1.6], [3, 1.6]].map(([x, z], i) => par('p' + i, x, z, { cultivo, esc: i ? 1 : 1.4, ...(i === 5 ? { rot: 0.7854 } : {}) })),
    { id: 'banca', tipo: 'banca', cuarto: 'jardin', x: 0, y: 0, z: -2.5, rot: 0, esc: 1, sobre: null },
    { id: 'fuente', tipo: 'fuente', cuarto: 'jardin', x: 0, y: 0, z: -0.8, rot: 0, esc: 1, sobre: null },
    { id: 'guardada', tipo: 'parcela', cuarto: null, x: 0, y: 0, z: 0, rot: 0, esc: 1, sobre: null },
    { id: 'raro', tipo: 'delFuturo', cuarto: 'spa', x: 0, y: 0, z: 0, rot: 0, esc: 1, sobre: null },
  ];
  const v8 = { galletas: 900, casa: { v: 3, cuartos: {}, estilos: [], piezas: JSON.parse(JSON.stringify(viejas)), setosMovibles: true, spaMovible: true } };
  v8.casa.cuartos = Object.fromEntries(Object.keys(CAT.cuartos).map((i) => [i, { abierto: true, papel: CAT.cuartos[i].papel, piso: CAT.cuartos[i].piso }]));
  const K = crearCasa({ vida: () => v8, guardar() {}, ahora: () => new Date(2026, 11, 7, 12) });
  const p = (i) => K.casa().piezas.find((q) => q.id === i);
  const caja = (q) => { const d = CAT.piezas[q.tipo]; return [d.ancho * q.esc / 2, d.fondo * q.esc / 2]; };
  const enJardin = () => K.casa().piezas.filter((q) => q.cuarto === 'jardin');
  const encimadas = () => enJardin().flatMap((a, i) => enJardin().slice(i + 1).filter((b) => Math.abs(a.x - b.x) < caja(a)[0] + caja(b)[0] - 0.001 && Math.abs(a.z - b.z) < caja(a)[1] + caja(b)[1] - 0.001).map((b) => a.id + '/' + b.id));
  ok('4.5: no se pierde ninguna pieza ni cultivo', K.casa().piezas.length === viejas.length && viejas.every((q) => p(q.id) && JSON.stringify(p(q.id).cultivo) === JSON.stringify(q.cultivo)));
  ok('4.5: dentro de los límites y sin encimarse', enJardin().every((q) => Math.abs(q.x) + caja(q)[0] <= 5 && q.z - caja(q)[1] >= -3.5 && q.z + caja(q)[1] <= 7) && !encimadas().length, encimadas().join());
  ok('4.5: el huerto queda aparte de la decoración (que no se movió)', enJardin().every((q) => (q.tipo === 'parcela') === (q.z > 3.5)) && p('fuente').z === -0.8 && p('banca').z === -2.5);
  K.mover('p0', { x: -1, z: 6 }); ok('4.5: la mudanza es una sola vez y se puede acomodar al fondo', p('p0').z === 6 && p('p0').x === -1);
  K.mover('p0', { x: -3.875, z: 4.5 });
  delete v8.casa.jardinAmplio; K.mover('p1', { z: 6 }); ok('4.5: si ya se usa la zona nueva, no se reacomoda', p('p1').z === 6);
  v8.galletas = 900; const nuevas = ['arbol', 'estanque', 'columpio', 'flores'].map((tipo) => K.comprar(tipo, 'jardin').nuevo);
  ok('4.5: lo recién comprado cae en un hueco libre', nuevas.every((i) => p(i).z < 3.5) && !encimadas().length, encimadas().join());
  K.mover('p1', { cuarto: 'dormitorio' }); ok('4.5: al pasar a otro cuarto no se queda fuera del piso', p('p1').z <= 3.5);
  ok('4.5: un mueble desconocido se guarda pero no se dibuja ni truena', !K.vista().piezas.some((q) => q.id === 'raro') && !!p('raro') && !!K.banar().error);
  v8.galletas = 900; const lav = K.comprar('lavabo', 'spa').nuevo, jab = K.comprar('jabon', 'spa').nuevo;
  ok('4.5: lo chiquito se pone sobre el lavabo', K.mover(jab, { x: 0, z: 0, y: 0.76, sobre: lav }).ok && p(jab).sobre === lav);
}
// 4.6: recámara, colores de la cama y menú de cada compa
{
  const { cambiosCompa } = require('../src/casa');
  const v = { galletas: 5000 };
  const K = crearCasa({ vida: () => v, guardar() {}, ahora: () => new Date(2026, 11, 8, 12) });
  const p = (i) => K.casa().piezas.find((q) => q.id === i);
  v.galletas = 5000;
  const ids = ['cajonera', 'perchero', 'camagrande'].map((tipo) => K.comprar(tipo, 'dormitorio').nuevo);
  ok('4.6: se compran los muebles de recámara', ids.every((i) => p(i)));
  K.mover(ids[2], { sabana: 'rosa', almohada: 'noche' });
  ok('4.6: la cama guarda sus colores', p(ids[2]).sabana === 'rosa' && p(ids[2]).almohada === 'noche');
  K.mover(ids[2], { sabana: 'constructor', almohada: '' }); K.mover(ids[0], { sabana: 'rosa' });
  ok('4.6: un color raro no entra, vacío lo quita y solo las camas', p(ids[2]).sabana === 'rosa' && !('almohada' in p(ids[2])) && !('sabana' in p(ids[0])));
  K.nuevoDia(); K.casa().eco.misiones = []; v.galletas = 2; K.darGalleta('m1');   // sin el regalo del día ni misiones de por medio
  ok('4.6: la galleta cuesta 1 y da puntos', v.galletas === 1 && v.pets.m1.xp === 5, v.galletas);
  v.galletas = 0; ok('4.6: sin galletas no come', !!K.darGalleta('m1').error && v.pets.m1.xp === 5);
  for (let i = 0; i < 20; i++) K.mimar('m2');
  ok('4.6: las caricias tienen tope por hora', v.pets.m2.xp === 14, v.pets.m2.xp);
  const tres = cambiosCompa({}, { accesorio: 'sombreroJardinero', cuerpo: 'bata', pies: 'pantuflas' }, { accesorio: require('../src/ajustes').ACCESORIOS, cuerpo: require('../src/ajustes').CUERPO, pies: require('../src/ajustes').PIES });
  ok('4.6: cabeza, cuerpo y pies se combinan', tres.accesorio === 'sombreroJardinero' && tres.cuerpo === 'bata' && tres.pies === 'pantuflas', JSON.stringify(tres));
  ok('4.6: cada prenda solo entra en su hueco', !Object.keys(cambiosCompa({}, { cuerpo: 'pantuflas', pies: 'bata' }, { cuerpo: ['ninguno', 'bata'], pies: ['ninguno', 'pantuflas'] })).length);
  const c = cambiosCompa({ quitar: ['bata', 'paraguas'] }, { nombre: '  ' + 'x'.repeat(40), accesorio: 'bata', premio: 'dragon', activo: 'no', enCasa: false }, { accesorio: ['ninguno', 'bata'] });
  ok('4.6: del compa solo cambian nombre, ropa y premio válidos', JSON.stringify(Object.keys(c)) === '["nombre","accesorio","quitar"]' && c.nombre.length === 20 && c.quitar.join() === 'paraguas', JSON.stringify(c));
  const sal = cambiosCompa({}, { activo: false }, {}), ent = cambiosCompa({}, { activo: true }, {});
  ok('4.16: activo solo entra como true/false; quedarse en casa fija enCasa', sal.activo === false && sal.enCasa === true && ent.activo === true && !('enCasa' in ent), JSON.stringify([sal, ent]));
}
// 4.7: climatización y terracita
{
  const v = { galletas: 5000 };
  const K = crearCasa({ vida: () => v, guardar() {}, ahora: () => new Date(2026, 5, 8, 12) });
  const p = (i) => K.casa().piezas.find((q) => q.id === i);
  v.galletas = 5000; K.desbloquear('jardin');
  const aparatos = ['ventiladorTecho', 'ventiladorPie', 'ventiladorPared', 'minisplit'].map((tipo) => K.comprar(tipo, 'dormitorio').nuevo);
  const terraza = ['deck', 'asador', 'mesaterraza'].map((tipo) => K.comprar(tipo, 'jardin').nuevo);
  ok('4.7: se compran la climatización y la terracita', [...aparatos, ...terraza].every((i) => p(i)));
  ok('4.7: el de pared y el minisplit cuelgan', p(aparatos[2]).lado === 'fondo' && p(aparatos[3]).y === CAT.piezas.minisplit.alto);
  K.mover(aparatos[0], { apagada: true }); const apagado = p(aparatos[0]).apagada;
  K.mover(aparatos[0], { apagada: false });
  ok('4.7: se apagan y se prenden', apagado === true && !('apagada' in p(aparatos[0])));
}
{
  const { cambiosCompa } = require('../src/casa');
  const r = cambiosCompa({}, { tam: 'grande', personalidad: 'dormilon', zona: 'centro', volumen: 140 }, {});
  ok('4.29: tamaño, personalidad, zona y volumen (acotado) se pueden cambiar', r.tam === 'grande' && r.personalidad === 'dormilon' && r.zona === 'centro' && r.volumen === 100);
  ok('4.29: valores raros se ignoran', !Object.keys(cambiosCompa({}, { tam: 'gigante', personalidad: 'x', zona: '__proto__', volumen: 'abc' }, {})).length);
}
console.log(fallas ? `\n${fallas} FALLAS` : '\nTodo bien'); process.exit(fallas ? 1 : 0);

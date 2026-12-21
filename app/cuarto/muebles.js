// Muebles low poly del cuartito, hechos con figuras simples (como la ropa).
// Medidas en "metros del cuarto": el piso mide 10 × 7 y una mascota mide ~1.2 de alto.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FABRICAS_JARDIN_SPA, CUARTOS_EXTRA } from './muebles-jardin-spa.js';
import { FABRICAS_TEMPORADA } from './muebles-temporada.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8, ...o });
const caja = (w, h, d, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(.07, Math.min(w, h, d) * .3)), m);
const planita = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);   // para lo que debe quedar plano (zoclo, pared, vidrio)
const en = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const conJueguito = (o) => { o.userData.consola = true; return o; };   // 4.7: aquí cuarto.js pinta un jueguito

// cama (la normal y la grande): cabecera a la izquierda; sábanas y almohadas cambian de color (userData.colorear)
function cama(g, w, d) {
  const madera = mat(0xc98a5a), sabana = mat(0x8fd3ff, { roughness: 1 }), pliegue = mat(0x76c2f2, { roughness: 1 }), blanco = mat(0xfdf8f2, { roughness: 1 }), almohada = mat(0xfdf8f2, { roughness: 1 });
  g.add(en(caja(w, .4, d, madera), 0, .3, 0));
  g.add(en(caja(w - .1, .3, d - .1, blanco), 0, .62, 0));
  g.add(en(caja(w * .7, .16, d - .05, sabana), w * .14, .82, 0));
  for (const z of [-d * .2, d * .2]) g.add(en(caja(.7, .22, d * .31, almohada), -w / 2 + .45, .87, z));
  for (const f of [-.067, .167, .367]) g.add(en(caja(.14, .05, d - .03, pliegue), w * f, .92, 0));   // pliegues de la cobija
  g.add(en(caja(.18, 1.3, d + .05, madera), -w / 2 - .05, .65, 0));                                    // cabecera
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(en(caja(.18, .2, .18, madera), x * (w / 2 - .1), .05, z * (d / 2 - .1)));
  g.userData.colorear = (s, a) => { sabana.color.set(s || 0x8fd3ff); pliegue.color.set(s || 0x8fd3ff).multiplyScalar(.82); almohada.color.set(a || 0xfdf8f2); };
}

const FABRICAS = {
  tapete(g) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, .05, 14), mat(0xb38cff, { roughness: 1 }));
    m.scale.z = .68; g.add(en(m, 0, .03, 0));
    const borde = new THREE.Mesh(new THREE.TorusGeometry(1.45, .05, 4, 20), mat(0xf6e7ff)); borde.rotation.x = Math.PI / 2; borde.scale.y = .68; g.add(en(borde, 0, .06, 0));
  },
  cama(g) { cama(g, 3, 2); },
  cojin(g) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(.62, 1), mat(0xffcf5c, { roughness: 1 }));
    c.scale.set(1, .38, 1); g.add(en(c, 0, .24, 0));
  },
  sillon(g) {
    const tela = mat(0xff8fab, { roughness: 1 }), patas = mat(0x7a5236);
    g.add(en(caja(2.6, .55, 1.3, tela), 0, .45, 0));
    g.add(en(caja(2.6, .9, .35, tela), 0, .95, -.48));
    for (const x of [-1.2, 1.2]) g.add(en(caja(.3, .75, 1.3, tela), x, .7, 0));
    for (const x of [-1.15, 1.15]) for (const z of [-.5, .5]) g.add(en(caja(.12, .18, .12, patas), x, .09, z));
    const coj = caja(.6, .55, .22, mat(0xffd1dc, { roughness: 1 })); coj.rotation.set(-.3, 0, .15); g.add(en(coj, -.75, 1.0, -.2));
  },
  lampara(g, op = {}) {
    const pie = mat(0x6b5b7a);
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, .08, 8), pie), 0, .04, 0));
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.9, 6), pie), 0, 1, 0));
    const pantalla = new THREE.Mesh(new THREE.CylinderGeometry(.26, .45, .5, 8, 1, true), mat(0xfff1c9, { emissive: 0xffd98a, emissiveIntensity: .7, side: THREE.DoubleSide }));
    pantalla.userData.pantalla = true; g.add(en(pantalla, 0, 2.05, 0));
    if (op.luz !== false) { const luz = new THREE.PointLight(0xffd59a, 2.2, 6, 1.6); g.add(en(luz, 0, 1.9, 0)); }
  },
  planta(g) {
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.32, .24, .5, 8), mat(0xe2725b)), 0, .25, 0));
    const hoja = mat(0x4caf6a);
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.36, .34, .08, 8), mat(0xd1604a)), 0, .52, 0));
    for (let i = 0; i < 9; i++) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(.14, .9, 4), hoja);
      const a = (i / 9) * Math.PI * 2;
      h.position.set(Math.cos(a) * .12, .85, Math.sin(a) * .12); h.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5);
      g.add(h);
    }
  },
  mesita(g) {
    const madera = mat(0xd9a066);
    g.add(en(caja(1.2, .1, .9, madera), 0, .7, 0));
    for (const x of [-.5, .5]) for (const z of [-.35, .35]) g.add(en(caja(.09, .7, .09, madera), x, .35, z));
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.12, .1, .22, 8), mat(0xffffff)), .25, .86, 0));   // tacita
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.09, .07, .2, 6), mat(0x9fd8ff)), -.3, .85, .05));   // florerito
    for (const [x, z, c] of [[0, 0, 0xff6b8b], [.08, .05, 0xffd23f], [-.07, .04, 0xff9ecb]]) g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 0), mat(c)), -.3 + x, 1.03 + (x ? .02 : .06), .05 + z));
  },
  repisa(g) {
    const madera = mat(0xb07a4a);
    g.add(en(caja(2.2, .1, .5, madera), 0, 0, 0));
    const colores = [0xff6b8b, 0x7c5cff, 0x3ecf8e, 0xffb020, 0x2bb3d9];
    let x = -.9;
    for (let i = 0; i < 5; i++) { const w = .16 + (i % 2) * .06, h = .45 + (i % 3) * .08; g.add(en(caja(w, h, .32, mat(colores[i])), x, .05 + h / 2, 0)); x += w + .04; }
    g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.18, 0), mat(0xffd23f)), .7, .23, 0));
  },
  cuadro(g) {
    g.add(en(caja(1.4, 1, .08, mat(0x8a5a3c)), 0, 0, 0));
    g.add(en(caja(1.2, .8, .02, mat(0xbfe6ff)), 0, 0, .05));
    const monte = new THREE.Mesh(new THREE.ConeGeometry(.35, .4, 3), mat(0x5fb36b)); g.add(en(monte, -.15, -.18, .07));
    g.add(en(new THREE.Mesh(new THREE.CircleGeometry(.12, 8), mat(0xffd23f)), .35, .2, .07));
  },
  // cable con foquitos de colores (colgado en la pared); de noche brillan y alumbran
  foquitos(g, op = {}) {
    const cols = [0xff6b8b, 0xffd23f, 0x7fe3a8, 0x7cc4ff, 0xffa24c];
    const mats = cols.map((c) => mat(c, { emissive: c, emissiveIntensity: .7 }));
    for (let i = 0; i < 8; i++) {
      const x = -1.3 + i * (2.6 / 7), y = -Math.sin(i / 7 * Math.PI) * .22;
      g.add(en(planita(.4, .025, .025, mat(0x2b2b33)), x + .18, y + .1, 0));
      const b = new THREE.Mesh(new THREE.SphereGeometry(.085, 7, 5), mats[i % mats.length]); b.userData.pantalla = true; b.scale.y = 1.25;
      g.add(en(b, x, y - .04, .03));
      g.add(en(cil(.035, .035, .06, mat(0x2b2b33), 6), x, y + .06, .03));
    }
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xffd8b0, 1.6, 5, 1.6), 0, -.2, .6));
  },
  // farolito de papel con vela adentro: base, cuerpo redondo que brilla y asa
  farolito(g, op = {}) {
    const rojo = mat(0xe8573c, { roughness: 1 }), oro = mat(0xe8c36a, { roughness: .5 });
    g.add(en(cil(.2, .24, .08, oro, 8), 0, .04, 0));
    const cuerpo = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), mat(0xffa86b, { emissive: 0xff8a3d, emissiveIntensity: .7, roughness: 1 }));
    cuerpo.userData.pantalla = true; cuerpo.scale.set(1, 1.15, 1); g.add(en(cuerpo, 0, .46, 0));
    g.add(en(cil(.22, .22, .06, rojo, 8), 0, .8, 0)); g.add(en(cil(.2, .2, .06, rojo, 8), 0, .12, 0));
    for (const y of [.35, .55]) { const aro = new THREE.Mesh(new THREE.TorusGeometry(.295 - Math.abs(y - .45) * .1, .015, 4, 12), oro); aro.rotation.x = Math.PI / 2; g.add(en(aro, 0, y, 0)); }
    const asa = new THREE.Mesh(new THREE.TorusGeometry(.12, .015, 4, 8, Math.PI), oro); g.add(en(asa, 0, .83, 0));
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xffb070, 1.6, 4.5, 1.6), 0, .5, 0));
  },
  // candelabro dorado con tres velas
  candelabro(g, op = {}) {
    const oro = mat(0xe8c36a, { roughness: .4, metalness: .3 }), cera = mat(0xfff4dc, { roughness: 1 });
    g.add(en(cil(.3, .36, .07, oro, 8), 0, .035, 0)); g.add(en(cil(.04, .05, 1.0, oro, 6), 0, .55, 0));
    g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.09, 0), oro), 0, .6, 0));
    g.add(en(planita(1.0, .045, .045, oro), 0, 1.02, 0));
    for (const x of [-.5, 0, .5]) {
      g.add(en(cil(.06, .06, .05, oro, 6), x, 1.07, 0));
      g.add(en(cil(.04, .04, .32, cera, 6), x, 1.25, 0));
      const f = new THREE.Mesh(new THREE.ConeGeometry(.05, .14, 5), mat(0xffd36b, { emissive: 0xffb43a, emissiveIntensity: .8 })); f.userData.pantalla = true;
      g.add(en(f, x, 1.49, 0));
    }
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xffc27a, 2.0, 5.5, 1.6), 0, 1.6, 0));
  },
  // cocineta: mueble largo con tarja, dos hornillas, cajones y alacenas debajo
  cocineta(g) {
    const frente = mat(0x8fd1c2, { roughness: 1 }), cubierta = mat(0xf4efe6), acero = mat(0xcfd6dc, { roughness: .4, metalness: .3 }), n = mat(0x2b2b33);
    g.add(en(caja(3.0, .85, 1.0, frente), 0, .43, 0)); g.add(en(caja(3.06, .07, 1.06, cubierta), 0, .9, 0));
    g.add(en(caja(.9, .02, .6, acero), -.8, .945, 0)); g.add(en(cil(.04, .04, .35, acero, 6), -.8, 1.1, -.35)); g.add(en(planita(.3, .05, .05, acero), -.8, 1.28, -.2));
    for (const x of [.55, 1.05]) g.add(en(cil(.2, .2, .03, n, 10), x, .95, 0));
    for (const x of [-1.0, -.35, .3, .95]) { g.add(en(caja(.6, .7, .04, mat(0x7bc2b2)), x, .43, .51)); g.add(en(caja(.2, .04, .05, acero), x, .65, .55)); }
  },
  // barra-isla con cubierta de madera y panza para los taburetes
  isla(g) {
    const base = mat(0xf0e0c8, { roughness: 1 }), tapa = mat(0xb8794a, { roughness: 1 });
    g.add(en(caja(2.4, .9, .8, base), 0, .45, -.1)); g.add(en(caja(2.5, .08, 1.1, tapa), 0, .94, 0));
    for (const x of [-.6, 0, .6]) g.add(en(caja(.45, .6, .04, mat(0xe3c9a6)), x, .45, .32));
  },
  // taburete alto y redondo
  taburete(g) {
    const patas = mat(0x5a4632), asiento = mat(0xff8fab, { roughness: 1 });
    g.add(en(cil(.3, .3, .1, asiento, 10), 0, .75, 0));
    for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) g.add(en(cil(.035, .04, .72, patas, 5), x, .37, z));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 4, 10), patas); aro.rotation.x = Math.PI / 2; g.add(en(aro, 0, .3, 0));
  },
  // microondas con ventana y botoncitos
  microondas(g) {
    const m = mat(0xf4f1ec), n = mat(0x2b2b33);
    g.add(en(caja(.9, .5, .65, m), 0, .25, 0));
    g.add(en(caja(.55, .34, .03, mat(0x39455a, { emissive: 0x1a2438, emissiveIntensity: .4 })), -.12, .26, .33));
    g.add(en(caja(.2, .34, .03, n), .3, .26, .33));
    for (const y of [.18, .27, .36]) { const bt = cil(.025, .025, .03, mat(0xff8fab), 6); bt.rotation.x = Math.PI / 2; g.add(en(bt, .3, y, .35)); }
  },
  // cafetera de goteo con jarra
  cafetera(g) {
    const n = mat(0x2b2b33), rojo = mat(0xe8573c);
    g.add(en(caja(.4, .06, .4, n), 0, .03, 0)); g.add(en(caja(.12, .62, .2, rojo), 0, .35, -.14)); g.add(en(caja(.4, .14, .26, rojo), 0, .62, -.06));
    g.add(en(cil(.14, .12, .26, mat(0xcfe8f2, { transparent: true, opacity: .8 }), 8), 0, .2, .06)); g.add(en(cil(.05, .05, .04, n, 6), 0, .54, .02));
  },
  // campana extractora sobre la estufa (va colgada en la pared)
  campana(g) {
    const acero = mat(0xcfd6dc, { roughness: .4, metalness: .3 });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.3, .7, .5, 4, 1), acero); c.rotation.y = Math.PI / 4; c.scale.z = .7; g.add(en(c, 0, -.1, .1));
    g.add(en(caja(.34, .7, .3, acero), 0, .45, -.05)); g.add(en(planita(.8, .03, .45, mat(0x2b2b33)), 0, -.35, .12));
  },
  // frutero con manzanas, plátano y naranja
  frutero(g) {
    g.add(en(cil(.34, .2, .16, mat(0xe3c597), 9), 0, .08, 0));
    for (const [c, x, z, r] of [[0xe8333a, -.1, .02, .12], [0x8bd24a, .12, -.04, .11], [0xff9a2e, .02, .12, .11]]) g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(c, { roughness: .7 })), x, .2, z));
    const pl = new THREE.Mesh(new THREE.TorusGeometry(.14, .035, 4, 8, Math.PI * .7), mat(0xffd23f)); pl.rotation.set(-1.2, 0, .6); g.add(en(pl, .02, .22, -.1));
  },
  // aplique: placa dorada, brazo y pantalla abierta (va en la pared; la espalda queda en z = -fondo/2)
  aplique(g, op = {}) {
    const oro = mat(0xe8c36a, { roughness: .4, metalness: .3 });
    g.add(en(caja(.22, .4, .05, oro), 0, -.1, -.15)); g.add(en(planita(.05, .05, .22, oro), 0, -.12, -.03));
    const pantalla = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, .32, 8, 1, true), mat(0xfff1c9, { emissive: 0xffd98a, emissiveIntensity: .7, side: THREE.DoubleSide }));
    pantalla.userData.pantalla = true; g.add(en(pantalla, 0, .08, .08));
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xffd59a, 2.0, 5.5, 1.6), 0, .1, .35));
  },
  // foco de pared: reflector oscuro que apunta hacia abajo
  foco(g, op = {}) {
    const negro = mat(0x2b2b33, { roughness: .5 });
    g.add(en(cil(.12, .12, .05, negro, 10), 0, 0, -.22).rotateX(Math.PI / 2)); g.add(en(planita(.06, .06, .3, negro), 0, 0, -.07));
    const cabeza = en(cil(.11, .22, .32, negro, 10), 0, -.04, .08); cabeza.rotation.x = -.7; g.add(cabeza);
    const vidrio = new THREE.Mesh(new THREE.CircleGeometry(.19, 10), mat(0xfff6d8, { emissive: 0xffe9a8, emissiveIntensity: .7 }));
    vidrio.userData.pantalla = true; vidrio.rotation.x = Math.PI / 2 - .7; g.add(en(vidrio, 0, -.165, .183));
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xfff0c8, 2.4, 6, 1.6), 0, -.35, .45));
  },
  // 4.5: baño. El biombo con corazón solo aparece mientras un compa lo usa (intimidad ante todo)
  inodoro(g) {
    const loza = mat(0xfdf8f2, { roughness: .45, emissive: 0x4a4648 }), tapa = mat(0xbfe6ff, { roughness: .6 });   // el brillo propio evita que la panza se vea café en la sombra
    g.add(en(cil(.2, .26, .3, loza, 12), 0, .15, .05));
    g.add(en(cil(.4, .24, .2, loza, 14), 0, .38, .1));
    const asiento = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 6, 16), tapa); asiento.rotation.x = Math.PI / 2; g.add(en(asiento, 0, .5, .1));
    g.add(en(cil(.25, .25, .02, mat(0x9fdcec, { emissive: 0x3a8fb0, emissiveIntensity: .5 }), 14), 0, .47, .1));
    g.add(en(caja(.74, .6, .22, loza), 0, .72, -.42)); g.add(en(caja(.8, .08, .26, tapa), 0, 1.06, -.42));
    g.add(en(cil(.05, .05, .04, mat(0xe8c36a), 8), .18, 1.12, -.42));
    const biombo = new THREE.Group(), tela = mat(0xffc0d2, { roughness: 1 }), marco = mat(0xc98a5a);
    for (const [x, giro] of [[-.36, .35], [0, 0], [.36, -.35]]) {
      const hoja = new THREE.Group(); hoja.add(en(caja(.36, .62, .05, tela), 0, .42, 0), en(caja(.38, .05, .07, marco), 0, .75, 0));
      for (const px of [-.17, .17]) hoja.add(en(caja(.04, .76, .06, marco), px, .38, 0));
      hoja.rotation.y = giro; biombo.add(en(hoja, x, 0, x ? -.06 : 0));
    }
    const rosa = mat(0xff5a7a);
    for (const x of [-.045, .045]) biombo.add(en(ico(.065, rosa, 1), x, .5, .05));
    const punta = new THREE.Mesh(new THREE.ConeGeometry(.095, .13, 8), rosa); punta.rotation.x = Math.PI; biombo.add(en(punta, 0, .42, .05));
    biombo.position.z = .72; biombo.visible = false; g.add(biombo);
    g.userData.usar = (si) => { biombo.visible = si; };
  },
  lavabo(g) {
    const mueble = mat(0x8fd3c0), loza = mat(0xfdf8f2, { roughness: .45 }), metal = mat(0xd9dee3, { roughness: .35 });
    g.add(en(caja(1.3, .62, .68, mueble), 0, .35, -.03));
    for (const x of [-.32, .32]) { g.add(en(caja(.56, .46, .03, mat(0xa9e0d2)), x, .35, .32)); g.add(en(ico(.035, metal), x - Math.sign(x) * .2, .38, .35)); }
    g.add(en(caja(1.4, .08, .8, loza), 0, .72, 0));
    g.add(en(cil(.27, .22, .08, loza, 14), -.32, .78, .05)); g.add(en(cil(.22, .22, .02, mat(0x9fdcec), 14), -.32, .815, .05));
    g.add(en(cil(.035, .035, .24, metal, 7), -.32, .88, -.28)); g.add(en(caja(.06, .05, .2, metal), -.32, 1.0, -.19));
  },
  champu(g) {
    for (const [x, h, c, tapa] of [[-.09, .3, 0xff9ecb, 0xffffff], [.1, .22, 0xb18cff, 0xffd23f]]) {
      g.add(en(caja(.16, h, .12, mat(c, { roughness: .5 })), x, h / 2, 0));
      g.add(en(cil(.035, .045, .07, mat(tapa), 8), x, h + .03, 0));
      g.add(en(caja(.1, h * .35, .01, mat(0xfdf8f2)), x, h * .45, .065));
    }
  },
  jabon(g) {
    g.add(en(caja(.38, .05, .26, mat(0xfdf8f2, { roughness: .5 })), 0, .025, 0));
    g.add(en(caja(.26, .11, .17, mat(0xff9ecb, { roughness: .4 })), 0, .1, 0));
    const burbuja = mat(0xe6f7ff, { transparent: true, opacity: .8, roughness: .2 });
    for (const [x, y, z, r] of [[.11, .18, .02, .045], [.15, .24, -.01, .028], [-.1, .17, .04, .033]]) g.add(en(ico(r, burbuja, 1), x, y, z));
  },
  cepillos(g) {
    g.add(en(cil(.1, .085, .18, mat(0xbfe6ff, { roughness: .4 }), 10), 0, .09, 0));
    for (const [x, c] of [[-.05, 0xff6b8b], [.05, 0x5cbf6e]]) {
      const palo = new THREE.Group();
      palo.add(en(cil(.017, .017, .3, mat(c), 6), 0, .15, 0), en(caja(.045, .1, .035, mat(c)), 0, .33, 0), en(caja(.04, .085, .035, mat(0xffffff)), 0, .33, .032));
      palo.rotation.z = -x * 5; g.add(en(palo, x * .4, .08, 0));
    }
  },
  // 4.5: garrafón con su despachador; burbujea cuando un compa se sirve
  garrafon(g) {
    const blanco = mat(0xf3f1ee, { roughness: .5 }), agua = mat(0x6fc6f0, { transparent: true, opacity: .72, roughness: .15, emissive: 0x2a7fb0, emissiveIntensity: .25 });
    g.add(en(caja(.62, .86, .56, blanco), 0, .43, 0));
    g.add(en(caja(.4, .3, .04, mat(0x9aa4ad)), 0, .56, .28));
    for (const [x, c] of [[-.1, 0x4a9fe0], [.1, 0xff6b6b]]) g.add(en(caja(.08, .08, .1, mat(c)), x, .66, .31));
    g.add(en(cil(.06, .05, .1, mat(0xffd23f), 8), -.1, .5, .33));
    g.add(en(cil(.1, .13, .14, agua, 12), 0, .93, 0));
    g.add(en(cil(.3, .3, .55, agua, 12), 0, 1.27, 0)); g.add(en(cil(.18, .3, .1, agua, 12), 0, 1.6, 0));
    for (const y of [1.14, 1.38]) g.add(en(cil(.315, .315, .035, mat(0x3a8fc8), 12), 0, y, 0));
    const gotas = [0, .33, .66].map((f) => { const b = en(ico(.04, mat(0xffffff), 1), 0, 0, .3); b.visible = false; g.add(b); return { b, f }; });
    g.userData.usar = (si, t = 0) => { for (const o of gotas) { o.b.visible = si; const k = (t / 900 + o.f) % 1; o.b.position.set(Math.sin(o.f * 9) * .12, 1.05 + k * .5, .3); } };
  },
  // 4.7: climatización. Cuelga del techo (no hay techo dibujado: la varilla sube hasta el borde de la pared)
  ventiladorTecho(g, op) {
    const metal = mat(0xe8e4ee, { roughness: .4 }), madera = mat(0xc98a5a);
    g.add(en(cil(.04, .04, .8, metal, 6), 0, 4, 0)); g.add(en(cil(.24, .2, .22, metal, 10), 0, 3.5, 0));
    g.add(en(esc(ico(.15, mat(0xfff1c9, { emissive: 0xffe2a8, emissiveIntensity: .35 }), 1), 1, .6, 1), 0, 3.36, 0));
    const aspas = en(new THREE.Group(), 0, 3.5, 0); g.add(aspas);
    for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.y = i * Math.PI / 2; a.add(en(caja(.75, .04, .26, madera), .58, 0, 0)); aspas.add(a); }
    aire(g, op, [0, 3.2, 0], [0, -1.7, 0], [.55, 0, .55], (t) => { aspas.rotation.y = t / 90; });
  },
  ventiladorPie(g, op) {
    const metal = mat(0xe8e4ee, { roughness: .4 });
    g.add(en(cil(.3, .36, .09, mat(0x8fd3c0), 12), 0, .05, 0)); g.add(en(cil(.04, .04, 1.4, metal, 6), 0, .75, 0));
    const aspas = cabezaVentilador(g, 0, 1.6, 0);
    aire(g, op, [0, 1.6, .3], [0, -.3, 1.5], [.2, .14, 0], (t) => { aspas.rotation.z = t / 70; });
  },
  ventiladorPared(g, op) {
    // de pared: origen en su centro, mira a +z
    g.add(en(caja(.24, .34, .08, mat(0x8fd3c0)), 0, 0, -.2)); g.add(en(caja(.08, .08, .26, mat(0xe8e4ee)), 0, 0, -.08));
    const aspas = cabezaVentilador(g, 0, 0, .08);
    aire(g, op, [0, 0, .35], [0, -.6, 1.4], [.2, .14, 0], (t) => { aspas.rotation.z = t / 70; });
  },
  minisplit(g, op) {
    const blanco = mat(0xfdfbff, { roughness: .5 });
    g.add(en(caja(1.9, .55, .36, blanco), 0, 0, 0)); g.add(en(planita(1.6, .05, .02, mat(0x9aa0b8)), 0, -.18, .19));
    g.add(en(planita(1.8, .02, .02, mat(0xcfd3e4)), 0, .1, .19));
    const led = mat(0x3ecf8e, { emissive: 0x3ecf8e, emissiveIntensity: .9 }); g.add(en(ico(.03, led), .75, -.06, .19));
    aire(g, op, [0, -.32, .28], [0, -.9, 1.1], [.6, 0, .08], (t, si) => { led.emissiveIntensity = si ? .9 : 0; });
  },
  // 4.7: terracita en el jardín (asador, mesa con bancas y tarima)
  asador(g, op) {
    const negro = mat(0x3a3440, { roughness: .5 }), metal = mat(0xb9b5c9, { roughness: .35 });
    for (const x of [-.5, .5]) for (const z of [-.25, .25]) g.add(en(caja(.08, .7, .08, negro), x, .35, z));
    g.add(en(caja(1.3, .3, .7, negro), 0, .82, 0)); g.add(en(caja(1.3, .6, .08, negro), 0, 1.22, -.38));   // fogón y tapa abierta
    g.add(en(caja(.3, .06, .5, mat(0xc98a5a)), .82, .93, 0));                                              // repisa
    const brasa = mat(0xff6a1f, { emissive: 0xff6a1f, emissiveIntensity: 1.1 });
    for (let i = 0; i < 10; i++) g.add(en(ico(.06, brasa), -.5 + (i % 5) * .25, .97, -.17 + Math.floor(i / 5) * .34));
    for (let x = -.55; x <= .56; x += .185) g.add(en(planita(.03, .025, .64, metal), x, 1.03, 0));         // parrilla
    const carne = mat(0x8a3b2a), chorizo = mat(0xc2452d);
    for (const [x, z] of [[-.38, -.1], [-.05, .14]]) g.add(en(caja(.3, .08, .22, carne), x, 1.09, z));
    for (const x of [.25, .4]) { const c = en(cil(.05, .05, .34, chorizo, 6), x, 1.08, 0); c.rotation.x = Math.PI / 2; g.add(c); }
    const humo = mat(0xe8e4ee, { transparent: true, opacity: .4, roughness: 1, depthWrite: false });
    const cuantas = op.baja ? 3 : 9, nubes = Array.from({ length: cuantas }, (_, i) => { const b = ico(.09, humo, 1); b.userData.sinSombra = true; g.add(b); return { b, f: i / cuantas }; });
    g.userData.quieto = !!op.baja;
    g.userData.animar = (t) => {
      const si = g.userData.enMarcha !== false;
      brasa.emissiveIntensity = si ? 1.1 : 0; brasa.color.setHex(si ? 0xff6a1f : 0x5a5660);
      for (const o of nubes) { const k = ((op.baja ? 0 : t / 3500) + o.f) % 1; o.b.visible = si; o.b.position.set(-.3 + o.f * .6 + Math.sin(k * 6) * .1, 1.25 + k * 1.2, -.05); o.b.scale.setScalar(.5 + k * 1.2); }
    };
    g.userData.animar(0);
  },
  mesaterraza(g) {
    const m = mat(0xc98a5a), claro = mat(0xf0c391);
    g.add(en(caja(2.1, .1, .95, claro), 0, .79, 0));
    for (const x of [-.85, .85]) { g.add(en(caja(.1, .78, .7, m), x, .39, 0)); g.add(en(caja(.1, .08, 1.8, m), x, .3, 0)); }
    for (const z of [-.78, .78]) g.add(en(caja(2.1, .1, .36, claro), 0, .43, z));
    for (const x of [-.55, .55]) for (const z of [-.22, .22]) { g.add(en(cil(.18, .15, .03, mat(0xfdf8f2), 10), x, .855, z)); g.add(en(caja(.18, .06, .12, mat(0x8a3b2a)), x, .9, z)); }
    g.add(en(cil(.16, .12, .12, mat(0x6dbf5b), 10), 0, .9, 0)); g.add(en(ico(.09, mat(0xffd23f)), 0, .98, 0));   // guacamole y limón
  },
  deck(g) {
    const tablas = [mat(0xc4906a), mat(0xb88049)];
    for (let i = 0; i < 8; i++) g.add(en(caja(3.96, .05, .36, tablas[i % 2]), 0, .025, -1.3125 + i * .375));
  },
  // 🪞 Tocador: mesita rosa con espejo redondo, cajoncito y un frasquito
  tocador(g) {
    const rosa = mat(0xf3c6d6), blanco = mat(0xfdf8f2, { roughness: 1 }), vidrio = mat(0xcfe8f5, { roughness: .2, metalness: .3, emissive: 0x9fd0e8, emissiveIntensity: .25 });
    g.add(en(caja(1.4, .1, 0.8, blanco), 0, .72, 0));
    for (const x of [-.6, .6]) g.add(en(caja(.12, .7, .12, rosa), x, .35, .28));
    g.add(en(caja(1.1, .16, .6, rosa), 0, .58, 0));
    const marco = new THREE.Mesh(new THREE.TorusGeometry(.38, .05, 6, 16), mat(0xe8a0b8)); marco.position.set(0, 1.28, -.3); g.add(marco);
    const esp = new THREE.Mesh(new THREE.CircleGeometry(.36, 16), vidrio); esp.position.set(0, 1.28, -.29); g.add(esp);
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.06, .08, .18, 8), mat(0xc9a8ff)), .45, .86, .1));
  },
  // 🎨 Caballete: tres patas y un lienzo con florecitas
  caballete(g) {
    const palo = mat(0xb07a43), lienzo = mat(0xfdf8f2, { roughness: 1 });
    for (const [x, z, rz] of [[-.3, .1, .14], [.3, .1, -.14], [0, -.35, 0]]) { const p = caja(.07, 1.5, .07, palo); p.position.set(x, .75, z); p.rotation.z = rz; if (!rz) p.rotation.x = -.2; g.add(p); }
    g.add(en(caja(.9, .75, .05, lienzo), 0, 1.05, .06));
    g.add(en(caja(.9, .06, .1, palo), 0, .62, .1));
    for (const [x, y, c] of [[-.2, 1.2, 0xff9ec4], [.1, 1.0, 0xc9a8ff], [.25, 1.25, 0xffe27a]]) g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.08, 0), mat(c)), x, y, .1));
  },
  // 💐 Florero: jarrón celeste con ramillete
  florero(g) {
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.2, .14, .45, 8), mat(0x9fd0e8)), 0, .22, 0));
    for (const [x, z, c, y] of [[0, 0, 0xff9ec4, .75], [-.14, .04, 0xfff0a8, .65], [.14, -.03, 0xc9a8ff, .68]]) {
      g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, y - .3, 4), mat(0x6cbf6a)), x * .6, (y + .3) / 2, z * .6));
      g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.1, 0), mat(c)), x, y, z));
    }
  },
  // Estante de la tienda (4.21, fijo: viene puesto en el cuarto Tienda). op.color = color de su categoría (cuarto/tienda.json)
  estanteTienda(g, op) {
    const madera = mat(0xd9b48a), fondo = mat(0xf3e2cc), banda = mat(op.color ?? 0xff9ec4);
    g.add(en(caja(1.4, 1.7, .08, fondo), 0, .85, -.2));
    for (const x of [-.66, .66]) g.add(en(caja(.08, 1.7, .5, madera), x, .85, 0));
    for (const y of [.05, .6, 1.15, 1.7]) g.add(en(caja(1.4, .06, .5, madera), 0, y, 0));
    g.add(en(caja(1.4, .16, .1, banda), 0, 1.78, .22));
    const cols = [0xff9ec4, 0xfff0a8, 0xc9a8ff, 0x8fd3c0, 0xffd36b, 0xbfeaff];
    for (const [y, n] of [[.1, 3], [.65, 3], [1.2, 2]]) for (let i = 0; i < n; i++) g.add(en(caja(.28 + (i % 2) * .08, .3 + (i % 3) * .06, .26, mat(cols[(i * 2 + Math.round(y * 5)) % cols.length])), -.4 + i * .4 + (n === 2 ? .2 : 0), y + .2, .05));
  },
  // Mostrador de tienda  (plantilla de cv nuevo mueble: afina forma y color)
  mostrador(g) {
    const m = mat(0xc98a5a);
    g.add(en(caja(2.2, .5, 0.9, m), 0, .25, 0));
    g.add(en(caja(1.98, .12, 0.81, mat(0xfdf8f2, { roughness: 1 })), 0, .56, 0));
    g.add(en(caja(.42, .26, .3, mat(0x8fd3c0)), .6, .75, .1));      // caja registradora
    g.add(en(caja(.3, .12, .02, mat(0xfff0a8)), .6, .9, .27));
    for (const x of [-1, 1]) g.add(en(caja(.05, .8, .05, mat(0xb8875a)), x, .9, .4));
    for (let i = 0; i < 6; i++) g.add(en(caja(.36, .05, .06, mat(i % 2 ? 0xfdf8f2 : 0xe8577a)), -.9 + i * .36, 1.28, .38));   // toldo de rayas
  },
  // Termómetro de repisa  (plantilla de cv nuevo mueble: afina forma y color)
  termometro(g) {   // repisita con un termómetro grande
    const madera = mat(0xb07a5a), crema = mat(0xfdf8f2, { roughness: 1 });
    g.add(en(caja(1.1, .1, .5, madera), 0, 1.0, 0)); g.add(en(caja(.1, .8, .4, madera), -.45, .55, 0)); g.add(en(caja(.1, .8, .4, madera), .45, .55, 0));
    g.add(en(caja(.34, .9, .12, crema), 0, 1.5, 0)); g.add(en(caja(.1, .6, .06, mat(0xf6e1e6)), 0, 1.55, .08));
    const t = en(caja(.1, .3, .07, mat(0x6dd5ff)), 0, 1.4, .1); t.name = 'mercurio'; g.add(t);
    g.add(en(caja(.3, .3, .3, mat(0x9fcf9a)), .3, 1.2, .0));
  },
  // Computadora grande  (plantilla de cv nuevo mueble: afina forma y color)
  compugrande(g) {   // escritorio con la compu grande; la pantalla enseña barritas (memoria, disco, pila)
    const madera = mat(0x9a6748), crema = mat(0xfdf8f2, { roughness: 1 }), oscuro = mat(0x2f3b52);
    g.add(en(caja(2.4, .1, 1, madera), 0, .8, 0)); g.add(en(caja(.1, .8, .9, madera), -1.1, .4, 0)); g.add(en(caja(.1, .8, .9, madera), 1.1, .4, 0));
    g.add(en(caja(1.5, 1.05, .12, crema), 0, 1.45, -.2)); g.add(en(caja(.2, .25, .12, crema), 0, .95, -.2));
    const pant = en(conJueguito(planita(1.32, .88, .02, pantallaMat(0x8fd6ff))), 0, 1.45, -.13); pant.name = 'pantallaCompu'; g.add(pant);
    for (const [i, c] of [0x9fcf9a, 0x9fcf9a, 0xf2c14e].entries()) g.add(en(planita(.9 - i * .2, .09, .02, mat(c)), -.15 - i * .1, 1.68 - i * .26, -.11));
    g.add(en(caja(.9, .04, .3, crema), 0, .87, .22)); g.add(en(caja(.14, .05, .2, mat(0xffd23f)), .75, .87, .22));
  },
  // Cargador con pila  (plantilla de cv nuevo mueble: afina forma y color)
  cargadorpila(g) {   // pila gigante conectada a un enchufe de pared
    const crema = mat(0xfdf8f2, { roughness: 1 }), verde = mat(0x3ecf8e, { emissive: 0x3ecf8e, emissiveIntensity: .25 });
    g.add(en(caja(.9, 1.3, .35, crema), 0, .65, 0)); g.add(en(caja(.3, .12, .2, mat(0x4a2b33)), 0, 1.36, 0));
    for (let i = 0; i < 3; i++) g.add(en(caja(.66, .28, .05, verde), 0, .3 + i * .36, .2));
    g.add(en(caja(.25, .35, .12, crema), .7, .5, -.1)); g.add(en(cil(.02, .02, .3, mat(0x4a2b33), 6), .7, .2, -.1));
  },
  // Timbre de la puerta de afuera (solo de la zona Sala de compañeros)
  timbre(g) {
    g.add(en(caja(.3, .42, .06, mat(0xfdf8f2)), 0, 1.35, 0));
    g.add(en(new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .05, 10), mat(0xffc46b)), 0, 1.35, .05));
    g.children.at(-1).rotation.x = Math.PI / 2;
  },
  // Puerta de afuera: marco de madera, hoja de color y perilla; los compas cruzan por aquí
  puertaExterior(g) {
    g.add(en(caja(1.2, 2.3, .12, mat(0x8a5a3c)), 0, 1.15, 0));
    g.add(en(caja(1.0, 2.15, .1, mat(0xb9561f)), 0, 1.08, .05));
    g.add(en(caja(.7, .6, .06, mat(0xd9a877)), 0, 1.55, .1));
    g.add(en(new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), mat(0xffc46b)), .38, 1.05, .12));
  },
  // Cajita de adopción: caja abierta con orejitas asomando (los compas nuevos llegan de aquí)
  cajaAdopcion(g) {
    const m = mat(0xd9a066), c = mat(0xf2c98e);
    g.add(en(caja(1, .5, 1, m), 0, .25, 0)); g.add(en(caja(.84, .06, .84, mat(0x6b4a2e)), 0, .5, 0));
    for (const x of [-.18, .18]) g.add(en(new THREE.Mesh(new THREE.ConeGeometry(.1, .22, 4), c), x, .62, 0));
    g.add(en(caja(.5, .12, .02, mat(0xfdf8f2, { roughness: 1 })), 0, .28, .51));
  },
  // Corcho de notas (colgado): tablero con papelitos de colores
  corchoNotas(g) {
    g.add(en(caja(1.5, 1, .08, mat(0x8a5a3c)), 0, 0, 0)); g.add(en(caja(1.34, .84, .03, mat(0xc98a5a, { roughness: 1 })), 0, 0, .04));
    [[-.4, .18, 0xffe27a], [.1, .22, 0xff9ec4], [.42, -.05, 0x9fe0c6], [-.2, -.2, 0xbfe6ff]].forEach(([x, y, c]) => { const n = en(caja(.28, .28, .01, mat(c, { roughness: 1 })), x, y, .07); n.rotation.z = (x * 3) % .3; g.add(n); });
  },
  // Baúl de juguetes: cofre morado con la tapa abierta y una pelotita asomando
  baulJuguetes(g) {
    const m = mat(0x8a6bbf);
    g.add(en(caja(1.1, .5, .8, m), 0, .25, 0)); g.add(en(caja(1.14, .1, .84, mat(0xb79be3)), 0, .55, 0));
    g.add(en(new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), mat(0xff6b8b)), .2, .66, 0)); g.add(en(new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), mat(0xffd23f)), -.2, .64, .1));
  },
};

// 4.7: cabeza de ventilador mirando a +z; devuelve las aspas para girarlas
function cabezaVentilador(g, x, y, z) {
  const metal = mat(0xe8e4ee, { roughness: .4 });
  const motor = en(cil(.12, .12, .16, mat(0x8fd3c0), 10), x, y, z - .04); motor.rotation.x = Math.PI / 2; g.add(motor);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(.38, .018, 4, 18), metal); g.add(en(aro, x, y, z + .09));
  const aspas = en(new THREE.Group(), x, y, z + .07); g.add(aspas);
  for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI * 2 / 3; a.add(en(caja(.16, .3, .02, mat(0xbfeaff)), 0, .18, 0)); aspas.add(a); }
  g.add(en(ico(.05, metal), x, y, z + .1));
  return aspas;
}
// rayitas de aire que salen de `de` hacia `hacia` mientras el aparato está en marcha (g.userData.enMarcha lo pone cuarto.js)
function aire(g, op, de, hacia, abre, mover) {
  if (op.baja) return;   // modo tostadora: aparato quieto, sin aire
  const m = mat(0xbfeaff, { transparent: true, opacity: .6, emissive: 0x8fd8ff, emissiveIntensity: .5, depthWrite: false });
  const rumbo = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...hacia).normalize());
  const rayas = Array.from({ length: 9 }, () => { const r = planita(.025, .025, .22, m); r.quaternion.copy(rumbo); r.userData.sinSombra = true; r.visible = false; g.add(r); return r; });
  g.userData.rayas = rayas;
  g.userData.animar = (t) => {
    const si = !!g.userData.enMarcha;
    mover(si ? t : 0, si);
    rayas.forEach((r, i) => {
      const k = (t / 1300 + i / 9) % 1, a = i % 3 - 1, b = Math.floor(i / 3) - 1;
      r.visible = si; r.position.set(de[0] + a * abre[0] + hacia[0] * k, de[1] + b * abre[1] + hacia[1] * k, de[2] + b * abre[2] + hacia[2] * k);
    });
  };
}


const cil = (rt, rb, h, m, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const ico = (r, m, d = 0) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m);
const pantallaMat = (c = 0x6fd0ff) => mat(c, { emissive: c, emissiveIntensity: .9 });
// 3.15: peceras de 3 tamaños con peces chiquitos que nadan (g.userData.animar, sin asignar memoria por frame)
const esc = (o, x, y, z) => { o.scale.set(x, y, z); return o; };
function pecera(g, { w, h, d, base, peces }) {
  g.add(en(caja(w + .1, base, d + .1, mat(0xc98a5a)), 0, base / 2, 0));
  g.add(en(caja(w, .06, d, mat(0xe8d9a8)), 0, base + .03, 0));   // arenita
  g.add(en(caja(w, h, d, mat(0x9fd8ff, { transparent: true, opacity: .38, roughness: .1 })), 0, base + h / 2 + .06, 0));
  g.add(en(caja(w + .08, .05, d + .08, mat(0xf0c391)), 0, base + h + .08, 0));   // tapa
  const R = (() => { let s = 7 + peces; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
  g.add(en(ico(.1, mat(0x4caf6a)), w * .35, base + .15, -d * .2)); g.add(en(esc(ico(.09, mat(0xff8fab)), 1, .8, 1), -w * .3, base + .12, d * .15));
  const cols = [0xff9a3c, 0xff6b8b, 0xffd23f, 0x6fb8ff, 0x7c5cff, 0x3ecf8e], nad = [];
  for (let i = 0; i < peces; i++) {
    const f = new THREE.Group(), c = mat(cols[i % cols.length]), tam = .55 + R() * .45;
    f.add(esc(ico(.07, c, 1), 1.5, 1, .7)); const cola = new THREE.Mesh(new THREE.ConeGeometry(.045, .09, 3), c); cola.rotation.z = Math.PI / 2; f.add(en(cola, -.12, 0, 0));
    f.add(en(ico(.012, mat(0x2d2438)), .08, .02, .04)); f.scale.setScalar(tam); g.add(f);
    nad.push({ f, cola, rx: (w - .3) / 2 * (.5 + R() * .5), y: base + .2 + R() * (h - .3), z: (R() * 2 - 1) * (d / 2 - .2), v: .0005 + R() * .0006, ph: R() * 6.28 });
  }
  g.userData.animar = (t) => {
    for (const p of nad) {
      const a = t * p.v + p.ph, x = Math.sin(a) * p.rx;
      p.f.position.set(x, p.y + Math.sin(a * 2.3) * .04, p.z + Math.cos(a) * .05);
      p.f.rotation.y = Math.cos(a) > 0 ? 0 : Math.PI;   // mira hacia donde va
      p.cola.rotation.y = Math.sin(t * .012 + p.ph) * .5;
    }
  };
  g.userData.animar(0);
}
Object.assign(FABRICAS, {
  nido(g) {
    // 3.15: más chico (1.0) y ya no está vacío: tres huevitos y un pollito
    const paja = mat(0xd9a45a, { roughness: 1 }), tela = mat(0xffd7e0, { roughness: 1 });
    const aro = new THREE.Mesh(new THREE.TorusGeometry(.4, .14, 6, 12), paja); aro.rotation.x = Math.PI / 2; g.add(en(aro, 0, .16, 0));
    g.add(en(cil(.4, .36, .1, tela, 12), 0, .12, 0));
    const hue = [0xfff3d6, 0xcfeaff, 0xffd9e8];
    [[-.14, .1], [.15, .06], [.0, -.17]].forEach(([x, z], i) => { const h = ico(.1, mat(hue[i], { roughness: .6 }), 1); h.scale.set(.85, 1.15, .85); g.add(en(h, x, .26, z)); });
    const am = mat(0xffd84a), pollo = new THREE.Group();   // pollito asomando
    pollo.add(en(ico(.11, am, 1), 0, 0, 0)); pollo.add(en(ico(.075, am, 1), 0, .1, .05));
    pollo.add(en(new THREE.Mesh(new THREE.ConeGeometry(.025, .05, 4), mat(0xff9a3c)), 0, .1, .13).rotateX(Math.PI / 2));
    for (const x of [-.03, .03]) pollo.add(en(ico(.012, mat(0x2d2438)), x, .13, .1));
    g.add(en(pollo, .0, .3, .06));
  },
  // 4.6: clóset hueco con su ropa colgada; las dos puertas se abren (userData.abrir / paso)
  closet(g) {
    const m = mat(0xc9a27a), p = mat(0xe3c9a6), n = mat(0x6b5b7a), fondo = mat(0x8c6a4c);
    g.add(en(caja(1.8, 2.6, .08, fondo), 0, 1.3, -.36));
    for (const x of [-.86, .86]) g.add(en(caja(.08, 2.6, .8, m), x, 1.3, 0));
    for (const y of [.08, 2.54]) g.add(en(caja(1.8, .12, .8, m), 0, y, 0));
    g.add(en(planita(1.64, .04, .04, n), 0, 2.2, -.02));                                             // el tubo
    [0xe8577a, 0x6fb7d9, 0x9b7bd8, 0xffd23f, 0x4f8a46].forEach((c, i) => {
      const x = -.6 + i * .3, largo = i % 2 ? 1.15 : .9;
      g.add(en(caja(.2, largo, .5, mat(c, { roughness: 1 })), x, 2.1 - largo / 2, -.03));
    });
    for (const x of [-.4, .4]) g.add(en(caja(.5, .22, .5, mat(x < 0 ? 0xff8a72 : 0x9fe3c0)), x, .25, 0));   // cajitas
    const puertas = [-1, 1].map((s) => {
      const eje = new THREE.Group(); eje.position.set(s * .88, 0, .4);
      eje.add(en(caja(.87, 2.4, .06, p), -s * .44, 1.3, 0)); eje.add(en(cil(.05, .05, .06, n, 6), -s * .76, 1.3, .05));
      g.add(eje); return eje;
    });
    let k = 0, meta = 0;
    g.userData.abrir = (si) => { meta = si ? 1 : 0; };
    g.userData.paso = (dt) => {
      if (k === meta) return false;
      k = meta ? Math.min(1, k + dt * 2.5) : Math.max(0, k - dt * 2.5);
      puertas.forEach((e, i) => { e.rotation.y = (i ? 1 : -1) * k * 1.9; });
      return true;
    };
  },
  buro(g) {
    const m = mat(0xd9a066);
    g.add(en(caja(.9, .62, .8, m), 0, .39, 0)); g.add(en(caja(.9, .08, .8, mat(0xf0c391)), 0, .7, 0));
    g.add(en(caja(.7, .2, .04, mat(0xb88049)), 0, .5, .41)); g.add(en(ico(.05, mat(0xffd23f)), 0, .5, .45));
    for (const x of [-.36, .36]) for (const z of [-.32, .32]) g.add(en(caja(.08, .1, .08, m), x, .05, z));
  },
  tele(g) {
    const m = mat(0x4a3b52), mueble = mat(0xc98a5a);
    g.add(en(caja(2, .5, .8, mueble), 0, .25, 0));
    g.add(en(caja(1.9, 1.1, .12, m), 0, 1.1, 0)); g.add(en(conJueguito(planita(1.7, .9, .02, pantallaMat(0x7fd0ff))), 0, 1.1, .08));
    g.add(en(caja(.5, .08, .3, m), 0, .54, 0));
  },
  librero(g) {
    // 3.12: antes era una caja maciza y los libros quedaban metidos adentro (se veía vacío). Ahora es hueco con libros low poly.
    const m = mat(0xb07a4a), tabla = mat(0xd9a066), cols = [0xff6b8b, 0x7c5cff, 0x3ecf8e, 0xffb020, 0x2bb3d9, 0xff8f6b, 0xe04f5f, 0x5c7cff];
    for (const x of [-.82, .82]) g.add(en(caja(.08, 2.2, .6, m), x, 1.1, 0));          // costados
    g.add(en(caja(1.72, .1, .6, m), 0, 2.2, 0)); g.add(en(caja(1.72, .1, .6, m), 0, .05, 0));   // techo y base
    g.add(en(planita(1.64, 2.1, .05, mat(0x8a5a32)), 0, 1.1, -.27));                    // fondo
    const estantes = [.05, .62, 1.17, 1.72];
    for (const y of estantes.slice(1)) g.add(en(caja(1.64, .06, .56, tabla), 0, y, .02));
    let k = 0, r = 7;
    const azar = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    estantes.forEach((y0, fila) => {
      const base = y0 + .03; let x = -.72; const tope = .72;
      while (x < tope - .1) {
        const w = .09 + azar() * .1, h = .34 + azar() * .22;
        if (x + w > tope) break;
        if (azar() < .12) { x += .16; continue; }                                        // huequito
        const libro = caja(w, h, .34, mat(cols[k++ % cols.length], { roughness: .9 }));
        libro.position.set(x + w / 2, base + h / 2, .0);
        if (azar() < .15) libro.rotation.z = (azar() - .5) * .35;                         // uno medio recargado
        g.add(libro);
        g.add(en(planita(w * .6, .035, .02, mat(0xfff2c9)), x + w / 2, base + h * .62, .18)); // etiquetita del lomo
        x += w + .015;
      }
      if (fila === 3) { g.add(en(caja(.2, .2, .2, mat(0x7fc8a9)), .62, base + .13, .02)); }  // adorno arriba del último
    });
  },
  mesacentro(g) {
    const m = mat(0xd9a066);
    g.add(en(caja(1.6, .1, 1, m), 0, .5, 0)); g.add(en(caja(1.4, .06, .8, mat(0xf3d3a8)), 0, .38, 0));
    for (const x of [-.7, .7]) for (const z of [-.4, .4]) g.add(en(caja(.1, .5, .1, m), x, .25, z));
  },
  espejo(g) {
    g.add(en(caja(1, 1.8, .08, mat(0xd9b36a)), 0, 0, 0)); g.add(en(planita(.84, 1.64, .02, mat(0xe4f4ff, { emissive: 0x9fd0ff, emissiveIntensity: .55, roughness: .2 })), 0, 0, .05));
  },
  reloj(g) {
    const r = cil(.42, .42, .08, mat(0xfdf8f2), 14); r.rotation.x = Math.PI / 2; g.add(r);
    g.add(en(caja(.05, .3, .03, mat(0x3a2a35)), 0, .08, .06)); g.add(en(caja(.2, .05, .03, mat(0x3a2a35)), .08, 0, .06));
  },
  guirnalda(g) {
    const cols = [0xff6b8b, 0xffd23f, 0x3ecf8e, 0x7c5cff, 0x2bb3d9];
    g.add(en(planita(2.6, .03, .03, mat(0xf7f0ea)), 0, .2, 0));
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(.17, .38, 3), mat(cols[i % cols.length])); b.rotation.z = Math.PI; g.add(en(b, -1.1 + i * .37, .0 - Math.sin(i / 6 * Math.PI) * .08, .02)); }
  },
  pecera(g) { pecera(g, { w: 1.1, h: .6, d: .8, base: .4, peces: 2 }); },
  'pecera-mediana'(g) { pecera(g, { w: 1.7, h: .8, d: .8, base: .55, peces: 4 }); },
  'pecera-grande'(g) { pecera(g, { w: 2.5, h: 1.1, d: .9, base: .7, peces: 7 }); },
  jarron(g) { g.add(en(cil(.18, .12, .4, mat(0x7c5cff), 8), 0, .2, 0)); for (const [x, c] of [[-.05, 0xff6b8b], [.06, 0xffd23f]]) g.add(en(ico(.08, mat(c)), x, .5, 0)); },
  plantita(g) {
    g.add(en(cil(.16, .12, .22, mat(0xe2725b), 8), 0, .11, 0));
    for (let i = 0; i < 5; i++) { const h = new THREE.Mesh(new THREE.ConeGeometry(.06, .3, 4), mat(0x4caf6a)); h.position.set(Math.cos(i) * .05, .35, Math.sin(i) * .05); h.rotation.set(Math.sin(i) * .5, 0, -Math.cos(i) * .5); g.add(h); }
  },
  refri(g) {
    const m = mat(0xeef4f8), n = mat(0x8a9aa8);
    g.add(en(caja(1.3, 2.4, 1.1, m), 0, 1.2, 0)); g.add(en(planita(1.26, .03, .02, n), 0, 1.55, .56));
    g.add(en(caja(.07, .5, .06, n), .5, 1.95, .58)); g.add(en(caja(.07, .8, .06, n), .5, 1.0, .58));
    g.add(en(caja(.3, .3, .02, mat(0xff6b8b)), -.3, 2.0, .56));
  },
  estufa(g) {
    const m = mat(0xdfe6ea), n = mat(0x3a3340);
    g.add(en(caja(1.4, .85, 1, m), 0, .43, 0)); g.add(en(caja(1.42, .06, 1.02, n), 0, .9, 0));
    for (const [x, z] of [[-.35, -.25], [.35, -.25], [-.35, .25], [.35, .25]]) g.add(en(cil(.18, .18, .03, mat(0x222029), 10), x, .94, z));
    g.add(en(caja(1.0, .45, .04, n), 0, .42, .51)); g.add(en(caja(.8, .05, .05, mat(0xaab4bb)), 0, .7, .54));
  },
  mesa(g) {
    const m = mat(0xd9a066);
    g.add(en(caja(2.2, .12, 1.4, m), 0, .76, 0)); g.add(en(caja(2.0, .05, 1.2, mat(0xf3d3a8)), 0, .84, 0));
    for (const x of [-.95, .95]) for (const z of [-.55, .55]) g.add(en(caja(.12, .76, .12, m), x, .38, z));
  },
  silla(g) {
    const m = mat(0xb07a4a);
    g.add(en(caja(.7, .1, .7, m), 0, .5, 0)); g.add(en(caja(.7, .8, .1, m), 0, .95, -.3));
    for (const x of [-.28, .28]) for (const z of [-.28, .28]) g.add(en(caja(.08, .5, .08, m), x, .25, z));
  },
  horno(g) {
    const m = mat(0xf6d9c6), n = mat(0x4a3b52);
    g.add(en(caja(1.4, .95, 1, m), 0, .48, 0)); g.add(en(caja(1.42, .07, 1.02, mat(0xe9b894)), 0, .98, 0));
    g.add(en(caja(1.0, .55, .05, mat(0x2d2438, { emissive: 0xff8a3c, emissiveIntensity: .6 })), 0, .5, .51));
    g.add(en(caja(.9, .05, .06, n), 0, .85, .55));
    for (const x of [-.45, -.15, .15, .45]) g.add(en(cil(.06, .06, .05, mat(0xff6b8b), 6), x, .93, .52));
    const gal = ico(.08, mat(0xd9a05b)); gal.scale.y = .4; g.add(en(gal, -.2, 1.06, .1)); const gal2 = ico(.08, mat(0xc88a45)); gal2.scale.y = .4; g.add(en(gal2, .1, 1.06, -.1));
  },
  alacena(g) {
    const m = mat(0xf0d9b5), n = mat(0x6b5b7a);
    g.add(en(caja(1.8, 1.0, .5, m), 0, 0, 0));
    for (const x of [-.45, .45]) { g.add(en(caja(.82, .9, .04, mat(0xe3c597)), x, 0, .26)); g.add(en(cil(.04, .04, .05, n, 6), x * .15, 0, .3)); }
  },
  taza(g) { g.add(en(cil(.13, .1, .2, mat(0xffffff), 8), 0, .1, 0)); const a = new THREE.Mesh(new THREE.TorusGeometry(.06, .02, 4, 8), mat(0xffffff)); g.add(en(a, .15, .1, 0)); g.add(en(cil(.11, .11, .02, mat(0x7a4a2a), 8), 0, .19, 0)); },
  pastel(g) {
    g.add(en(cil(.28, .3, .22, mat(0xffd1dc), 10), 0, .11, 0)); g.add(en(cil(.29, .29, .05, mat(0xfdf8f2), 10), 0, .24, 0));
    g.add(en(ico(.06, mat(0xff4d6d)), 0, .32, 0)); g.add(en(cil(.02, .02, .14, mat(0xffd23f), 4), .12, .34, .05));
  },
  consola(g) {
    g.add(en(caja(.8, .14, .55, mat(0x4a3b52)), 0, .07, 0)); g.add(en(caja(.5, .03, .3, mat(0x2d2438)), 0, .15, 0));
    g.add(en(ico(.04, mat(0x3ecf8e)), .3, .15, .2));
  },
  pantalla(g) {
    const n = mat(0x2d2438);
    g.add(en(caja(2.6, 1.4, .12, n), 0, 1.5, 0)); g.add(en(conJueguito(planita(2.45, 1.25, .02, pantallaMat(0xb18cff))), 0, 1.5, .08));
    g.add(en(caja(1.2, .08, .5, n), 0, .5, 0)); g.add(en(caja(.12, .5, .12, n), 0, .75, 0));
    g.add(en(caja(1.6, .5, .6, mat(0x5b4a78)), 0, .25, 0));
  },
  arcade(g) {
    const m = mat(0x7c5cff), n = mat(0x2d2438);
    g.add(en(caja(1.2, 2.3, 1.0, m), 0, 1.15, 0)); g.add(en(caja(1.0, .7, .08, n), 0, 1.55, .5)); g.add(en(planita(.86, .56, .02, pantallaMat(0x6dffb2)), 0, 1.55, .55));
    g.add(en(caja(1.2, .15, .6, mat(0xff6b8b)), 0, .95, .5)); g.add(en(cil(.04, .04, .22, n, 6), -.25, 1.08, .55)); g.add(en(ico(.09, mat(0xffd23f)), -.25, 1.2, .55));
    for (const x of [.15, .35]) g.add(en(cil(.07, .07, .04, mat(x < .3 ? 0x3ecf8e : 0xff4d6d), 8), x, 1.04, .58));
    g.add(en(planita(1.0, .1, .02, pantallaMat(0xff6bd6)), 0, 2.15, .51));
  },
  puf(g) {
    const c = ico(.62, mat(0xff9a3c, { roughness: 1 }), 1); c.scale.set(1, .75, 1); g.add(en(c, 0, .42, 0));
  },
  escritorio(g) {
    const m = mat(0x3d3350), t = mat(0x5b4a78);
    g.add(en(caja(2.2, .1, 1, t), 0, .8, 0)); g.add(en(caja(.1, .8, .9, m), -1.0, .4, 0)); g.add(en(caja(.1, .8, .9, m), 1.0, .4, 0));
    g.add(en(caja(.9, .6, .06, mat(0x2d2438)), 0, 1.25, -.25)); g.add(en(conJueguito(planita(.8, .5, .02, pantallaMat(0x7fd0ff))), 0, 1.25, -.21));
    g.add(en(caja(.6, .03, .22, mat(0x6b5b7a)), 0, .87, .2)); g.add(en(caja(.1, .04, .14, mat(0xffd23f)), .6, .87, .2));
  },
  'silla-gamer'(g) {
    const n = mat(0x2d2438), r = mat(0xff4d6d, { roughness: 1 });
    g.add(en(caja(.9, .14, .9, r), 0, .55, 0)); g.add(en(caja(.85, 1.1, .16, r), 0, 1.15, -.4)); g.add(en(caja(.9, .3, .1, n), 0, 1.85, -.4));
    g.add(en(cil(.05, .05, .4, n, 6), 0, .3, 0));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, r = en(caja(.45, .05, .07, n), Math.cos(a) * .22, .06, Math.sin(a) * .22); r.rotation.y = -a; g.add(r); }
  },
  neon(g) {
    const t = pantallaMat(0xff6bd6), u = pantallaMat(0x6dd5ff);
    g.add(en(planita(1.8, .05, .04, t), 0, .3, 0)); g.add(en(planita(1.4, .05, .04, u), 0, -.3, 0));
    for (const x of [-.7, -.2, .3]) g.add(en(planita(.05, .5, .04, t), x, 0, 0)); g.add(en(planita(.4, .05, .04, u), .65, 0, 0));
  },
  poster(g) {
    g.add(en(caja(1, 1.4, .05, mat(0x2d2438)), 0, 0, 0)); g.add(en(planita(.88, 1.28, .02, mat(0x7c5cff)), 0, 0, .04));
    const e = new THREE.Mesh(new THREE.OctahedronGeometry(.25), mat(0xffd23f, { emissive: 0xffd23f, emissiveIntensity: .4 })); g.add(en(e, 0, .2, .08));
    g.add(en(planita(.6, .08, .02, mat(0xff6bd6)), 0, -.4, .06));
  },
  control(g) { g.add(en(caja(.4, .1, .24, mat(0x3a3340)), 0, .05, 0)); g.add(en(ico(.04, mat(0xff4d6d)), .1, .12, 0)); g.add(en(ico(.04, mat(0x3ecf8e)), .16, .12, .03)); g.add(en(cil(.04, .04, .03, mat(0xaab4bb), 6), -.12, .11, 0)); },
});

// 4.6: recámara (usan cil/ico, que se definen a media tabla)
Object.assign(FABRICAS, {
  cajonera(g) {
    const m = mat(0xc98a5a), frente = mat(0xe3c9a6), oro = mat(0xffd23f);
    g.add(en(caja(1.5, 1, .8, m), 0, .6, 0)); g.add(en(caja(1.56, .08, .84, mat(0xf0c391)), 0, 1.14, 0));
    for (const y of [.28, .6, .92]) { g.add(en(caja(1.34, .27, .04, frente), 0, y, .41)); for (const x of [-.3, .3]) g.add(en(ico(.045, oro), x, y, .45)); }
    for (const x of [-.66, .66]) for (const z of [-.32, .32]) g.add(en(caja(.1, .1, .1, m), x, .05, z));
  },
  perchero(g) {
    const m = mat(0x8a5a3a);
    g.add(en(cil(.36, .4, .1, m, 10), 0, .05, 0)); g.add(en(cil(.06, .07, 2.1, m), 0, 1.1, 0)); g.add(en(ico(.1, m), 0, 2.2, 0));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, brazo = cil(.03, .03, .34, m, 5); brazo.position.set(Math.sin(a) * .14, 1.9, Math.cos(a) * .14); brazo.rotation.set(Math.cos(a) * 1, 0, -Math.sin(a) * 1); g.add(brazo); }
    g.add(en(caja(.38, .85, .2, mat(0x6fb7d9, { roughness: 1 })), .12, 1.42, .27));        // abrigo
    g.add(en(caja(.14, .8, .08, mat(0xe8577a, { roughness: 1 })), -.27, 1.5, -.06));       // bufanda
    g.add(en(cil(.28, .28, .05, mat(0xcdb98a), 12), -.24, 1.98, .14).rotateZ(.5)); g.add(en(cil(.13, .16, .16, mat(0xcdb98a), 10), -.29, 2.07, .14).rotateZ(.5));   // sombrero
  },
  camagrande(g) { cama(g, 4, 3); },
});

Object.assign(FABRICAS, FABRICAS_JARDIN_SPA, FABRICAS_TEMPORADA);

// 4.9 (rendimiento): las partes quietas que se ven igual (tablas de la cerca, florecitas, arbustos…) se juntan en una sola
// malla = una llamada de dibujo. Se quedan aparte lo marcado (userData o nombre), lo transparente y lo escondido.
function fusionar(g, porMaterial = false) {
  g.updateMatrixWorld(true);
  const sueltas = [], marcados = new Set(), grupos = new Map();
  g.traverseVisible((o) => {
    if (!o.isMesh) return;
    if (o.isInstancedMesh || o.name || o.children.length || Object.keys(o.userData).length || o.material.transparent || o.matrixWorld.determinant() < 0) marcados.add(o.material);
    else sueltas.push(o);
  });
  for (const o of sueltas) {
    const m = o.material;
    // un material que cambia después (cama, pantalla) no se cambia por otro idéntico
    const aspecto = porMaterial || marcados.has(m) ? m.uuid : [m.type, m.color.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.side, m.flatShading, m.toneMapped, m.map?.uuid].join();
    const llave = [aspecto, o.castShadow, o.receiveShadow].join();
    if (!grupos.has(llave)) grupos.set(llave, []);
    grupos.get(llave).push(o);
  }
  const aLocal = g.matrixWorld.clone().invert();
  for (const lista of grupos.values()) {
    if (lista.length < 2) continue;
    const partes = lista.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(aLocal.clone().multiply(o.matrixWorld)));
    const junta = new THREE.Mesh(mergeGeometries(partes), lista[0].material);
    junta.castShadow = lista[0].castShadow; junta.receiveShadow = lista[0].receiveShadow;
    for (const p of partes) p.dispose();
    for (const o of lista) { o.removeFromParent(); o.geometry.dispose(); }
    g.add(junta);
  }
  return g;
}

export function crearMueble(tipo, op = {}) {
  const g = new THREE.Group();
  FABRICAS[tipo]?.(g, op);
  g.userData.tipo = tipo;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.sinSombra; o.receiveShadow = true; } });
  // lo que se mueve o se reconstruye (animar, abrir, plantar…) se queda en piezas sueltas
  const u = g.userData;
  return u.animar || u.usar || u.abrir || u.plantar ? g : fusionar(g, !!u.colorear);
}

// el cuarto: piso, paredes (papel tapiz), zoclo y ventana (la puerta es aparte: crearPuerta)
function textura(tam, dibujar) {
  const c = document.createElement('canvas'); c.width = c.height = tam; dibujar(c.getContext('2d'), tam);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function matPapel(e, noche) {
  const tinte = noche ? new THREE.Color(0.62, 0.6, 0.85) : new THREE.Color(1, 1, 1);
  if (e.color2) { const t = textura(64, (x, n) => { x.fillStyle = e.color; x.fillRect(0, 0, n, n); x.fillStyle = e.color2; x.fillRect(0, 0, n / 2, n); }); t.repeat.set(16, 1); return mat(0xffffff, { map: t, color: tinte }); }
  return mat(new THREE.Color(e.color).multiply(tinte));
}
function matPiso(e, tipo) {
  if (e.color2) { const t = textura(64, (x, n) => { x.fillStyle = e.color; x.fillRect(0, 0, n, n); x.fillStyle = e.color2; x.fillRect(0, 0, n / 2, n / 2); x.fillRect(n / 2, n / 2, n / 2, n / 2); }); t.repeat.set(10, 7); t.magFilter = THREE.NearestFilter; return mat(0xffffff, { map: t }); }
  return mat(e.color, { roughness: 1 });
}
// la puerta de la casa (3.10): una sola por cuarto. Al darle clic sale el menú "Desplazarte a…"; se arrastra como un mueble.
// Origen en el piso, centrada, mira a +z (en la pared del fondo); en la pared izquierda la gira cuarto.js.
export function crearPuerta() {
  const g = new THREE.Group(), m = mat(0xb9825a), marco = mat(0xf7f0ea), dorado = mat(0xffd23f), oscuro = mat(0x6a4a3a);
  g.add(en(caja(1.5, 2.65, .1, marco), 0, 1.33, 0));
  // 4.20: la hoja gira en su bisagra (x=-.65) y detrás queda el hueco donde se ve la foto viva del cuarto vecino (cuarto.js le pone la imagen)
  const hueco = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.5), new THREE.MeshBasicMaterial({ color: 0x2a2030 }));
  hueco.position.set(0, 1.25, .06); hueco.visible = false; hueco.userData.sinSombra = true; g.add(hueco);
  const hoja = new THREE.Group(); hoja.position.set(-.65, 0, .03); g.add(hoja);
  hoja.add(en(caja(1.3, 2.5, .12, m), .65, 1.25, 0));
  for (const y of [.55, 1.95]) hoja.add(en(caja(.9, .75, .03, mat(0xa87049)), .65, y, .07));       // tableros
  hoja.add(en(new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), mat(0xe8d9a0)), 1.1, 1.2, .09));
  g.userData.hoja = hoja; g.userData.hueco = hueco;
  // letrerito arriba con flechas ◀ ▶ para que se note que lleva a otros lados
  g.add(en(caja(.78, .2, .06, dorado), 0, 2.85, .02));
  for (const dx of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.07, .12, 3), oscuro); f.rotation.z = -dx * Math.PI / 2; g.add(en(f, dx * .26, 2.85, .07)); }
  g.userData.puerta = true;
  g.traverse((o) => { if (o.isMesh) o.userData.puerta = true; });
  return g;
}
// las ventanas (3.11): varios diseños; centradas en x=0, a la altura de y=2.4, mirando a +z (en la pared del fondo);
// en la pared izquierda las gira cuarto.js. El cristal y el marco se marcan con userData.ventana para poder darles clic.
export function crearVentana(estilo = 'clasica', noche = false, cortina = null, ancho = 2.9, fondo = false) {
  const g = new THREE.Group(), blanco = mat(0xffffff), madera = mat(0x8a5a3c);
  const cristal = () => mat(noche ? 0x24305e : 0x9fd8ff, { emissive: noche ? 0x111a40 : 0x6fb8ff, emissiveIntensity: .5 });
  const vidrio = (m) => { m.userData.vidrio = true; return m; };
  const vid = (w, h) => vidrio(planita(w, h, .05, cristal()));
  const luna = (x, y, r = .2) => { if (fondo) return new THREE.Group(); const l = new THREE.Mesh(new THREE.CircleGeometry(r, 10), mat(0xfff5c0, { emissive: 0xfff1a0, emissiveIntensity: 1 })); return en(l, x, y, .04); };
  const Y = 2.4;
  if (estilo === 'redonda') {
    const c = vidrio(new THREE.Mesh(new THREE.CircleGeometry(.72, 18), cristal())); g.add(en(c, 0, Y, .01));
    g.add(en(new THREE.Mesh(new THREE.TorusGeometry(.76, .08, 6, 20), mat(0xd9a066)), 0, Y, .04));
    g.add(en(caja(1.5, .06, .06, blanco), 0, Y, .05)); g.add(en(caja(.06, 1.5, .06, blanco), 0, Y, .05));
    if (noche) g.add(luna(-.25, Y + .3, .16));
  } else if (estilo === 'arco') {
    g.add(en(vid(1.5, 1.2), 0, Y - .15, 0));
    const t = vidrio(new THREE.Mesh(new THREE.CircleGeometry(.75, 16, 0, Math.PI), cristal())); g.add(en(t, 0, Y + .45, .01));
    g.add(en(new THREE.Mesh(new THREE.TorusGeometry(.8, .08, 6, 14, Math.PI), blanco), 0, Y + .45, .04));
    for (const x of [-.78, .78]) g.add(en(caja(.1, 1.2, .1, blanco), x, Y - .15, .04));
    g.add(en(caja(1.9, .1, .22, mat(0xcfc4b8)), 0, Y - .8, .1)); g.add(en(caja(.06, 1.95, .06, blanco), 0, Y + .05, .05));
    if (noche) g.add(luna(.3, Y + .6, .15));
  } else if (estilo === 'grande') {
    g.add(en(vid(2.8, 1.6), 0, Y, 0));
    for (const x of [-1.42, -.47, .47, 1.42]) g.add(en(caja(.1, 1.7, .1, blanco), x, Y, .04));
    for (const y of [Y - .85, Y + .85]) g.add(en(caja(2.95, .1, .1, blanco), 0, y, .04));
    g.add(en(caja(3.0, .12, .3, madera), 0, Y - .95, .14));
    for (const x of [-.9, .2]) { g.add(en(caja(.3, .18, .2, mat(0xc6694a)), x, Y - .82, .14)); g.add(en(new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), mat(0x6fbf6a)), x, Y - .62, .14)); }
    if (noche) g.add(luna(-.9, Y + .35));
  } else if (estilo === 'vitral') {
    const cols = [0xe8577a, 0xffd23f, 0x6dd5ff, 0x7bd88f, 0xb08cff, 0xff9a5a];
    g.add(en(caja(1.75, 2.1, .08, mat(0x5a3a2c)), 0, Y, 0));
    let k = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const col = cols[k++ % cols.length]; g.add(en(planita(.46, .46, .05, mat(col, { emissive: col, emissiveIntensity: noche ? .15 : .6, ...(fondo ? { transparent: true, opacity: .4 } : {}) })), (i - 1) * .53, Y + (j - 1.5) * .5, .05)); }
    if (fondo) g.add(en(vidrio(planita(1.6, 1.96, .01, cristal())), 0, Y, .045));
  } else if (estilo === 'persiana') {
    g.add(en(vid(1.9, 1.5), 0, Y, 0));
    for (const y of [Y - .78, Y + .78]) g.add(en(caja(2.05, .08, .1, blanco), 0, y, .04));
    for (const x of [-1, 1]) g.add(en(caja(.08, 1.6, .1, blanco), x, Y, .04));
    for (let i = 0; i < 6; i++) g.add(en(caja(1.8, .07, .05, mat(0xf3e2c4)), 0, Y + .7 - i * .12, .08));
    g.add(en(caja(.02, .5, .02, mat(0xa87049)), .85, Y - .1, .1)); g.add(en(new THREE.Mesh(new THREE.SphereGeometry(.05, 6, 5), mat(0xa87049)), .85, Y - .38, .1));
    if (noche) g.add(luna(.2, Y - .25, .16));
  } else {   // clásica: la de siempre
    g.add(en(vid(1.9, 1.5), 0, Y, 0));
    for (const y of [1.62, 3.18]) g.add(en(caja(2.05, .08, .1, blanco), 0, y, .03));
    for (const x of [-1, 1, 0]) g.add(en(caja(.08, 1.6, .1, blanco), x, Y, .03));
    if (noche) g.add(luna(-.5, 2.8, .22));
  }
  if (cortina?.color) {   // ancho = lo que ocupa la ventana con todo y cortinas
    const tela = mat(noche ? cortina.noche : cortina.color, { roughness: 1 });
    for (const lado of [-1, 1]) { const c = caja(.38, 2.1, .12, tela); c.rotation.x = -lado * .06; g.add(en(c, lado * (ancho / 2 - .2), 2.35, .12)); }
    g.add(en(caja(ancho, .08, .12, madera), 0, 3.45, .12));
  }
  g.userData.ventana = true;
  g.traverse((o) => { if (o.isMesh) o.userData.ventana = true; });
  return g;
}
// reparte una sola imagen entre los vidrios de la ventana (el arco son dos piezas) y devuelve su ancho / alto
export function vidriosDe(g) {
  const vidrios = g.children.filter((o) => o.userData.vidrio), caja3 = new THREE.Box3();
  for (const o of vidrios) { o.updateMatrix(); o.geometry.computeBoundingBox(); caja3.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); }
  const t = caja3.getSize(new THREE.Vector3());
  for (const o of vidrios) {
    const p = o.geometry.attributes.position, uv = o.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + o.position.x - caja3.min.x) / t.x, (p.getY(i) + o.position.y - caja3.min.y) / t.y);
  }
  return { vidrios, aspecto: t.x / t.y };
}
export function crearCuarto(noche, op = {}) {
  const { papel = { color: '#ffe3d3' }, piso: pisoE = { color: '#e8c39a' }, tipo = 'dormitorio', puerta = null, estiloCuarto, frente = 3.5 } = op;
  const largo = 3.5 + frente, medio = (frente - 3.5) / 2;   // el jardín crece hacia el frente
  const g = new THREE.Group();
  const pisoM = matPiso(pisoE);
  const piso = new THREE.Mesh(new THREE.BoxGeometry(10, .2, largo), pisoM); piso.position.set(0, -.1, medio); piso.receiveShadow = true; piso.name = 'piso'; g.add(piso);
  if (!pisoE.color2 && tipo !== 'cocina') for (let i = -4; i <= 4; i += 2) g.add(en(planita(.03, .01, largo, mat(new THREE.Color(pisoE.color).multiplyScalar(.9))), i, .005, medio));
  const pared = matPapel(papel, noche), zoclo = mat(0xf7f0ea);
  const fondo = planita(10, 4.4, .2, pared); fondo.receiveShadow = true; g.add(en(fondo, 0, 2.2, -3.6));
  const izq = planita(.2, 4.4, largo + .2, pared); izq.receiveShadow = true; g.add(en(izq, -5.1, 2.2, medio));
  g.add(en(planita(10, .25, .05, zoclo), 0, .12, -3.48));
  g.add(en(planita(.05, .25, largo, zoclo), -4.98, .12, medio));
  // detalles propios de cada cuarto
  if (tipo === 'cocina') {
    const az = textura(64, (x, n) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, n, n); x.strokeStyle = '#9ad6c8'; x.lineWidth = 4; x.strokeRect(2, 2, n - 4, n - 4); });
    az.repeat.set(20, 3); az.magFilter = THREE.NearestFilter; g.add(en(planita(10, 1.2, .04, mat(0xffffff, { map: az })), 0, .8, -3.47));
  }
  if (tipo === 'juegos') {
    const n1 = mat(0xff6bd6, { emissive: 0xff6bd6, emissiveIntensity: 1 }), n2 = mat(0x6dd5ff, { emissive: 0x6dd5ff, emissiveIntensity: 1 });
    g.add(en(planita(10, .07, .05, n1), 0, 4.1, -3.47)); g.add(en(planita(10, .07, .05, n2), 0, 3.95, -3.47));
    g.add(en(planita(.05, .07, 7, n1), -4.98, 4.1, 0));
  }
  const extra = CUARTOS_EXTRA[tipo]?.(g, noche, puerta, { arbustosFijos: op.arbustosFijos, frente }) || {};
  // ventana en la pared izquierda
  g.userData.sinVentana = !!extra.sinVentana;
  if (!extra.sinVentana && !op.ventanaMovible) {
    const marco = mat(0xffffff);
    const vidrio = planita(.05, 1.5, 1.9, mat(noche ? 0x24305e : 0x9fd8ff, { emissive: noche ? 0x111a40 : 0x6fb8ff, emissiveIntensity: .5 }));
    g.add(en(vidrio, -4.98, 2.4, -.6));
    for (const y of [1.62, 3.18]) g.add(en(caja(.1, .08, 2.05, marco), -4.95, y, -.6));
    for (const z of [-1.6, .4, -.6]) g.add(en(caja(.1, 1.6, .08, marco), -4.95, 2.4, z));
    const tela = mat(noche ? 0x6f63a8 : 0xffb4c8, { roughness: 1 });
    for (const z of [-1.85, .65]) { const c = caja(.12, 2.1, .38, tela); c.rotation.x = z > 0 ? -.06 : .06; g.add(en(c, -4.9, 2.35, z)); }
    g.add(en(caja(.12, .08, 2.9, mat(0x8a5a3c)), -4.9, 3.45, -.6));
    if (noche) { const luna = en(new THREE.Mesh(new THREE.CircleGeometry(.22, 10), mat(0xfff5c0, { emissive: 0xfff1a0, emissiveIntensity: 1 })), -4.94, 2.8, -1.1); luna.rotation.y = Math.PI / 2; g.add(luna); }
  }
  return fusionar(g);
}

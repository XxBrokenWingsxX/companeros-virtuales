// Personajes en el estilo low poly de los videos de David (skill animacion-lowpoly-3d):
// esferas "peluditas" con vértices movidos y sombreado plano.
// makeCapi()/animateCapi() son el "Capi constructor" de esa skill, copiado tal cual:
// no cambiar su diseño sin que David lo pida.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let seed = 11;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const flat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8, metalness: 0, ...o });
export function jitter(geo, amt) {
  // Las costuras y polos de una esfera repiten vértices en el mismo lugar; todos deben moverse IGUAL o se abren rendijas
  // (3.12: antes "-0.000" y "0.000" eran llaves distintas y se veían rayitas transparentes). Se sigue gastando rnd() por
  // cada llave vieja para que el resto de los modelos quede idéntico a como estaba.
  const p = geo.attributes.position, m = new Map(), crudo = new Set();
  const n = (v) => Math.round(v * 1000) / 1000 + 0;   // +0 vuelve 0 el -0
  for (let i = 0; i < p.count; i++) {
    const k0 = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(n).join();
    let d = null;
    if (!crudo.has(k0)) { crudo.add(k0); d = [(rnd() - .5) * amt, (rnd() - .5) * amt, (rnd() - .5) * amt]; }
    if (!m.has(k)) m.set(k, d || [0, 0, 0]);
    const e = m.get(k); p.setXYZ(i, p.getX(i) + e[0], p.getY(i) + e[1], p.getZ(i) + e[2]);
  }
  geo.computeVertexNormals(); return geo;
}
const mesh = (g, m) => new THREE.Mesh(g, m);

// ---- Capi constructor (castor de peluche de David, versión constructor) ----
export function makeCapi() {
  const FUR = 0xb5642b, PAW = 0x5e3426, NOSE = 0x5a3024, TAILC = 0x5d5c66, TOOTH = 0xf3ead8;
  const fuzzy = (r, c, seg = 15, amt = .07) => mesh(jitter(new THREE.SphereGeometry(r, seg, Math.round(seg * .8)), r * amt), flat(c, { roughness: 1 }));
  const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const g = new THREE.Group(), b = new THREE.Group(); g.add(b); const rig = { b };
  const body = fuzzy(1, FUR); body.scale.set(1, 1.12, .92); body.position.y = 1.05; b.add(body);
  const head = new THREE.Group(); head.position.y = 2.2; b.add(head); rig.head = head;
  const hd = fuzzy(.92, FUR); hd.scale.set(1.1, .95, .95); head.add(hd);
  for (const s of [-1, 1]) head.add(at(fuzzy(.42, FUR, 8), s * .4, -.18, .5));
  const nose = fuzzy(.34, NOSE, 10, .03); nose.scale.set(1.15, .9, .85); nose.position.set(0, -.02, .88); head.add(nose);
  const tooth = new THREE.Group(); tooth.position.set(0, -.5, .8); head.add(tooth); rig.tooth = tooth;
  tooth.add(mesh(new RoundedBoxGeometry(.3, .2, .06, 1, .03), flat(TOOTH)));
  tooth.add(at(mesh(new THREE.BoxGeometry(.015, .18, .07), new THREE.MeshBasicMaterial({ color: 0x8a7d6a })), 0, -.01, 0));
  rig.eyes = [];
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(.085, 8, 6), flat(0x120c0a, { roughness: .2 })); e.position.set(s * .4, .2, .74); head.add(e);
    const h = mesh(new THREE.SphereGeometry(.025, 5, 3), new THREE.MeshBasicMaterial({ color: 0xffffff })); h.position.set(s * .4 + .03, .24, .82); head.add(h);
    rig.eyes.push(e, h);
    const bl = new THREE.Mesh(new THREE.CircleGeometry(.09, 10), new THREE.MeshBasicMaterial({ color: 0xf4a08e, transparent: true, opacity: .8 }));
    bl.position.set(s * .62, -.08, .66); bl.rotation.y = s * .6; head.add(bl);
  }
  rig.ears = [];
  for (const s of [-1, 1]) { const e = fuzzy(.17, PAW, 7, .03); e.scale.z = .55; e.position.set(s * .72, .55, -.05); e.rotation.z = -s * .3; head.add(e); rig.ears.push(e); }
  const hat = new THREE.Group(); hat.position.set(0, .5, -.02); head.add(hat); rig.casco = hat;
  const dome = mesh(new THREE.SphereGeometry(.72, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(0xf2c14e, { roughness: .5 })); dome.scale.set(1.08, .75, 1); hat.add(dome);
  const brim = mesh(new THREE.CylinderGeometry(.9, .9, .06, 16), flat(0xe0ae3a, { roughness: .5 })); brim.scale.set(1.05, 1, 1.1); brim.position.z = .08; hat.add(brim);
  const ridge = mesh(new THREE.BoxGeometry(.12, .08, 1.2), flat(0xe0ae3a)); ridge.position.y = .52; hat.add(ridge);
  rig.arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .5, 1.62, .78); a.rotation.set(-1.2, 0, 0); b.add(a);
    const up = fuzzy(.22, FUR, 8); up.scale.set(1, 1.7, 1); up.position.set(s * .08, -.25, .05); a.add(up);
    a.add(at(fuzzy(.17, PAW, 8, .03), s * .12, -.6, .12)); rig.arms.push(a);
  }
  const log = new THREE.Group(); log.position.set(0, 1.35, .95); log.rotation.z = Math.PI / 2; b.add(log); rig.log = log;
  log.add(mesh(jitter(new THREE.CylinderGeometry(.2, .22, 1.9, 8), .02), flat(0x7a4a2b)));
  for (const s of [-1, 1]) { const ring = mesh(new THREE.CircleGeometry(.2, 8), flat(0xd9b27c)); ring.position.y = s * .951; ring.rotation.x = -s * Math.PI / 2; log.add(ring); }
  const leaf = mesh(jitter(new THREE.OctahedronGeometry(.14, 0), .02), flat(0x7cc36e)); leaf.scale.set(1.4, .4, .8); leaf.position.set(.24, .4, 0); log.add(leaf);
  rig.feet = [];
  for (const s of [-1, 1]) { const f = fuzzy(.26, PAW, 8, .03); f.scale.set(1, .6, 1.35); f.position.set(s * .45, .14, .55); g.add(f); rig.feet.push(f); }
  const tail = new THREE.Group(); tail.position.set(0, .18, -.75); g.add(tail); rig.tail = tail;
  const tl = fuzzy(.62, TAILC, 10, .05); tl.scale.set(1.0, .3, 1.25); tl.position.z = -.6; tail.add(tl);
  g.userData.rig = rig; return g;
}
// salto: 0..1 dentro de un brinco (0 = quieto). Al hablar, el diente se mueve como boca.
export function animateCapi(c, t, talk = false, salto = 0) {
  const r = c.userData.rig, j = Math.sin(Math.PI * salto);
  r.b.position.y = Math.abs(Math.sin(t * 2.2)) * .04 + j * .6; r.b.rotation.z = Math.sin(t * 1.1) * .03;
  r.head.rotation.y = Math.sin(t * .7) * .15; r.head.rotation.z = Math.sin(t * .9) * .04;
  r.tail.rotation.y = Math.sin(t * 1.6) * .15; r.tail.rotation.x = -j * .9; r.feet.forEach(f => f.position.y = .14 + j * .4);
  r.ears.forEach((e, i) => e.rotation.x = ((t + i * .7) % 5) < .18 ? .4 : 0);
  const blink = (t % 3.9) < .13; r.eyes.forEach(e => e.scale.y = blink ? .15 : 1);
  r.log.rotation.x = Math.sin(t * 1.3) * .05; r.log.position.y = 1.35 + Math.sin(t * 2.2) * .03 + j * .2;
  r.tooth.position.y = -.5 - (talk ? Math.max(0, Math.sin(t * 13)) * .06 : 0);
}

// ---- Peluches de David (los amigos de Capi), en el mismo estilo peludito y facetado.
// Todos comparten piezas de rig: b (cuerpo), head, eyes, arms, feet, ears, tail.
const fz = (r, c, seg = 15, amt = .07) => mesh(jitter(new THREE.SphereGeometry(r, seg, Math.round(seg * .8)), r * amt), flat(c, { roughness: 1 }));
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const sc = (o, x, y, z) => { o.scale.set(x, y, z); return o; };
const basic = (c) => new THREE.MeshBasicMaterial({ color: c });
function ojos(parent, rig, pts, r = .09) {
  for (const [x, y, z] of pts) {
    const e = mesh(new THREE.SphereGeometry(r, 8, 6), flat(0x120c0a, { roughness: .2 })); e.position.set(x, y, z); parent.add(e);
    const h = mesh(new THREE.SphereGeometry(r * .3, 5, 3), basic(0xffffff)); h.position.set(x + r * .35, y + r * .45, z + r * .85); parent.add(h);
    rig.eyes.push(e, h);
  }
}
function rubor(parent, pts, r = .09, color = 0xf4a08e) {
  for (const [x, y, z, ry] of pts) {
    const bl = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8 }));
    bl.position.set(x, y, z); bl.rotation.y = ry; parent.add(bl);
  }
}
function sonrisa(parent, x, y, z, w = .08, color = 0x2a1a14, rx = 0) {
  const m = mesh(new THREE.TorusGeometry(w, w * .2, 3, 8, Math.PI), basic(color)); m.rotation.set(rx, 0, Math.PI); m.position.set(x, y, z); parent.add(m); return m;
}
const nuevoRig = () => { const g = new THREE.Group(), b = new THREE.Group(); g.add(b); return [g, b, { b, head: null, eyes: [], arms: [], feet: [], ears: [], tail: null }]; };

// Tibu: el tiburón grandote, azul acero con panza blanca. Mira hacia +Z (la nariz).
function makeTibu() {
  const [g, b, rig] = nuevoRig(); const AZUL = 0x557f97, PANZA = 0xeee6dc;
  b.add(at(sc(fz(1, AZUL, 16), .78, .68, 1.65), 0, .82, 0));
  b.add(at(sc(fz(1, PANZA, 14, .05), .72, .56, 1.52), 0, .56, .12));
  // dientitos
  for (let i = -2; i <= 2; i++) { const d = mesh(new THREE.ConeGeometry(.05, .1, 3), flat(0xffffff)); d.rotation.x = Math.PI; d.position.set(i * .09, .52, 1.52 - Math.abs(i) * .03); b.add(d); }
  ojos(b, rig, [[-.55, .95, 1.05], [.55, .95, 1.05]], .1);
  for (const e of rig.eyes) e.position.x += Math.sign(e.position.x) * .05;
  // branquias
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const l = mesh(new THREE.BoxGeometry(.02, .32 - k * .03, .02), basic(0x1d2a33)); l.position.set(s * .74, .9, .25 - k * .14); b.add(l); }
  // aleta de arriba
  const dor = mesh(jitter(new THREE.ConeGeometry(.32, .75, 4), .03), flat(AZUL, { roughness: 1 })); dor.scale.set(.35, 1, 1.2); dor.rotation.x = -.45; dor.position.set(0, 1.55, -.15); b.add(dor);
  // aletas de los lados (hacen de bracitos)
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .62, .66, .45); b.add(a);
    const f = sc(fz(.42, AZUL, 10), .36, 1.05, .6); f.position.set(s * .25, -.2, 0); f.rotation.z = s * 1.0; a.add(f);
    rig.arms.push(a);
  }
  // cola
  const tail = new THREE.Group(); tail.position.set(0, .85, -1.55); b.add(tail); rig.tail = tail;
  tail.add(at(sc(fz(.35, AZUL, 9), .5, .55, 1), 0, 0, -.25));
  const up = sc(fz(.5, AZUL, 9), .22, 1, .45); up.position.set(0, .45, -.6); up.rotation.x = -.6; tail.add(up);
  const dn = sc(fz(.35, AZUL, 9), .22, 1, .45); dn.position.set(0, -.3, -.55); dn.rotation.x = .6; tail.add(dn);
  g.userData.rig = rig; return g;
}

// Zana: zanahoria gordita con un osito asomándose.
function makeZana() {
  const [g, b, rig] = nuevoRig(); const NAR = 0xff6d12, CAFE = 0x7a4a2c;
  const geo = jitter(new THREE.SphereGeometry(1, 16, 14), .05);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = y < 0 ? 1 + y * .3 : 1; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k); }
  geo.computeVertexNormals();
  b.add(at(sc(mesh(geo, flat(NAR, { roughness: 1 })), .95, 1.5, .8), 0, 1.5, 0));
  // rayitas de zanahoria
  for (const [x, y, w] of [[-.25, 1.25, .3], [.3, 1.0, .28], [-.15, .7, .26]]) { const l = mesh(new THREE.BoxGeometry(w, .035, .03), basic(0x3a1c0c)); l.position.set(x, y, .76 - Math.abs(x) * .15 - (1.4 - y) * .08); b.add(l); }
  // hojitas
  const top = new THREE.Group(); top.position.set(0, 3.05, 0); b.add(top); rig.ears.push(top);
  for (let k = 0; k < 5; k++) { const l = mesh(jitter(new THREE.OctahedronGeometry(.27, 0), .03), flat(k % 2 ? 0x93c95a : 0xa7d86c)); l.scale.set(1.4, .55, .9); l.position.set((k - 2) * .2, .05 + (k === 2 ? .18 : k % 2 ? .02 : .08), (k % 2) * .04); l.rotation.z = (k - 2) * .5; top.add(l); }
  // osito
  const head = new THREE.Group(); head.position.set(0, 2.35, .48); b.add(head); rig.head = head;
  head.add(sc(fz(.55, CAFE, 13), 1.15, .95, .85));
  for (const s of [-1, 1]) { const e = sc(fz(.17, CAFE, 10), 1, 1, .6); e.position.set(s * .5, .45, 0); head.add(e); rig.ears.push(e); }
  head.add(at(sc(fz(.2, 0xf6e7d4, 8, .03), 1.3, .9, .7), 0, -.15, .44));
  head.add(at(sc(fz(.06, 0x5a3020, 6, .02), 1.4, 1, 1), 0, -.07, .6));
  sonrisa(head, 0, -.2, .58, .045);
  ojos(head, rig, [[-.24, .08, .45], [.24, .08, .45]], .065);
  rubor(head, [[-.42, -.08, .38, -.6], [.42, -.08, .38, .6]], .08);
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * .38, 1.95, .72); b.add(a); a.add(sc(fz(.15, CAFE, 7), 1.2, .8, .8)); rig.arms.push(a); }
  g.userData.rig = rig; return g;
}

// Cala: calabaza de gajos con su tallito y hojita.
function makeCala() {
  const [g, b, rig] = nuevoRig(); const NAR = 0xff7a1a;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gajo = sc(fz(1, i % 2 ? NAR : 0xf86e12, 14, .03), .58, .92, .66);
    gajo.position.set(Math.sin(a) * .78, 1.0, Math.cos(a) * .7); gajo.rotation.y = a; b.add(gajo);
  }
  b.add(at(sc(fz(1, 0xf06a12, 12), 1.05, .9, .95), 0, 1.0, 0));
  const head = new THREE.Group(); head.position.set(0, 1.0, 0); b.add(head); rig.head = head;
  const tallo = new THREE.Group(); tallo.position.set(-.05, 1.85, 0); b.add(tallo); rig.ears.push(tallo);
  tallo.add(at(mesh(jitter(new THREE.CylinderGeometry(.13, .2, .45, 6), .02), flat(0x6e4426)), 0, .2, 0));
  tallo.add(at(mesh(jitter(new THREE.CylinderGeometry(.09, .13, .3, 6), .02), flat(0x7d5230)), .09, .5, 0)).rotation.z = -.4;
  const hoja = mesh(jitter(new THREE.OctahedronGeometry(.28, 0), .03), flat(0x5f8a4e)); hoja.scale.set(1.5, .4, .9); hoja.position.set(.35, .15, .05); hoja.rotation.z = -.3; tallo.add(hoja);
  ojos(head, rig, [[-.34, .15, 1.28], [.34, .15, 1.28]], .085);
  sonrisa(head, 0, -.05, 1.3, .07);
  rubor(head, [[-.62, -.05, 1.18, -.4], [.62, -.05, 1.18, .4]], .1);
  for (const s of [-1, 1]) { const f = sc(fz(.27, 0xd85a10, 9), 1.2, .5, 1.3); f.position.set(s * .45, .1, .6); g.add(f); rig.feet.push(f); }
  g.userData.rig = rig; return g;
}

// Flan: perrito amarillo, redondito, con orejas caídas y boina café.
function makeFlan() {
  const [g, b, rig] = nuevoRig(); const AMA = 0xffd94f, CAFE = 0x6b3a22;
  b.add(at(sc(fz(1, AMA, 16), 1.08, 1.0, .95), 0, 1.15, 0));
  const head = new THREE.Group(); head.position.set(0, 1.2, 0); b.add(head); rig.head = head;
  const boina = new THREE.Group(); boina.position.set(0, .88, -.05); head.add(boina); rig.casco = boina;
  boina.add(sc(fz(.78, CAFE, 13, .05), 1.05, .38, .95));
  boina.add(at(mesh(new THREE.CylinderGeometry(.05, .07, .2, 5), flat(CAFE)), 0, .32, 0));
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * .9, .55, .1); head.add(e);
    const o = sc(fz(.33, AMA, 11), 1, 1.9, .85); o.position.set(s * .12, -.45, 0); o.rotation.z = s * .18; e.add(o); rig.ears.push(e);
  }
  ojos(head, rig, [[-.42, .05, .86], [.42, .05, .86]], .085);
  head.add(at(sc(fz(.09, 0x1a1210, 6, .02), 1.3, 1, .8), 0, -.1, .95));
  for (const s of [-1, 1]) sonrisa(head, s * .12, -.26, .92, .12, 0x1a1210, -.2);
  rubor(head, [[-.62, -.1, .72, -.6], [.62, -.1, .72, .6]], .09, 0xffb08a);
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * .95, .8, .25); b.add(a); a.add(at(sc(fz(.2, AMA, 8), 1, 1.4, 1), 0, -.18, 0)); rig.arms.push(a); }
  for (const s of [-1, 1]) { const f = sc(fz(.28, AMA, 9), 1, .7, 1.4); f.position.set(s * .42, .18, .65); g.add(f); rig.feet.push(f); }
  g.userData.rig = rig; return g;
}

// Yemita: huevo estrellado con carita y su yemita bebé.
function makeYemita() {
  const [g, b, rig] = nuevoRig(); const CLARA = 0xf3f1ec, YEMA = 0xffd52e;
  b.add(at(sc(fz(1, CLARA, 20, .06), 1.45, .38, 1.35), 0, .36, 0));
  for (const [x, z, r] of [[-1.1, .5, .38], [1.0, -.55, .42], [-.6, -1.0, .34], [.5, 1.05, .36]]) b.add(at(sc(fz(r, CLARA, 10, .05), 1.2, .55, 1.2), x, .2, z));
  const head = new THREE.Group(); head.position.set(0, .55, .15); b.add(head); rig.head = head;
  head.add(sc(fz(.78, YEMA, 14, .04), 1.1, .78, .95));
  ojos(head, rig, [[-.38, .18, .66], [.38, .18, .66]], .055);
  // boquita "=" ondulada rosita
  for (const y of [.1, .02]) { const m = mesh(new THREE.BoxGeometry(.18, .025, .02), basic(0xe0708a)); m.position.set(0, y, .72); head.add(m); }
  rubor(head, [[-.55, .05, .55, -.6], [.55, .05, .55, .6]], .12, 0xffa13a);
  // yemita bebé (se asoma por la orilla)
  const bebe = new THREE.Group(); bebe.position.set(1.15, .55, .45); b.add(bebe); rig.arms.push(bebe);
  bebe.add(sc(fz(.34, YEMA, 10), 1.1, .85, 1));
  { const br = mesh(new THREE.SphereGeometry(.05, 5, 3), basic(0xfff3a0)); br.position.set(-.12, .2, .22); bebe.add(br); }
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.03, 5, 4), basic(0x2a1a14)); e.position.set(s * .09, .05, .26); bebe.add(e); rig.eyes.push(e); }
  rubor(bebe, [[0, -.04, .27, 0]], .035, 0xff9a9a);
  g.userData.rig = rig; return g;
}

// Balli: ballenita tejida chiquita, azul con panza crema, aletitas y colita.
function makeBolita() {
  const [g, b, rig] = nuevoRig(); const AZUL = 0x22b5d6, CREMA = 0xece0c4;
  b.add(at(fz(1, AZUL, 12, .05), 0, 1.0, 0));
  const panza = sc(fz(.9, CREMA, 12, .04), 1.0, .68, .66); panza.position.set(0, .6, .52); b.add(panza);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0); b.add(head); rig.head = head;
  ojos(head, rig, [[-.55, .12, .72], [.55, .12, .72]], .13);
  rubor(head, [[-.7, -.12, .62, -.8], [.7, -.12, .62, .8]], .1);
  // aletita de arriba
  const aleta = new THREE.Group(); aleta.position.set(0, 1.88, -.2); b.add(aleta); rig.ears.push(aleta);
  const ad = sc(mesh(jitter(new THREE.ConeGeometry(.32, .6, 4), .02), flat(AZUL, { roughness: 1 })), .45, 1, 1.1); ad.rotation.x = -.45; aleta.add(ad);
  // aletitas de los lados (sus bracitos)
  for (const s2 of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s2 * .9, .75, .2); b.add(a);
    const f = sc(fz(.55, AZUL, 9, .04), .34, .85, .65); f.position.set(s2 * .32, -.15, 0); f.rotation.z = s2 * 1.05; a.add(f);
    rig.arms.push(a);
  }
  // colita de ballena: dos lóbulos que salen por detrás y se asoman a los lados
  const tail = new THREE.Group(); tail.position.set(0, .9, -.8); b.add(tail); rig.tail = tail;
  const tallo = sc(fz(.32, AZUL, 8), .7, .6, 1.1); tallo.position.set(0, .25, -.2); tallo.rotation.x = .7; tail.add(tallo);
  for (const s2 of [-1, 1]) {
    const l = sc(fz(.42, AZUL, 8, .04), 1, .26, .62); l.position.set(s2 * .36, .72, -.38); l.rotation.set(-1.1, s2 * .4, s2 * .5); tail.add(l);
  }
  g.userData.rig = rig; return g;
}

// Murlocito: baby murloc gordito, azul, con casco y hombrera dorados con rojo, aletas de oreja,
// cresta verde, ojos amarillos que brillan y su lancita (la abraza como Capi su tronco).
function makeMurloc() {
  const [g, b, rig] = nuevoRig();
  const AZUL = 0x3aa2c6, AZUL2 = 0x2b7fa3, PANZA = 0xa6dceb, ORO = 0xe0b44c, ROJO = 0x9a3f1e, VERDE = 0x3f8a3c;
  b.add(at(sc(fz(1, AZUL, 15), 1.08, 1.0, .95), 0, 1.0, 0));
  b.add(at(sc(fz(.7, PANZA, 13, .025), 1.0, .95, .46), 0, .88, .72));
  const head = new THREE.Group(); head.position.y = 2.1; b.add(head); rig.head = head;
  head.add(sc(fz(.95, AZUL, 15), 1.18, .88, 1.0));
  // bocota abierta con dientitos
  const boca = mesh(new THREE.SphereGeometry(.42, 10, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), basic(0x5a1f2a));
  boca.scale.set(1.25, .55, .4); boca.position.set(0, -.22, .78); head.add(boca);
  for (let i = -2; i <= 2; i++) { const d = mesh(new THREE.ConeGeometry(.045, .1, 3), flat(0xfaf6ea)); d.rotation.x = Math.PI; d.position.set(i * .12, -.27, .93 - Math.abs(i) * .03); head.add(d); }
  // ojos amarillos brillantes a los lados
  for (const s of [-1, 1]) {
    const ojo = mesh(new THREE.SphereGeometry(.23, 10, 8), new THREE.MeshStandardMaterial({ color: 0xdff05a, emissive: 0xb8d030, emissiveIntensity: .6, flatShading: true }));
    ojo.scale.set(1, 1.1, .8); ojo.position.set(s * .6, .08, .7); head.add(ojo);
    const pupila = mesh(new THREE.SphereGeometry(.08, 8, 6), flat(0x120c0a, { roughness: .2 })); pupila.position.set(s * .64, .08, .88); head.add(pupila);
    const brillo = mesh(new THREE.SphereGeometry(.03, 5, 3), basic(0xffffff)); brillo.position.set(s * .64 + .03, .12, .95); head.add(brillo);
    rig.eyes.push(ojo, pupila, brillo);
  }
  rubor(head, [[-.85, -.12, .5, -.9], [.85, -.12, .5, .9]], .1);
  // aletas-oreja
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * .95, .2, -.05); head.add(e); rig.ears.push(e);
    const f = mesh(jitter(new THREE.ConeGeometry(.3, .9, 4), .03), flat(AZUL, { roughness: 1 }));
    f.scale.set(1, 1, .35); f.position.set(s * .35, .2, 0); f.rotation.z = -s * 1.15; e.add(f);
  }
  // cresta verde que asoma detrás del casco
  for (const [x, hgt, rz] of [[-.12, 1.0, .25], [.15, .75, -.2]]) {
    const c = mesh(jitter(new THREE.ConeGeometry(.16, hgt, 4), .02), flat(VERDE, { roughness: 1 }));
    c.scale.set(1, 1, .3); c.position.set(x, .95, -.35); c.rotation.set(-.5, 0, rz); head.add(c);
  }
  // casco dorado con rojo
  const casco = new THREE.Group(); casco.position.set(0, .58, .02); casco.rotation.x = .12; head.add(casco); rig.casco = casco;
  casco.add(sc(mesh(new THREE.SphereGeometry(.86, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(ROJO, { roughness: .5 })), 1.15, .62, 1.05));
  const aro = mesh(new THREE.TorusGeometry(.9, .09, 5, 16), flat(ORO, { metalness: .5, roughness: .35 })); aro.rotation.x = Math.PI / 2; aro.scale.set(1.12, 1.04, 1); casco.add(aro);
  const cresta = mesh(new THREE.BoxGeometry(.18, .12, 1.7), flat(ORO, { metalness: .5, roughness: .35 })); cresta.position.y = .5; casco.add(cresta);
  // hombrera grande en un hombro
  const hom = new THREE.Group(); hom.position.set(.85, 1.55, .15); hom.rotation.z = -.5; b.add(hom);
  hom.add(sc(mesh(new THREE.SphereGeometry(.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), flat(ROJO, { roughness: .5 })), 1, .7, 1.1));
  const ah = mesh(new THREE.TorusGeometry(.5, .07, 5, 14), flat(ORO, { metalness: .5, roughness: .35 })); ah.rotation.x = Math.PI / 2; ah.scale.set(1, 1.1, 1); hom.add(ah);
  // bracitos que sujetan la lanza
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * .55, 1.55, .72); a.rotation.set(-1.2, 0, 0); b.add(a);
    a.add(at(sc(fz(.2, AZUL, 8), 1, 1.6, 1), s * .06, -.22, .04));
    a.add(at(sc(fz(.16, AZUL2, 7, .03), 1.2, .9, 1), s * .1, -.55, .1));
    rig.arms.push(a);
  }
  const lanza = new THREE.Group(); lanza.position.set(-.23, 1.3, .98); lanza.rotation.z = Math.PI / 2; b.add(lanza); rig.log = lanza; rig.sujeta = true;
  lanza.add(mesh(new THREE.CylinderGeometry(.05, .05, 2.5, 6), flat(0x2e2a22)));
  const punta = mesh(new THREE.ConeGeometry(.13, .5, 5), flat(0xc9d0d6, { metalness: .6, roughness: .3 })); punta.position.y = -1.47; punta.rotation.z = Math.PI; lanza.add(punta);
  // patas de rana
  for (const s of [-1, 1]) { const f = sc(fz(.28, AZUL2, 8, .03), 1.25, .5, 1.5); f.position.set(s * .45, .13, .55); g.add(f); rig.feet.push(f); }
  // colita de aleta
  const tail = new THREE.Group(); tail.position.set(0, .55, -.85); b.add(tail); rig.tail = tail;
  const ct = mesh(jitter(new THREE.ConeGeometry(.22, .6, 4), .02), flat(AZUL2, { roughness: 1 })); ct.scale.set(.35, 1, 1); ct.rotation.x = -2.2; tail.add(ct);
  g.userData.rig = rig; return g;
}

// Serpi: serpiente de maíz BEBÉ (chiquita: cuerpo corto y delgado, cabezota), verde menta, lisita y con panza crema. Cuerpo continuo (muchas esferas
// chiquitas muy encimadas, sin chipotes ni segmentos de oruga), cabeza de serpiente achatada con
// lengüita y ojitos a los lados. Mira hacia +Z. Los "anillos" (rig.segs) la hacen reptar en S.
function makeSerpi() {
  const [g, b, rig] = nuevoRig(); const MENTA = 0x9fe3c3, PANZA = 0xf7f3df, SOMBRA = 0x7fcaa8;
  rig.segs = []; rig.cabezaManda = true;
  const N = 30;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);                                   // 0 = punta de la cola, 1 = cuello
    const t = Math.min(1, u / .6);
    const r = (.03 + .15 * Math.pow(t, .85)) * (1 - .1 * Math.max(0, (u - .86) / .14));   // cría: cuerpo corto y delgadito
    const seg = new THREE.Group(); seg.position.set(0, 0, -1.0 + u * 1.75); b.add(seg);
    seg.add(at(sc(fz(r, MENTA, 10, 0), 1, .92, 1.5), 0, r * .92, 0));
    seg.add(at(sc(fz(r * .8, PANZA, 8, 0), .8, .4, 1.5), 0, r * .34, 0));
    seg.userData.u = u; rig.segs.push(seg);
  }
  // cabeza grandota para su tamaño (como de bebé)
  const head = new THREE.Group(); head.position.set(0, .01, .75); b.add(head); rig.head = head;
  head.add(at(sc(fz(.31, MENTA, 14, 0), 1, .82, 1.25), 0, .26, .08));
  head.add(at(sc(fz(.28, PANZA, 10, 0), .9, .35, 1.2), 0, .1, .1));
  ojos(head, rig, [[-.23, .36, .28], [.23, .36, .28]], .065);
  rubor(head, [[-.27, .22, .33, -1.1], [.27, .22, .33, 1.1]], .05);
  sonrisa(head, 0, .15, .45, .05, 0x2a1a14, -.3);
  for (const x of [-.03, .03]) { const l = mesh(new THREE.BoxGeometry(.02, .012, .15), flat(0xe0475b)); l.position.set(x, .15, .53); l.rotation.y = x * 6; head.add(l); }
  rig.segs.push(head); head.userData.u = 1.12;
  g.userData.rig = rig; return g;
}

// Mailo: perrito manchado a cuatro patas, orejas caídas, parche en un ojo y collar rojo. rig.perro lo agacha a comer y lo echa a dormir.
function makeMailo() {
  const [g, b, rig] = nuevoRig(); const BLANCO = 0xf4efe6, CAFE = 0x5a3a28, NEGRO = 0x2a2220;
  rig.perro = true; rig.cabezaManda = true;
  b.add(at(sc(fz(.75, BLANCO, 14, .05), 1, .92, 1.35), 0, .95, -.15));
  // manchas: discos pegados a la piel del lomo (dirección desde el centro del cuerpo)
  for (const [x, y, z, r, c] of [[.9, .35, -.25, .3, CAFE], [-.8, .55, .25, .22, NEGRO], [-.85, 0, -.55, .28, CAFE], [.25, 1, -.45, .26, NEGRO], [.55, .1, .7, .16, NEGRO], [-.2, .8, -.8, .2, CAFE]]) {
    const d = new THREE.Vector3(x, y, z).normalize(), m = sc(fz(r, c, 8, .12), 1, 1, .3);
    m.position.set(d.x * .72, .95 + d.y * .66, -.15 + d.z * .98); m.lookAt(m.position.x + d.x, m.position.y + d.y, m.position.z + d.z); b.add(m);
  }
  const head = new THREE.Group(); head.position.set(0, 1.78, .72); head.userData.y0 = 1.78; b.add(head); rig.head = head;
  head.add(sc(fz(.64, BLANCO, 13, .05), 1.05, .95, .95));
  head.add(at(sc(fz(.24, CAFE, 9, .06), 1, 1.1, .45), .26, .13, .5));            // parche del ojo
  head.add(at(sc(fz(.33, BLANCO, 10, .03), 1.05, .72, 1), 0, -.2, .52));         // hocico
  head.add(at(sc(fz(.12, NEGRO, 8, .02), 1.3, .9, .8), 0, -.08, .85));
  ojos(head, rig, [[-.26, .13, .58], [.26, .13, .64]], .085);
  sonrisa(head, 0, -.27, .83, .09, NEGRO);
  head.add(at(sc(fz(.08, 0xe86f7e, 7, 0), 1, .35, 1.2), 0, -.37, .76));           // lengüita
  rubor(head, [[-.46, -.1, .48, -.7], [.46, -.1, .48, .7]], .08);
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * .54, .34, -.02); head.add(e); rig.ears.push(e); const o = sc(fz(.36, CAFE, 9, .05), .45, 1.15, .75); o.position.set(s * .15, -.3, 0); o.rotation.z = s * .35; e.add(o); }
  const collar = mesh(new THREE.TorusGeometry(.43, .07, 5, 14), flat(0xe8384f)); collar.position.set(0, 1.34, .62); collar.rotation.x = 1.15; b.add(collar);
  b.add(at(mesh(new THREE.IcosahedronGeometry(.09, 0), flat(0xf2c14e, { metalness: .4, roughness: .35 })), 0, 1.13, 1.02));
  const tail = new THREE.Group(); tail.position.set(0, 1.25, -1.05); b.add(tail); rig.tail = tail;
  tail.add(at(sc(fz(.17, BLANCO, 8, .04), 1, 2.4, 1), 0, .3, -.12)); tail.children[0].rotation.x = -.45;
  tail.add(at(fz(.16, CAFE, 8, .05), 0, .68, -.3));
  // patas en orden: delantera izq., delantera der., trasera der., trasera izq. (así caminan cruzadas)
  for (const [x, z] of [[-.4, .5], [.4, .5], [.4, -.75], [-.4, -.75]]) {
    const f = new THREE.Group(); f.position.set(x, .42, z); g.add(f); rig.feet.push(f);
    f.add(at(sc(fz(.2, BLANCO, 8, .03), 1, 1.9, 1), 0, -.03, 0));
    f.add(at(sc(fz(.22, BLANCO, 8, .03), 1.05, .6, 1.3), 0, -.3, .08));
  }
  g.userData.rig = rig; return g;
}

const PELUCHES = { mailo: makeMailo, murloc: makeMurloc, tibu: makeTibu, zana: makeZana, cala: makeCala, flan: makeFlan, yemita: makeYemita, bolita: makeBolita, serpi: makeSerpi };
export function makePeluche(kind) { return (PELUCHES[kind] || makeBolita)(); }   // un compa de una versión más nueva no debe tronar

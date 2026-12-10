// Muebles de TEMPORADA del cuartito (Navidad, Halloween, Muertos, San Valentín, primavera, verano, otoño).
// Mismas reglas que muebles.js: medidas en "metros del cuarto" (piso 10 × 7, mascota ~1.2 de alto),
// origen en el centro del piso de la pieza (y=0 = suelo). Las piezas "pared" tienen el origen en su centro y miran a +z.
// Algunas piezas exponen g.userData.animar = (t_ms) => {...} (muy barato, sin asignar memoria por frame).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---- helpers (copiados de muebles.js) ----
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8, ...o });
const caja = (w, h, d, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(.07, Math.min(w, h, d) * .3)), m);
const planita = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const en = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const cil = (rt, rb, h, m, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const ico = (r, m, d = 0) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m);
const pantallaMat = (c = 0x6fd0ff) => mat(c, { emissive: c, emissiveIntensity: .9 });

// ---- helpers propios ----
const esf = (r, m, ws = 8, hs = 6) => new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m);
const elip = (rx, ry, rz, m, ws = 8, hs = 6) => { const o = esf(1, m, ws, hs); o.scale.set(rx, ry, rz); return o; };
const brillo = (c, i = 1) => mat(c, { emissive: c, emissiveIntensity: i });
// cilindrito que une dos puntos (cuerdas, tallos, alambres)
const _v = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
function cuerda(a, b, r, m, seg = 4) {
  const d = _v.subVectors(b, a); const largo = d.length();
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, largo, seg), m);
  o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(_y, d.normalize());
  return o;
}
// caja redondeada barata (1 segmento de bisel) para piezas con muchas partes
const cajaL = (w, h, d, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(.06, Math.min(w, h, d) * .3)), m);
const gi = (o, rx = 0, ry = 0, rz = 0) => { o.rotation.set(rx, ry, rz); return o; };
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
// moñito: dos lazos + nudo (mira a +z)
function mono(m, s = 1, mNudo = m) {
  const b = new THREE.Group();
  for (const k of [-1, 1]) { const l = elip(.55 * s, .36 * s, .22 * s, m, 6, 5); l.position.set(k * .5 * s, 0, 0); l.rotation.z = k * -.35; b.add(l); }
  b.add(esf(.2 * s, mNudo, 6, 5));
  return b;
}
// corazón redondito (extruido con bisel), centrado en el origen; mide ~1.1 de ancho × .95 de alto × `prof`
function corazonGeo(prof = .2) {
  const s = new THREE.Shape();
  s.moveTo(.25, .25); s.bezierCurveTo(.25, .25, .2, 0, 0, 0); s.bezierCurveTo(-.3, 0, -.3, .35, -.3, .35);
  s.bezierCurveTo(-.3, .55, -.1, .77, .25, .95); s.bezierCurveTo(.6, .77, .8, .55, .8, .35);
  s.bezierCurveTo(.8, .35, .8, 0, .5, 0); s.bezierCurveTo(.35, 0, .25, .25, .25, .25);
  const bis = Math.min(.07, prof * .3);
  const g = new THREE.ExtrudeGeometry(s, { depth: prof - bis * 2, bevelEnabled: true, bevelThickness: bis, bevelSize: bis, bevelSegments: 2, curveSegments: 5 });
  g.translate(-.25, -.47, -(prof - bis * 2) / 2); g.rotateZ(Math.PI);   // la forma original sale boca abajo
  return g;
}
// estrella de 5 puntas extruida, centrada
function estrellaGeo(R, r, prof) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const bis = prof * .25;
  const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelThickness: bis, bevelSize: bis, bevelSegments: 1 });
  g.translate(0, 0, -prof / 2); return g;
}
// pseudo-azar repetible (para que las hojas siempre salgan igual)
function azar(semilla) { let s = semilla; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const FABRICAS_T = {
  // ---------------- NAVIDAD ----------------
  'arbol-navidad'(g) {
    const verde = mat(0x3f9f5e), verde2 = mat(0x4fb26c), oro = mat(0xffd23f, { emissive: 0xffb300, emissiveIntensity: .5, roughness: .4 });
    g.add(en(cil(.52, .56, .14, mat(0xe0525e), 10), 0, .07, 0));                 // falda roja
    g.add(en(cil(.13, .16, .5, mat(0x7a5236), 6), 0, .3, 0));                    // tronquito
    const pisos = [[.9, 1.0, .35, verde], [.72, .9, 1.0, verde2], [.52, .8, 1.6, verde]];
    const bolas = [0xff5a6e, 0xffd23f, 0x6fb7ff, 0xffa8d1, 0xffffff], luces = [];
    const lucMat = [pantallaMat(0xffe26a), pantallaMat(0xff7a8a), pantallaMat(0x7fe0ff)];
    let k = 0;
    for (const [R, h, yb, m] of pisos) {
      g.add(en(cil(.02, R, h, m, 8), 0, yb + h / 2, 0));
      const aro = new THREE.Mesh(new THREE.TorusGeometry(R * .52, .025, 4, 10), oro); aro.rotation.x = Math.PI / 2; g.add(en(aro, 0, yb + h * .5, 0));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + yb * 3, f = .12 + (i % 2) * .08, rad = R * (1 - f) * .97;
        g.add(en(esf(.075 + (i % 2) * .02, mat(bolas[k++ % bolas.length], { roughness: .3 }), 7, 5), Math.cos(a) * rad, yb + f * h, Math.sin(a) * rad));
      }
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + .6 + yb, f = .45 + (i % 2) * .15, rad = R * (1 - f) * 1.0;
        const l = esf(.04, lucMat[(k + i) % 3], 5, 4); g.add(en(l, Math.cos(a) * rad, yb + f * h, Math.sin(a) * rad));
      }
    }
    const est = new THREE.Mesh(estrellaGeo(.2, .09, .07), brillo(0xffd23f, 1.1)); g.add(en(est, 0, 2.6, 0));
    g.userData.animar = (t) => {
      lucMat[0].emissiveIntensity = .5 + .6 * (.5 + .5 * Math.sin(t * .004));
      lucMat[1].emissiveIntensity = .5 + .6 * (.5 + .5 * Math.sin(t * .004 + 2.1));
      lucMat[2].emissiveIntensity = .5 + .6 * (.5 + .5 * Math.sin(t * .004 + 4.2));
      est.rotation.y = Math.sin(t * .0012) * .5;
    };
  },
  calcetin(g) {   // pared: 0.7 × 2.9
    const rojo = mat(0xe0525e, { roughness: 1 }), blanco = mat(0xfdf8f2, { roughness: 1 });
    g.add(en(esf(.06, mat(0xffd23f), 6, 5), 0, 1.4, .02));                           // clavito dorado
    g.add(cuerda(V(0, 1.4, .02), V(0, .75, .03), .015, mat(0xd9a900)));
    g.add(en(caja(.46, .95, .14, rojo), -.02, .12, 0));
    g.add(en(caja(.56, .26, .17, blanco), -.02, .66, 0));                             // puño
    g.add(en(caja(.78, .4, .14, rojo), .16, -.38, 0));                                // pie
    g.add(en(caja(.36, .36, .15, blanco), -.14, -.42, 0));         // talón
    g.add(en(elip(.2, .22, .08, blanco), .5, -.38, 0));                               // puntera
    // dibujito: copo + bayas
    g.add(en(esf(.07, mat(0xffffff), 5, 4), 0, .0, .08)); g.add(en(esf(.05, mat(0xffffff), 5, 4), .12, .15, .08)); g.add(en(esf(.05, mat(0xffffff), 5, 4), -.12, .2, .08));
    // bastón de caramelo asomando
    const caña = new THREE.Group();
    caña.add(en(cil(.035, .035, .6, blanco, 6), 0, 0, 0));
    for (const y of [-.2, 0, .2]) caña.add(en(cil(.04, .04, .09, mat(0xff5a6e), 6), 0, y, 0));
    const gancho = new THREE.Mesh(new THREE.TorusGeometry(.1, .035, 5, 8, Math.PI), blanco); gancho.position.set(-.1, .3, 0); caña.add(gancho);
    caña.rotation.z = -.2; g.add(en(caña, .1, 1.0, 0));
    // acebo en el puño
    const hoja = mat(0x3f9f5e);
    for (const k of [-1, 1]) { const h = elip(.14, .06, .02, hoja, 5, 4); h.rotation.z = k * .5; g.add(en(h, -.02 + k * .12, .66, .09)); }
    for (const x of [-.04, .03]) g.add(en(esf(.04, mat(0xff3b4e), 5, 4), x, .68, .1));
  },
  'muneco-nieve'(g) {
    const nieve = mat(0xfdfdff, { roughness: 1 }), carbon = mat(0x3a3340);
    g.add(en(esf(.5, nieve, 10, 8), 0, .46, 0));
    g.add(en(esf(.38, nieve, 10, 8), 0, 1.12, 0));
    for (const y of [.64, .44, .24]) g.add(en(esf(.04, carbon, 5, 4), 0, y, Math.sqrt(.25 - (y - .46) * (y - .46)) - .015));
    for (const x of [-.13, .13]) g.add(en(elip(.045, .06, .03, carbon, 6, 5), x, 1.2, .35));       // ojitos
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(.055, .24, 6), mat(0xff9a3c)); nariz.rotation.x = Math.PI / 2; g.add(en(nariz, 0, 1.1, .46));
    for (const x of [-.22, .22]) g.add(en(elip(.07, .045, .02, mat(0xffa8b8), 6, 4), x, 1.07, .34));   // cachetes
    for (let i = -2; i <= 2; i++) g.add(en(esf(.02, carbon, 4, 3), i * .06, .98 + Math.abs(i) * -.01 - .0 + (i * i) * .008, .37 + (i * i) * -.012));
    const bufanda = new THREE.Mesh(new THREE.TorusGeometry(.3, .08, 5, 10), mat(0xe0525e)); bufanda.rotation.x = Math.PI / 2; g.add(en(bufanda, 0, .83, 0));
    g.add(gi(en(caja(.16, .4, .1, mat(0xe0525e)), .2, .62, .29), 0, 0, .1));
    for (const k of [-1, 1]) { const brazo = cil(.025, .025, .55, mat(0x7a5236), 5); brazo.rotation.z = k * 1.2; g.add(en(brazo, k * .62, .72, 0)); }
    // gorrito con pompón
    g.add(en(cil(.27, .31, .22, mat(0x6fb7ff), 8), 0, 1.45, 0));
    g.add(gi(en(new THREE.Mesh(new THREE.TorusGeometry(.29, .06, 5, 10), mat(0xffffff)), 0, 1.36, 0), Math.PI / 2));
    g.add(en(esf(.09, nieve, 6, 5), 0, 1.62, 0));
  },
  regalos(g) {
    const cajas = [[.62, .5, .62, 0xe0525e, 0xffd23f, -.2, 0, .1, .3], [.5, .4, .5, 0x6fb7ff, 0xffffff, .3, 0, .15, -.4], [.4, .34, .4, 0x7ed99a, 0xff7a8a, .0, .5, -.05, .8]];
    for (const [w, h, d, c, c2, x, y0, z, ry] of cajas) {
      const gr = new THREE.Group(), cinta = mat(c2, { roughness: .5 });
      gr.add(en(caja(w, h, d, mat(c)), 0, h / 2, 0));
      gr.add(en(planita(w + .02, h + .02, .1, cinta), 0, h / 2, 0)); gr.add(en(planita(.1, h + .02, d + .02, cinta), 0, h / 2, 0));
      gr.add(en(planita(w + .02, .08, d + .02, mat(c)), 0, h + .02, 0));
      const m = mono(cinta, .3); m.position.set(0, h + .12, 0); gr.add(m);
      gr.position.set(x, y0 + (y0 ? .02 : 0), z); gr.rotation.y = ry; g.add(gr);
    }
  },
  'luces-navidad'(g, op = {}) {   // pared: 3.0 × 3.6
    const cable = mat(0x2f6b45), cols = [0xff5a6e, 0xffd23f, 0x6fb7ff, 0x7ed99a, 0xff9ecb];
    const mats = cols.map((c) => pantallaMat(c));
    const guir = (x0, y0, x1, y1, caida, n) => {
      const pts = []; for (let i = 0; i <= 16; i++) { const f = i / 16; pts.push(V(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * caida, 0)); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, .018, 4), cable));
      for (let i = 1; i <= n; i++) {
        const f = i / (n + 1), x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * caida;
        g.add(en(cil(.025, .035, .06, mat(0x2a2a2a), 5), x, y - .01, 0));
        const b = elip(.06, .09, .06, mats[(i + Math.round(x0 * 3)) % mats.length], 6, 5); b.userData.pantalla = true; g.add(en(b, x, y - .1, 0));
      }
    };
    guir(-1.4, 1.6, 0, 1.45, .45, 4); guir(0, 1.45, 1.4, 1.6, .45, 4);
    guir(-1.4, .55, 1.4, .75, .55, 8);
    // tira colgando
    const x = -.9, pts = [V(x, 1.15), V(x - .03, .5), V(x + .03, -.2), V(x, -.9)];
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .016, 4), cable));
    for (let i = 0; i < 5; i++) { const b = elip(.06, .09, .06, mats[i % mats.length], 6, 5); b.userData.pantalla = true; g.add(en(b, x + (i % 2 ? .03 : -.01), .85 - i * .4, 0)); }
    for (const px of [-1.4, 1.4]) g.add(en(esf(.05, mat(0xffd23f), 5, 4), px, 1.62, 0));
    if (op.luz !== false) g.add(en(new THREE.PointLight(0xffd8b0, 1.4, 5, 1.6), 0, .9, .6));
    g.userData.animar = (t) => { if (g.userData.encendida === false) { for (const m of mats) m.emissiveIntensity = .08; return; } for (let i = 0; i < mats.length; i++) mats[i].emissiveIntensity = .35 + .8 * (.5 + .5 * Math.sin(t * .005 + i * 1.7)); };
  },

  // ---------------- HALLOWEEN ----------------
  'calabaza-tallada'(g) {
    const nar = mat(0xff8f2c, { roughness: .7 }), nar2 = mat(0xe9741a), luz = brillo(0xffd95a, 1.3);
    const cuerpo = elip(.5, .42, .48, nar, 10, 8); g.add(en(cuerpo, 0, .42, 0));
    for (const a of [0, Math.PI / 4, -Math.PI / 4]) {                                  // gajos
      const r = new THREE.Mesh(new THREE.TorusGeometry(.5, .03, 4, 12), nar2); r.scale.set(1, .85, .96); r.rotation.y = a + (a === 0 ? 0 : 0); g.add(en(r, 0, .42, 0));
    }
    g.add(gi(en(cil(.07, .1, .22, mat(0x6b8f3a), 5), .02, .88, 0), 0, 0, .15));
    const hoja = elip(.12, .04, .06, mat(0x4caf6a), 5, 4); hoja.rotation.z = -.4; g.add(en(hoja, .16, .82, 0));
    for (const x of [-.18, .18]) { const o = new THREE.Mesh(new THREE.ConeGeometry(.1, .15, 3), luz); o.rotation.z = Math.PI; o.scale.z = .5; g.add(en(o, x, .56, .44)); }
    const sonrisa = new THREE.Mesh(new THREE.TorusGeometry(.17, .04, 4, 8, Math.PI), luz); sonrisa.rotation.z = Math.PI; sonrisa.scale.z = .5; g.add(en(sonrisa, 0, .46, .455));
    g.add(en(esf(.035, luz, 4, 3), 0, .33, .455));    // dientito
    for (const x of [-.32, .32]) g.add(en(elip(.07, .045, .02, mat(0xff6b8b), 5, 4), x * .9, .43, .33));
    g.userData.animar = (t) => { luz.emissiveIntensity = 1.1 + .35 * Math.sin(t * .007) * Math.sin(t * .0031); };
  },
  telarana(g) {   // pared: 1.4 × 3.3
    const hilo = mat(0xf3f0ff, { roughness: 1, emissive: 0x9a96c8, emissiveIntensity: .25 });
    const cx = 0, cy = .8, R = .62, n = 8;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(cuerda(V(cx, cy), V(cx + Math.cos(a) * R, cy + Math.sin(a) * R), .014, hilo, 3)); }
    for (const rr of [.2, .38, .56]) { const r = new THREE.Mesh(new THREE.TorusGeometry(rr, .012, 3, n), hilo); r.rotation.z = Math.PI / 8; g.add(en(r, cx, cy, 0)); }
    g.add(cuerda(V(0, 1.65), V(0, -.55), .012, hilo, 3));
    g.add(cuerda(V(.5, .8 + .45), V(.62, 1.65), .012, hilo, 3));
    const ar = new THREE.Group(), cu = mat(0x5b4a7a);
    ar.add(esf(.17, cu, 8, 6)); ar.add(en(esf(.12, cu, 8, 6), 0, .2, 0));
    for (const x of [-.05, .05]) { ar.add(en(esf(.045, mat(0xffffff), 6, 5), x, .22, .09)); ar.add(en(esf(.02, mat(0x3a3340), 4, 3), x, .22, .13)); }
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
      const c = cuerda(V(k * .1, .0 - i * .03 + .04, 0), V(k * (.34 + (i % 2) * .05), .12 - i * .1, 0), .017, cu, 3); ar.add(c);
    }
    g.add(en(ar, 0, -.78, .04));
  },
  fantasma(g) {
    const sab = mat(0xfafaff, { roughness: 1, emissive: 0x9aa0e0, emissiveIntensity: .3 });
    const perfil = [V(.0, .14), V(.42, .14), V(.45, .4), V(.41, .72), V(.31, .99), V(.16, 1.12), V(0, 1.16)].map((p) => new THREE.Vector2(p.x, p.y));
    const cuerpo = new THREE.Group();
    cuerpo.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 12), sab));
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; cuerpo.add(en(elip(.14, .12, .14, sab, 6, 5), Math.cos(a) * .35, .14, Math.sin(a) * .35)); }
    const neg = mat(0x2b2433);
    for (const x of [-.15, .15]) cuerpo.add(en(elip(.055, .09, .035, neg, 6, 5), x, .8, .335));
    cuerpo.add(en(elip(.045, .06, .03, neg, 6, 5), 0, .6, .385));
    for (const x of [-.27, .27]) cuerpo.add(gi(en(elip(.07, .045, .02, mat(0xffa8b8), 5, 4), x, .68, .3), 0, x * 2));
    for (const k of [-1, 1]) { const b = elip(.1, .14, .09, sab, 6, 5); b.rotation.z = k * .6; cuerpo.add(en(b, k * .5, .56, .1)); }
    g.add(cuerpo);
    g.userData.animar = (t) => { cuerpo.position.y = .08 + Math.sin(t * .002) * .06; cuerpo.rotation.z = Math.sin(t * .0013) * .05; };
  },
  caldero(g) {
    const hierro = mat(0x3a3340, { roughness: .6 }), verde = brillo(0x6fff8e, .9);
    const perfil = [[0, .12], [.34, .12], [.5, .3], [.56, .52], [.5, .72], [.46, .8]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(perfil, 10), hierro));
    const aro = new THREE.Mesh(new THREE.TorusGeometry(.47, .06, 5, 10), hierro); aro.rotation.x = Math.PI / 2; g.add(en(aro, 0, .8, 0));
    g.add(en(cil(.45, .45, .03, verde, 10), 0, .76, 0));
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5; g.add(en(esf(.1, hierro, 6, 5), Math.cos(a) * .36, .08, Math.sin(a) * .36)); }
    // asas
    for (const k of [-1, 1]) { const asa = new THREE.Mesh(new THREE.TorusGeometry(.09, .025, 4, 6), hierro); asa.rotation.y = Math.PI / 2; g.add(en(asa, k * .52, .7, 0)); }
    // leños con fueguito tierno
    const fuego = brillo(0xffa23c, 1);
    for (const [x, z, r] of [[-.2, .1, .3], [.2, -.05, -.4]]) { const l = cil(.045, .045, .45, mat(0x7a5236), 5); l.rotation.set(Math.PI / 2, 0, r); g.add(en(l, x, .06, z + .3)); }
    for (const x of [-.18, .1]) g.add(en(new THREE.Mesh(new THREE.ConeGeometry(.07, .18, 5), fuego), x, .16, .44));
    const burbujas = [], bm = brillo(0xaaffc0, 1.1);
    for (let i = 0; i < 4; i++) { const b = esf(.06 + (i % 2) * .03, bm, 6, 5); burbujas.push(b); g.add(b); }
    const fases = [0, .27, .55, .8], px = [-.15, .18, .02, .25], pz = [.05, -.12, .2, .12];
    g.userData.animar = (t) => {
      for (let i = 0; i < 4; i++) {
        const f = ((t * .0004 + fases[i]) % 1), b = burbujas[i];
        b.position.set(px[i], .8 + f * .5, pz[i]); const s = f < .85 ? .5 + f : (1 - f) * 7; b.scale.setScalar(Math.max(.05, s));
      }
    };
    g.userData.animar(0);
  },
  ofrenda(g) {   // 2.0 × 1.0, ~2.6 de alto
    const morado = mat(0x8a5fd0, { roughness: 1 }), naranja = mat(0xff9f4a, { roughness: 1 }), rosa = mat(0xff6fa8, { roughness: 1 }), blanco = mat(0xfdf8f2, { roughness: 1 });
    g.add(en(cajaL(2.0, .6, 1.0, morado), 0, .3, 0));
    g.add(en(cajaL(1.6, .55, .78, naranja), 0, .875, -.04));
    g.add(en(cajaL(1.2, .55, .56, rosa), 0, 1.425, -.1));
    g.add(en(planita(1.35, .95, .08, mat(0xffd23f, { roughness: 1 })), 0, 2.17, -.34));            // panel del fondo
    // mantel con encaje
    g.add(en(planita(1.96, .3, .03, blanco), 0, .4, .5));
    for (let i = 0; i < 9; i++) { const d = new THREE.Mesh(new THREE.ConeGeometry(.12, .16, 3), blanco); d.rotation.z = Math.PI; g.add(en(d, -.88 + i * .22, .17, .51)); }
    g.add(en(planita(1.56, .25, .03, blanco), 0, .86, .36));
    for (let i = 0; i < 7; i++) { const d = new THREE.Mesh(new THREE.ConeGeometry(.1, .13, 3), blanco); d.rotation.z = Math.PI; g.add(en(d, -.66 + i * .22, .67, .37)); }
    // cempasúchil
    const flores = [mat(0xff9a1c), mat(0xffb42e), mat(0xffa500)];
    const flor = (x, y, z, s = 1) => g.add(en(ico(.075 * s, flores[(Math.abs(Math.round(x * 13 + z * 7))) % 3], 0), x, y, z));
    for (let i = 0; i < 8; i++) { flor(-.9 + i * .26, .63, .35 + (i % 2) * .08); }
    for (let i = 0; i < 6; i++) { flor(-.7 + i * .28, 1.17, .22 + (i % 2) * .06); }
    // arco de flores arriba y a los lados del panel
    for (let i = 0; i <= 8; i++) { const x = -.68 + i * .17; flor(x, 2.64 - Math.abs(i - 4) * .0, -.3, 1.15); }
    for (const x of [-.7, .7]) for (let j = 0; j < 4; j++) flor(x, 1.8 + j * .26, -.3, 1.1);
    // papel picado colgando del arco
    const colpp = [0xff6fa8, 0x6fd0ff, 0xffd23f, 0x7ed99a, 0xb38cff];
    for (let i = 0; i < 6; i++) { const b = planita(.17, .22, .015, mat(colpp[i % 5], { roughness: 1, side: THREE.DoubleSide })); g.add(en(b, -.55 + i * .22, 2.47, -.26)); }
    // velitas
    const llama = brillo(0xffd95a, 1.3), flamas = [];
    const vela = (x, y, z, h = .22) => { g.add(en(cil(.04, .04, h, blanco, 6), x, y + h / 2, z)); const f = elip(.035, .06, .035, llama, 5, 4); flamas.push(f); g.add(en(f, x, y + h + .05, z)); };
    vela(-.8, .6, .1); vela(.8, .6, .1); vela(-.6, 1.15, .0, .2); vela(.6, 1.15, .0, .2); vela(-.35, 1.7, -.1, .2); vela(.35, 1.7, -.1, .2);
    // pan de muerto
    for (const x of [-.4, .5]) {
      const p = elip(.19, .1, .19, mat(0xe0b080), 8, 5); g.add(en(p, x, .67, .0));
      for (let i = 0; i < 3; i++) { const h = cil(.02, .02, .3, mat(0xf5d2a2), 4); h.rotation.set(Math.PI / 2, 0, i * Math.PI / 3); g.add(en(h, x, .74, 0)); }
      g.add(en(esf(.05, mat(0xf5d2a2), 5, 4), x, .78, 0));
    }
    // calaverita de azúcar
    const cal = (x, y, z, c) => {
      g.add(en(esf(.11, mat(0xfdf8f2), 8, 6), x, y + .11, z)); g.add(en(planita(.12, .06, .1, mat(0xfdf8f2)), x, y + .03, z + .01));
      for (const dx of [-.04, .04]) g.add(en(esf(.025, mat(c), 5, 4), x + dx, y + .13, z + .095));
      g.add(en(esf(.015, mat(0x3a3340), 4, 3), x, y + .09, z + .105));
    };
    cal(-.1, .6, .25, 0xff6fa8); cal(.1, 1.15, .22, 0x6fd0ff); cal(.0, 1.7, .12, 0xb38cff);
    // frutas / vaso
    for (const [x, y, z, c] of [[.28, .6, .28, 0xe0525e], [.4, .6, .18, 0xffb02e], [-.55, 1.15, .22, 0x7ed99a]]) g.add(en(esf(.09, mat(c), 6, 5), x, y + .09, z));
    // fotos
    const foto = (x, y, w, h, c) => {
      g.add(en(planita(w, h, .05, mat(0x8a5a3c)), x, y, -.28)); g.add(en(planita(w - .1, h - .1, .01, mat(0xe9dcc3)), x, y, -.25));
      g.add(en(esf(.07, mat(c), 6, 5), x, y + .07, -.245)); g.add(en(elip(.12, .09, .02, mat(c), 6, 5), x, y - .1, -.245));
    };
    foto(0, 2.2, .56, .7, 0x8a6a5a); foto(-.45, 1.95, .32, .4, 0x6a5a8a); foto(.45, 1.95, .32, .4, 0x5a8a6a);
    g.userData.animar = (t) => { for (let i = 0; i < flamas.length; i++) flamas[i].scale.y = .06 * (1 + .25 * Math.sin(t * .01 + i * 2.3)); };
  },
  'papel-picado'(g) {   // pared: 2.8 × 3.6
    const cols = [0xff6fa8, 0x6fd0ff, 0xffd23f, 0x7ed99a, 0xb38cff, 0xff9a3c, 0xff5a6e];
    // bandera: rectángulo con picos abajo y ventanitas
    const s = new THREE.Shape(), w = .38, h = .5;
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h);
    for (let i = 0; i < 4; i++) { s.lineTo(w / 2 - (i + .5) * w / 4, -h + .1); s.lineTo(w / 2 - (i + 1) * w / 4, -h); }
    s.lineTo(-w / 2, 0);
    for (const [cx, cy, r] of [[0, -.18, .07], [-.1, -.3, .035], [.1, -.3, .035]]) {
      const hole = new THREE.Path(); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; i ? hole.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : hole.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } s.holes.push(hole);
    }
    const geo = new THREE.ShapeGeometry(s);
    const cuerdaM = mat(0xc9a27a);
    const fila = (y0, ampl, n, x0, x1, off) => {
      const pts = []; for (let i = 0; i <= 10; i++) { const f = i / 10; pts.push(V(x0 + (x1 - x0) * f, y0 - Math.sin(f * Math.PI) * ampl)); }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .012, 4), cuerdaM));
      for (let i = 0; i < n; i++) {
        const f = (i + .5) / n, x = x0 + (x1 - x0) * f, y = y0 - Math.sin(f * Math.PI) * ampl;
        const b = new THREE.Mesh(geo, mat(cols[(i + off) % cols.length], { roughness: 1, side: THREE.DoubleSide })); g.add(en(b, x, y - .01, .0));
      }
    };
    fila(1.55, .3, 7, -1.35, 1.35, 0); fila(.75, .35, 7, -1.35, 1.35, 3); fila(-.05, .3, 7, -1.35, 1.35, 5);
    for (const [x, y] of [[-1.35, 1.55], [1.35, 1.55], [-1.35, .75], [1.35, .75], [-1.35, -.05], [1.35, -.05]]) g.add(en(esf(.04, mat(0xffd23f), 5, 4), x, y, 0));
    g.userData.animar = (t) => { g.rotation.z = Math.sin(t * .0016) * .006; };
  },

  // ---------------- SAN VALENTÍN ----------------
  'corazon-gigante'(g) {   // pared: 1.4 × 2.9
    const rojo = mat(0xff5a7e, { roughness: .5 }), rosa = mat(0xffa8c0, { roughness: .5 });
    const cg = corazonGeo(.14);
    const grande = new THREE.Mesh(cg, rojo); grande.scale.set(1.2, 1.2, 1); g.add(en(grande, 0, -.6, 0));
    const brilloM = mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .3 });
    g.add(gi(en(elip(.1, .05, .02, brilloM, 5, 4), -.35, -.2, .11), 0, 0, .6));
    const c = mat(0xd9a900);
    g.add(cuerda(V(0, 1.45, 0), V(0, -.05, 0), .014, c));
    g.add(en(esf(.05, mat(0xffd23f), 5, 4), 0, 1.45, 0));
    for (const [y, s, m] of [[1.0, .16, rosa], [.55, .19, rojo], [.12, .16, rosa]]) { const h = new THREE.Mesh(corazonGeo(.07), m); h.scale.set(s, s, 1); g.add(en(h, 0, y, 0)); }
    const m = mono(mat(0xffd1dc), .35, mat(0xff5a7e)); g.add(en(m, 0, -.05, .1));
    g.userData.animar = (t) => { const s = 1.2 * (1 + .03 * Math.max(0, Math.sin(t * .006)) ); grande.scale.set(s, s, 1); };
  },
  osito(g) {
    const pel = mat(0xd9a066, { roughness: 1 }), cla = mat(0xf3d3a8, { roughness: 1 }), neg = mat(0x3a2a35);
    g.add(en(elip(.42, .44, .4, pel, 9, 7), 0, .44, 0));   // cuerpo
    g.add(en(elip(.26, .3, .1, cla, 7, 5), 0, .42, .38));
    g.add(en(esf(.34, pel, 9, 7), 0, 1.07, .02));
    for (const x of [-.26, .26]) { g.add(en(esf(.12, pel, 6, 5), x, 1.36, 0)); g.add(en(esf(.065, mat(0xffa8b8), 5, 4), x, 1.36, .07)); }
    g.add(en(elip(.15, .12, .13, cla, 7, 5), 0, .98, .3));
    g.add(en(elip(.05, .035, .04, neg, 5, 4), 0, 1.03, .42));
    for (const x of [-.12, .12]) g.add(en(esf(.04, neg, 5, 4), x, 1.12, .31));
    for (const x of [-.22, .22]) g.add(en(elip(.06, .04, .02, mat(0xffa8b8), 5, 4), x, 1.02, .3));
    for (const k of [-1, 1]) {
      const br = elip(.12, .2, .12, pel, 6, 5); br.rotation.z = k * .5; g.add(en(br, k * .45, .55, .12));
      const pie = elip(.17, .13, .2, pel, 6, 5); g.add(en(pie, k * .26, .14, .22));
      g.add(en(elip(.1, .07, .05, cla, 5, 4), k * .26, .14, .4));
    }
    g.add(en(mono(mat(0xff5a7e), .26), 0, .78, .3));
    g.add(en(esf(.1, pel, 6, 5), 0, .22, -.4));    // colita
    const corazon = new THREE.Mesh(corazonGeo(.08), mat(0xff5a7e)); corazon.scale.setScalar(.2); g.add(en(corazon, 0, .42, .46));
  },
  'globos-corazon'(g) {
    const pesa = mat(0xffd1dc), hil = mat(0xf7f0ea);
    g.add(en(caja(.3, .2, .3, pesa), 0, .1, 0));
    g.add(en(caja(.32, .05, .1, mat(0xff5a7e)), 0, .1, 0)); g.add(en(caja(.1, .21, .32, mat(0xff5a7e)), 0, .1, 0));
    const cfg = [[-.38, 1.6, .12, 0xff5a7e, .72], [.4, 1.85, -.1, 0xff9ecb, .68], [.0, 2.45, .02, 0xffd1dc, .62]];
    const gl = [];
    for (const [x, y, z, c, s] of cfg) {
      const b = new THREE.Group(), m = new THREE.Mesh(corazonGeo(.45), mat(c, { roughness: .25 }));
      m.scale.setScalar(s); b.add(m);
      b.add(gi(en(elip(.08, .05, .04, mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: .3 }), 5, 4), -.34 * s, .36 * s, .22 * s), 0, 0, .6));
      const nudo = new THREE.Mesh(new THREE.ConeGeometry(.05, .09, 4), mat(c)); nudo.rotation.z = Math.PI; b.add(en(nudo, 0, -.5 * s, 0));
      b.position.set(x, y, z); b.userData.base = [x, y, z]; g.add(b); gl.push(b);
      g.add(cuerda(V(0, .2, 0), V(x, y - .5 * s - .05, z), .012, hil, 3));
    }
    g.userData.animar = (t) => { for (let i = 0; i < gl.length; i++) { const b = gl[i]; b.rotation.z = Math.sin(t * .0015 + i * 2) * .06; b.position.y = b.userData.base[1] + Math.sin(t * .002 + i) * .03; } };
  },

  // ---------------- PRIMAVERA ----------------
  tulipanes(g) {
    const barro = mat(0xe2725b), verde = mat(0x4caf6a);
    const cfg = [[-.42, 0xff6b8b, .75], [0, 0xffd23f, 1.0], [.42, 0xb38cff, .65]];
    for (const [x, c, alto] of cfg) {
      g.add(en(cil(.2, .15, .3, barro, 8), x, .15, 0)); g.add(en(cil(.23, .21, .08, mat(0xd1604a), 8), x, .32, 0));
      g.add(en(cil(.18, .18, .02, mat(0x6b4a33), 8), x, .35, 0));
      g.add(cuerda(V(x, .35, 0), V(x, .35 + alto - .1, 0), .02, verde, 5));
      for (const k of [-1, 1]) { const h = elip(.07, .3, .02, verde, 5, 4); h.rotation.z = k * .5; g.add(en(h, x + k * .1, .6, .02 * k)); }
      const flor = new THREE.Group();
      flor.add(en(elip(.12, .16, .11, mat(c, { roughness: .6 }), 7, 5), 0, 0, 0));
      for (const [px, pz] of [[-.06, .02], [.06, .02], [0, -.05]]) { const p = new THREE.Mesh(new THREE.ConeGeometry(.045, .1, 4), mat(c)); g.add; flor.add(en(p, px, .15, pz)); }
      g.add(en(flor, x, .35 + alto, 0));
    }
  },
  cometa(g) {   // pared: 1.0 × 3.4
    const cx = 0, cy = .9, hw = .45, hh = .75, cols = [0xff6b8b, 0xffd23f, 0x6fd0ff, 0x7ed99a];
    const quad = [[V(0, hh), V(hw, 0)], [V(hw, 0), V(0, -hh * .8)], [V(0, -hh * .8), V(-hw, 0)], [V(-hw, 0), V(0, hh)]];
    quad.forEach(([a, b], i) => {
      const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(a.x, a.y); s.lineTo(b.x, b.y); s.lineTo(0, 0);
      g.add(en(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }), mat(cols[i], { roughness: 1 })), cx, cy, -.015));
    });
    const palo = mat(0xc98a5a);
    g.add(en(cuerda(V(0, hh, 0), V(0, -hh * .8, 0), .018, palo, 4), cx, cy, .03));
    g.add(en(cuerda(V(-hw, 0, 0), V(hw, 0, 0), .018, palo, 4), cx, cy, .03));
    g.add(en(esf(.05, mat(0xffffff), 5, 4), cx, cy, .04));
    const hilo = mat(0xf7f0ea), cm = [0xff6b8b, 0xffd23f, 0x6fd0ff, 0x7ed99a, 0xb38cff];
    const pts = []; for (let i = 0; i <= 10; i++) pts.push(V(Math.sin(i * .9) * .22 * (i / 10 + .3), cy - hh * .8 - i * .2, 0));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .012, 3), hilo));
    for (let i = 2; i <= 10; i += 2) { const p = pts[i], m = mono(mat(cm[(i / 2) % 5], { roughness: 1 }), .22); m.rotation.z = Math.sin(i) * .5; g.add(en(m, p.x, p.y, .02)); }
    g.add(en(esf(.05, mat(0xffd23f), 5, 4), 0, 1.65, 0));
    g.userData.animar = (t) => { g.rotation.z = Math.sin(t * .0018) * .03; };
  },

  // ---------------- VERANO ----------------
  picnic(g) {   // 2.0 × 1.6
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#fdf8f2'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#f6a0ac'; x.fillRect(0, 0, 32, 64); x.globalAlpha = .75; x.fillRect(0, 0, 64, 32); x.fillStyle = '#e0525e'; x.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(5, 4); tex.magFilter = THREE.NearestFilter;
    g.add(en(planita(1.9, .04, 1.5, mat(0xffffff, { map: tex, roughness: 1 })), 0, .03, 0));
    // canasta
    const mimbre = mat(0xc98a5a, { roughness: 1 }), oscuro = mat(0xa8683e);
    g.add(en(cil(.34, .28, .3, mimbre, 10), -.55, .2, -.3));
    for (const y of [.12, .24]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.32 - (.24 - y) * .0, .018, 3, 10), oscuro); a.rotation.x = Math.PI / 2; g.add(en(a, -.55, y + .08, -.3)); }
    const tapa = elip(.35, .08, .3, mimbre, 9, 5); tapa.rotation.z = .35; g.add(en(tapa, -.55, .46, -.34));
    const asa = new THREE.Mesh(new THREE.TorusGeometry(.3, .03, 4, 8, Math.PI), oscuro); asa.rotation.x = -.3; g.add(en(asa, -.55, .42, -.3));
        // plato con sándwich
    g.add(en(cil(.3, .26, .04, mat(0xfdf8f2), 12), .3, .07, .2));
    g.add(en(caja(.38, .1, .3, mat(0xf1cf8a)), .3, .14, .2)); g.add(en(caja(.4, .04, .32, mat(0x7ed99a)), .3, .2, .2));
    g.add(en(caja(.38, .04, .3, mat(0xff7a7a)), .3, .24, .2)); g.add(en(caja(.38, .1, .3, mat(0xf1cf8a)), .3, .31, .2));
    // frutero
    g.add(en(cil(.32, .2, .18, mat(0x6fb7ff), 10), .62, .13, -.35));
    for (const [px, pz, c2, r] of [[.5, -.4, 0xe0525e, .11], [.74, -.3, 0xff9a3c, .11], [.6, -.25, 0x7ed99a, .1], [.65, -.45, 0xe0525e, .1]]) g.add(en(esf(r, mat(c2, { roughness: .5 }), 6, 5), px, .27, pz));
    // vasito de limonada
    g.add(en(cil(.09, .07, .22, mat(0xfff3a0, { transparent: true, opacity: .85 }), 8), -.1, .15, .45));
    g.add(gi(en(cil(.012, .012, .3, mat(0xff5a7e), 4), -.07, .3, .45), 0, 0, .2));
    // mantel arrugado
    g.add(en(elip(.2, .03, .12, mat(0xe0525e, { roughness: 1 }), 6, 4), .78, .06, .45));
  },
  sombrilla(g) {
    const sombr = new THREE.Group(), pal = mat(0xf7f0ea);
    sombr.add(en(cil(.04, .04, 2.2, pal, 6), 0, 1.1, 0));
    const cols = [0xff6b8b, 0xfff3d0];
    for (let i = 0; i < 8; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(.04, 1.0, .55, 1, 1, true, i * Math.PI / 4, Math.PI / 4), mat(cols[i % 2], { roughness: 1, side: THREE.DoubleSide }));
      sombr.add(en(w, 0, 2.15, 0));
    }
    sombr.add(en(esf(.07, mat(0xffd23f), 5, 4), 0, 2.46, 0));
    for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; sombr.add(en(esf(.07, mat(cols[i % 2], { roughness: 1 }), 5, 4), Math.sin(a) * .99, 1.88, Math.cos(a) * .99)); }
    sombr.rotation.z = -.12; sombr.position.x = .05; g.add(sombr);
    g.add(en(elip(.7, .2, .55, mat(0xf3d9a0, { roughness: 1 }), 9, 6), 0, .05, 0));
    // toalla y estrellita de mar
    g.add(gi(en(planita(.7, .03, .4, mat(0x6fd0ff, { roughness: 1 })), .15, .06, .55), 0, -.2));
    g.add(gi(en(planita(.7, .035, .08, mat(0xfff3d0, { roughness: 1 })), .15, .065, .55), 0, -.2));
    const est = new THREE.Mesh(estrellaGeo(.12, .06, .03), mat(0xff8f6b)); est.rotation.x = -Math.PI / 2; g.add(en(est, -.6, .06, .5));
  },
  chapoteadero(g) {   // 2.4 × 2.4
    const rosa = mat(0xff8fb4, { roughness: .4 }), amar = mat(0xffe27a, { roughness: .4 });
    g.add(en(cil(1.05, 1.05, .04, mat(0xfff3d0), 20), 0, .02, 0));
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(1.0, .22, 8, 22), rosa); t1.rotation.x = Math.PI / 2; g.add(en(t1, 0, .24, 0));
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(1.0, .2, 8, 22), amar); t2.rotation.x = Math.PI / 2; g.add(en(t2, 0, .6, 0));
    const agua = mat(0x7fe3ff, { emissive: 0x3fc8ff, emissiveIntensity: .6, roughness: .15, transparent: true, opacity: .92 });
    g.add(en(cil(.97, .97, .02, agua, 22), 0, .5, 0));
    // patito
    const pato = new THREE.Group(), am = mat(0xffd84a, { roughness: .6 });
    pato.add(en(elip(.22, .16, .2, am, 8, 6), 0, .12, 0)); pato.add(en(esf(.13, am, 8, 6), .12, .3, 0)); pato.add(en(elip(.08, .1, .05, am, 5, 4), -.2, .2, 0));
    const pico = new THREE.Mesh(new THREE.ConeGeometry(.05, .12, 4), mat(0xff9a3c)); pico.rotation.z = -Math.PI / 2; pato.add(en(pico, .27, .28, 0));
    for (const z of [-.07, .07]) pato.add(en(esf(.025, mat(0x3a3340), 4, 3), .2, .34, z));
    pato.position.set(.25, .5, .15); g.add(pato);
    // ondas y burbujas
    const onda = new THREE.Mesh(new THREE.TorusGeometry(.32, .01, 3, 14), mat(0xffffff, { transparent: true, opacity: .7 })); onda.rotation.x = Math.PI / 2; onda.scale.y = .8; g.add(en(onda, .25, .52, .15));
    for (const [x, z, r] of [[-.5, -.2, .07], [-.35, .35, .05], [-.2, -.5, .06]]) g.add(en(esf(r, mat(0xffffff, { transparent: true, opacity: .8 }), 6, 5), x, .55, z));
    // pelota de playa
    const pel = new THREE.Group();
    for (let i = 0; i < 6; i++) pel.add(new THREE.Mesh(new THREE.SphereGeometry(.2, 6, 5, i * Math.PI / 3, Math.PI / 3), mat([0xff6b8b, 0xffffff, 0x6fd0ff][i % 3], { roughness: .4 })));
    pel.position.set(-.45, .62, .15); g.add(pel);
    g.userData.animar = (t) => { pato.position.y = .5 + Math.sin(t * .002) * .025; pato.rotation.y = Math.sin(t * .001) * .4; pato.rotation.z = Math.sin(t * .0023) * .06; };
  },
  'tabla-surf'(g) {   // pared: 0.6 × 3.0
    const blanco = mat(0xfff6e5, { roughness: .5 });
    g.add(en(elip(.27, 1.4, .06, blanco, 10, 8), 0, 0, 0));
    const franja = (y, h, c) => {
      const f = Math.sqrt(Math.max(0, 1 - (y / 1.4) * (y / 1.4))), w = .27 * f * 1.9, z = .06 * f;
      g.add(en(planita(w * .98, h, .02, mat(c, { roughness: .5 })), 0, y, z - .004));
    };
    franja(.6, .22, 0x4fd0d6); franja(.3, .1, 0xff8f6b); franja(-.5, .22, 0xff8f6b); franja(-.8, .1, 0x4fd0d6);
    g.add(en(planita(.02, 2.5, .02, mat(0xe9c27a)), 0, 0, .062));
    for (const k of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.06, .22, 3), mat(0xff8f6b)); f.scale.z = .4; g.add(en(f, k * .13, -1.15, -.05)); }
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(.07, .26, 3), mat(0xff8f6b)); f2.scale.z = .4; g.add(en(f2, 0, -1.2, -.06));
    const flor = new THREE.Group(); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; flor.add(en(esf(.05, mat(0xff6b8b), 5, 4), Math.cos(a) * .07, Math.sin(a) * .07, 0)); } flor.add(esf(.04, mat(0xffd23f), 5, 4));
    g.add(en(flor, .0, .98, .065));
    g.add(en(esf(.04, mat(0xe9c27a), 5, 4), 0, 1.35, .07));   // cordón
  },

  // ---------------- OTOÑO ----------------
  hojas(g) {   // 1.4 × 1.2
    const rnd = azar(7);
    g.add(en(elip(.58, .17, .48, mat(0xc9763a, { roughness: 1 }), 9, 6), 0, .08, 0));
    const forma = new THREE.Shape(); forma.moveTo(0, .13); forma.lineTo(.07, .08); forma.lineTo(.11, .1); forma.lineTo(.09, 0); forma.lineTo(.13, -.04); forma.lineTo(.05, -.05); forma.lineTo(0, -.14); forma.lineTo(-.05, -.05); forma.lineTo(-.13, -.04); forma.lineTo(-.09, 0); forma.lineTo(-.11, .1); forma.lineTo(-.07, .08); forma.lineTo(0, .13);
    const geo = new THREE.ShapeGeometry(forma); geo.scale(1.6, 1.6, 1);
    const cols = [0xff8f2c, 0xe0525e, 0xffc43d, 0xc9763a], n = 56, ims = cols.map((c) => new THREE.InstancedMesh(geo, mat(c, { roughness: 1, side: THREE.DoubleSide }), Math.ceil(n / 4) + 6));
    const cuenta = [0, 0, 0, 0], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
    const poner = (x, y, z, rx, ry, rz) => { const k = cuenta.reduce((a, b, i) => (b < ims[i].count ? a : a), 0), i = (Math.floor(rnd() * 4)); if (cuenta[i] >= ims[i].count) return; q.setFromEuler(e.set(rx, ry, rz)); m.compose(p.set(x, y, z), q, s.setScalar(.8 + rnd() * .5)); ims[i].setMatrixAt(cuenta[i]++, m); };
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * .62, x = Math.cos(a) * r * 1.0, z = Math.sin(a) * r * .8, y = .14 + (1 - r / .62) * .2 + rnd() * .05;
      poner(x, y, z, -Math.PI / 2 + (rnd() - .5) * .6, 0, rnd() * Math.PI * 2);
    }
    for (let i = 0; i < 5; i++) poner(-.75 + rnd() * 1.5, .02, .52 + rnd() * .1, -Math.PI / 2, 0, rnd() * 6);   // sueltas al frente
    for (const im of ims) { im.count = cuenta[ims.indexOf(im)]; im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; g.add(im); }
    // bellota
    g.add(en(esf(.06, mat(0x8a5a3c), 5, 4), .45, .08, .45)); g.add(en(elip(.07, .04, .07, mat(0x6b4a33), 5, 4), .45, .13, .45));
  },
  'cesta-manzanas'(g) {   // apilable, ≤ .5 de alto
    const mimbre = mat(0xc98a5a, { roughness: 1 }), osc = mat(0xa8683e, { roughness: 1 });
    g.add(en(cil(.32, .26, .22, mimbre, 10), 0, .11, 0));
    for (const y of [.06, .16]) { const a = new THREE.Mesh(new THREE.TorusGeometry(.3 - (.22 - y) * .1, .016, 3, 10), osc); a.rotation.x = Math.PI / 2; g.add(en(a, 0, y, 0)); }
    const borde = new THREE.Mesh(new THREE.TorusGeometry(.32, .03, 4, 10), osc); borde.rotation.x = Math.PI / 2; g.add(en(borde, 0, .22, 0));
    const cfg = [[-.12, .16, 0xe0525e], [.12, .17, 0xe0525e], [0, .18, 0xff7a4a], [-.02, .16, 0xe0525e, .14], [.0, .29, 0xff5a5a, .0]];
    const poss = [[-.13, .31, .05, 0xe0525e], [.13, .31, .0, 0x7ed99a], [-.03, .31, -.14, 0xff7a4a], [.03, .31, .14, 0xe0525e], [0, .37, 0, 0xff5a5a]];
    for (const [x, y, z, c] of poss) {
      g.add(en(elip(.13, .12, .13, mat(c, { roughness: .4 }), 7, 5), x, y, z));
      g.add(en(cil(.01, .01, .06, mat(0x6b4a33), 4), x, y + .12, z));
    }
    const h = elip(.07, .025, .035, mat(0x4caf6a), 5, 4); h.rotation.z = .5; g.add(en(h, .07, .49, 0));
  },
};

// cada fábrica se vuelve una función (g, op) normal; las claves con guion se exportan tal cual
export const FABRICAS_TEMPORADA = FABRICAS_T;

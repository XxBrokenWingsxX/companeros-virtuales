// Muebles low poly de las categorías "jardin" y "spa", más la decoración de esos dos cuartos.
// Mismas convenciones que muebles.js: el piso mide 10 × 7 y una mascota mide ~1.2 de alto.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8, ...o });
const caja = (w, h, d, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 1, Math.min(.07, Math.min(w, h, d) * .3)), m);
const planita = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const en = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const cil = (rt, rb, h, m, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
const ico = (r, m, d = 0) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m);

// utilidades locales
const esc = (o, x, y, z) => { o.scale.set(x, y, z); return o; };
const rot = (o, x, y, z) => { o.rotation.set(x, y, z); return o; };
const brillo = (c, i = .5, o = {}) => mat(c, { emissive: c, emissiveIntensity: i, ...o });
const agua = (c = 0x7fd8f5, o = {}) => mat(c, { emissive: 0x3aa8d8, emissiveIntensity: .35, roughness: .3, transparent: true, opacity: .88, ...o });
// suelta geometrías y materiales de un grupo (al reconstruir plantas)
function liberar(grupo) {
  for (const h of [...grupo.children]) {
    grupo.remove(h);
    h.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose()); } });
  }
}
// azar repetible para que el cuarto no cambie de forma entre recargas
function azar(semilla) { let s = semilla; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// ---------- parcela de huerto ----------
function plantaHuerto(grupo, cultivo, etapa, x, z) {
  const base = .22, p = new THREE.Group(); p.position.set(x, base, z);
  const verde = () => mat(0x4caf6a), verdeC = () => mat(0x7ccf6a);
  if (etapa === 0) {
    p.add(esc(en(ico(.12, mat(0x6a4328, { roughness: 1 })), 0, .02, 0), 1, .45, 1));
    const punto = { zanahoria: 0xffa24c, fresa: 0xffe3e8, calabaza: 0xfff0b0, tulipan: 0xff6f91, sandia: 0x7bc77e, hongo: 0xfff3e0, mandarina: 0xff9a1f }[cultivo] || 0xfff0b0;
    p.add(en(ico(.035, mat(punto)), 0, .08, 0));
  } else if (cultivo === 'zanahoria') {
    if (etapa === 1) {
      for (let i = 0; i < 3; i++) { const a = i * 2.1; p.add(en(rot(cil(.0, .05, .24, verdeC(), 5), Math.sin(a) * .4, 0, -Math.cos(a) * .4), Math.cos(a) * .04, .12, Math.sin(a) * .04)); }
    } else {
      p.add(en(rot(new THREE.Mesh(new THREE.ConeGeometry(.09, .3, 6), mat(0xff9a3c)), Math.PI, 0, 0), 0, -.03, 0));   // zanahoria asomando
      p.add(en(cil(.075, .075, .03, mat(0xff8a2c), 6), 0, .12, 0));
      for (let i = 0; i < 5; i++) { const a = i * 1.26; p.add(en(rot(cil(.0, .06, .4, verde(), 5), Math.sin(a) * .5, 0, -Math.cos(a) * .5), Math.cos(a) * .06, .3, Math.sin(a) * .06)); }
    }
  } else if (cultivo === 'fresa') {
    const n = etapa === 1 ? 3 : 5, r = etapa === 1 ? .09 : .13;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.add(en(esc(rot(ico(r, verdeC()), 0, a, 0), 1, .4, 1), Math.cos(a) * .09, .08 + (i % 2) * .04, Math.sin(a) * .09)); }
    if (etapa === 1) p.add(en(ico(.035, mat(0xffffff)), 0, .2, 0));
    else for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + .5, fx = Math.cos(a) * .15, fz = Math.sin(a) * .15;
      p.add(en(esc(ico(.07, mat(0xff4d6d)), 1, 1.15, 1), fx, .13, fz));
      p.add(en(esc(ico(.045, mat(0x3f9d56)), 1, .5, 1), fx, .21, fz));
    }
  } else if (cultivo === 'calabaza') {
    if (etapa === 1) {
      for (const a of [0, 2.3]) p.add(en(esc(rot(ico(.13, verdeC()), 0, a, 0), 1, .3, .8), Math.cos(a) * .1, .08, Math.sin(a) * .1));
      p.add(en(rot(cil(0, .03, .2, verde(), 5), .3, 0, 0), 0, .12, 0));
    } else {
      p.add(en(esc(ico(.27, mat(0xff9a3c), 1), 1, .78, 1), 0, .18, 0));
      p.add(en(esc(ico(.16, mat(0xffb066), 1), .55, .75, 1.2), 0, .18, .04));
      p.add(en(rot(cil(.025, .04, .13, mat(0x5d8a3a), 5), .15, 0, 0), 0, .4, 0));
      for (const a of [.8, 3.4, 5.4]) p.add(en(esc(rot(ico(.15, verde()), 0, a, 0), 1, .3, .8), Math.cos(a) * .27, .1, Math.sin(a) * .27));
    }
  } else if (cultivo === 'tulipan') {   // 4.11: plantas de estación
    const alto = etapa === 1 ? .18 : .34;
    for (const [dx, dz, col] of [[0, 0, 0xff6f91], [.1, .06, 0xffc94d], [-.09, .07, 0xc77dff]].slice(0, etapa === 1 ? 1 : 3)) {
      p.add(en(cil(.012, .016, alto, verde(), 5), dx, alto / 2, dz));
      if (etapa === 2) p.add(en(esc(ico(.07, mat(col), 1), 1, 1.25, 1), dx, alto + .04, dz));
      else p.add(en(ico(.035, verdeC()), dx, alto + .02, dz));
    }
  } else if (cultivo === 'sandia') {
    for (const a of etapa === 1 ? [0] : [0, 2.4]) p.add(en(esc(rot(ico(.13, verdeC()), 0, a, 0), 1, .3, .8), Math.cos(a) * .1, .07, Math.sin(a) * .1));
    if (etapa === 2) { p.add(en(esc(ico(.22, mat(0x3f9d56), 1), 1.2, .9, 1), 0, .16, 0)); p.add(en(esc(ico(.2, mat(0x7bc77e), 1), 1.22, .35, 1), 0, .2, 0)); }
  } else if (cultivo === 'hongo') {
    for (const [dx, dz, r] of etapa === 1 ? [[0, 0, .06]] : [[0, 0, .12], [.16, .08, .08], [-.14, .1, .07]]) {
      p.add(en(cil(r * .35, r * .45, r * 1.2, mat(0xfff3e0), 6), dx, r * .6, dz));
      p.add(en(esc(ico(r, mat(etapa === 1 ? 0xd9b38c : 0xe8577a), 1), 1, .6, 1), dx, r * 1.25, dz));
    }
  } else if (cultivo === 'mandarina') {
    p.add(en(esc(ico(etapa === 1 ? .12 : .2, verde(), 1), 1, .9, 1), 0, etapa === 1 ? .1 : .2, 0));
    if (etapa === 2) for (const [dx, dy, dz] of [[.12, .22, .1], [-.1, .28, .08], [.02, .16, -.14], [-.06, .12, .13]]) p.add(en(ico(.055, mat(0xff9a1f), 1), dx, dy, dz));
  }
  grupo.add(p);
}
function parcela(g) {
  // 3.15: más chica (1.1 × 1.1 en vez de 1.6 × 1.6) para dejar espacio de decorar; mismas 4 matitas
  const madera = mat(0xc98a5a), maderaC = mat(0xe0a874), tierra = mat(0x7a4f35, { roughness: 1 }), surco = mat(0x8e5d3d, { roughness: 1 });
  g.add(en(caja(.92, .16, .92, tierra), 0, .1, 0));
  for (const z of [-.24, .24]) g.add(en(caja(.84, .06, .2, surco), 0, .2, z));
  for (const z of [-.5, .5]) g.add(en(caja(1.1, .24, .1, madera), 0, .12, z));
  for (const x of [-.5, .5]) g.add(en(caja(.1, .24, .9, maderaC), x, .12, 0));
  for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) g.add(en(caja(.14, .28, .14, maderaC), x, .14, z));
  const grupo = new THREE.Group(); grupo.scale.setScalar(.7); g.add(grupo);
  const SLOTS = [[-.34, -.34], [.34, -.34], [-.34, .34], [.34, .34]];
  g.userData.plantar = (cultivo, etapa = 0) => {
    liberar(grupo);
    g.userData.cultivo = cultivo || null; g.userData.etapa = etapa;
    if (!cultivo) return;
    for (const [x, z] of SLOTS) plantaHuerto(grupo, cultivo, Math.max(0, Math.min(2, etapa | 0)), x, z);
  };
  g.userData.plantar(null, 0);
}

// ---------- jardín ----------
function estanque(g) {
  const lodo = mat(0x7a6048, { roughness: 1 });
  g.add(en(esc(cil(1.2, 1.24, .12, lodo, 16), 1, 1, .78), 0, .06, 0));
  g.add(en(esc(cil(1.02, 1.02, .08, agua(0x74cfe8), 16), 1, 1, .78), 0, .1, 0));
  const R = azar(7), piedras = [0xb9b2a6, 0xc9c1b3, 0xa8a49c, 0xd6cdbd];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, r = .13 + R() * .08;
    g.add(en(esc(rot(ico(r, mat(piedras[i % 4])), R(), R() * 3, 0), 1.2, .75, 1), Math.cos(a) * 1.18, .1, Math.sin(a) * .93));
  }
  const hoja = mat(0x5cbf6e);
  for (const [x, z, r] of [[-.35, .1, .22], [.3, -.25, .18], [.45, .3, .2]]) g.add(en(cil(r, r, .03, hoja, 8), x, .15, z));
  // flor de loto
  const loto = new THREE.Group(); const rosa = mat(0xffb3d1);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; loto.add(en(esc(rot(ico(.1, rosa), 0, 0, Math.cos(a) * .7), 1, .8, .55), Math.cos(a) * .08, .06, Math.sin(a) * .08)); }
  loto.add(en(ico(.05, mat(0xffd23f)), 0, .08, 0)); g.add(en(loto, .3, .17, -.25));
  // ranita (3.16: más detallada, respira, parpadea y salta entre las hojas; cuarto.js la deja quieta si el ajuste casa.ranaViva está apagado)
  const verde = mat(0x6fcf6a), verdeO = mat(0x4fae52), panza = mat(0xe9f7c8), rana = new THREE.Group(), cuerpo = new THREE.Group();
  const ojos = [], garganta = en(esc(ico(.07, panza, 1), 1.1, .8, 1), 0, .1, .1);
  cuerpo.add(en(esc(ico(.14, verde, 1), 1, .8, 1.15), 0, .12, 0), en(esc(ico(.1, panza, 1), 1, .55, 1), 0, .07, .06), garganta);
  cuerpo.add(en(esc(ico(.09, verde, 1), 1.25, .8, 1), 0, .2, .13));                                    // cabeza
  for (const s of [-1, 1]) {
    cuerpo.add(en(ico(.055, verde), s * .075, .28, .12));                                              // bultito del ojo
    const ojo = new THREE.Group(); ojo.add(esc(ico(.04, mat(0xfff6c9)), 1, 1, 1), en(ico(.022, mat(0x2d2438)), 0, 0, .028));
    const parpado = en(esc(ico(.045, verde), 1, .1, 1), 0, .03, 0); ojo.add(parpado); ojo.position.set(s * .075, .305, .13); cuerpo.add(ojo); ojos.push({ ojo, parpado });
    cuerpo.add(en(rot(esc(ico(.065, verdeO), 1, .55, 1.5), 0, s * -.3, 0), s * .13, .05, -.07));          // pata de atrás doblada
    cuerpo.add(en(esc(ico(.04, verdeO), .8, .6, 1.4), s * .13, .03, -.17));                                // pie
    cuerpo.add(en(rot(esc(ico(.035, verdeO), .7, .5, 1.5), 0, s * .25, 0), s * .08, .035, .2));          // patita de adelante
    cuerpo.add(en(ico(.012, mat(0xe9967a)), s * .035, .22, .205));                                       // fosita de la nariz
  }
  cuerpo.add(en(esc(ico(.05, mat(0xff8fab)), 1.8, .25, .4), 0, .15, .21));                              // boquita
  rana.add(cuerpo);
  const hoja2 = en(cil(.2, .2, .025, mat(0x5cbf6e), 9), 0, .02, 0); rana.add(hoja2);                      // hojita de lirio bajo la rana
  const POS = [[-.5, -.7], [-.55, .25], [.05, .5], [.7, -.35]];   // dentro del charco, lejos del loto (.3, -.25)
  rana.position.set(POS[0][0], .24, POS[0][1]); rana.rotation.y = -.6; g.add(rana);
  let pi = 0, salto = null;
  const onda = new THREE.Mesh(new THREE.RingGeometry(.1, .13, 14), agua(0xdff6ff, { transparent: true, opacity: 0 })); onda.rotation.x = -Math.PI / 2; onda.position.y = .13; g.add(onda); const ondita = onda;
  g.userData.animar = (t, o = {}) => {
    if (o.ranaViva === false) { rana.position.y = .24; cuerpo.position.y = 0; cuerpo.scale.set(1, 1, 1); for (const e of ojos) e.parpado.scale.y = .1; ondita.material.opacity = 0; return; }
    const seg = t / 1000;
    // saltito cada ~5 s a otro lugar del estanque
    const ciclo = Math.floor(seg / 5), fase = seg % 5;
    if (!salto && fase < .05 && ciclo !== (g.userData.cicloRana ?? -1)) { g.userData.cicloRana = ciclo; const n = (pi + 1 + (ciclo % 3)) % POS.length; salto = { a: [rana.position.x, rana.position.z], b: [POS[n][0], POS[n][1]], t0: seg }; pi = n; }
    if (salto) {
      const f = Math.min(1, (seg - salto.t0) / .7);
      rana.position.x = salto.a[0] + (salto.b[0] - salto.a[0]) * f; rana.position.z = salto.a[1] + (salto.b[1] - salto.a[1]) * f;
      rana.position.y = .24 + Math.sin(f * Math.PI) * .32; rana.rotation.y = Math.atan2(salto.b[0] - salto.a[0], salto.b[1] - salto.a[1]);
      cuerpo.scale.set(1, 1 + Math.sin(f * Math.PI) * .12, 1 - Math.sin(f * Math.PI) * .08);
      if (f >= 1) { ondita.position.set(rana.position.x, .13, rana.position.z); ondita.userData.t0 = seg; salto = null; }
    } else { rana.position.y = .24; cuerpo.scale.set(1, 1, 1); }
    // respira (la garganta se infla) y parpadea cada ~3 s
    garganta.scale.set(1.1 + Math.sin(seg * 3.2) * .12, .8 + Math.sin(seg * 3.2) * .15, 1);
    const cerrado = (seg % 3.1) < .12; for (const e of ojos) e.parpado.scale.y = cerrado ? 1.1 : .1;
    // ondita que se abre al caer
    const dt = seg - (ondita.userData.t0 ?? -9); ondita.material.opacity = dt >= 0 && dt < 1.2 ? .7 * (1 - dt / 1.2) : 0; ondita.scale.setScalar(1 + Math.max(0, dt) * 2.2);
  };
  // juncos
  for (const [x, z, h] of [[.95, -.6, .7], [1.05, -.45, .55], [.85, -.45, .62]]) {
    g.add(en(cil(.015, .02, h, mat(0x5aa65a), 5), x, h / 2, z)); g.add(en(esc(ico(.05, mat(0x8a5a3c)), 1, 2, 1), x, h + .02, z));
  }
}
function columpio(g) {
  const madera = mat(0xd9a066), maderaC = mat(0xf0c391), cuerda = mat(0xf7e9cf);
  for (const x of [-1.15, 1.15]) for (const s of [-1, 1]) g.add(en(rot(caja(.12, 2.3, .12, madera), -s * .26, 0, 0), x, 1.1, s * .3));
  g.add(en(caja(2.55, .14, .16, madera), 0, 2.2, 0));
  for (const x of [-1.15, 1.15]) g.add(en(caja(.14, .14, .5, maderaC), x, 2.2, 0));
  for (const x of [-.36, .36]) g.add(en(cil(.015, .015, 1.65, cuerda, 5), x, 1.35, 0));
  g.add(en(caja(.9, .08, .38, mat(0xff8fab)), 0, .5, 0));
  g.add(en(caja(.94, .03, .42, mat(0xffc0d2)), 0, .55, 0));
  g.add(en(ico(.07, mat(0xfff0b0)), 1.15, 2.33, 0));
  for (const x of [-1.15, 1.15]) for (const z of [-.5, .5]) g.add(en(ico(.1, mat(0xb9b2a6)), x + Math.sign(x) * .04, .05, z * 1.0));   // piedritas de apoyo
}
function banca(g) {
  const m = mat(0xf7f0ea), asiento = mat(0xe0a874), patas = mat(0x8a5a3c);
  for (let i = 0; i < 3; i++) g.add(en(caja(1.7, .06, .17, asiento), 0, .5, -.2 + i * .2));
  for (let i = 0; i < 3; i++) g.add(en(caja(1.7, .14, .05, m), 0, .85 + i * .2, -.3));
  for (const x of [-.78, .78]) {
    g.add(en(caja(.1, .5, .5, patas), x, .25, 0));
    g.add(en(caja(.1, .08, .55, patas), x, .72, 0));
    g.add(en(rot(caja(.08, .78, .08, patas), -.12, 0, 0), x, .66, -.32));
  }
  g.add(en(ico(.07, mat(0xff8fab)), .8, .96, -.3));
}
function arbol(g) {
  const tronco = mat(0x9c6b46), v1 = mat(0x5cbf6e), v2 = mat(0x4caf6a), v3 = mat(0x72cf7c);
  g.add(en(cil(.2, .34, 1.4, tronco, 7), 0, .7, 0));
  g.add(en(cil(.3, .0, .3, tronco, 6), 0, .12, 0));   // raíz ancha
  g.add(en(ico(.9, v2, 1), 0, 2.15, 0));
  g.add(en(ico(.7, v1, 1), -.6, 1.95, .25));
  g.add(en(ico(.7, v3, 1), .55, 2.0, -.2));
  g.add(en(ico(.6, v1, 1), .1, 2.8, .1));
  const R = azar(11);
  // 3.15: manzanas rojas de verdad (con tallito y hojita), no puntitos rosas
  const roja = mat(0xe8403f), roja2 = mat(0xff5a4d), tallo = mat(0x6a4328), hojita = mat(0x3f9d56);
  for (let i = 0; i < 14; i++) {
    const a = R() * 6.28, y = 1.65 + R() * 1.0, r = 1.15 * (1.1 - (y - 1.8) * .3), x = Math.cos(a) * r, z = Math.sin(a) * r * .85 + .1;
    const m = new THREE.Group(); m.add(esc(ico(.11, i % 3 ? roja : roja2, 1), 1, .92, 1)); m.add(en(cil(.01, .012, .06, tallo, 4), 0, .11, 0)); m.add(en(esc(ico(.04, hojita), 1.4, .4, 1), .04, .13, 0));
    g.add(en(m, x, y, z));
  }
  for (const [x, z] of [[.6, .4], [-.5, .6]]) g.add(en(esc(ico(.14, mat(0xb9b2a6)), 1, .7, 1), x, .06, z));
}
function espantapajaros(g) {
  const paja = mat(0xe8c56e, { roughness: 1 }), saco = mat(0xd9b57a, { roughness: 1 }), madera = mat(0x8a5a3c);
  g.add(en(cil(.04, .05, 1.9, madera, 6), 0, .95, 0));
  g.add(en(rot(cil(.035, .035, 1.4, madera, 6), 0, 0, Math.PI / 2), 0, 1.35, 0));
  g.add(en(esc(ico(.3, mat(0x6fa8ff), 1), 1, 1.15, .85), 0, 1.1, 0));       // camisita azul
  g.add(en(esc(ico(.08, mat(0xffd23f)), 1, 1, .4), .1, 1.12, .24));          // remiendo
  for (const x of [-.62, .62]) { g.add(en(esc(ico(.14, saco), 1.4, .8, 1), x, 1.37, 0)); g.add(en(rot(cil(.0, .05, .22, paja, 5), 0, 0, Math.sign(x) * Math.PI / 2), x + Math.sign(x) * .14, 1.37, 0)); }
  g.add(en(esc(ico(.26, saco, 1), 1, 1.05, 1), 0, 1.78, 0));
  for (const x of [-.09, .09]) g.add(en(ico(.03, mat(0x2d2438)), x, 1.82, .23));
  g.add(en(esc(ico(.035, mat(0xff8fab)), 1.8, .8, .5), 0, 1.72, .25));
  g.add(en(cil(.34, .34, .05, mat(0x8a6a3c), 10), 0, 2.0, 0));
  g.add(en(cil(.18, .24, .24, mat(0xb88049), 10), 0, 2.12, 0));
  g.add(en(cil(.19, .19, .05, mat(0xff8fab), 10), 0, 2.04, 0));
  for (const [x, y] of [[-.1, .72], [.1, .72], [0, .68]]) g.add(en(rot(cil(.0, .05, .28, paja, 5), 3.1, 0, 0), x, y, 0));
  g.add(en(cil(.2, .22, .06, mat(0xb9b2a6), 8), 0, .03, 0));
}
function flores(g) {
  g.add(en(esc(ico(.62, mat(0x7a4f35, { roughness: 1 }), 1), 1, .24, .8), 0, .06, 0));
  const R = azar(5), tallos = mat(0x4caf6a), cols = [0xff6b8b, 0xffd23f, 0xff9ecb, 0xb18cff, 0xffffff, 0xff9a3c];
  for (let i = 0; i < 8; i++) {
    const x = (i % 4 - 1.5) * .26 + (R() - .5) * .08, z = (i < 4 ? -.2 : .2) + (R() - .5) * .1, h = .35 + R() * .3, c = cols[i % cols.length];
    g.add(en(cil(.015, .02, h, tallos, 5), x, .12 + h / 2, z));
    const f = new THREE.Group(), pm = mat(c);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; f.add(en(esc(ico(.05, pm), 1, .6, 1), Math.cos(a) * .06, 0, Math.sin(a) * .06)); }
    f.add(en(ico(.035, mat(c === 0xffd23f ? 0xff9a3c : 0xffd23f)), 0, .02, 0)); g.add(en(f, x, .14 + h, z));
    g.add(en(esc(ico(.07, tallos), 1.6, .3, .8), x + .06, .2, z));
  }
}
function regadera(g) {
  const m = mat(0x6fc6e8), mo = mat(0xffd23f);
  g.add(en(cil(.18, .2, .26, m, 10), 0, .13, 0));
  g.add(en(cil(.18, .18, .02, mat(0x3a8fb0), 10), 0, .26, 0));
  g.add(en(rot(cil(.03, .045, .34, m, 6), 0, 0, .9), -.27, .27, 0));
  g.add(en(rot(cil(.06, .035, .05, mo, 8), 0, 0, .9), -.39, .41, 0));
  const asa = new THREE.Mesh(new THREE.TorusGeometry(.12, .025, 5, 10), mo); asa.rotation.y = 0; g.add(en(asa, .2, .25, 0));
  g.add(en(ico(.04, mat(0xff8fab)), 0, .28, .1));
}
function fuente(g) {
  const piedra = mat(0xd8d0c4), piedraC = mat(0xece5da);
  g.add(en(cil(.8, .85, .3, piedra, 12), 0, .15, 0));
  g.add(en(rot(new THREE.Mesh(new THREE.TorusGeometry(.78, .07, 5, 14), piedraC), Math.PI / 2, 0, 0), 0, .32, 0));
  const agua1 = new THREE.Mesh(new THREE.CylinderGeometry(.72, .72, .06, 12), agua(0x8fe0ff, { emissiveIntensity: .55 })); g.add(en(agua1, 0, .3, 0));
  g.add(en(cil(.12, .18, .65, piedra, 8), 0, .62, 0));
  g.add(en(cil(.4, .24, .12, piedraC, 10), 0, .98, 0));
  g.add(en(cil(.34, .34, .05, agua(0x8fe0ff, { emissiveIntensity: .55 }), 10), 0, 1.04, 0));
  g.add(en(ico(.1, piedraC, 1), 0, 1.12, 0));
  const gotas = [], gm = agua(0xb5ecff, { emissiveIntensity: .7 });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, d = ico(.045, gm); g.add(d);
    gotas.push({ d, a, ph: i * 1.1 });
  }
  const chorro = en(cil(.03, .03, .35, gm, 5), 0, 1.3, 0); g.add(chorro);
  const pos = (t) => { for (const o of gotas) { const f = ((t / 900 + o.ph) % 1), r = .1 + f * .28; o.d.position.set(Math.cos(o.a) * r, 1.4 - 4 * (f - .35) * (f - .35) * 1.2 + .1 - f * .35, Math.sin(o.a) * r); } chorro.scale.y = .9 + Math.sin(t / 300) * .1; };
  pos(0);
  g.userData.animar = pos;
}
function casapajaros(g) {
  // pieza de pared: origen en su centro, mira a +z, grosor ~.5
  const m = mat(0xffd1a0), techo = mat(0xe2725b), madera = mat(0x8a5a3c);
  g.add(en(caja(.5, .42, .4, m), 0, -.1, 0));
  const t = new THREE.Mesh(new THREE.ConeGeometry(.42, .3, 4), techo); t.rotation.y = Math.PI / 4; t.scale.z = .85; g.add(en(t, 0, .26, 0));
  g.add(en(rot(cil(.11, .11, .03, mat(0x4a3b52), 10), Math.PI / 2, 0, 0), 0, -.03, .21));
  g.add(en(rot(cil(.02, .02, .2, madera, 5), Math.PI / 2, 0, 0), 0, -.26, .27));
  g.add(en(caja(.56, .05, .45, madera), 0, -.34, 0));
  g.add(en(cil(.012, .012, .3, mat(0xf7e9cf), 4), 0, .55, 0));
  // pajarito azul en el palito
  const az = mat(0x6fb8ff), b = new THREE.Group();
  b.add(esc(ico(.09, az, 1), 1, .9, 1.2)); b.add(en(ico(.06, az), 0, .08, .08)); b.add(en(rot(new THREE.Mesh(new THREE.ConeGeometry(.025, .06, 4), mat(0xffa500)), Math.PI / 2, 0, 0), 0, .08, .15));
  b.add(en(esc(ico(.05, mat(0x4a8fe0)), .5, 1, 1.5), .09, 0, -.03)); b.add(en(esc(ico(.05, mat(0x4a8fe0)), .5, 1, 1.5), -.09, 0, -.03));
  g.add(en(b, 0, -.2, .27));
}

// ---------- spa ----------
function tina(g) {
  const porcelana = mat(0xfdf8f2, { roughness: .5 }), interior = mat(0xeaf4fb), oro = mat(0xe8c36a);
  const alto = .75;
  g.add(en(caja(2.2, .18, 1.3, porcelana), 0, .3, 0));
  g.add(en(caja(2.2, alto - .18, .16, porcelana), 0, .3 + (alto - .18) / 2, -.57));
  g.add(en(caja(2.2, alto - .18, .16, porcelana), 0, .3 + (alto - .18) / 2, .57));
  for (const x of [-1.02, 1.02]) g.add(en(caja(.16, alto - .18, 1.3, porcelana), x, .3 + (alto - .18) / 2, 0));
  g.add(en(planita(1.84, .02, .98, interior), 0, .4, 0));
  g.add(en(planita(1.84, .06, .98, agua(0x9fe0f7, { emissiveIntensity: .35 })), 0, .72, 0));
  for (const x of [-.88, .88]) for (const z of [-.45, .45]) g.add(en(ico(.12, oro, 0), x, .12, z));
  // grifo
  g.add(en(cil(.05, .05, .35, oro, 6), -.85, 1.0, -.5)); g.add(en(rot(cil(.04, .04, .3, oro, 6), 0, 0, Math.PI / 2), -.72, 1.17, -.5));
  g.add(en(ico(.06, mat(0xff8fab)), -.85, 1.2, -.5));
  // espuma y burbujas
  const R = azar(3), blanco = mat(0xffffff, { roughness: .4 }), celeste = mat(0xd8f2ff, { roughness: .4, emissive: 0x9fd8ff, emissiveIntensity: .25 });
  const burbujas = [];
  for (let i = 0; i < 26; i++) {
    const x = (R() - .5) * 1.7, z = (R() - .5) * .8, r = .08 + R() * .1, b = ico(r, i % 3 ? blanco : celeste, 1);
    b.position.set(x, .76 + r * .5, z); g.add(b); burbujas.push({ b, y: b.position.y, ph: R() * 6.28, v: .8 + R() * .8 });
  }
  for (let i = 0; i < 4; i++) { const r = .035 + R() * .03, b = ico(r, celeste, 0); b.position.set((R() - .5) * 1.4, 1.0 + R() * .35, (R() - .5) * .7); g.add(b); burbujas.push({ b, y: b.position.y, ph: R() * 6.28, v: 1.4, a: .08 }); }
  g.userData.animar = (t) => { for (const o of burbujas) o.b.position.y = o.y + Math.sin(t / 700 * o.v + o.ph) * (o.a || .025); };
}
function ducha(g) {
  const metal = mat(0xd9dee3, { roughness: .35 }), azulejo = mat(0xbfeaf2);
  g.add(en(cil(.55, .58, .08, azulejo, 14), 0, .04, 0));
  g.add(en(cil(.5, .5, .02, mat(0x9fdcec), 14), 0, .09, 0));
  g.add(en(cil(.05, .05, 2.4, metal, 7), 0, 1.25, -.45));
  g.add(en(rot(cil(.04, .04, .5, metal, 6), Math.PI / 2, 0, 0), 0, 2.4, -.2));
  g.add(en(cil(.34, .3, .1, metal, 14), 0, 2.36, .05));
  g.add(en(cil(.3, .3, .03, mat(0xb9c3cb), 14), 0, 2.3, .05));
  g.add(en(ico(.07, mat(0xff8fab)), .1, 1.35, -.4));
  g.add(en(rot(cil(.025, .025, .14, metal, 5), Math.PI / 2, 0, 0), .1, 1.35, -.4 + .09));
  const gm = brillo(0xbfeeff, .7, { transparent: true, opacity: .55 });
  const R = azar(9);
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, r = R() * .28, y = .4 + R() * 1.8; g.add(en(cil(.012, .012, .22 + R() * .15, gm, 4), Math.cos(a) * r, y, .05 + Math.sin(a) * r)); }
  g.add(en(esc(cil(.2, .22, .04, mat(0xd8f2ff, { transparent: true, opacity: .6 }), 12), 1, 1, 1), 0, .11, .05));
}
// 4.5: sauna de vidrio templado (se ve al compa dentro); mismo id y misma huella de 1.8 × 1.8 que la de madera
function sauna(g, op = {}) {
  const madera = mat(0xc08850), tabla = mat(0xe0a874), vidrio = mat(0xd4f1ff, { transparent: true, opacity: .13, roughness: .1, depthWrite: false });
  const cristal = (w, h, d, x, y, z) => { const o = en(planita(w, h, d, vidrio), x, y, z); o.userData.sinSombra = true; g.add(o); };
  g.add(en(caja(1.8, .1, 1.8, madera), 0, .05, 0));
  for (let i = 0; i < 5; i++) g.add(en(caja(1.68, .03, .24, tabla), 0, .11, -.62 + i * .31));
  for (const x of [-.86, .86]) for (const z of [-.86, .86]) g.add(en(caja(.08, 1.9, .08, madera), x, 1.0, z));
  for (const z of [-.86, .86]) g.add(en(caja(1.8, .09, .09, madera), 0, 1.97, z));
  for (const x of [-.86, .86]) g.add(en(caja(.09, .09, 1.8, madera), x, 1.97, 0));
  cristal(1.64, 1.84, .03, 0, 1.01, -.87); cristal(.03, 1.84, 1.64, -.87, 1.01, 0); cristal(.03, 1.84, 1.64, .87, 1.01, 0);
  cristal(1.64, 1.84, .03, 0, 1.01, .87);
  const metal = mat(0xd9dee3, { roughness: .35 });
  g.add(en(caja(.03, 1.84, .03, metal), .08, 1.01, .89)); g.add(en(caja(.05, .34, .06, metal), -.02, 1.0, .91));   // puerta y manija
  for (const [x, y] of [[-.55, 1.55], [-.45, 1.66]]) { const r = en(planita(.03, .42, .005, mat(0xffffff, { transparent: true, opacity: .5 })), x, y, .895); r.rotation.z = -.6; r.userData.sinSombra = true; g.add(r); }   // reflejos
  // banca ancha (caben dos compas gorditos) y respaldo
  g.add(en(caja(1.66, .1, .72, tabla), 0, .41, -.46));
  for (const x of [-.76, 0, .76]) g.add(en(caja(.1, .3, .62, madera), x, .22, -.46));
  for (const y of [.74, .94]) g.add(en(caja(1.66, .1, .05, tabla), 0, y, -.81));
  // estufa con brasas
  g.add(en(caja(.4, .3, .36, mat(0x4a4550)), .58, .27, .56));
  const R = azar(17), brasa = brillo(0xff6a1f, 1.1), roca = mat(0x6b6672);
  for (let i = 0; i < 11; i++) g.add(en(ico(.05 + R() * .03, i % 3 ? brasa : roca), .45 + R() * .27, .43 + R() * .06, .45 + R() * .22));
  g.add(en(cil(.13, .11, .18, madera, 8), -.62, .21, .6)); g.add(en(cil(.11, .11, .02, agua(0x8fe0ff), 8), -.62, .3, .6));   // cubetita
  // vapor: sube desde las brasas; en modo tostadora, poquito y quieto
  const vapor = mat(0xffffff, { transparent: true, opacity: .3, roughness: 1, depthWrite: false });
  const nubes = Array.from({ length: op.baja ? 4 : 14 }, () => { const b = ico(.05 + R() * .04, vapor, 1); b.userData.sinSombra = true; g.add(b); return { b, x: .6 - R() * 1.2, z: .6 - R() * .9, f: R() }; });
  const subir = (t) => { for (const o of nubes) { const k = (t / 4000 + o.f) % 1; o.b.position.set(o.x + Math.sin(t / 900 + o.f * 6) * .06, .55 + k * 1.3, o.z); o.b.scale.setScalar(.5 + k); } };
  subir(0);
  if (!op.baja) g.userData.animar = subir;
}
function banquito(g) {
  const bam = mat(0xc6c06a), nudo = mat(0x9e9a4c);
  for (let i = 0; i < 5; i++) g.add(en(rot(cil(.085, .085, .84, bam, 6), 0, 0, Math.PI / 2), 0, .45, -.34 + i * .17));
  g.add(en(caja(.8, .04, .1, nudo), 0, .38, -.3)); g.add(en(caja(.8, .04, .1, nudo), 0, .38, .3));
  for (const x of [-.34, .34]) for (const z of [-.3, .3]) {
    g.add(en(rot(cil(.045, .05, .45, bam, 6), -Math.sign(z) * .1, 0, Math.sign(x) * .1), x * 1.05, .2, z * 1.05));
    g.add(en(cil(.055, .055, .03, nudo, 6), x * 1.03, .22, z * 1.03));
  }
}
function velas(g) {
  g.add(en(cil(.17, .15, .05, mat(0xf7f0ea), 10), 0, .025, 0));
  const cera = [[0, 0, .26, 0xfff1c9], [.1, .04, .18, 0xffd1dc], [-.09, .05, .14, 0xd8f2ff]];
  for (const [x, z, h, c] of cera) {
    g.add(en(cil(.04, .045, h, mat(c, { roughness: .6 }), 8), x, .05 + h / 2, z));
    g.add(en(esc(ico(.025, brillo(0xffb347, 1.2)), 1, 1.7, 1), x, .05 + h + .04, z));
  }
}
function toallero(g) {
  // de pared: origen en su centro, mira a +z
  const madera = mat(0xc98a5a), metal = mat(0xe8c36a);
  g.add(en(caja(.9, .5, .06, madera), 0, 0, -.12));
  for (const [y, c] of [[.12, 0x8fd3ff], [-.1, 0xffc0d2]]) {
    g.add(en(rot(cil(.025, .025, .88, metal, 6), 0, 0, Math.PI / 2), 0, y, .08));
    for (const x of [-.4, .4]) g.add(en(rot(cil(.02, .02, .2, metal, 5), Math.PI / 2, 0, 0), x, y, -.02));
    g.add(en(caja(.6, .018, .06, mat(c)), -.08, y + .025, .08));
    g.add(en(caja(.6, .26, .03, mat(c, { roughness: 1 })), -.08, y - .13, .14));
    g.add(en(caja(.6, .2, .03, mat(c, { roughness: 1 })), -.08, y - .1, .02));
  }
  g.add(en(ico(.05, mat(0xfff0b0)), .32, -.1, .18));
}
function toallas(g) {
  const cols = [0xffc0d2, 0xbfe6ff, 0xfff0b0];
  cols.forEach((c, i) => g.add(en(caja(.46 - i * .02, .09, .34, mat(c, { roughness: 1 })), 0, .05 + i * .09, 0)));
  const r = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .3, 8), mat(0xd8f2ff, { roughness: 1 })); r.rotation.z = Math.PI / 2; g.add(en(r, 0, .36, 0));
  g.add(en(esc(ico(.04, mat(0xff8fab)), 1, 1, 1), .16, .4, 0));
}
function piedras(g) {
  g.add(en(esc(cil(.5, .52, .06, mat(0xf3e4c4, { roughness: 1 }), 14), 1, 1, .8), 0, .03, 0));
  for (const s of [.2, .3, .4]) { const t = new THREE.Mesh(new THREE.TorusGeometry(s * 1.5, .012, 4, 18), mat(0xe0cfa8)); t.rotation.x = Math.PI / 2; t.scale.y = .8; g.add(en(t, 0, .065, 0)); }
  const gris = [0x9a9aa3, 0xb3b3bb, 0x8a8a96];
  g.add(en(esc(rot(ico(.26, mat(gris[0]), 1), 0, .5, 0), 1, .6, .9), -.1, .2, 0));
  g.add(en(esc(rot(ico(.19, mat(gris[1]), 1), 0, 1, 0), 1, .55, .9), -.08, .4, .01));
  g.add(en(esc(ico(.12, mat(gris[2]), 0), 1, .6, .9), -.07, .54, 0));
  g.add(en(esc(ico(.13, mat(gris[1]), 1), 1, .6, 1), .3, .12, .15));
  g.add(en(esc(ico(.09, mat(gris[0]), 0), 1, .6, 1), .25, .08, -.2));
}
function bambu(g) {
  g.add(en(cil(.3, .24, .36, mat(0xf0e2cc), 10), 0, .18, 0));
  g.add(en(cil(.31, .31, .05, mat(0xe3cfb0), 10), 0, .38, 0));
  g.add(en(cil(.26, .26, .02, mat(0x6a4a30, { roughness: 1 }), 10), 0, .39, 0));
  const v = mat(0x7ccf6a), vn = mat(0x5cad55), hoja = mat(0x6cc062);
  const tallos = [[-.1, .0, 1.8], [.1, .06, 2.1], [0, -.1, 1.5], [.12, -.08, 1.2], [-.1, .1, 1.1]];
  for (const [x, z, h] of tallos) {
    g.add(en(cil(.045, .05, h, v, 6), x, .38 + h / 2, z));
    for (let y = .75; y < h; y += .45) g.add(en(cil(.057, .057, .04, vn, 6), x, .38 + y, z));
    for (const a of [0, 2.4]) g.add(en(esc(rot(new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 4), hoja), 0, a, Math.PI / 2 + .5), 1, 1, .6), x + Math.cos(a) * .2, .38 + h - .1, z + Math.sin(a) * .2));
  }
}
function tapetito(g) {
  g.add(en(caja(1.6, .06, 1.0, mat(0x8fd8f0, { roughness: 1 })), 0, .03, 0));
  g.add(en(caja(1.3, .075, .7, mat(0xc9eefa, { roughness: 1 })), 0, .035, 0));
  for (const x of [-.4, 0, .4]) g.add(en(caja(.1, .09, .66, mat(0xffffff, { roughness: 1 })), x, .04, 0));
  for (const x of [-.7, .7]) for (const z of [-.45, .45]) g.add(en(ico(.05, mat(0xfff0b0)), x, .07, z));
}
function patito(g) {
  const am = mat(0xffd84a, { roughness: .6 }), na = mat(0xff9a3c);
  g.add(en(esc(ico(.17, am, 1), 1.1, .85, 1.3), 0, .15, 0));
  g.add(en(ico(.11, am, 1), 0, .33, .1));
  g.add(en(esc(ico(.04, am), 1, 1.2, 1.4), 0, .24, -.24));
  g.add(en(esc(ico(.1, na), 1, .5, 1), 0, .3, .24));
  for (const x of [-.05, .05]) g.add(en(ico(.018, mat(0x2d2438)), x, .37, .18));
  for (const x of [-.14, .14]) g.add(en(esc(ico(.07, mat(0xffc934)), .5, 1, 1.4), x, .17, -.02));
}

// 4.3: antes eran parte fija del spa; origen al centro de la pieza, la pared queda en -fondo/2
function orquidea(g) {
  const madera = mat(0xc98a5a);
  g.add(en(caja(1.3, .08, .4, madera), 0, 0, -.05));
  for (const x of [-.55, .55]) g.add(en(caja(.08, .25, .3, madera), x, -.15, -.1));
  g.add(en(cil(.13, .1, .2, mat(0xfdf8f2), 8), -.3, .14, -.05));
  g.add(en(rot(cil(.01, .01, .45, mat(0x5aa65a), 4), 0, 0, -.2), -.27, .4, -.05));
  const flor = mat(0xffb3d9);
  for (const [dx, dy] of [[-.02, .78], [.04, .66], [-.08, .56]]) { g.add(en(esc(ico(.07, flor), 1, .6, 1), -.3 + dx, dy - .05, -.01)); g.add(en(ico(.025, mat(0xffd23f)), -.3 + dx, dy - .05, .05)); }
  g.add(en(esc(ico(.1, mat(0x4caf6a)), 1.6, .3, 1), -.38, .25, -.05));
  g.add(en(cil(.08, .085, .14, mat(0xf3d3c9), 8), .3, .11, -.05));
  g.add(en(esc(ico(.025, brillo(0xffb347, 1.2)), 1, 1.7, 1), .3, .23, -.05));
}
function toallagancho(g) {
  const toalla = mat(0xffc0d2, { roughness: 1 }), metal = mat(0xe8c36a);
  g.add(rot(cil(.03, .03, .7, metal, 6), 0, 0, Math.PI / 2));
  for (const x of [-.3, .3]) g.add(en(rot(cil(.025, .025, .14, metal, 5), Math.PI / 2, 0, 0), x, 0, -.04));
  g.add(en(caja(.55, .07, .12, toalla), 0, .02, .02));
  g.add(en(caja(.55, .8, .06, toalla), 0, -.37, .08));
  g.add(en(caja(.55, .06, .07, mat(0xffe4ec, { roughness: 1 })), 0, -.68, .11));
}

export const FABRICAS_JARDIN_SPA = {
  parcela, estanque, columpio, arbusto: arbustoMueble, banca, arbol, espantapajaros, flores, regadera, fuente, casapajaros,
  tina, ducha, sauna, banquito, velas, toallero, toallas, piedras, bambu, tapetito, patito, orquidea, toallagancho,
};

// ---------- decoración de los cuartos ----------
// la puerta (1.5 de ancho) se acomoda donde quiera la persona: los tramos de la cerquita dejan hueco donde cae
const sinHueco = (a, b, c0, c1) => [[a, c0], [c1, b]].filter(([x, y]) => y - x > .3);
const tinte = (noche, c) => noche ? new THREE.Color(c).multiply(new THREE.Color(.55, .6, .85)) : new THREE.Color(c);

function nube(x, y, s, m, plano = 'fondo') {
  const n = new THREE.Group();
  for (const [dx, dy, r] of [[-.45, 0, .32], [0, .12, .42], [.5, 0, .3], [.12, -.08, .35]]) n.add(esc(en(ico(r * s, m, 1), dx * s, dy * s, 0), 1, .8, .08));
  if (plano === 'fondo') n.position.set(x, y, -3.46); else { n.position.set(-4.96, y, x); n.rotation.y = Math.PI / 2; }
  return n;
}
function colina(x, r, h, m, plano = 'fondo') {
  const c = esc(ico(r, m, 1), 1, h / r, .02);
  if (plano === 'fondo') c.position.set(x, 0, -3.47); else { c.position.set(-4.97, 0, x); c.rotation.y = Math.PI / 2; }
  return c;
}
function arbusto(x, z, r, m1, m2) {
  const b = new THREE.Group();
  b.add(en(esc(ico(r, m1, 1), 1, .85, 1), 0, r * .75, 0)); b.add(en(esc(ico(r * .7, m2, 1), 1, .85, 1), r * .7, r * .55, .1)); b.add(en(esc(ico(r * .65, m2, 1), 1, .85, 1), -r * .75, r * .5, -.05));
  b.position.set(x, 0, z); return b;
}
function arbustoMueble(g) { g.add(arbusto(0, 0, .45, mat(0x4caf6a), mat(0x5cc070))); }
function textura(tam, dibujar) {
  const c = document.createElement('canvas'); c.width = c.height = tam; dibujar(c.getContext('2d'), tam);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function cuartoJardin(g, noche, puerta, opc = {}) {
  const frente = opc.frente || 3.5;
  const setos = opc.arbustosFijos !== false;   // 3.15: ajuste casa.arbustosFijos (apagado = sin setos fijos; hay una pieza «Arbusto» movible)
  const T = (c) => tinte(noche, c);
  // cielo: sol o luna y estrellas, nubes y colinas planas pegadas a las paredes
  if (noche) {
    const luna = new THREE.Mesh(new THREE.CircleGeometry(.5, 14), brillo(0xfff5c0, 1)); g.add(en(luna, 3.7, 3.7, -3.47));
    g.add(en(new THREE.Mesh(new THREE.CircleGeometry(.62, 14), mat(0xfff5c0, { transparent: true, opacity: .25, emissive: 0xfff5c0, emissiveIntensity: .5 })), 3.7, 3.7, -3.475));   // halo
    const R = azar(21), est = brillo(0xfff3b0, 1);
    for (let i = 0; i < 14; i++) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(.07 + R() * .05, 0), est); e.scale.z = .2; g.add(en(e, -4.5 + R() * 9, 3.1 + R() * 1.1, -3.46)); }
    for (let i = 0; i < 6; i++) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(.06 + R() * .05, 0), est); e.scale.z = .2; e.rotation.y = Math.PI / 2; g.add(en(e, -4.97, 2.6 + R() * 1.5, -3 + R() * 6)); }
  } else {
    const sol = new THREE.Mesh(new THREE.CircleGeometry(.55, 16), brillo(0xffd23f, .9)); g.add(en(sol, 3.7, 3.75, -3.47));
    const halo = new THREE.Mesh(new THREE.CircleGeometry(.8, 16), mat(0xfff0a0, { transparent: true, opacity: .35, emissive: 0xfff0a0, emissiveIntensity: .4 })); g.add(en(halo, 3.7, 3.75, -3.475));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = new THREE.Mesh(new THREE.CircleGeometry(.07, 5), brillo(0xffd23f, .9)); g.add(en(r, 3.7 + Math.cos(a) * .78, 3.75 + Math.sin(a) * .78, -3.47)); }
  }
  const nb = mat(T(0xffffff), { roughness: 1, emissive: noche ? 0x303a70 : 0x000000, emissiveIntensity: .3 });
  g.add(nube(-3.6, 3.65, 1, nb)); g.add(nube(.4, 3.45, .8, nb)); g.add(nube(-1.2, 3.95, .55, nb)); g.add(nube(1.3, 3.75, .5, nb));
  g.add(nube(-1.5, 3.7, .9, nb, 'izq')); g.add(nube(1.8, 3.2, .6, nb, 'izq'));
  const col1 = mat(T(0x9ad98a), { roughness: 1 }), col2 = mat(T(0x7fcb7a), { roughness: 1 });
  for (const [x, r, h, m] of [[-4, 1.5, 1.4, col1], [-1.5, 1.8, 1.2, col2], [1.6, 1.6, 1.5, col1], [4.2, 1.6, 1.2, col2]]) g.add(colina(x, r, h, m));
  for (const [x, r, h, m] of [[-2.2, 1.5, 1.3, col2], [1, 1.6, 1.5, col1]]) g.add(colina(x, r, h, m, 'izq'));
  // cerquita blanca baja al fondo (con huecos para las puertas) y seto
  const blanco = mat(T(0xfdf8f2)), seto1 = mat(T(0x4caf6a)), seto2 = mat(T(0x5cc070));
  const pf = puerta?.lado === 'fondo' ? puerta.x : null, pi = puerta?.lado === 'izq' ? puerta.z : null;
  const tramos = pf === null ? [[-5, 5]] : sinHueco(-5, 5, pf - .75, pf + .75);
  for (const [a, b] of tramos) {
    const ancho = b - a, cx = (a + b) / 2;
    g.add(en(caja(ancho, .08, .08, blanco), cx, .5, -3.28)); g.add(en(caja(ancho, .08, .08, blanco), cx, .25, -3.28));
    for (let x = a + .12; x <= b - .1; x += .3) { const p = caja(.14, .72, .06, blanco); g.add(en(p, x, .36, -3.3)); g.add(en(rot(new THREE.Mesh(new THREE.ConeGeometry(.1, .1, 4), blanco), 0, Math.PI / 4, 0), x, .77, -3.3)); }
    if (setos) for (let x = a + .35; x < b - .2; x += .85) g.add(arbusto(x, -3.45, .42 + (Math.round(x * 10) % 3) * .05, seto1, seto2));
  }
  // reja lateral baja a la izquierda
  const marcoY = [.25, .5];
  for (const [a, b] of pi === null ? [[-3.4, frente - .1]] : sinHueco(-3.4, frente - .1, pi - .75, pi + .75)) for (const y of [.5, .25]) g.add(en(caja(.08, .08, b - a, blanco), -4.8, y, (a + b) / 2));
  for (let z = -3.2; z <= frente - .3; z += .3) {
    if (pi !== null && Math.abs(z - pi) < .8) continue; g.add(en(caja(.06, .72, .14, blanco), -4.8, .36, z)); g.add(en(rot(new THREE.Mesh(new THREE.ConeGeometry(.1, .1, 4), blanco), 0, Math.PI / 4, 0), -4.8, .77, z)); }
  if (setos) for (const z of [-2.4, -.3, 1.9, 3.1]) if (pi === null || Math.abs(z - pi) > 1.1) g.add(arbusto(-4.55, z, .4, seto1, seto2));
  void marcoY;
  // pasto: manchones de otro verde y florecitas diminutas
  const R = azar(33), pasto = [mat(T(0x7ccf6a), { roughness: 1 }), mat(T(0x9ad98a), { roughness: 1 })];
  for (let i = 0; i < 10; i++) { const m = esc(cil(.5 + R() * .5, .5 + R() * .5, .01, pasto[i % 2], 9), 1, 1, .7); g.add(en(m, -4 + R() * 8.2, .012 + i * .0006, -2.6 + R() * 5.8)); }
  // huerto: tierra al frente, separada de la decoración por un caminito de piedras
  g.add(en(planita(9.6, .012, frente - 3.75, mat(T(0xb98d62), { roughness: 1 })), .1, .02, (frente + 3.75) / 2));
  const losa = mat(T(0xd9d2c4), { roughness: 1 });
  for (let x = -4.4; x <= 4.6; x += .6) g.add(en(rot(cil(.2, .21, .03, losa, 7), 0, x * 3, 0), x, .025, 3.5 + (Math.round(x * 5) % 2) * .05));
  const cols = [0xff6b8b, 0xffd23f, 0xffffff, 0xb18cff, 0xff9ecb], pm = cols.map((c) => mat(T(c))), tallo = mat(T(0x4caf6a));
  const geo = new THREE.IcosahedronGeometry(.045, 0), geoT = new THREE.CylinderGeometry(.008, .008, .12, 4);
  for (let i = 0; i < 46; i++) {
    const x = -4.4 + R() * 8.8, z = -3 + R() * 6.3;
    const f = new THREE.Mesh(geo, pm[i % pm.length]); f.scale.y = .7; g.add(en(f, x, .13, z));
    g.add(en(new THREE.Mesh(geoT, tallo), x, .06, z));
  }
  return { sinVentana: true };
}

function cuartoSpa(g, noche, puerta) {
  // azulejos color agua en la parte baja de la pared del fondo y de la izquierda
  const az = textura(64, (x, n) => {
    x.fillStyle = noche ? '#5f9aae' : '#aee6ee'; x.fillRect(0, 0, n, n);
    x.fillStyle = noche ? '#6aa6ba' : '#c4f0f4'; x.fillRect(4, 4, n / 2 - 6, n / 2 - 6); x.fillRect(n / 2 + 2, n / 2 + 2, n / 2 - 6, n / 2 - 6);
    x.strokeStyle = noche ? '#e8f4f6' : '#ffffff'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, n - 3, n - 3);
  });
  az.magFilter = THREE.NearestFilter;
  const azF = az.clone(); azF.needsUpdate = true; azF.repeat.set(20, 3);
  const azI = az.clone(); azI.needsUpdate = true; azI.repeat.set(14, 3);
  g.add(en(planita(10, 1.5, .03, mat(0xffffff, { map: azF, roughness: .4 })), 0, .8, -3.485));
  g.add(en(planita(.03, 1.5, 7, mat(0xffffff, { map: azI, roughness: .4 })), -4.985, .8, 0));
  const cenefa = mat(noche ? 0x8fb8c8 : 0xffffff);
  g.add(en(caja(10, .1, .07, cenefa), 0, 1.57, -3.47)); g.add(en(caja(.07, .1, 7, cenefa), -4.97, 1.57, 0));
  // 4.10: la ventana del spa es una de las movibles (antes un ojo de buey fijo)
  // detalle: gotita decorativa sobre los azulejos y planta colgante pequeña
  return {};
}

export const CUARTOS_EXTRA = { jardin: cuartoJardin, spa: cuartoSpa };

// ---------- lugares donde una mascota puede sentarse o descansar ----------
// posiciones relativas al origen de la pieza; y = altura de los pies
export const LUGARES_JARDIN_SPA = {
  tina: [[-.5, .42, 0], [.5, .42, 0]],
  columpio: [[0, .6, 0]],
  banca: [[-.42, .54, 0], [.42, .54, 0]],
  sauna: [[-.4, .46, -.34], [.4, .46, -.34]],
  inodoro: [[0, .52, .14]],
  lavabo: [[0, 0, .95]],
  garrafon: [[0, 0, .95]],
  tapetito: [[0, .08, 0], [-.45, .08, .05], [.45, .08, -.05]],
  banquito: [[0, .5, 0]],
  ducha: [[0, .1, .05]],
  arbol: [[0, 0, .9], [-.8, 0, .55]],
  fuente: [[0, .36, .55]],
  estanque: [[-1.3, .22, 0.0]],
  mesaterraza: [[-.55, .48, -.8, 0], [.55, .48, -.8, 0], [-.55, .48, .8, Math.PI], [.55, .48, .8, Math.PI]],   // 4º dato: hacia dónde miran
};

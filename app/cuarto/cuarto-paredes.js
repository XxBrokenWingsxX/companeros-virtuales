// El cuarto: piso, paredes (papel tapiz), zoclo, ventana y puerta (4.38: sacado de muebles.js).
import * as THREE from 'three';
import { mat, caja, planita, en, fusionar } from './muebles-base.js';
import { CUARTOS_EXTRA } from './muebles-jardin-spa.js';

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


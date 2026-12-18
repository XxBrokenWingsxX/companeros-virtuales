// Ropa y accesorios low poly que se ponen las mascotas: los que elige la dueña (moño,
// gorrito, lentes, bufanda), los disfraces de fechas especiales y lo que traen por el clima.
// Todo se acomoda con la caja de la cabeza (o del cuerpo, si la "cabeza" es solo la carita)
// y la posición de los ojitos, así que sirve igual para Capi que para Guevito.
import * as THREE from 'three';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .75, ...o });
const mesh = (g, m) => new THREE.Mesh(g, m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ref = { cab: Box3 de la cabeza, cuerpo: Box3 del modelo, ojos: Vector3 | null, cabeza: Object3D | null, largo }
// Devuelve un Group en coordenadas del modelo (o de la cabeza, si se pega a ella).
export function crearAccesorio(tipo, ref) {
  const f = FABRICAS[tipo];
  if (!f) return null;
  const g = new THREE.Group();
  g.name = 'acc-' + tipo;
  let { cab, cuerpo } = ref;
  // el "cabeza" medido de Tibu incluye la aleta de la espalda: los sombreros se quedaban flotando atrás. Su cabeza real es el frente.
  // Capi, Murlocito y el Pomposo traen su propio casco/boina: si se ponen otro sombrero se lo quitan (escena3d lo oculta),
  // así que lo que se pone va sobre la cabeza y no encima del casco.
  const CABEZA_SIN_CASCO = { capi: 3.08, murloc: 2.95, flan: 2.17 };
  if (CABEZA_SIN_CASCO[ref.kind] && QUITA_CASCO.has(tipo)) { cab = cab.clone(); cab.max.y = CABEZA_SIN_CASCO[ref.kind]; }
  if (ref.kind === 'tibu' && DE_CABEZA.has(tipo) && tipo !== 'lentes' && tipo !== 'lentesSol') cab = new THREE.Box3(new THREE.Vector3(-.55, .5, .5), new THREE.Vector3(.55, 1.36, 1.5));
  const Wc = cab.max.x - cab.min.x, H = cab.max.y - cab.min.y;
  // cabezas con aletas u orejas muy anchas (Murlocito, el Pomposo) no deben llevar sombreros gigantes
  const W = Math.min(Wc, H * 1.15);
  const cx = (cab.min.x + cab.max.x) / 2, cz = (cab.min.z + cab.max.z) / 2;
  const ojos = ref.ojos || new THREE.Vector3(cx, cab.min.y + H * .58, cab.max.z);
  if (tipo.startsWith('bufanda')) PB = PALETAS_BUFANDA[tipo] || PALETAS_BUFANDA.bufanda;
  f(g, { W, H, cx, cz, top: cab.max.y, cab, cuerpo, ojos, largo: ref.largo, sep: ref.sepOjos, model: ref.model, kind: ref.kind });
  return g;
}

// los que van "pegados" a la cabeza se mueven con ella
// ¿se pega a la cabeza (y se mueve con ella)?
export const vaEnCabeza = (tipo, ref) => !!ref.cabeza && (DE_CABEZA.has(tipo) || (tipo.startsWith('bufanda') && ref.kind === 'serpi'));

// colores y grosor de la bufanda que se está armando (la normal, la gruesa de frío y la fina de fresquito)
const PALETAS_BUFANDA = {
  bufanda: { lana: 0x2f9e8f, raya: 0xf6e7c8, g: 1 },
  bufandaGruesa: { lana: 0xd7263d, raya: 0xfbe3d0, g: 1.25 },
  bufandaFina: { lana: 0x7fb6e8, raya: 0xffffff, g: .7 },
};
let PB = PALETAS_BUFANDA.bufanda;
// bufanda de Serpi: un aro parado alrededor del cuello, justo detrás de la cabeza
function bufandaCuello(g, cab) {
  const hw = (cab.max.x - cab.min.x) / 2, hh = (cab.max.y - cab.min.y) / 2;
  const r = hw * .86;
  const lana = mat(PB.lana, { roughness: 1 }), raya = mat(PB.raya, { roughness: 1 });
  const anillo = new THREE.Group(); anillo.scale.set(1, (hh * .95) / r, 1); g.add(anillo);
  anillo.add(mesh(new THREE.TorusGeometry(r, r * .2 * PB.g, 6, 18), lana));
  const aro2 = mesh(new THREE.TorusGeometry(r * 1.02, r * .08, 4, 18), raya); aro2.position.z = r * .1; anillo.add(aro2);
  const k = r * .9;
  const punta = mesh(new THREE.BoxGeometry(k * .3, k * .75, k * .14), lana); punta.position.set(r * .75, -r * .55, -k * .1); punta.rotation.z = .25; g.add(punta);
  g.position.set((cab.min.x + cab.max.x) / 2, cab.min.y + hh * .95, cab.min.z + (cab.max.z - cab.min.z) * .12);
}

// Cuerpos que no son "de pie" (tiburón acostado, huevo plano, ballenita con aletas): la bufanda va a una medida fija
// del modelo en vez de medirla. 'z' = anillo vertical detrás de los ojos (el tiburón); lo demás, anillo horizontal.
const BUFANDA_FIJA = {
  tibu: { eje: 'z', pos: [0, .82, .6], rx: .86, ry: .78 },
  yemita: { pos: [0, .88, .15], rx: .82, rz: .74 },
  bolita: { pos: [0, .72, 0], rx: 1.04, rz: 1.0 },
};
function bufandaFija(g, c) {
  const lana = mat(PB.lana, { roughness: 1 }), raya = mat(PB.raya, { roughness: 1 });
  const r = c.rx, k = r * .3;
  const anillo = new THREE.Group(); g.add(anillo);
  if (c.eje === 'z') anillo.scale.set(1, c.ry / r, 1); else { anillo.rotation.x = Math.PI / 2; anillo.scale.set(1, c.rz / r, 1); }
  anillo.add(mesh(new THREE.TorusGeometry(r, r * .15 * PB.g, 6, 20), lana));
  const a2 = mesh(new THREE.TorusGeometry(r * 1.01, r * .06, 4, 20), raya); a2.position.z = r * .07; anillo.add(a2);
  const ry = c.eje === 'z' ? c.ry : c.rz;
  const punta = mesh(new THREE.BoxGeometry(k * .9, k * 1.7, k * .4), lana); punta.position.set(r * .55, -ry * .78, c.eje === 'z' ? 0 : r * .35); punta.rotation.z = .2; g.add(punta);
  const p2 = mesh(new THREE.BoxGeometry(k * .95, k * .22, k * .44), raya); p2.position.set(r * .56, -ry * .83, c.eje === 'z' ? 0 : r * .35); p2.rotation.z = .2; g.add(p2);
  g.position.set(...c.pos);
}
// Guevito: un lente sobre cada ojo, pegado a la curva de la yema (si no, los lentes planos quedaban "desfasados" de la cara)
function lentesYemita(g, color, oscuros) {
  const marco = mat(color, { roughness: .4 });
  for (const s of [-1, 1]) {
    const lente = new THREE.Group(); lente.position.set(s * .38, .74, .83); lente.rotation.y = s * .5; g.add(lente);
    lente.add(mesh(new THREE.TorusGeometry(.17, .032, 5, 14), marco));
    if (oscuros) lente.add(mesh(new THREE.CircleGeometry(.17, 14), mat(0x15151c, { roughness: .2, transparent: true, opacity: .85 })));
  }
  g.add(at(mesh(new THREE.BoxGeometry(.2, .035, .035), marco), 0, .76, .9));
}
// la yemita de Guevito es bajita: los lentes se levantan un poco para que no se hundan en la clara
function subirOjos(ojos, kind) { return kind === 'yemita' ? ojos.clone().add(new THREE.Vector3(0, .1, .14)) : ojos; }
// Tibu tiene los ojos a los lados de la cabeza: un lente redondo en cada ojo, mirando hacia afuera
function lentesTibu(g, color, oscuros) {
  const marco = mat(color, { roughness: .4 });
  for (const s of [-1, 1]) {
    const lente = new THREE.Group(); lente.position.set(s * .66, .95, 1.05); lente.rotation.y = s * Math.PI / 2; g.add(lente);
    lente.add(mesh(new THREE.TorusGeometry(.22, .04, 5, 14), marco));
    if (oscuros) lente.add(mesh(new THREE.CircleGeometry(.22, 14), mat(0x15151c, { roughness: .2, transparent: true, opacity: .85 })));
  }
}

const ESTRECHAN = new Set(['capi', 'capiScan', 'capiScan2', 'murloc', 'flan']);
// dónde van las alitas (fracción de la caja: y = altura, z = 0 espalda … 1 frente) cuando no sirve la medida general
const ALITAS_KIND = { tibu: { z: .5, y: .7 } };
// a qué altura (fracción del cuerpo) va la bufanda en los peluches sin cuello
const ALTURA_BUFANDA = { capiScan2: .6, zana: .6, cala: .3, bolita: .42, yemita: .5 };

// radio del cuerpo a cierta altura, midiendo los vértices de verdad (sin contar lo más salido)
function radioEn(model, y, cx, cz, banda, pct = .9) {
  const dx = [], dz = [], v = new THREE.Vector3();
  model.updateMatrixWorld(true);
  const inv = model.matrixWorld.clone().invert();
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.name.startsWith('acc-') || !o.visible) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      if (Math.abs(v.y - y) < banda) { dx.push(Math.abs(v.x - cx)); dz.push(Math.abs(v.z - cz)); }
    }
  });
  const p = (a) => { if (!a.length) return 0.5; a.sort((x, z) => x - z); return a[Math.floor(a.length * pct)]; };
  return { rx: p(dx), rz: p(dz) };
}

// los gorros grandes reemplazan el casco/boina propio; lo chiquito (moño, flor, corazón, corona) y los lentes se llevan con él puesto
export const QUITA_CASCO = new Set(['gorrito', 'gorroLana', 'gorroLluvia', 'sombreroPaja', 'santa', 'fiesta', 'bruja', 'gorroDormir', 'sombrero', 'gorra', 'visera', 'sombreroJardinero']);
export const DE_CABEZA = new Set(['moño', 'gorrito', 'gorroLana', 'gorroLluvia', 'sombreroPaja', 'lentes', 'santa', 'fiesta', 'bruja', 'flor', 'corazon', 'gorroDormir', 'lentesSol', 'sombrero', 'corona', 'aureola', 'gorra', 'visera', 'orejitasGato', 'sombreroJardinero', 'floresPelo', 'pomPom']);

// palo de las herramientas del huerto, junto al compa; k = su tamaño
function mango(g, { cuerpo }) {
  const ancho = cuerpo.max.x - cuerpo.min.x, alto = cuerpo.max.y - cuerpo.min.y, k = Math.max(alto, ancho * .6), palo = k * .55;
  g.add(mesh(new THREE.CylinderGeometry(k * .03, k * .03, k * .95, 6), mat(0x9a6a3f)));
  g.children[0].position.y = palo - k * .475;
  g.position.set(cuerpo.max.x - k * .04, cuerpo.min.y + k * .4, cuerpo.max.z * .5);
  g.rotation.z = -.18;
  return { k, palo };
}

const FABRICAS = {
  // gorrito tejido con pompón
  gorrito(g, { W, cx, cz, top }) {
    const r = W * .42;
    const lana = mat(0xe8577a, { roughness: 1 }), borde = mat(0xfbe3ea, { roughness: 1 });
    const domo = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lana); domo.scale.y = .95; g.add(domo);
    const banda = mesh(new THREE.TorusGeometry(r * .98, r * .16, 5, 14), borde); banda.rotation.x = Math.PI / 2; g.add(banda);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .3, 0), borde), 0, r * .98, 0));
    g.position.set(cx, top - r * .35, cz); g.rotation.x = -.15;
  },
  // gorro de lana gris azulado para el frío de verdad (más grande y calientito que el gorrito rosa)
  gorroLana(g, { W, cx, cz, top }) {
    const r = W * .46;
    const lana = mat(0x5b7aa6, { roughness: 1 }), borde = mat(0xf3efe4, { roughness: 1 });
    const domo = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lana); domo.scale.y = 1.05; g.add(domo);
    const banda = mesh(new THREE.TorusGeometry(r * .99, r * .19, 5, 14), borde); banda.rotation.x = Math.PI / 2; g.add(banda);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .27, 0), borde), 0, r * 1.05, 0));
    g.position.set(cx, top - r * .38, cz); g.rotation.x = -.12;
  },
  // gorro impermeable amarillo con ala corta (lluvia fría)
  gorroLluvia(g, { W, cx, cz, top }) {
    const r = W * .42;
    const tela = mat(0xffc93c, { roughness: .6 });
    const domo = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), tela); domo.scale.y = .9; g.add(domo);
    const ala = mesh(new THREE.CylinderGeometry(r * 1.35, r * 1.35, r * .08, 14), tela); ala.position.y = r * .02; g.add(ala);
    g.position.set(cx, top - r * .3, cz); g.rotation.x = -.1;
  },
  // sombrero de paja de ala ancha para el solazo
  sombreroPaja(g, { W, cx, cz, top }) {
    const r = W * .3;
    const paja = mat(0xe8c76a, { roughness: 1 });
    g.add(mesh(new THREE.CylinderGeometry(r * 2.1, r * 2.1, r * .09, 16), paja));
    const copa = mesh(new THREE.CylinderGeometry(r * .85, r * 1.0, r * .75, 12), paja); copa.position.y = r * .4; g.add(copa);
    const cinta = mesh(new THREE.TorusGeometry(r * .95, r * .1, 4, 12), mat(0xd7263d)); cinta.rotation.x = Math.PI / 2; cinta.position.y = r * .12; g.add(cinta);
    g.position.set(cx, top - r * .15, cz); g.rotation.x = -.08;
  },
  // moño de listón a un ladito de la cabeza
  moño(g, { W, H, cab, cz, top }) {
    const r = W * .13;
    const rosa = mat(0xff6fa5, { roughness: .5 });
    for (const s of [-1, 1]) {
      const lazo = mesh(new THREE.ConeGeometry(r * .9, r * 1.6, 4), rosa);
      lazo.rotation.z = s * Math.PI / 2; lazo.position.x = s * r * .8; lazo.scale.z = .5; g.add(lazo);
    }
    g.add(mesh(new THREE.IcosahedronGeometry(r * .45, 0), mat(0xe04c8a)));
    g.position.set(cab.max.x - W * .22, top - H * .08, cz + W * .12); g.rotation.z = -.35;
  },
  // lentes redondos
  lentes(g, { W, ojos, sep, kind }) { if (kind === 'tibu') return lentesTibu(g, 0x3a2a35, false); if (kind === 'yemita') return lentesYemita(g, 0x3a2a35, false); lentesBase(g, W, subirOjos(ojos, kind), sep, 0x3a2a35, false); },
  lentesSol(g, { W, ojos, sep, kind }) { if (kind === 'tibu') return lentesTibu(g, 0x1d1d26, true); if (kind === 'yemita') return lentesYemita(g, 0x1d1d26, true); lentesBase(g, W, subirOjos(ojos, kind), sep, 0x1d1d26, true); },
  // bufanda alrededor del cuello (o de la pancita, si no hay cuello)
  bufanda(g, { cuerpo, cab, largo, model, kind }) {
    if (kind === 'serpi') return bufandaCuello(g, cab);
    if (BUFANDA_FIJA[kind]) return bufandaFija(g, BUFANDA_FIJA[kind]);
    const ch = cuerpo.max.y - cuerpo.min.y;
    const cx = (cuerpo.min.x + cuerpo.max.x) / 2, cz = (cuerpo.min.z + cuerpo.max.z) / 2;
    // altura del "cuello": bajo la cabeza, o una altura a la medida de cada peluche sin cuello
    const alto = ALTURA_BUFANDA[kind];
    const y = alto != null ? cuerpo.min.y + ch * alto : cab === cuerpo || largo ? cuerpo.min.y + ch * .42 : cab.min.y + (cab.max.y - cab.min.y) * .12;
    let cx2 = cx, cz2 = cz;
    if (model.userData.cabezaFrac) cab = cajaDeArriba(model, cuerpo, model.userData.cabezaFrac);   // modelo propio: la cabeza es la parte de arriba
  if (kind === 'capiScan2') { const c = centroEn(model, y, ch * .04); if (c) { cx2 = c.x; cz2 = c.z; } }
    let { rx, rz } = radioEn(model, y, cx2, cz2, ch * .06, ESTRECHAN.has(kind) ? .8 : .9);   // 3.16.1: en estos compas brazos/orejas ensanchaban el anillo
    // 3.16.1: tope respecto al cuerpo entero, para que la bufanda no quede más ancha que el cuello (Capi, Murlocito)
    const tope = Math.min(cuerpo.max.x - cuerpo.min.x, cuerpo.max.z - cuerpo.min.z) * .5 * .92;
    rx = Math.min(rx, tope); rz = Math.min(rz, tope);
    const r = Math.max(rx, rz) * 1.06;
    const lana = mat(PB.lana, { roughness: 1 }), raya = mat(PB.raya, { roughness: 1 });
    const anillo = new THREE.Group(); anillo.scale.set(rx * 1.06 / r, 1, rz * 1.06 / r); g.add(anillo);
    const aro = mesh(new THREE.TorusGeometry(r, r * .16 * PB.g, 6, 18), lana); aro.rotation.x = Math.PI / 2; anillo.add(aro);
    const aro2 = mesh(new THREE.TorusGeometry(r * 1.01, r * .065, 4, 18), raya); aro2.rotation.x = Math.PI / 2; aro2.position.y = r * .07; anillo.add(aro2);
    const k = Math.min(r, ch * .35);
    const punta = mesh(new THREE.BoxGeometry(k * .38, k * .9, k * .14), lana); punta.position.set(rx * .35, -k * .45, rz * 1.02); punta.rotation.z = .15; g.add(punta);
    const punta2 = mesh(new THREE.BoxGeometry(k * .4, k * .12, k * .16), raya); punta2.position.set(rx * .37, -k * .55, rz * 1.03); punta2.rotation.z = .15; g.add(punta2);
    g.position.set(cx2, y, cz2);
  },
  // gorro navideño
  santa(g, { W, cx, cz, top }) {
    const r = W * .4;
    const cono = mesh(new THREE.ConeGeometry(r, r * 1.9, 9), mat(0xd7263d)); cono.position.y = r * .9; g.add(cono);   // derechito
    const borde = mesh(new THREE.TorusGeometry(r * .95, r * .2, 5, 14), mat(0xfaf7f2, { roughness: 1 })); borde.rotation.x = Math.PI / 2; g.add(borde);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .24, 0), mat(0xfaf7f2, { roughness: 1 })), 0, r * 1.92, 0));
    g.position.set(cx, top - r * .3, cz);
  },
  // gorrito de fiesta (cumpleaños, año nuevo)
  fiesta(g, { W, cx, cz, top }) {
    const r = W * .25;
    const cono = mesh(new THREE.ConeGeometry(r, r * 2.4, 8), mat(0x6c5ce7)); cono.position.y = r * 1.2; g.add(cono);
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.TorusGeometry(r * (.85 - i * .27), r * .09, 4, 12), mat([0xffd23f, 0xff6fa5, 0x3ecf8e][i])); b.rotation.x = Math.PI / 2; b.position.y = r * (.35 + i * .65); g.add(b); }
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .3, 0), mat(0xffd23f)), 0, r * 2.45, 0));
    g.position.set(cx + W * .1, top - r * .15, cz); g.rotation.z = -.25;
  },
  // sombrero de bruja (Halloween)
  bruja(g, { W, cx, cz, top }) {
    const r = W * .38;
    const ala = mesh(new THREE.CylinderGeometry(r * 1.45, r * 1.45, r * .08, 14), mat(0x2b2140)); g.add(ala);
    const cono = mesh(new THREE.ConeGeometry(r * .8, r * 2.1, 8), mat(0x2b2140)); cono.position.y = r * 1.05; cono.rotation.z = -.25; g.add(cono);
    const cinta = mesh(new THREE.TorusGeometry(r * .78, r * .12, 4, 12), mat(0x9b5de5)); cinta.rotation.x = Math.PI / 2; cinta.position.y = r * .15; g.add(cinta);
    g.position.set(cx, top - r * .2, cz);
  },
  // flor de cempasúchil (Día de Muertos)
  flor(g, { W, H, cab, cz, top }) {
    const r = W * .14;
    const naranja = mat(0xff8c1a), amarillo = mat(0xffb627);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, k = Math.sqrt(i / 14);
      g.add(at(mesh(new THREE.IcosahedronGeometry(r * (.42 - k * .12), 0), i % 2 ? naranja : amarillo), Math.cos(a) * r * k, Math.sin(a) * r * k, r * .2 * (1 - k)));
    }
    g.position.set(cab.min.x + W * .22, top - H * .12, cz + W * .15);
  },
  // corazón flotando (San Valentín)
  corazon(g, { W, cx, cz, top }) {
    const r = W * .1, rojo = mat(0xff3b6b, { roughness: .4 });
    for (const s of [-1, 1]) g.add(at(mesh(new THREE.SphereGeometry(r, 8, 6), rojo), s * r * .7, 0, 0));
    const punta = mesh(new THREE.ConeGeometry(r * 1.35, r * 1.8, 8), rojo); punta.rotation.z = Math.PI; punta.position.y = -r * .85; g.add(punta);
    g.position.set(cx + W * .3, top + r * 1.6, cz);
    g.userData.flota = true;
  },
  // gorro de dormir
  gorroDormir(g, { W, cx, cz, top }) {
    const r = W * .46;   // grande, para tapar la cabeza (el Pomposo no se ve pelón) y derechito
    const tela = mat(0x6c8cff, { roughness: 1 });
    const cono = mesh(new THREE.ConeGeometry(r, r * 1.9, 9), tela); cono.position.y = r * .9; g.add(cono);
    const borde = mesh(new THREE.TorusGeometry(r * .95, r * .17, 5, 14), mat(0xf2f4ff, { roughness: 1 })); borde.rotation.x = Math.PI / 2; g.add(borde);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .24, 0), mat(0xffe066)), 0, r * 1.92, 0));
    g.position.set(cx, top - r * .42, cz);
  },
  // sombrerito de charro (fiestas patrias)
  sombrero(g, { W, cx, cz, top }) {
    const r = W * .3;
    const paja = mat(0xd9a441, { roughness: 1 });
    const ala = mesh(new THREE.CylinderGeometry(r * 1.8, r * 1.8, r * .1, 16), paja); g.add(ala);
    const copa = mesh(new THREE.ConeGeometry(r * .75, r * 1.1, 10), paja); copa.position.y = r * .55; g.add(copa);
    const cinta = mesh(new THREE.TorusGeometry(r * .7, r * .09, 4, 12), mat(0x1b8a3a)); cinta.rotation.x = Math.PI / 2; cinta.position.y = r * .12; g.add(cinta);
    g.position.set(cx, top - r * .1, cz);
  },
  // ---------- premios por nivel ----------
  // corona dorada con picos y piedritas (nivel 2)
  corona(g, { W, cx, cz, top }) {
    const r = W * .3, oro = mat(0xf2c230, { roughness: .35, metalness: .4 });
    const aro = mesh(new THREE.CylinderGeometry(r, r * .92, r * .42, 10, 1, true), oro); aro.material.side = THREE.DoubleSide; aro.position.y = r * .21; g.add(aro);
    const piedras = [0xff4f7b, 0x4fc3ff, 0x6be37a];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pico = mesh(new THREE.ConeGeometry(r * .2, r * .45, 4), oro); pico.position.set(Math.sin(a) * r * .92, r * .62, Math.cos(a) * r * .92); g.add(pico);
      g.add(at(mesh(new THREE.OctahedronGeometry(r * .1, 0), mat(piedras[i % 3], { roughness: .2 })), Math.sin(a) * r * 1.0, r * .2, Math.cos(a) * r * 1.0));
    }
    g.position.set(cx, top - r * .2, cz); g.rotation.x = -.08;
  },
  // aureola que flota arriba de la cabeza (nivel 7)
  aureola(g, { W, cx, cz, top }) {
    const r = W * .3;
    const aro = mesh(new THREE.TorusGeometry(r, r * .12, 5, 16), mat(0xffe27a, { emissive: 0xffd23f, emissiveIntensity: .6, roughness: .3 }));
    aro.rotation.x = Math.PI / 2; g.add(aro);
    g.position.set(cx, top + r * .55, cz);
    g.userData.flota = true;
  },
  // capita de superhéroe en la espalda (nivel 3): cuelga del cuello hasta abajito de la panza
  capita(g, { cuerpo, cab, largo, model, kind }) {
    if (kind === 'yemita') return capitaYemita(g);
    const caja = largo ? cab : cuerpo;
    const ch = caja.max.y - caja.min.y, cw = caja.max.x - caja.min.x, cd = caja.max.z - caja.min.z;
    const cx = (caja.min.x + caja.max.x) / 2, cz = (caja.min.z + caja.max.z) / 2;
    const conCabeza = !largo && cab !== cuerpo && cab.min.y > cuerpo.min.y + ch * .3;
    const yArriba = conCabeza ? cab.min.y + (cab.max.y - cab.min.y) * .15 : caja.min.y + ch * .72;
    const yAbajo = caja.min.y + ch * .14;
    let rx = cw / 2, rz = cd / 2;
    if (!largo) ({ rx, rz } = radioEn(model, (yArriba + yAbajo) / 2, cx, cz, ch * .08));
    // en los peluches anchos o largos (Tibu, Guevito, Serpi) la capa es chiquita, no una sábana
    rx = Math.min(rx, ch * .5); rz = Math.min(rz, ch * .5);
    const r = Math.max(rx, rz), alto = yArriba - yAbajo;
    const tela = mat(0xd7263d, { roughness: .9, side: THREE.DoubleSide });
    const capa = mesh(new THREE.CylinderGeometry(r * .78, r * 1.18, alto, 9, 1, true, Math.PI * .6, Math.PI * .8), tela);
    capa.scale.set(rx / r * 1.08, 1, rz / r * 1.1);
    capa.position.set(cx, yAbajo + alto / 2, cz);
    g.add(capa);
    // broche dorado adelante
    const broche = mesh(new THREE.IcosahedronGeometry(Math.min(rx, rz) * .16 + ch * .02, 0), mat(0xf2c230, { roughness: .3, metalness: .4 }));
    broche.position.set(cx, yArriba, cz + rz * .95); g.add(broche);
  },
  // alitas blancas en la espalda (nivel 5), que aletean
  alitas(g, { cuerpo, cab, largo, kind }) {
    const caja = largo ? cab : cuerpo;
    const ch = caja.max.y - caja.min.y, cw = caja.max.x - caja.min.x;
    const cx = (caja.min.x + caja.max.x) / 2;
    const s = Math.min(ch, cw) * .42;
    const pluma = mat(0xfdfcff, { roughness: .9 }), sombra = mat(0xdbe3ff, { roughness: .9 });
    for (const lado of [-1, 1]) {
      const ala = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const p = mesh(new THREE.IcosahedronGeometry(s * (.5 - i * .1), 0), i % 2 ? sombra : pluma);
        p.scale.set(1.35, .5, .28); p.position.set(lado * s * (.3 + i * .38), s * (.1 - i * .2), 0); p.rotation.z = lado * (.5 - i * .25);
        ala.add(p);
      }
      const A = ALITAS_KIND[kind] || {};   // 3.16.1: por compa (Tibu es largo y acostado: la espalda va a media altura del cuerpo, no en la cola)
      ala.position.set(cx + lado * Math.min(cw * .28, ch * .3), caja.min.y + ch * (A.y ?? .66), caja.min.z + (caja.max.z - caja.min.z) * (A.z ?? .18));
      ala.rotation.y = lado * -.45;
      ala.userData.lado = lado;
      g.add(ala);
    }
    g.userData.aletea = true;
  },
  // paraguas cuando llueve
  paraguas(g, { cuerpo }) {
    const ch = cuerpo.max.y - cuerpo.min.y, cw = cuerpo.max.x - cuerpo.min.x;
    const r = Math.max(cw, ch) * .5;
    const tela = mesh(new THREE.ConeGeometry(r, r * .45, 8, 1, true), mat(0xffc93c, { side: THREE.DoubleSide })); tela.position.y = ch * 1.28; g.add(tela);
    const palo = mesh(new THREE.CylinderGeometry(r * .025, r * .025, ch * .9, 5), mat(0x5a4632)); palo.position.y = ch * .84; g.add(palo);
    g.position.set(cuerpo.max.x * .55, 0, (cuerpo.min.z + cuerpo.max.z) / 2 + cw * .15);
    g.rotation.z = -.12;
  },
  // gorra con visera al frente (+Z): alternativa a los lentes de sol
  gorra(g, { W, cx, cz, top }) {
    const r = W * .36, alto = r * .8;
    const m = mat(0x3f7fd1, { roughness: .9 }), visor = mat(0x2b5aa0, { roughness: .9 });
    const copa = mesh(new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m); copa.scale.y = alto / r; g.add(copa);
    g.add(at(mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * .1, 12), visor), 0, r * .02, 0));
    const v = mesh(new THREE.CylinderGeometry(r * .85, r * .85, r * .08, 10, 1, false, -Math.PI / 2, Math.PI), visor); v.scale.set(1.1, 1, 1.15); v.position.set(0, r * .02, r * .55); g.add(v);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .13, 0), mat(0xf2c230, { roughness: .5 })), 0, alto, 0));
    g.position.set(cx, top - r * .18, cz); g.rotation.x = -.06;
  },
  // visera: solo la banda y el visorcito de plástico, con la coronilla al aire
  visera(g, { W, cx, cz, top }) {
    const r = W * .36;
    const banda = mat(0xff7a59, { roughness: .8, side: THREE.DoubleSide }), visor = mat(0x39c5a7, { roughness: .6 });
    g.add(mesh(new THREE.CylinderGeometry(r, r, r * .26, 12, 1, true), banda));
    const v = mesh(new THREE.CylinderGeometry(r * 1.0, r * 1.0, r * .05, 10, 1, false, -Math.PI / 2, Math.PI), visor); v.scale.set(1.25, 1, 1.35); v.position.set(0, r * .1, r * .45); g.add(v);
    g.position.set(cx, top - r * .5, cz); g.rotation.x = -.05;
  },
  // sombrilla (parasol) rosita, sostenida a un ladito (como el paraguas)
  sombrilla(g, { cuerpo }) {
    const ch = cuerpo.max.y - cuerpo.min.y, cw = cuerpo.max.x - cuerpo.min.x;
    const r = Math.max(cw, ch) * .5;
    const tela = mesh(new THREE.ConeGeometry(r * 1.05, r * .38, 8, 1, true), mat(0xff9fc2, { side: THREE.DoubleSide })); tela.position.y = ch * 1.28; g.add(tela);
    const centro = mesh(new THREE.ConeGeometry(r * .5, r * .39, 8, 1, true), mat(0xfff3d6, { side: THREE.DoubleSide })); centro.position.y = ch * 1.28 + r * .02; g.add(centro);
    g.add(at(mesh(new THREE.IcosahedronGeometry(r * .06, 0), mat(0xf2c230)), 0, ch * 1.28 + r * .2, 0));
    const palo = mesh(new THREE.CylinderGeometry(r * .025, r * .025, ch * .9, 5), mat(0x8a6a4a)); palo.position.y = ch * .84; g.add(palo);
    g.position.set(cuerpo.max.x * .55, 0, (cuerpo.min.z + cuerpo.max.z) / 2 + cw * .15);
    g.rotation.z = -.12;
  },
  // 🐱 Orejitas de gato: diadema lila con dos orejitas puntiudas (por dentro rosita)
  orejitasGato(g, { W, cx, cz, top }) {
    const r = W * .36, lila = mat(0xb79be8, { roughness: .45 }), rosa = mat(0xffb3d1, { roughness: .6 });
    const ang = 1.0, aro = mesh(new THREE.TorusGeometry(r, r * .08, 6, 16, ang * 2), lila); aro.rotation.z = Math.PI / 2 - ang; g.add(aro);   // diadema que llega justo a las orejas
    for (const lado of [-1, 1]) {
      const o = new THREE.Group();
      const ext = mesh(new THREE.ConeGeometry(r * .3, r * .6, 4), lila), int = mesh(new THREE.ConeGeometry(r * .17, r * .42, 4), rosa);
      int.position.set(0, -r * .03, r * .1); o.add(ext, int);
      o.position.set(lado * r * Math.sin(ang), r * Math.cos(ang) + r * .26, 0); o.rotation.z = -lado * .18;
      g.add(o);
    }
    g.position.set(cx, top - r * .62, cz);
  },
  // 🥿 Pantuflas esponjosas asomando por delante, pegadas a la panza de abajo (sin hundirse en ella)
  pantuflas(g, { cuerpo, model, kind }) {
    const ch = cuerpo.max.y - cuerpo.min.y, cw = cuerpo.max.x - cuerpo.min.x, cx = (cuerpo.min.x + cuerpo.max.x) / 2;
    const r = kind === 'serpi' ? .16 : Math.max(Math.min(cw, ch) * .14, cw * .1);
    const lana = mat(0x9b7bd8, { roughness: 1 }), peluche = mat(0xfdf6ff, { roughness: 1 });
    const frente = piel(model);
    for (const s of [-1, 1]) {
      let x = cx + s * r * 1.35;
      // hasta dónde llega el cuerpo al ras del piso, a lo ancho de la pantufla
      let z = -Infinity;
      for (const dx of [-r * .7, 0, r * .7]) for (const dy of [.15, .6, 1.1]) {
        const h = frente(new THREE.Vector3(x + dx, cuerpo.min.y + r * dy, cuerpo.max.z + 1), new THREE.Vector3(0, 0, -1));
        if (h) z = Math.max(z, h.z);
      }
      if (z === -Infinity) z = (cuerpo.min.z + cuerpo.max.z) / 2;
      if (kind === 'serpi') { x = s * (.31 + r * .55); z = .6; }   // sin patitas: una a cada lado de la cabeza
      if (kind === 'tibu') {   // acostado: delante quedarían en la punta de la nariz
        z = cuerpo.min.z + (cuerpo.max.z - cuerpo.min.z) * .66;
        const h = frente(new THREE.Vector3(s * cw, cuerpo.min.y + ch * .22, z), new THREE.Vector3(-s, 0, 0));
        x = h && Math.abs(h.x) < cw * .3 ? h.x + s * r * .6 : cx + s * cw * .22;
      }
      const p = new THREE.Group(); p.position.set(x, cuerpo.min.y, z + r * .45); p.rotation.y = s * .18; g.add(p);
      const suela = mesh(new THREE.SphereGeometry(r, 10, 6), lana); suela.scale.set(.95, .45, 1.35); p.add(at(suela, 0, r * .42, 0));
      const punta = mesh(new THREE.SphereGeometry(r * .8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lana); punta.scale.set(1.05, .9, 1); p.add(at(punta, 0, r * .55, r * .35));
      const borde = mesh(new THREE.TorusGeometry(r * .66, r * .2, 5, 12), peluche); borde.rotation.x = Math.PI / 2 - .35; p.add(at(borde, 0, r * .8, -r * .25));
      p.add(at(mesh(new THREE.IcosahedronGeometry(r * .3, 0), peluche), 0, r * 1.3, r * .55));
    }
  },
  // 🥋 Bata: se mide la "piel" del compa con rayos y se cose por fuera, con cuello en V para que se vea la carita
  bata(g, o) { bata(g, o); },
  // 👒 Sombrero de jardinero: ala ancha caída, cinta verde y una margarita
  sombreroJardinero(g, { W, cx, cz, top, kind }) {
    const r = W * .34;
    const lona = mat(0xcdb98a, { roughness: 1, side: THREE.DoubleSide }), verde = mat(0x4f8a46, { roughness: 1 });
    const ala = mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.85, r * .28, 14, 1, true), lona); g.add(at(ala, 0, r * .05, 0));
    g.add(at(mesh(new THREE.CylinderGeometry(r * .82, r * 1.05, r * .7, 12), lona), 0, r * .53, 0));
    g.add(at(mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.07, r * .22, 12, 1, true), verde), 0, r * .3, 0));
    const flor = new THREE.Group(); flor.position.set(r * .55, r * .34, r * .9); flor.rotation.y = .55; g.add(flor);
    for (let i = 0; i < 6; i++) flor.add(at(mesh(new THREE.IcosahedronGeometry(r * .13, 0), mat(0xffffff)), Math.cos(i * 1.047) * r * .18, Math.sin(i * 1.047) * r * .18, 0));
    flor.add(at(mesh(new THREE.IcosahedronGeometry(r * .12, 0), mat(0xffc93c)), 0, 0, r * .08));
    // la altura de Calabaza y Balli la marcan el rabito y la aletita: ahí el sombrero se encaja más para no flotar
    g.position.set(cx, top - r * (kind === 'cala' || kind === 'bolita' ? .55 : .2), cz); g.rotation.x = -.08;
  },
  // 4.8: herramientas del huerto, en la mano (no se eligen: salen solas mientras trabajan). El giro es desde la empuñadura.
  azada(g, medidas) {
    const { k, palo } = mango(g, medidas);
    const fierro = mat(0x8f9aa6, { metalness: .4, roughness: .4 });
    g.add(at(mesh(new THREE.BoxGeometry(k * .07, k * .05, k * .05), fierro), -k * .02, palo, 0));
    g.add(at(mesh(new THREE.BoxGeometry(k * .04, k * .2, k * .16), fierro), -k * .07, palo - k * .08, 0));
  },
  trinche(g, medidas) {
    const { k, palo } = mango(g, medidas), fierro = mat(0x8f9aa6, { metalness: .4, roughness: .4 });
    g.add(at(mesh(new THREE.BoxGeometry(k * .3, k * .05, k * .05), fierro), 0, palo, 0));
    for (const x of [-.12, 0, .12]) g.add(at(mesh(new THREE.ConeGeometry(k * .028, k * .24, 4), fierro), x * k, palo + k * .13, 0));
  },
  // 🌸 Flores en el pelo  (plantilla de cv nuevo accesorio: afina forma, tamaño y color)
  floresPelo(g, { W, cx, cz, top }) {
    const r = W * .34, rosa = mat(0xff9ec4, { roughness: .8 }), crema = mat(0xfff0a8, { roughness: .8 }), hoja = mat(0x6cbf6a, { roughness: 1 });
    const aro = mesh(new THREE.TorusGeometry(r, r * .05, 5, 18, Math.PI * 1.3), hoja); aro.rotation.x = Math.PI / 2; aro.rotation.z = Math.PI * .85; g.add(aro);   // ramita en media corona, atrás queda libre
    for (let i = 0; i < 5; i++) {   // cinco florecitas al frente: pétalos rosas y centro amarillo
      const a = Math.PI * (.15 + i * .175) + Math.PI * .5, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const f = new THREE.Group(); f.position.set(x, 0, z);
      for (let p = 0; p < 5; p++) f.add(at(mesh(new THREE.IcosahedronGeometry(r * .13, 0), rosa), Math.cos(p * 1.2566) * r * .15, 0, Math.sin(p * 1.2566) * r * .15));
      f.add(at(mesh(new THREE.IcosahedronGeometry(r * .1, 0), crema), 0, r * .03, 0));
      g.add(f);
    }
    g.position.set(cx, top + r * .2, cz);
  },
  // 🧶 Pompón  (plantilla de cv nuevo accesorio: afina forma, tamaño y color)
  pomPom(g, { W, cx, cz, top }) {
    const r = W * .16;
    const m = mat(0xc9a8ff, { roughness: 1 });
    g.add(mesh(new THREE.IcosahedronGeometry(r, 1), m));
    g.position.set(cx, top + r * .5, cz);
  },
};

FABRICAS.bufandaGruesa = FABRICAS.bufanda;
FABRICAS.bufandaFina = FABRICAS.bufanda;

// Guevito es una clara plana con la yema encima: la capa cuelga detrás de la yema, no del "cuerpo" completo
function capitaYemita(g) {
  const tela = mat(0xd7263d, { roughness: .9, side: THREE.DoubleSide });
  const capa = mesh(new THREE.CylinderGeometry(.62, .95, .6, 9, 1, true, Math.PI * .6, Math.PI * .8), tela);
  capa.position.set(0, .66, .15); capa.scale.set(1.05, 1, .95); g.add(capa);
  const broche = mesh(new THREE.IcosahedronGeometry(.09, 0), mat(0xf2c230, { roughness: .3, metalness: .4 }));
  broche.position.set(0, .93, .86); g.add(broche);
}

function lentesBase(g, W, ojos, sepOjos, color, oscuros) {
  const sep = sepOjos ? Math.min(sepOjos, W * .3) : W * .2;
  const r = Math.min(sep * .78, W * .16);
  const marco = mat(color, { roughness: .4 });
  for (const s of [-1, 1]) {
    const aro = mesh(new THREE.TorusGeometry(r, r * .14, 5, 14), marco); aro.position.x = s * sep; g.add(aro);
    if (oscuros) { const cr = mesh(new THREE.CircleGeometry(r, 14), mat(0x15151c, { roughness: .2, transparent: true, opacity: .85 })); cr.position.set(s * sep, 0, -.002); g.add(cr); }
    const pata = mesh(new THREE.BoxGeometry(r * .12, r * .12, W * .35), marco); pata.position.set(s * (sep + r), 0, -W * .17); g.add(pata);
  }
  const puente = mesh(new THREE.BoxGeometry(sep * 2 - r * 2, r * .14, r * .14), marco); g.add(puente);
  g.position.set(ojos.x, ojos.y, ojos.z + r * .5);
}

// ---------- la "piel" del compa: dónde pega un rayo (todo en coordenadas del modelo) ----------
function piel(model) {
  model.updateMatrixWorld(true);
  const mallas = [], ray = new THREE.Raycaster(), inv = model.matrixWorld.clone().invert();
  (function junta(o) { if (!o.visible || o.name.startsWith('acc-')) return; if (o.isMesh) mallas.push(o); o.children.forEach(junta); })(model);
  return (desde, hacia) => {
    const a = desde.clone().applyMatrix4(model.matrixWorld), d = desde.clone().add(hacia).applyMatrix4(model.matrixWorld).sub(a).normalize();
    ray.set(a, d);
    return ray.intersectObjects(mallas, false)[0]?.point.applyMatrix4(inv) || null;
  };
}

// De dónde a dónde llega la bata en cada compa de pie (fracción de la altura: abajo, arriba).
const BATA = {
  capi: [.1, .5], murloc: [.08, .42], flan: [.08, .45], zana: [.12, .5], cala: [.06, .36], bolita: [.08, .4],
  capiScan: [.1, .5], capiScan2: [.1, .5],
};
// Los acostados la llevan a lo largo (eje z, en medidas del modelo: de la cola al cuello)
const BATA_ACOSTADA = { tibu: [-1.18, .8], serpi: [-.42, .45] };

// se mide con el compa en reposo: si no, la respiración o la S de Serpi quedarían cosidas en la tela
function enReposo(rig, fn) {
  const partes = [rig?.b, ...(rig?.segs || [])].filter(Boolean);
  const antes = partes.map((o) => [o, o.position.clone(), o.rotation.clone()]);
  for (const o of partes) { o.rotation.set(0, 0, 0); o.position.x = 0; if (o === rig.b) o.position.y = 0; }
  fn();
  for (const [o, p, r] of antes) { o.position.copy(p); o.rotation.copy(r); }
}

// radio de la "piel" alrededor de un eje, cosido por fuera: devuelve punto(ángulo, k) con k de 0 (dobladillo) a 1 (cuello)
function forro({ cuerpo, ojos, model, kind }) {
  // Guevito: la clara es su cuerpo, así que la bata se le echa encima y el cuello abraza la yema
  if (kind === 'yemita') return (a, k) => {
    const f = -.3 + k * 1.28;
    return new THREE.Vector3(Math.sin(a) * 1.53 * Math.cos(f), .36 + .46 * Math.sin(f), .15 * k + Math.cos(a) * 1.43 * Math.cos(f));
  };
  const acostado = !!BATA_ACOSTADA[kind];
  const alto = cuerpo.max.y - cuerpo.min.y;
  const [f0, f1] = BATA[kind] || [.1, .5];
  let [t0, t1] = BATA_ACOSTADA[kind] || [cuerpo.min.y + alto * f0, cuerpo.min.y + alto * f1];
  if (!acostado && ojos) t1 = Math.min(t1, ojos.y - alto * .07);   // nunca sobre los ojos
  const cx = (cuerpo.min.x + cuerpo.max.x) / 2;
  const toca = piel(model);
  let centro = (cuerpo.min.z + cuerpo.max.z) / 2;
  if (acostado) {   // el eje va por dentro del cuerpo, a media altura de ese tramo
    const z = (t0 + t1) / 2, a = toca(new THREE.Vector3(cx, cuerpo.max.y + 1, z), new THREE.Vector3(0, -1, 0)), b = toca(new THREE.Vector3(cx, cuerpo.min.y - 1, z), new THREE.Vector3(0, 1, 0));
    centro = a && b ? (a.y + b.y) / 2 : (cuerpo.min.y + cuerpo.max.y) / 2;
  }
  const lejos = cuerpo.getSize(new THREE.Vector3()).length();
  const N = 32, M = 8;
  const hacia = (a) => (acostado ? new THREE.Vector3(Math.sin(a), Math.cos(a), 0) : new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
  const eleje = (t) => (acostado ? new THREE.Vector3(cx, centro, t) : new THREE.Vector3(cx, t, centro));
  const crudo = [];
  for (let j = 0; j <= M; j++) {
    const t = t0 + (t1 - t0) * j / M, fila = [];
    for (let i = 0; i < N; i++) {
      const d = hacia(i / N * Math.PI * 2), h = toca(eleje(t).addScaledVector(d, lejos), d.clone().negate());
      fila.push(h ? h.sub(eleje(t)).dot(d) : 0);
    }
    // lo muy salido (cola, aletas, orejas, lo que traen en las manos) no ensancha la bata: sale por encima de la tela
    const hay = fila.filter((x) => x > 0).sort((a, b) => a - b), medio = hay.length ? hay[Math.floor(hay.length * .75)] : alto * .3;
    crudo.push(fila.map((x) => (x > 0 ? Math.min(x, medio * 1.12) : medio)));
  }
  const holgura = kind === 'serpi' ? .045 : lejos * .012;   // Serpi es delgadita: bata esponjosa para que se note
  const radio = (i, j) => {
    let r = 0;
    for (const di of [-1, 0, 1]) r = Math.max(r, crudo[j][(i + di + N) % N]);   // el mayor de sus vecinos: nada asoma entre costuras
    return r + holgura + (1 - j / M) * holgura;                                  // un poquito acampanada abajo
  };
  return (a, k) => {
    const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * N, i = Math.floor(u), f = u - i, j = Math.round(k * M);
    const p = eleje(t0 + (t1 - t0) * k).addScaledVector(hacia(a), radio(i % N, j) * (1 - f) + radio((i + 1) % N, j) * f);
    p.y = Math.max(p.y, cuerpo.min.y + .01);   // sin enterrarse en el piso
    return p;
  };
}

function bata(g, ref) {
  const { cuerpo, model, kind } = ref;
  const rig = model.userData.rig;
  enReposo(rig, () => {
    const punto = forro(ref);
    const acostado = !!BATA_ACOSTADA[kind], huevo = kind === 'yemita';
    // abertura (ángulo 0 = frente; en los acostados = lomo, para que se vea desde fuera): en V hacia el cuello
    const abre = huevo ? (k) => .12 + k * .55 : acostado ? (k) => .08 + Math.max(0, k - .4) * 2 : (k) => .06 + Math.max(0, k - .4) * 1.5;
    const M = 8, S = 36, pos = [], ind = [];
    const orilla = (k, s, n) => punto(abre(k) + (Math.PI * 2 - abre(k) * 2) * s / n, k);
    for (let j = 0; j <= M; j++) for (let s = 0; s <= S; s++) pos.push(...orilla(j / M, s, S).toArray());
    for (let j = 0; j < M; j++) for (let s = 0; s < S; s++) {
      const a = j * (S + 1) + s, b = a + S + 1;
      ind.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ind); geo.computeVertexNormals();
    const tela = mat(0x6fb7d9, { roughness: 1, side: THREE.DoubleSide }), vivo = mat(0xfdf6e8, { roughness: 1 }), cinto = mat(0x2f6a94, { roughness: 1 });
    g.add(mesh(geo, tela));
    const grueso = kind === 'serpi' ? .022 : cuerpo.getSize(new THREE.Vector3()).length() * .012;
    const gordo = kind === 'tibu' ? 1.25 : acostado || huevo ? 2 : 1;   // en Guevito y Serpi, solapas y cuello gorditos para que se lea «bata»
    const cordon = (puntos, m, r) => g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), puntos.length * 2, r, 6), m));
    for (const lado of [1, -1]) cordon(Array.from({ length: M + 1 }, (_, j) => punto(lado * abre(j / M), j / M)), vivo, grueso * gordo);   // solapas
    cordon(Array.from({ length: 33 }, (_, s) => orilla(1, s, 32)), vivo, grueso * gordo * 1.4);                                           // cuello
    cordon(Array.from({ length: 33 }, (_, s) => orilla(0, s, 32)), vivo, grueso);                                                         // dobladillo
    const k = .4;
    cordon(Array.from({ length: 33 }, (_, s) => (huevo ? orilla(k, s, 32) : punto(s / 32 * Math.PI * 2, k))), cinto, grueso * 1.6);
    // nudo y sus dos puntas: al frente; en los acostados, del lado que mira a la cámara; en Guevito, a un lado de la V
    const angulo = acostado ? -1.35 : huevo ? -abre(k) - .1 : 0;
    const n = punto(angulo, k);
    n.addScaledVector(new THREE.Vector3(Math.sin(angulo), 0, acostado ? 0 : Math.cos(angulo)), grueso * 1.5);
    const pieza = (geometria, x, y, giro = 0) => g.add(mesh(geometria.rotateZ(giro).translate(n.x + x, n.y + y, n.z), cinto));   // todo en los vértices (Serpi los mueve)
    pieza(new THREE.IcosahedronGeometry(grueso * 2.8, 0), 0, 0);
    const largo = Math.min(grueso * 8, (n.y - cuerpo.min.y) * 1.2);
    for (const x of [-1.8, 1.8]) pieza(new THREE.BoxGeometry(grueso * 2, largo, grueso * 1.4), x * grueso, -largo / 2, x * .1);
    // Tibu: mangas en sus aletas
    if (kind === 'tibu') for (const s of [-1, 1]) {
      const manga = new THREE.Group(); manga.position.set(s * .8, .53, .45); manga.rotation.z = s; manga.scale.z = 1.45; g.add(manga);
      manga.add(mesh(new THREE.CylinderGeometry(.2, .2, .34, 10, 1, true), tela));
      const puno = mesh(new THREE.TorusGeometry(.2, .05, 6, 14), vivo); puno.rotation.x = Math.PI / 2; manga.add(at(puno, 0, -.17, 0));
    }
  });
  // Serpi repta: cada punto de la tela sigue al tramo de cuerpo que cubre
  if (kind === 'serpi' && rig?.segs) g.userData.reptar = (segs) => {
    const cola = segs.length - 1;   // el último es la cabeza
    g.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position, base = o.userData.base ||= p.array.slice();
      for (let i = 0; i < p.count; i++) {
        let a = 0; while (a < cola - 2 && segs[a + 1].position.z < base[i * 3 + 2]) a++;
        const f = Math.max(0, Math.min(1, (base[i * 3 + 2] - segs[a].position.z) / (segs[a + 1].position.z - segs[a].position.z)));
        p.array[i * 3] = base[i * 3] + segs[a].position.x * (1 - f) + segs[a + 1].position.x * f;
      }
      p.needsUpdate = true;
    });
  };
}

// ---------- referencias del modelo ----------
// Calcula la caja de la cabeza y el centro de los ojos, en coordenadas del modelo.
function cajaDeArriba(model, cuerpo, desde) {
  const lim = cuerpo.min.y + (cuerpo.max.y - cuerpo.min.y) * desde, v = new THREE.Vector3(), b = new THREE.Box3();
  const inv = model.matrixWorld.clone().invert();
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.name.startsWith('acc-')) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 3) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (v.y >= lim) b.expandByPoint(v); }
  });
  return b.isEmpty() ? cuerpo.clone() : b;
}

// centro (x, z) de los vértices a cierta altura: la bufanda del escaneo no debe irse hacia la cola
function centroEn(model, y, banda) {
  const v = new THREE.Vector3(); let sx = 0, sz = 0, n = 0;
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.name.startsWith('acc-') || !o.visible) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.y - y) < banda) { sx += v.x; sz += v.z; n += 1; } }
  });
  return n ? { x: sx / n, z: sz / n } : null;
}

export function referencias(model, largo, kind) {
  model.userData.kind = kind;
  model.updateMatrixWorld(true);
  const cuerpo = new THREE.Box3().setFromObject(model);
  const rig = model.userData.rig;
  // Serpi es larga pero su ropa va en la cabeza (rig.cabezaManda)
  const conCabeza = !!rig?.head && (!largo || !!rig.cabezaManda);
  let cab = conCabeza ? new THREE.Box3().setFromObject(rig.head) : cuerpo.clone();
  // si la "cabeza" es solo la carita (calabaza, ballenita), usamos todo el cuerpo
  if ((cab.max.x - cab.min.x) < (cuerpo.max.x - cuerpo.min.x) * .55) cab = cuerpo.clone();
  // el escaneo de Capi trae la cola pegada atrás: la cabeza se mide solo con la parte de arriba
  if (kind === 'capiScan2') { cab = cajaDeArriba(model, cuerpo, 0.5); cab.max.y -= (cuerpo.max.y - cuerpo.min.y) * 0.035; }
  let ojos = null, sepOjos = null;
  if (rig?.eyes?.length) {
    const b = new THREE.Box3();
    for (const e of rig.eyes) b.expandByObject(e);
    ojos = b.getCenter(new THREE.Vector3()); ojos.z = b.max.z;
    sepOjos = (b.max.x - b.min.x) / 2;
  }
  return { cuerpo, cab, ojos, sepOjos, cabeza: conCabeza ? rig.head : null, largo, model, kind: model.userData.kind };
}

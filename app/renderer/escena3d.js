// Escena 3D de las mascotas (Three.js), con el look de los videos low poly de David:
// esferas peluditas con sombreado plano, luz cálida de frente y contorno azul, tono ACES.
// - Capi es el "Capi constructor" de personajes.js (casco, tronquito y dientote).
// - Sus amigos son los peluches de David (tiburón, zanahoria con osito, calabaza,
//   perrito con boina, huevito y ballenita), en el mismo estilo: makePeluche().
// - "Capi escaneado" usa el modelo real (assets/capi.glb) y se mueve entero.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCapi, animateCapi, makePeluche } from './personajes.js';
import { crearAccesorio, referencias, DE_CABEZA, QUITA_CASCO, vaEnCabeza } from './accesorios.js';

// 3.12: los escaneos traen huecos en las mallas (cola, panza, orillas) y el material de una sola cara los deja ver transparentes:
// se pintan por las dos caras y sin alpha. (cv huecos usa esta misma función para revisar.)
export function prepararEscaneo(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeVertexNormals();
    for (const m of [].concat(o.material)) { m.flatShading = false; m.roughness = 1; m.side = THREE.DoubleSide; m.transparent = false; m.opacity = 1; m.alphaTest = 0; m.needsUpdate = true; }
  });
}

// modelos propios (.glb de la dueña): se pintan por las dos caras, pero se respetan sus materiales y su sombreado
export function prepararExterno(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    for (const m of [].concat(o.material)) { m.side = THREE.DoubleSide; if (m.opacity >= 1) m.transparent = false; m.needsUpdate = true; }
  });
}

// compa 2D (sprite PNG de cuerpo entero): un cartelito de pie que mira siempre a la cámara y se anima con la misma pose que los demás
export async function cartelSprite(arrayBuffer, hj) {
  const blob = new Blob([arrayBuffer], { type: 'image/png' });
  const bmp = await createImageBitmap(blob, { imageOrientation: 'flipY' });
  const brazos = hj?.brazos;
  let bmpBase = bmp;
  if (brazos) {   // brazos con balanceo (4.12.0): los brazos se borran del cuerpo y se dibujan aparte, girando desde el hombro
    const c = new OffscreenCanvas(bmp.width, bmp.height), x = c.getContext('2d');
    x.drawImage(bmp, 0, 0);
    for (const k of ['izq', 'der']) for (let i = 0; i < hj.n; i++) x.clearRect(i * hj.cw + brazos[k].x * hj.cw, bmp.height - (brazos[k].y + brazos[k].h) * hj.ch, brazos[k].w * hj.cw, brazos[k].h * hj.ch);
    bmpBase = await createImageBitmap(c);
  }
  const textura = (b) => { const t = new THREE.Texture(b); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const tex = textura(bmpBase);
  if (hj) { tex.repeat.set(1 / hj.n, 1); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; }   // hoja de cuadros: cada compa muestra su cuadro con repeat/offset
  const h = 2, w = h * (hj ? hj.cw / hj.ch : bmp.width / bmp.height);
  const mat = (t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.3, toneMapped: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(tex));
  mesh.position.y = h / 2;
  const g = new THREE.Group(); g.add(mesh); g.userData.sprite = { sprite: true, hoja: hj || null };
  if (brazos) {
    for (const k of ['izq', 'der']) {
      const b = brazos[k], t = textura(bmp); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      t.repeat.set(b.w / hj.n, b.h); t.offset.y = 1 - (b.y + b.h);
      const pivote = new THREE.Group(); pivote.position.set(-w / 2 + (b.x + b.w / 2) * w, h - b.y * h, 0.002);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w * w, b.h * h), mat(t)); m.position.y = -b.h * h / 2; m.userData.brazo = { ...b, k };
      pivote.add(m); pivote.userData.brazoPivote = k; g.add(pivote);
    }
  }
  return g;
}

// elige el cuadro de la hoja según lo que hace el compa: caminar (por distancia), salto, agachado y quieto con respiro
export function ponerCuadro(p, o) {
  const hj = p.sp.hoja, an = hj.anim;
  const mesh = []; o.model.traverse((m) => { if (m.isMesh) mesh.push(m); });
  let cuadro;
  const caminando = p.state === 'walk' || p.state === 'approach' || p.state === 'carrera' || p.state === 'comer' || p.state === 'barrer';
  if (p.state === 'drag' || p.air) cuadro = (an.salto || an.quieto)[0];
  else if (p.state === 'sleep') cuadro = (an.agachado || an.quieto)[0];
  else if (caminando && an.caminar) cuadro = an.caminar[Math.floor(p.walkPhase / (2 * Math.PI) * an.caminar.length) % an.caminar.length];
  else {
    cuadro = an.respira && Math.floor(p.t / 0.9) % 2 ? an.respira[0] : an.quieto[0];
    if (an.parpadeo && p.world.ajustes?.sprites?.parpadeo !== false) {   // parpadeo al azar: cada 2.5 a 6 s, dura ~0.16 s (apagable: sprites.parpadeo=false)
      if (o.parpSig === undefined) o.parpSig = p.t + 2.5 + Math.random() * 3.5;
      if (p.t >= o.parpSig) { if (p.t < o.parpSig + 0.16) cuadro = an.parpadeo[0]; else o.parpSig = p.t + 2.5 + Math.random() * 3.5; }
    }
  }
  if (o.cuadro === cuadro) return;
  o.cuadro = cuadro;
  for (const m of mesh) m.material.map.offset.x = (cuadro + (m.userData.brazo?.x || 0)) / hj.n;
}

// brazos con balanceo: solo al caminar, y apagable (sprites.brazos=false); cada brazo gira desde el hombro en contrafase
export function balancearBrazos(p, o) {
  const hj = p.sp.hoja; if (!hj?.brazos) return;
  const caminando = ['walk', 'approach', 'carrera', 'comer', 'barrer'].includes(p.state) && !p.air && p.world.ajustes?.sprites?.brazos !== false;
  const a = caminando ? Math.sin(p.walkPhase) * (hj.brazos.giro || 0.35) : 0;
  o.model.traverse((n) => { if (n.userData.brazoPivote) n.rotation.z = n.userData.brazoPivote === 'izq' ? a : -a; });
}

const TILT_X = 0.22;   // lo vemos un poquito desde arriba

export class Escena3D {
  constructor(canvas, opc = {}) {
    this.baja = !!opc.baja;   // modo tostadora: sin suavizado de bordes, resolución 1x y texturas chicas
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !this.baja, premultipliedAlpha: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, -1, -3000, 3000);
    // mismas luces que la ciudad de noche de los videos, un poco más claras para el escritorio
    this.scene.add(new THREE.HemisphereLight(0x8a9cff, 0x3a2a30, 1.1));
    const key = new THREE.DirectionalLight(0xffe0c0, 2.2); key.position.set(5, 8, 7); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x5b7cff, 2.6); rim.position.set(-6, 5, -7); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffe8d6, 0.9); fill.position.set(0, 4, 12); this.scene.add(fill);
    this.scans = {};   // escaneos de Capi ya cargados: viejo / nuevo (se cargan cuando alguien los usa y se sueltan al dejar de usarse)
    this.cargando = new Map();   // escaneos que se están cargando ahora
    this.sinUso = {};            // cuándo (ms) dejó de usarse cada escaneo
    this.cargador = null;        // lo pone app.js: (cual) => Promise<ArrayBuffer>
    this.alFallar = null;        // lo pone app.js: (cual, error) => void
    this.objs = new Map();
  }

  async loadSprite(arrayBuffer, cual) {
    this.scans[cual] = await cartelSprite(arrayBuffer, globalThis.SPECIES?.['ext_' + cual.slice(4)]?.hoja);
  }

  async loadScan(arrayBuffer, cual = 'viejo') {
    if (cual.startsWith('ext:') && globalThis.SPECIES?.['ext_' + cual.slice(4)]?.sprite) return this.loadSprite(arrayBuffer, cual);
    const gltf = await new GLTFLoader().parseAsync(arrayBuffer, '');
    const root = gltf.scene;
    const ext = cual.startsWith('ext:');
    if (ext) prepararExterno(root); else prepararEscaneo(root);
    if (this.baja) await achicarTexturas(root, 1024);
    // el modelo se mete en un grupo: se centra, se apoya en el suelo y se gira hacia donde mira (la cara de Capi mira a +X; un modelo propio, a +Z)
    const box = new THREE.Box3().setFromObject(root);
    if (ext) {
      const g = new THREE.Group(); g.add(root);
      root.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
      g.rotation.y = THREE.MathUtils.degToRad(globalThis.SPECIES?.['ext_' + cual.slice(4)]?.giro || 0);
      this.scans[cual] = g; return;
    }
    root.position.y = -box.min.y;
    root.rotation.y = -Math.PI / 2;   // en el escaneo la cara mira a +X
    this.scans[cual] = root;
  }

  // Carga un escaneo solo cuando una mascota lo necesita (cada uno trae texturas grandes que ocupan RAM y video).
  pedirEscaneo(cual) {
    if (this.scans[cual] || this.cargando.has(cual) || !this.cargador) return;
    const t = Promise.resolve().then(() => this.cargador(cual)).then((buf) => this.loadScan(buf, cual))
      .catch((err) => this.alFallar?.(cual, err)).finally(() => this.cargando.delete(cual));
    this.cargando.set(cual, t);
  }
  // Suelta de la memoria un escaneo que nadie usa desde hace rato.
  soltarEscaneo(cual) {
    const root = this.scans[cual]; if (!root) return;
    delete this.scans[cual];
    root.traverse((m) => {
      if (!m.isMesh) return;
      m.geometry?.dispose();
      for (const mat of [].concat(m.material || [])) {
        for (const v of Object.values(mat)) if (v && v.isTexture) { v.dispose(); try { v.image?.close?.(); } catch {} }
        mat.dispose();
      }
    });
  }
  revisarEscaneos(pets, ahora) {
    for (const cual of new Set(Object.keys(this.scans))) {
      if (pets.some((p) => p.sp.scan === cual)) { this.sinUso[cual] = 0; continue; }
      if (!this.sinUso[cual]) this.sinUso[cual] = ahora;
      else if (ahora - this.sinUso[cual] > 30000) { this.soltarEscaneo(cual); this.sinUso[cual] = 0; }
    }
  }

  ready(p) { return p.sp.scan ? !!this.scans[p.sp.scan] : true; }

  resize(W, H, dpr) {
    this.renderer.setPixelRatio(this.baja ? Math.min(dpr, 1) : dpr);
    this.renderer.setSize(W, H, false);
    this.ultimaHuella = null;   // al cambiar el tamaño el lienzo se borra: hay que pintar
    Object.assign(this.camera, { left: 0, right: W, top: 0, bottom: -H });
    this.camera.updateProjectionMatrix();
  }

  makeObj(p) {
    const outer = new THREE.Group();     // posición, balanceo y escala (aplastar/estirar)
    const tilt = new THREE.Group();      // inclinación hacia la cámara
    const yaw = new THREE.Group();       // hacia dónde mira
    tilt.rotation.x = p.sp.sprite ? 0 : TILT_X;
    let model;
    if (p.sp.scan) {
      model = new THREE.Group(); model.add(this.scans[p.sp.scan].clone());
      if (p.sp.sprite && p.sp.hoja) model.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.map = m.material.map.clone(); m.material.map.needsUpdate = true; } });
      if (p.sp.ext) model.userData.cabezaFrac = p.sp.cabezaFrac;   // cada compa con su propio cuadro
    }
    else if (p.kind === 'capi') model = makeCapi();
    else model = makePeluche(p.kind);
    // medidas en coordenadas del propio modelo (antes de colgarlo de nada)
    const ref = referencias(model, !!p.sp.largo, p.kind);
    const size = ref.cuerpo.getSize(new THREE.Vector3());
    const audifonos = p.sp.sprite ? new THREE.Group() : crearAudifonos(ref.cab, p); model.add(audifonos);
    const palomitas = p.sp.sprite ? new THREE.Group() : crearPalomitas(ref.cuerpo); model.add(palomitas);
    yaw.add(model); tilt.add(yaw); outer.add(tilt);
    this.scene.add(outer);
    // el ancho real del modelo define la "caja" para el ratón y los choques
    p.ratio = (p.sp.largo ? size.z * .9 : size.x) / size.y;
    p.w = Math.round(p.ratio * p.h);
    const rig = model.userData.rig || null;
    if (rig) for (const f of rig.feet) f.userData.baseY = f.position.y;
    return { outer, yaw, model, rig, ref, audifonos, palomitas, accs: new Map(), modelH: size.y, yawNow: 0, rollNow: 0 };
  }

  // ropa y accesorios: se construyen la primera vez que hacen falta y luego solo se muestran u ocultan
  ponerRopa(o, lista, t) {
    for (const tipo of lista) {
      if (o.accs.has(tipo)) continue;
      const g = crearAccesorio(tipo, o.ref);
      if (!g) { o.accs.set(tipo, null); continue; }
      if (vaEnCabeza(tipo, o.ref)) {
        const pc = o.ref.cabeza.getWorldPosition(new THREE.Vector3());
        o.model.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(o.model.matrixWorld).invert();
        pc.applyMatrix4(inv);   // posición de la cabeza en coordenadas del modelo
        g.position.sub(pc);
        o.ref.cabeza.add(g);
      } else (tipo === 'bata' && o.rig?.b ? o.rig.b : o.model).add(g);   // la bata respira y nada con el cuerpo
      g.userData.y0 = g.position.y;
      o.accs.set(tipo, g);
    }
    if (o.rig?.casco) o.rig.casco.visible = !lista.some((t) => QUITA_CASCO.has(t));   // el sombrero reemplaza al casco/boina
    for (const [tipo, g] of o.accs) {
      if (!g) continue;
      g.visible = lista.includes(tipo);
      if (g.visible && g.userData.reptar) g.userData.reptar(o.rig.segs);
      if (g.visible && g.userData.flota) g.position.y = g.userData.y0 + Math.sin(t * 2.5) * .06;
      if (g.visible && g.userData.aletea) for (const ala of g.children) ala.rotation.y = ala.userData.lado * (-.45 - Math.max(0, Math.sin(t * 7)) * .35);
    }
  }

  sync(pets, dt) {
    const alive = new Set();
    for (const p of pets) if (p.sp.is3d && p.sp.scan && !this.scans[p.sp.scan]) this.pedirEscaneo(p.sp.scan);
    this.revisarEscaneos(pets, performance.now());
    for (const p of pets) {
      if (!p.sp.is3d || !this.ready(p)) continue;
      alive.add(p.id);
      let o = this.objs.get(p.id);
      if (!o) { o = this.makeObj(p); this.objs.set(p.id, o); }
      o.outer.visible = !p.oculto;
      o.rec = p.recorte || null;
      if (p.oculto) continue;

      const { sx, sy, rot, lift } = p.pose();
      const k = p.h / o.modelH;

      // de lado al caminar, de tres cuartos cuando está quieto
      const moving = p.state === 'walk' || p.state === 'approach' || p.state === 'carrera' || (p.air && Math.abs(p.vx) > 60);
      const target = p.dir * (moving ? (p.sp.yawAnda ?? (p.sp.largo ? 1.45 : 1.05)) : (p.sp.yawQuieto ?? 0.35));
      o.yawNow += (target - o.yawNow) * Math.min(1, dt * 7);
      if (p.sp.sprite) { o.yaw.rotation.y = p.spin * p.dir; o.yaw.scale.x = p.dir >= 0 ? 1 : -1; }   // el sprite no gira: se voltea
      else o.yaw.rotation.y = o.yawNow + p.spin * p.dir;

      let roll = -rot;
      if (p.state === 'drag') roll += clamp(-(p.dragVx || 0) * 0.0009, -0.6, 0.6);
      if (p.state === 'sleep') roll += p.dir * 0.18;
      if (p.air && p.state !== 'happy') roll += clamp(-p.vx * 0.0005, -0.4, 0.4);
      o.rollNow += (roll - o.rollNow) * Math.min(1, dt * 10);
      if (p.sp.sprite) {   // 2D: sin ladear, sin aplastar y a pixeles enteros (así no tiembla); lo que se mueve son los cuadros
        o.outer.rotation.z = 0;
        o.outer.position.set(Math.round(p.x), -Math.round(p.y), 0);
        o.outer.scale.set(k, k, k);
        if (p.sp.hoja) { ponerCuadro(p, o); balancearBrazos(p, o); }
      } else {
        o.outer.rotation.z = o.rollNow;
        o.outer.position.set(p.x, -(p.y - lift), 0);
        o.outer.scale.set(k * sx, k * sy, k * sx);
      }

      if (o.rig) this.animateRig(p, o.rig);
      // accesorios: audífonos mientras suena música, palomitas cuando ven un video
      if (p.sp.sprite) continue;
      const m = p.world.media;
      o.audifonos.visible = !!(m?.activo && m.tipo === 'musica' && p.state !== 'sleep');
      o.palomitas.visible = p.state === 'watch';
      this.ponerRopa(o, p.ropa ? p.ropa() : [], p.t);
      if (o.palomitas.visible) o.palomitas.children[1].position.y = o.palomitas.userData.topY + Math.max(0, Math.sin(p.t * 5)) * o.palomitas.userData.h * .06;
    }
    for (const [id, o] of this.objs) {
      if (!alive.has(id)) { this.scene.remove(o.outer); this.objs.delete(id); this.liberar(o); }
    }
  }

  animateRig(p, r) {
    const t = p.t;
    const talking = !!p.bubble;
    const walking = p.state === 'walk' || p.state === 'approach' || p.state === 'carrera' || p.state === 'comer' || p.state === 'barrer';
    const isCapi = p.kind === 'capi';

    if (isCapi) animateCapi({ userData: { rig: r } }, t, talking, 0);
    if (r.sujeta) r.log.position.y = 1.3 + Math.sin(t * 2.2) * .03;   // respiración, cola, orejas, tronco y diente
    else {
      const andar = p.sp.andar;
      r.b.position.y = Math.abs(Math.sin(t * 2.2)) * .04; r.b.rotation.z = Math.sin(t * 1.1) * .03; r.b.rotation.y = 0;
      if (walking && andar === 'brinca') r.b.position.y = Math.abs(Math.sin(p.walkPhase)) * .45;
      if (walking && andar === 'nada') { r.b.rotation.y = Math.sin(p.walkPhase * 1.3) * .15; r.b.position.y = .08 + Math.sin(p.walkPhase) * .06; }
      if (r.head) { r.head.rotation.y = Math.sin(t * .7) * .12; r.head.rotation.z = Math.sin(t * .9) * .04; }
      if (r.tail) r.tail.rotation.y = Math.sin(t * (walking ? 7 : 1.6)) * (andar === 'nada' ? .45 : .25);
      if (r.segs) {   // Serpi repta: el cuerpo hace una S que avanza; quieta, respira y se mece poquito
        const fase = walking ? p.walkPhase * 1.1 : 1.2 + Math.sin(t * .8) * .25, amp = walking ? .17 : .09;   // quieta queda en una S suavecita
        for (const sg of r.segs) {
          const u = sg.userData.u, a = amp * (u > 1 ? .45 : .55 + .45 * (1 - u));
          sg.position.x = Math.sin(fase - u * 5.2) * a;
          sg.rotation.y = Math.cos(fase - u * 5.2) * a * 1.6;
        }
        if (walking) r.b.position.y = 0;
      }
      r.ears.forEach((e, i) => e.rotation.z = Math.sin(t * 2.3 + i) * .06 + (((t + i * .7) % 5) < .18 ? .3 : 0));
    }

    // patitas al caminar o colgando cuando lo cargas
    r.feet.forEach((f, i) => {
      const base = f.userData.baseY;
      if (walking) { const ph = p.walkPhase + (i % 2) * Math.PI; f.position.y = base + Math.max(0, Math.sin(ph)) * .25; f.rotation.x = Math.sin(ph) * .4; }
      else if (p.state === 'drag') { f.position.y = base - .05; f.rotation.x = Math.sin(t * 8 + i * 2) * .5; }
      else { f.position.y = base; f.rotation.x = 0; }
    });

    // bracitos: los amigos los alzan felices o cuando los cargas; Capi nunca suelta su tronco,
    // pero lo levanta un poquito cuando está feliz
    const dancing = p.state === 'dance';
    const up = !dancing && (p.state === 'drag' || p.state === 'happy' || p.expr === 'happy');
    if (dancing) {
      const b = p.world.beat || 0;
      if (isCapi || r.sujeta) r.log.position.y += Math.abs(Math.sin(b * Math.PI)) * .3;     // sube y baja el tronco al ritmo
      else r.arms.forEach((a, i) => {
        const s = i ? 1 : -1, lim = p.sp.andar === 'camina' ? 1 : .4;
        const alto = (Math.floor(b) + i) % 2 === 0;                          // un bracito arriba, el otro abajo
        const z = s * (alto ? 2.3 : .5) * lim;
        a.rotation.z += (z - a.rotation.z) * .3; a.rotation.x += (0 - a.rotation.x) * .3;
      });
      if (r.head) r.head.rotation.z = Math.sin(b * Math.PI) * .18;
      if (r.tail) r.tail.rotation.y = Math.sin(b * Math.PI * 2) * .5;
    } else if (isCapi || r.sujeta) {
      if (up) r.log.position.y += .25 + Math.sin(t * 12) * .05;
    } else {
      r.arms.forEach((a, i) => {
        const s = i ? 1 : -1;
        if (p.state === 'watch' && i === 1) { a.rotation.z += (s * .9 - a.rotation.z) * .2; a.rotation.x += (-1.2 - a.rotation.x) * .2; return; } // mano a las palomitas
        const lim = p.sp.andar === 'camina' ? 1 : .35;   // aletas, patitas del osito y la yemita bebé se mueven menos
        let z = s * .35 * lim, x = -.6 * lim;
        if (up) { z = s * (2.4 + Math.sin(t * 12 + i) * .3) * lim; x = 0; }
        else if (walking) x = (-.6 + Math.sin(p.walkPhase + i * Math.PI) * .4) * lim;
        else if (p.state === 'chat' && i === 1) { z = s * (1.6 + Math.sin(t * 9) * .4) * lim; x = 0; }
        a.rotation.z += (z - a.rotation.z) * .25;
        a.rotation.x += (x - a.rotation.x) * .25;
      });
    }

    // Mailo: se agacha a comer y se echa a dormir
    if (r.perro) {
      const come = p.state === 'comer', duerme = p.state === 'sleep';
      r.head.position.y = r.head.userData.y0 - (come ? .5 : duerme ? .35 : 0);
      r.head.rotation.x = come ? .5 + Math.sin(t * 14) * .12 : duerme ? .25 : 0;
      if (duerme) r.b.position.y = -.3;
      if (come || duerme) r.feet.forEach((f, i) => { f.position.y = f.userData.baseY; f.rotation.x = duerme ? (i < 2 ? -1.4 : 1.4) : 0; });
    }

    // cabeza ladeada al dormir
    if (p.state === 'watch' && p.world.media?.estilo === 'miedo') r.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * 2.6; });
    if (p.state === 'sleep' && r.head) r.head.rotation.z = .25 * p.dir;

    // ojitos según el humor
    const e = p.expr;
    let ey = 1, ex = 1;
    if (p.state === 'sleep' || e === 'closed' || (p.blink > 0 && e === 'normal')) ey = .15;
    else if (e === 'happy' || e === 'squeeze') ey = .3, ex = 1.25;
    else if (e === 'worried') ey = 1.35, ex = 1.3;
    r.eyes.forEach((m) => { m.scale.set(ex, ey, 1); });
    if (e === 'dizzy') (r.head || r.b).rotation.z = Math.sin(t * 9) * .2;
  }

  // al quitar una mascota hay que soltar su memoria de video (si no, se acumula cada vez que va y viene)
  liberar(o) {
    const delEscaneo = new Set();
    for (const esc of Object.values(this.scans)) esc.traverse((m) => { if (m.isMesh) { delEscaneo.add(m.geometry); [].concat(m.material).forEach((x) => delEscaneo.add(x)); } });
    o.outer.traverse((m) => {
      if (!m.isMesh && !m.isLine && !m.isPoints) return;
      if (!delEscaneo.has(m.geometry)) m.geometry?.dispose();
      for (const mat of [].concat(m.material || [])) if (!delEscaneo.has(mat)) { mat.map?.dispose(); mat.dispose(); }
    });
  }

  // Huella barata de lo que se vería: matrices de todo lo visible y lo que cambia de los materiales (cuadro de hoja, color, opacidad).
  // Si es igual a la del cuadro anterior no hace falta volver a pintar: el lienzo conserva lo último que se dibujó.
  huella() {
    this.scene.updateMatrixWorld();
    let h = 17;
    this.scene.traverseVisible((o) => {
      const e = o.matrixWorld.elements;
      for (let i = 0; i < 16; i++) h = (Math.imul(h, 31) + Math.round(e[i] * 64)) | 0;
      if (!o.isMesh) return;
      const mi = o.morphTargetInfluences;
      if (mi) for (let i = 0; i < mi.length; i++) h = (Math.imul(h, 31) + Math.round(mi[i] * 256)) | 0;
      for (const m of [].concat(o.material || [])) {
        h = (Math.imul(h, 31) + (m.color ? m.color.getHex() : 0) + (m.emissive ? m.emissive.getHex() : 0) + Math.round((m.opacity ?? 1) * 255) + (m.map ? Math.round((m.map.offset.x + m.map.offset.y * 3) * 4096) : 0)) | 0;
      }
    });
    return h;
  }

  // Un compa "detrás" de una ventana se recorta con un plano: se pinta aparte, solo él, con el plano puesto.
  render() {
    const r = this.renderer;
    const cortados = [];
    for (const o of this.objs.values()) if (o.rec && o.outer.visible) cortados.push(o);
    if (!cortados.length) {
      if (this.saltar) {
        const h = this.huella();
        if (h === this.ultimaHuella && this.huellaTam === r.domElement.width) { this.saltados = (this.saltados || 0) + 1; return; }
        this.ultimaHuella = h; this.huellaTam = r.domElement.width;
      } else this.ultimaHuella = null;
      this.dibujados = (this.dibujados || 0) + 1; r.render(this.scene, this.camera); return;
    }
    this.ultimaHuella = null; this.dibujados = (this.dibujados || 0) + 1;
    for (const o of cortados) o.outer.visible = false;
    r.render(this.scene, this.camera);
    const todos = [...this.objs.values()].filter((o) => o.outer.visible);
    for (const o of todos) o.outer.visible = false;
    r.autoClear = false;
    for (const o of cortados) {
      const { lado, v } = o.rec;
      r.clippingPlanes = [lado === 'izq' ? new THREE.Plane(new THREE.Vector3(-1, 0, 0), v) : lado === 'der' ? new THREE.Plane(new THREE.Vector3(1, 0, 0), -v) : new THREE.Plane(new THREE.Vector3(0, 1, 0), v)];
      o.outer.visible = true;
      r.render(this.scene, this.camera);
      o.outer.visible = false;
    }
    r.clippingPlanes = []; r.autoClear = true;
    for (const o of todos) o.outer.visible = true;
    for (const o of cortados) o.outer.visible = true;
  }
}

// modo tostadora: las texturas del escaneo se bajan a 1024 al cargarlas (ocupan 4 veces menos video)
async function achicarTexturas(root, max) {
  const vistas = new Set();
  root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v && v.isTexture) vistas.add(v); });
  for (const tex of vistas) {
    const im = tex.image;
    if (!im || !im.width || im.width <= max) continue;
    try {
      const bmp = await createImageBitmap(im, { resizeWidth: max, resizeHeight: max, resizeQuality: 'high' });
      try { im.close?.(); } catch {}
      tex.image = bmp; tex.needsUpdate = true;
    } catch (e) { console.warn('no pude achicar una textura:', e.message); }
  }
}

// ---------- accesorios ----------
function crearAudifonos(hb, p) {
  // se acomodan alrededor de la cabeza (o del cuerpo, en el tiburón)
  const g = new THREE.Group(); g.visible = false;
  const w = hb.max.x - hb.min.x, h = hb.max.y - hb.min.y, d = hb.max.z - hb.min.z;
  const R = (p.sp.largo ? Math.min(w, h) * .55 : w * .5) * 1.04;
  const cz = p.sp.largo ? hb.max.z - d * .32 : (hb.min.z + hb.max.z) / 2;
  const cy = p.sp.largo ? hb.max.y - R * .9 : Math.min((hb.min.y + hb.max.y) / 2, hb.max.y - R * .95);
  const negro = new THREE.MeshStandardMaterial({ color: 0x2b2b35, flatShading: true, roughness: .6 });
  const rosa = new THREE.MeshStandardMaterial({ color: 0xff5c8a, flatShading: true, roughness: .5 });
  const banda = new THREE.Mesh(new THREE.TorusGeometry(R, R * .07, 5, 16, Math.PI), negro);
  banda.position.set(0, cy, cz); g.add(banda);
  for (const s of [-1, 1]) {
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(R * .3, R * .3, R * .24, 10), rosa);
    copa.rotation.z = Math.PI / 2; copa.position.set(s * R, cy, cz); g.add(copa);
    const coj = new THREE.Mesh(new THREE.CylinderGeometry(R * .24, R * .24, R * .08, 10), negro);
    coj.rotation.z = Math.PI / 2; coj.position.set(s * R * .86, cy, cz); g.add(coj);
  }
  return g;
}

function crearPalomitas(box) {
  const g = new THREE.Group(); g.visible = false;
  const h = (box.max.y - box.min.y) * .26;
  const cubeta = new THREE.Group(); g.add(cubeta);
  const rojo = new THREE.MeshStandardMaterial({ color: 0xe8384f, flatShading: true, roughness: .6 });
  const blanco = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, flatShading: true, roughness: .8 });
  const vaso = new THREE.Mesh(new THREE.CylinderGeometry(h * .42, h * .3, h, 10), rojo); vaso.position.y = h / 2; cubeta.add(vaso);
  for (let i = 0; i < 5; i++) {
    const tira = new THREE.Mesh(new THREE.BoxGeometry(h * .1, h * .98, h * .02), blanco);
    const a = (i / 5) * Math.PI * 2; tira.position.set(Math.sin(a) * h * .36, h / 2, Math.cos(a) * h * .36); tira.rotation.y = a; tira.rotation.x = Math.cos(a) * .1; cubeta.add(tira);
  }
  const maiz = new THREE.Group(); g.add(maiz);
  const amarillo = new THREE.MeshStandardMaterial({ color: 0xfff1b8, flatShading: true, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const k = new THREE.Mesh(new THREE.IcosahedronGeometry(h * .13, 0), i % 3 ? blanco : amarillo);
    const a = i * 2.4; k.position.set(Math.sin(a) * h * .22, (i % 3) * h * .07, Math.cos(a) * h * .22); maiz.add(k);
  }
  g.userData = { topY: h * .98, h };
  maiz.position.y = h * .98;
  g.position.set(box.max.x * .75, 0, box.max.z * .75);
  return g;
}

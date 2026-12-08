// Fotos 3D de cada mascota para las tarjetas, la vista previa con ropa y los stickers.
// Usa los mismos modelos y accesorios que el escritorio.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCapi, makePeluche } from '../renderer/personajes.js';
import { prepararExterno, cartelSprite } from '../renderer/escena3d.js';
import { crearAccesorio, referencias, DE_CABEZA, QUITA_CASCO, vaEnCabeza } from '../renderer/accesorios.js';

let renderer = null, scene = null, camara = null, escaneo = {};
const cache = new Map();

function preparar() {
  if (renderer) return;
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0x8a9cff, 0x3a2a30, 1.1));
  const key = new THREE.DirectionalLight(0xffe0c0, 2.2); key.position.set(5, 8, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(0x5b7cff, 2.6); rim.position.set(-6, 5, -7); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe8d6, 0.9); fill.position.set(0, 4, 12); scene.add(fill);
  camara = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
}

// un modelo propio cambió (o se quitó): se olvidan su foto y su copia en memoria
export function olvidarExterno(kind) {
  delete escaneo['ext:' + String(kind).slice(4)];
  for (const k of [...cache.keys()]) if (k.startsWith(kind + '|')) cache.delete(k);
}

async function externo(sp) {
  const cual = sp.scan;
  if (sp.sprite) return cartelSprite(await window.app.loadModel(cual), sp.hoja);
  if (!escaneo[cual]) {
    const buf = await window.app.loadModel(cual);
    const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    const raiz = gltf.scene; prepararExterno(raiz);
    const b = new THREE.Box3().setFromObject(raiz);
    raiz.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    const g = new THREE.Group(); g.add(raiz); g.rotation.y = THREE.MathUtils.degToRad(sp.giro || 0);
    escaneo[cual] = g;
  }
  const g = new THREE.Group(); g.add(escaneo[cual].clone()); g.userData.cabezaFrac = sp.cabezaFrac; return g;
}

export async function modelo(kind) {
  // modelo propio: bolita solo si no está registrado (celular, visita) o si falta su archivo
  if (String(kind).startsWith('ext_')) {
    try { return await externo(globalThis.SPECIES[kind]); } catch { return makePeluche('bolita'); }
  }
  if (kind === 'capi') return makeCapi();
  if (kind === 'capiScan' || kind === 'capiScan2') {
    const cual = kind === 'capiScan2' ? 'nuevo' : 'viejo';
    if (!escaneo[cual]) {
      const buf = await window.app.loadModel(cual);
      const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
      const esc = gltf.scene; escaneo[cual] = esc;
      esc.traverse((o) => { if (o.isMesh) { o.geometry.computeVertexNormals(); o.material.roughness = 1; } });
      const b = new THREE.Box3().setFromObject(esc); esc.position.y = -b.min.y; esc.rotation.y = -Math.PI / 2;
    }
    const g = new THREE.Group(); g.add(escaneo[cual].clone()); return g;
  }
  return makePeluche(kind);
}

// pone la ropa ('bufanda+capita') a un modelo recién creado, todavía sin mover ni escalar
export function vestir(m, kind, ropa) {
  const lista = String(ropa || '').split('+').filter((a) => a && a !== 'ninguno');
  if (!lista.length || globalThis.SPECIES?.[kind]?.sprite) return;
  if (m.userData.rig?.casco) m.userData.rig.casco.visible = !lista.some((a) => QUITA_CASCO.has(a));
  const ref = referencias(m, !!globalThis.SPECIES?.[kind]?.largo, kind);
  for (const acc of lista) {
    const g = crearAccesorio(acc, ref);
    if (!g) continue;
    if (vaEnCabeza(acc, ref)) { g.position.sub(ref.cabeza.getWorldPosition(new THREE.Vector3())); ref.cabeza.add(g); }
    else m.add(g);
  }
}

export async function miniatura(kind, accesorio = 'ninguno', tam = 320) {
  const clave = `${kind}|${accesorio}|${tam}`;
  if (cache.has(clave)) return cache.get(clave);
  if (typeof SPECIES !== 'undefined' && SPECIES[kind]?.sprite) {   // compa 2D: su foto es la imagen misma
    const buf = await window.app.loadModel(SPECIES[kind].scan);
    const url = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(new Blob([buf], { type: 'image/png' })); });
    const hj = SPECIES[kind].hoja;
    if (hj) {   // hoja de cuadros: la foto es el primer cuadro
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const cv = document.createElement('canvas'); cv.width = hj.cw; cv.height = hj.ch;
      cv.getContext('2d').drawImage(img, 0, 0, hj.cw, hj.ch, 0, 0, hj.cw, hj.ch);
      const u2 = cv.toDataURL('image/png'); cache.set(clave, u2); return u2;
    }
    cache.set(clave, url); return url;
  }
  preparar();
  const m = await modelo(kind);
  const largo = typeof SPECIES !== 'undefined' && !!SPECIES[kind]?.largo;
  vestir(m, kind, accesorio);
  const pivote = new THREE.Group();
  pivote.add(m);
  m.rotation.y = largo ? 1.0 : ((typeof SPECIES !== 'undefined' && SPECIES[kind]?.yawQuieto) ?? 0.45);
  pivote.rotation.x = 0.12;
  scene.add(pivote);
  const caja = new THREE.Box3().setFromObject(pivote);
  const centro = caja.getCenter(new THREE.Vector3());
  const radio = caja.getSize(new THREE.Vector3()).length() / 2;
  const dist = radio / Math.sin(THREE.MathUtils.degToRad(camara.fov / 2)) * 0.8;
  camara.position.set(centro.x, centro.y + radio * 0.15, centro.z + dist);
  camara.lookAt(centro);
  renderer.setSize(tam, tam, false);
  renderer.render(scene, camara);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(pivote);
  cache.set(clave, url);
  return url;
}

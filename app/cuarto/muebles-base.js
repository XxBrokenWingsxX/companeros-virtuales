// Piezas comunes de los muebles y del cuarto (4.38: sacadas de muebles.js para partirlo; sin lógica de juego).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8, ...o });
export const caja = (w, h, d, m) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(.07, Math.min(w, h, d) * .3)), m);
export const planita = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);   // para lo que debe quedar plano (zoclo, pared, vidrio)
export const en = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export const conJueguito = (o) => { o.userData.consola = true; return o; };   // 4.7: aquí cuarto.js pinta un jueguito

// 4.9 (rendimiento): las partes quietas que se ven igual (tablas de la cerca, florecitas, arbustos…) se juntan en una sola
// malla = una llamada de dibujo. Se quedan aparte lo marcado (userData o nombre), lo transparente y lo escondido.
export function fusionar(g, porMaterial = false) {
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


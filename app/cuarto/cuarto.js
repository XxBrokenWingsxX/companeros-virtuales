// Ventana de la casita (3.0): varios cuartos con una puerta (3.10: una sola, se mueve y abre el menú "Desplazarte a…"), muebles que se acomodan libremente
// (imán, girar, tamaño, apilar, colgar), baúl, estilos de pared y piso, y la economía de galletas.
// Solo se dibuja un cuarto a la vez, y solo cuando algo cambia o hay compas despiertos en él.
import * as THREE from 'three';
import { crearMueble, crearCuarto, crearPuerta, crearVentana, vidriosDe } from './muebles.js';
import { FONDOS, crearFondo, crearLienzo, prepararImagen } from './fondos.js';
import { LUGARES_JARDIN_SPA } from './muebles-jardin-spa.js';
import { modelo, vestir, miniatura } from '../panel/miniaturas.js';
import { nombreRopa, ropaDe, HUECOS } from '../renderer/ropa-nombres.js';
import { PREMIOS, nivelDe } from '../renderer/vida.js';
import { ponerCuadro, balancearBrazos } from '../renderer/escena3d.js';
import * as Busqueda from './busqueda.mjs';
import { ANCHO, ALTO, pintarJueguito } from './jueguitos.js';
import { direccion } from '../src/plano.mjs';
import { acomodar as acomodarRotulos, encimados as rotulosEncimados } from '../src/rotulos.mjs';
import { pintarAdornos } from '../adornos-dibujo.js';
import { crearSala } from './zona-salaCompas.js';
import { asomo, ritmo, debeRefrescar, sobrantes, rutaCruce, versionCuarto } from '../src/vecinos.mjs';
import { crearZonaTienda } from './zona-tienda.js';
import { crearObjetos } from './zona-objetos.js';   // 4.30: fiesta, adoptar, notas y juguetes como objetos
import * as Edicion from '../src/edicion.mjs';
import * as Barrita from '../src/barrita.mjs';   // 4.30: tira de abajo, no diegética   // 4.29: el menú lateral solo edita en el mundo único
import { crearMensajero } from './mensajero.js';
import * as Pantalla from './pantalla.js';   // 4.29: pantalla de la compu dentro de la casita
import * as ZonaCompu from './zona-cuartocompu.js';   // 4.22: cuarto de la compu

const app = window.app;
const $ = (s) => document.querySelector(s);
const CAT = await (await fetch('catalogo.json')).json();
const PIEZAS = CAT.piezas, CUARTOS = CAT.cuartos;
const EDICION = await (await fetch('edicion.json')).json();
const BARRITA = await (await fetch('barrita.json')).json();
let listaForzada = false;   // «lista clásica» desde la plática del vendedor: muestra la pestaña Tienda aunque el menú sea de edición
const menuLateral = (act = pestana) => Edicion.menu(EDICION, { mundo: estado?.mundo, comprarHablando: listaForzada ? false : ((propio || estado)?.ajustesCasa || {}).comprarHablando }, act);
const lienzo = $('#lienzo');
const BAJA = new URLSearchParams(location.search).get('t') === '1';   // modo tostadora: sin suavizado, resolución 1x, sombras sin difuminar
const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !BAJA, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(BAJA ? 1 : Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = BAJA ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camara.position.set(6.5, 7.2, 10.5);
camara.lookAt(-0.3, 1, -0.6);
// gancho opcional (lo usa la versión Android para mover/acercar la cámara con los dedos; en Windows no hace nada)
window.cvCamaraListo?.({ camara, lienzo: document.getElementById('lienzo'), pedir: () => pedirCuadro(), arrastrando: () => !!arrastre });
const hemi = new THREE.HemisphereLight(0xfff4e8, 0x6a5060, 1.1); scene.add(hemi);
const sol = new THREE.DirectionalLight(0xffe6c8, 1.8);
sol.position.set(4, 9, 6); sol.castShadow = true;
sol.shadow.mapSize.set(1024, 1024);
Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
scene.add(sol);

const EMOJI = { capi: '🦫', murloc: '🐟', tibu: '🦈', zana: '🥕', cala: '🎃', flan: '🍮', yemita: '🥚', bolita: '🐋', serpi: '🐍', mailo: '🐶' };
const LUCES = new Set(['lampara', 'foquitos', 'farolito', 'candelabro', 'aplique', 'foco', 'luces-navidad']);   // 3.13: más muebles que alumbran (solo de noche)
const MAX_LUCES = 3;                     // luces reales por cuarto: las demás lámparas solo brillan
let consulta = '', soloPagable = false, orden = '', indiceBusqueda = null;
let estado = null, propio = null, visita = null, cuarto = null, llaveCuarto = '', actual = 'dormitorio', pestana = '', categoria = 'todo';
try { actual = new URLSearchParams(location.search).get('ir') || sessionStorage.getItem('casa-cuarto') || actual; } catch {}
const muebles = new Map();      // id -> Group (solo los del cuarto que se ve)
const mascotas = new Map();     // id -> { g, base, fase, cuarto, ruta, espera, ... }
let seleccion = null, arrastre = null, closetAbierto = null;
const zetas = new Map();

// ---------- dibujo ----------
let pendiente = false;
function pedirCuadro() { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } }
let ultimo = performance.now();
const visibles = () => [...mascotas.values()].filter((o) => o.g.visible);
// en el celular (puente.js define cvCamaraListo) nunca más de 30 cuadros por segundo, aunque se arrastre la cámara
const ENTRE_CUADROS = window.cvCamaraListo ? 1000 / 30 - 4 : 0;
function cuadro(t) {
  if (t - ultimo < ENTRE_CUADROS) { requestAnimationFrame(cuadro); return; }
  pendiente = false;
  const dt = Math.min(0.1, (t - ultimo) / 1000); ultimo = t;
  for (const o of visibles()) {
    if (o.sprite) animarSprite(o, t);
    else if (o.dormida) o.g.scale.set(o.base * (1 + Math.sin(t / 700 + o.fase) * 0.02), o.base * (1 - Math.sin(t / 700 + o.fase) * 0.03), o.base);
    else o.g.position.y = o.pos.y + (o.moviendo ? Math.abs(Math.sin(t / 110 + o.fase)) * 0.14 : 0);
    if (o.herr) o.herr.rotation.x = o.uso ? Math.max(0, Math.sin(t / 160)) * .9 : 0;   // dale que dale
  }
  ZonaCompu.animar(t);
  const usados = new Set();
  for (const o of mascotas.values()) if (o.uso) { usados.add(o.uso.id); o.globo.visible = o.g.visible; }
  for (const [id, g] of muebles) g.userData.usar?.(usados.has(id), t);
  for (const [id, z] of zetas) {
    const o = mascotas.get(id);
    z.visible = !!o?.g.visible && o.dormida;
    if (!z.visible) continue;
    z.userData.vida += dt;
    if (z.userData.vida > 2.6) { z.userData.vida = 0; z.position.copy(z.userData.desde); }
    z.position.y += dt * 0.35; z.position.x += dt * 0.12;
    z.material.opacity = Math.max(0, 1 - z.userData.vida / 2.6);
  }
  let animados = false;
  marchar();
  for (const g of muebles.values()) if (g.userData.animar) { g.userData.animar(t, { ranaViva: ((propio || estado)?.ajustesCasa || {}).ranaViva !== false }); if (g.userData.enMarcha !== false && !g.userData.quieto) animados = true; }
  for (const [id, g] of muebles) if (g.userData.abrir) { g.userData.abrir(id === closetAbierto && !$('#menu-puerta').classList.contains('oculto')); if (g.userData.paso(dt)) animados = true; }
  letrerosChicos();
  renderer.render(scene, camara);
  if ((visibles().length || animados) && !document.hidden) setTimeout(pedirCuadro, 66);
}
// 4.7: ventiladores y minisplit (casa.climatizacion) andan solo si hay alguien en el cuarto; el asador, mientras no lo apaguen
function marchar() {
  const gente = visibles().length > 0;
  for (const g of muebles.values()) {
    const p = PIEZAS[g.userData.tipo].prende;
    if (p) g.userData.enMarcha = !g.userData.apagada && (p !== 'aire' || (gente && ajusteCasa('climatizacion')));
  }
}
// zumbido suave del aire (ruido filtrado, sin archivos); respeta el volumen y el silencio, que main manda en ajustesCasa.volumen
let zumbido = null;
function zumbar() {
  const n = document.hidden ? 0 : [...muebles.values()].filter((g) => PIEZAS[g.userData.tipo].prende === 'aire' && g.userData.enMarcha).length;
  const vol = n ? ((propio || estado)?.ajustesCasa?.volumen || 0) / 100 * .05 * Math.min(1.5, .75 + n * .25) : 0;
  if (!zumbido) {
    if (!vol) return;
    const a = new AudioContext(), ruido = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = ruido.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(), filtro = a.createBiquadFilter(), g = a.createGain();
    src.buffer = ruido; src.loop = true; filtro.type = 'lowpass'; filtro.frequency.value = 420; g.gain.value = 0;
    src.connect(filtro).connect(g).connect(a.destination); src.start();
    zumbido = { a, g, vol: 0, apagar: 0 };
  }
  if (vol) { clearTimeout(zumbido.apagar); zumbido.a.resume(); }
  if (vol === zumbido.vol) return;
  zumbido.vol = vol; zumbido.g.gain.setTargetAtTime(vol, zumbido.a.currentTime, .2);
  if (!vol) zumbido.apagar = setTimeout(() => zumbido.a.suspend(), 900);   // suspendido no mantiene despierto el audio de la compu
}
setInterval(zumbar, 500);
document.addEventListener('visibilitychange', zumbar);
window.__cuarto = {
  pedirCuadro: () => pedirCuadro(), letreros: () => { letrerosChicos(); return (zonaG?.children || []).filter((c) => c.userData.chico?.px).map((c) => ({ texto: c.userData.zona?.rotulo, ...c.userData.chico.px })); }, rotulosEncimados, controlesFijos,
  get tienda() { return tienda; },
  get zumbido() { return zumbido?.vol || 0; },
  get cuadros() { return renderer.info.render.frame; }, camara, scene, renderer, muebles, mascotas, CAT,
  get estado() { return estado; }, correrSala: (r) => sala().correr(r), mensajero: () => mensajero(), get actual() { return actual; }, get asomado() { return asomado; }, get fotosVecinos() { return [...fotos.keys()]; }, refrescarAsomo: () => refrescarAsomo(), rutaA: (de, a) => rutaA(de, a)?.map((p) => ({ cambia: p.cambia, x: p.pos.x, z: p.pos.z })), ir: (id) => ir(id), abrirPuerta: () => abrirMenuPuerta(), menuVentana: (i) => abrirMenuVentana(i), pantallaDe: (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camara), r = lienzo.getBoundingClientRect(); return { x: Math.round(r.left + (v.x + 1) / 2 * r.width), y: Math.round(r.top + (1 - v.y) / 2 * r.height) }; }, get puertaG() { return puertaG; }, get ventanasG() { return ventanasG; }, puertaDe: (id) => puertaDe(id), elegir: (id) => elegir(muebles.get(id) || null),
  usar: (pet, id) => { const o = mascotas.get(pet), m = estado.piezas.find((q) => q.id === id), paso = m && pasoDeUso(m); if (!o || !paso) return false; dejar(o); o.cuarto = m.cuarto; o.pos.copy(paso.pos); o.g.position.copy(o.pos); o.ruta = [paso]; o.espera = 0; return true; },
  mostrarVisita: (v, c) => mostrarVisita(v, c), salirVisita: () => salirVisita(), get visita() { return visita; },
  get seleccion() { return seleccion; }, get cuarto() { return cuarto; }, get zonaG() { return zonaG; }, abrirVista: (id) => { const o = ((estado.zonas?.objetos || {})[actual] || []).find((x) => x.id === id); if (o) abrirVista(o); return !!o; },
  menuCompa: (id) => abrirMenuCompa(id), abrirCloset: (pet, mueble) => abrirCloset(pet, mueble), get closetAbierto() { return closetAbierto; },
  get luces() { let n = 0; scene.traverse((o) => { if (o.isPointLight) n++; }); return n; },
  get lucesEncendidas() { let n = 0; scene.traverse((o) => { if (o.isPointLight && o.visible) n++; }); return n; },
};

function tamanio() {
  const r = lienzo.parentElement.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camara.aspect = r.width / Math.max(1, r.height);
  camara.fov = camara.aspect < 1.5 ? Math.min(46, 34 * 1.5 / camara.aspect) : 34;   // con la ventana angosta se abre el ángulo para que quepa la pared lateral
  window.cvCamaraAjustar?.();
  camara.updateProjectionMatrix();
  pedirCuadro();
}
new ResizeObserver(tamanio).observe(lienzo.parentElement);
document.addEventListener('visibilitychange', pedirCuadro);

// ---------- cuarto ----------
function liberar(o) {
  o.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); (Array.isArray(x.material) ? x.material : [x.material]).forEach((m) => { m.map?.dispose(); m.dispose(); }); } });
}
const estiloDe = (tipo, clave) => CAT.estilos[tipo][clave] || Object.values(CAT.estilos[tipo])[0];
function ponerCuarto() {
  const c = estado.cuartos[actual], pu = puertaDe(actual);
  const noche = nocheLuz();
  const llave = [actual, noche, c.papel, c.piso, ventanasNuevas(), arbustosFijos(), actual === 'jardin' ? pu.lado + (pu.x ?? pu.z) : ''].join('|');   // la cerca del jardín deja hueco donde cae la puerta
  if (cuarto && llave === llaveCuarto) return;
  llaveCuarto = llave;
  if (cuarto) { scene.remove(cuarto); liberar(cuarto); }
  cuarto = crearCuarto(noche, { papel: estiloDe('papel', c.papel), piso: estiloDe('piso', c.piso), tipo: actual, puerta: pu, frente: frente(), ventanaMovible: ventanasNuevas(), arbustosFijos: false });   // 3.16.1: los setos ya son piezas
  scene.add(cuarto);
  hemi.intensity = noche ? 0.55 : actual === 'juegos' ? 0.9 : 1.1;
  sol.intensity = noche ? 0.35 : 1.8;
  sol.color.set(noche ? 0x9aa8ff : 0xffe6c8);
  const s = frente() > 3.5 ? 10 : 7;
  Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s }); sol.shadow.camera.updateProjectionMatrix();
  encuadrar();
}
// cuánto llega el piso hacia el frente (el jardín es más hondo); la cámara se corre y se aleja para que quepa
const frente = (id = actual) => CUARTOS[id].frente || 3.5;
function encuadrar() {
  window.cvHondo = frente() - 3.5;
  if (window.cvCamaraAjustar) { window.cvCamaraAjustar(); camara.updateProjectionMatrix(); } else aplicarCamara();
}
function ir(id) {
  cerrarMenuPuerta();
  if (!CUARTOS[id] || id === actual) return;
  if (!estado.cuartos[id].abierto) { if (visita) avisar('🔒 Esa puerta tiene llave'); else ofrecerDesbloqueo(id); return; }
  const foto = deslizaCamara() ? tomarFoto() : null, dir = direccion(CUARTOS, actual, id);
  elegir(null); anterior = actual; actual = id;
  try { sessionStorage.setItem('casa-cuarto', id); } catch {}
  for (const [i, g] of muebles) { scene.remove(g); liberar(g); muebles.delete(i); }
  llaveCuarto = ''; pintarTodo(); ponerAdornos(); mostrarMascotas(); refrescarAsomo(); pedirCuadro();
  if (foto) deslizar(foto, dir);
}
// 4.15.0 (ajuste casa.camaraDeslizante): una foto del cuarto que dejas sale hacia donde queda el nuevo, y el nuevo entra desde ahí.
// Solo es una imagen que se suelta al terminar: no mantiene un segundo cuarto en memoria.
const deslizaCamara = () => ((propio || estado)?.ajustesCasa || {}).camaraDeslizante !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
function tomarFoto() {
  try { renderer.render(scene, camara); const img = new Image(); img.src = lienzo.toDataURL('image/jpeg', .85); img.id = 'foto-deslizante'; return img; } catch { return null; }
}
function deslizar(foto, dir) {
  if (!dir.dx && !dir.dy) return;
  document.getElementById('foto-deslizante')?.remove();
  const MS = 420, e = lienzo.parentElement;
  foto.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;transition:transform ' + MS + 'ms ease-in-out';
  e.append(foto); e.style.overflow = 'hidden';
  lienzo.style.transition = 'none'; lienzo.style.transform = `translate(${dir.dx * 100}%, ${dir.dy * 100}%)`;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    lienzo.style.transition = 'transform ' + MS + 'ms ease-in-out'; lienzo.style.transform = 'translate(0,0)';
    foto.style.transform = `translate(${-dir.dx * 100}%, ${-dir.dy * 100}%)`;
  }));
  setTimeout(() => { foto.remove(); e.style.overflow = ''; lienzo.style.transition = ''; lienzo.style.transform = ''; }, MS + 60);
}

// ---------- muebles ----------
const medidas = (m) => {
  const d = PIEZAS[m.tipo], e = m.esc || 1, r = m.rot || 0, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  return d.pared ? { hx: d.ancho * e / 2, hz: d.fondo * e / 2 } : { hx: (d.ancho * c + d.fondo * s) * e / 2, hz: (d.ancho * s + d.fondo * c) * e / 2 };
};
function colocar(g, m) {
  const d = PIEZAS[m.tipo], e = m.esc || 1;
  g.scale.setScalar(e);
  if (d.pared) colocarPared(g, d, e, m.lado === 'izq' ? 'izq' : 'fondo', m.lado === 'izq' ? m.z : m.x, m.y || d.alto);
  else { g.position.set(m.x, m.y || 0, m.z); g.rotation.y = m.rot || 0; }
}
// las cosas de pared van en la del fondo (se mueven con x) o en la lateral izquierda (con z, miran a +x)
function colocarPared(g, d, e, lado, a, y) {
  if (lado === 'izq') { g.position.set(-4.95 + d.fondo * e / 2, y, a); g.rotation.y = Math.PI / 2; }
  else { g.position.set(a, y, -3.45 + d.fondo * e / 2); g.rotation.y = 0; }
}
// ---------- la puerta (una por cuarto) ----------
const puertaDe = (id) => { const p = estado?.cuartos?.[id]?.puerta; return p && p.lado === 'izq' ? { lado: 'izq', z: Number(p.z) || 0 } : { lado: 'fondo', x: Number.isFinite(Number(p?.x)) && p ? Number(p.x) : 3.3 }; };
let puertaG = null;
// ---------- 4.20 (casa.vecinosVivos): el cuarto vecino se asoma por la puerta como foto viva ----------
// No hay un segundo cuarto en memoria: se arma un momento, se fotografía a una textura chiquita y se suelta.
// Se vuelve a tomar solo si cambió algo allá o, con compas despiertos, cada tanto (ritmo en catalogo.json → vecinos).
const casaCompleta = () => ((propio || estado)?.ajustesCasa || {}).casaCompleta === true;
const vecinosVivos = () => !visita && ajusteCasa('vecinosVivos');
const cruzanALaVista = () => vecinosVivos();
const fotos = new Map();          // id -> { rt, t, version, usada }
let anterior = null, asomado = null;
const fotoEscena = new THREE.Scene(), fotoCam = new THREE.PerspectiveCamera(60, .52, .1, 40);
const fotoHemi = new THREE.HemisphereLight(0xfff4e8, 0x6a5060, 1.2), fotoSol = new THREE.DirectionalLight(0xffe6c8, 1.4);
fotoSol.position.set(4, 9, 6); fotoEscena.add(fotoHemi, fotoSol);
fotoEscena.background = new THREE.Color(0xf6e9ef);
function armarVecino(id) {
  const c = estado.cuartos[id], noche = nocheLuz(), g = new THREE.Group();
  g.add(crearCuarto(noche, { papel: estiloDe('papel', c.papel), piso: estiloDe('piso', c.piso), tipo: id, puerta: puertaDe(id), frente: frente(id), ventanaMovible: ventanasNuevas(), arbustosFijos: false }));
  for (const m of estado.piezas.filter((q) => q.cuarto === id)) {
    const mg = crearMueble(m.tipo, { luz: false, baja: true }); colocar(mg, m);
    const color = (k) => (coloresCama() ? CAT.colores[m[k]]?.color : null); mg.userData.colorear?.(color('sabana'), color('almohada'));
    g.add(mg);
  }
  for (const o of (estado.zonas?.objetos || {})[id] || []) { if (!PIEZAS[o.tipo]) continue; const zg = crearMueble(o.tipo, { luz: false, baja: true }); colocar(zg, o); g.add(zg); }   // objetos de las zonas fijas (4.18)
  return g;
}
function fotografiar(id, r, version) {
  let f = fotos.get(id);
  if (!f || f.rt.width !== r.ancho) { f?.rt.dispose(); f = { rt: new THREE.WebGLRenderTarget(r.ancho, r.alto), t: 0, version: null, usada: 0 }; fotos.set(id, f); }
  const g = armarVecino(id); fotoEscena.add(g);
  const noche = nocheLuz(); fotoHemi.intensity = noche ? .6 : 1.2; fotoSol.intensity = noche ? .35 : 1.4; fotoEscena.background.set(noche ? 0x2a2f52 : 0xf6e9ef);
  const presentes = [...mascotas.values()].filter((o) => o.cuarto === id), vuelta = presentes.map((o) => [o, o.g.parent, o.g.visible]);
  for (const o of presentes) { fotoEscena.add(o.g); o.g.visible = true; }
  fotoCam.aspect = r.ancho / r.alto; fotoCam.position.set(0, 2.3, frente(id) + 1.2); fotoCam.lookAt(0, 1, -1.6); fotoCam.updateProjectionMatrix();
  try { renderer.setRenderTarget(f.rt); renderer.clear(); renderer.render(fotoEscena, fotoCam); }
  finally {
    renderer.setRenderTarget(null);
    for (const [o, padre, v] of vuelta) { (padre || scene).add(o.g); o.g.visible = v; }
    fotoEscena.remove(g); liberar(g);
  }
  f.t = performance.now(); f.version = version;
  return f;
}
function refrescarAsomo() {
  const h = puertaG?.userData; if (!h?.hueco || !estado) return;
  const id = vecinosVivos() ? asomo(CUARTOS, actual, { abierto: (k) => !!estado.cuartos[k]?.abierto, anterior }) : null;
  if (!id) {
    if (h.hueco.visible || h.hoja.rotation.y) { h.hueco.visible = false; h.hoja.rotation.y = 0; pedirCuadro(); }
    asomado = null; for (const f of fotos.values()) f.rt.dispose(); fotos.clear(); return;
  }
  const r = ritmo(CAT.vecinos, casaCompleta()), ahora = performance.now();
  if (!BAJA) {   // modo tostadora: puerta abierta pero sin foto
    const quienes = [...mascotas.entries()].filter(([, o]) => o.cuarto === id), vivo = quienes.some(([, o]) => !o.dormida);
    const version = versionCuarto(estado, id, quienes.map(([k]) => k), nocheLuz()) + '|z' + ((estado.zonas?.objetos || {})[id] || []).map((o) => o.id).join();
    let f = fotos.get(id);
    if (debeRefrescar(f, ahora, r, version, vivo)) { f = fotografiar(id, r, version); pedirCuadro(); }
    f.usada = ahora;
    if (h.hueco.material.map !== f.rt.texture) { h.hueco.material.map = f.rt.texture; h.hueco.material.color.set(0xffffff); h.hueco.material.needsUpdate = true; }
    for (const k of sobrantes(fotos, r.maxFotos, new Set([id]))) { fotos.get(k).rt.dispose(); fotos.delete(k); }
  }
  const abre = CAT.vecinos?.aperturaPuerta ?? -1.15;
  if (!h.hueco.visible || asomado !== id || h.hoja.rotation.y !== abre) { h.hueco.visible = true; h.hoja.rotation.y = abre; pedirCuadro(); }
  asomado = id;
}
setInterval(() => { if (!document.hidden) refrescarAsomo(); }, 500);
function colocarPuerta(g, lado, a) {
  if (lado === 'izq') { g.position.set(-5.0, 0, a); g.rotation.y = Math.PI / 2; }
  else { g.position.set(a, 0, -3.5); g.rotation.y = 0; }
}
function ponerPuerta() {
  if (!puertaG) { puertaG = crearPuerta(); scene.add(puertaG); }
  if (arrastre?.g === puertaG) return;
  const p = puertaDe(actual); colocarPuerta(puertaG, p.lado, p.lado === 'izq' ? p.z : p.x);
}
// ---------- la ventana (3.11): varios diseños, se cambia con un clic y se arrastra por la pared ----------
const arbustosFijos = () => ((propio || estado)?.ajustesCasa || {}).arbustosFijos !== false;
const ventanasNuevas = () => ((propio || estado)?.ajustesCasa || {}).ventanasNuevas !== false;
const apilarLibre = () => (estado?.ajustesCasa || {}).apilarLibre !== false;
// iluminación a mano (apagable): día o noche forzados y cada lámpara con su interruptor. De visita manda lo que mandó la anfitriona.
const lucesManuales = () => ((propio || estado)?.ajustesCasa || {}).lucesManuales !== false;
const modoLuz = () => (visita || lucesManuales() ? estado?.luz : null);
const nocheLuz = () => modoLuz() === 'noche' || (modoLuz() !== 'dia' && !!estado?.noche);   // solo la luz: los compas siguen el reloj
const apagada = (m) => (visita || lucesManuales() || !!PIEZAS[m?.tipo]?.prende) && m?.apagada === true;
const ventanasEditables = () => ((propio || estado)?.ajustesCasa || {}).ventanasEditables !== false;
const ventanaLista = (v = {}) => {
  const estilo = CAT.ventanas[v.estilo] ? v.estilo : 'clasica', lado = v.lado === 'fondo' ? 'fondo' : 'izq';
  const cortina = CAT.cortinas[v.cortina] ? v.cortina : estilo === 'clasica' ? 'rosa' : 'ninguna';
  return { estilo, lado, cortina, fondo: v.fondo, img: v.img, w: Number(v.w) || 1, a: Number.isFinite(Number(v.a)) && v.a !== null ? Number(v.a) : -0.6 };
};
// apagado casa.ventanasEditables: una sola, como antes (lo guardado de las demás no se pierde)
const ventanasDe = (id) => { const c = estado?.cuartos?.[id] || {}; return ventanasEditables() && Array.isArray(c.ventanas) ? c.ventanas.map(ventanaLista) : [ventanaLista({ ...c.ventana, fondo: c.ventanas?.[0]?.fondo, img: c.ventanas?.[0]?.img })]; };
const anchoBase = (v) => CAT.ventanas[v.estilo].ancho + (v.estilo !== 'clasica' && v.cortina !== 'ninguna' ? 0.7 : 0);   // igual que casa.js
const limVentana = (lado, v) => (lado === 'izq' ? 3.5 : 5) - anchoBase(v) * v.w / 2 - .1;
let ventanasG = [], llaveVentana = '';
function colocarVentana(g, lado, a) {
  if (lado === 'izq') { g.position.set(-4.98, 0, a); g.rotation.y = Math.PI / 2; }
  else { g.position.set(a, 0, -3.48); g.rotation.y = 0; }
}
function ponerVentanas() {
  if (ventanasG.includes(arrastre?.g)) return;
  const lista = ventanasNuevas() && !cuarto?.userData.sinVentana ? ventanasDe(actual) : [];
  const llave = [actual, nocheLuz(), fondosVentana(), ...lista.map((v) => v.estilo + v.cortina + v.fondo + v.img)].join('|');
  if (llave !== llaveVentana) {
    llaveVentana = llave;
    for (const g of ventanasG) { scene.remove(g); liberar(g); }
    ventanasG = lista.map((v, i) => { const g = ventanaConFondo(v); g.userData.i = i; scene.add(g); return g; });
  }
  lista.forEach((v, i) => { const lim = limVentana(v.lado, v); ventanasG[i].scale.x = v.w; colocarVentana(ventanasG[i], v.lado, Math.max(-lim, Math.min(lim, v.a))); });
}
const fondosVentana = () => ((propio || estado)?.ajustesCasa || {}).fondosVentana !== false;
// 4.6 (apagables): clóset, menú de cada compa, su ropa puesta y colores de la cama
const ajusteCasa = (k) => ((propio || estado)?.ajustesCasa || {})[k] !== false;
// 4.11: semillas de hoy (las de estación solo en su estación y con casa.estaciones prendido)
const semillasHoy = () => Object.entries(CAT.cultivos).filter(([, c]) => !c.estacion || (ajusteCasa('estaciones') && estado.estacion === c.estacion));
const nombreIngredientes = (ing) => Object.entries(ing).map(([k, n]) => `${n}${CAT.cultivos[k].emoji}`).join(' + ');
const closetOn = () => ajusteCasa('closet'), menuCompaOn = () => ajusteCasa('menuCompa'), coloresCama = () => ajusteCasa('coloresCama');
function ventanaConFondo(v) {
  const con = fondosVentana() && (v.fondo === 'imagen' ? !!v.img : v.fondo !== 'ninguno' && !!FONDOS[v.fondo]);
  const g = crearVentana(v.estilo, nocheLuz(), CAT.cortinas[v.cortina], anchoBase(v), con);
  if (!con) return g;
  const { vidrios, aspecto } = vidriosDe(g);
  let textura = null;
  const f = crearFondo(v, nocheLuz(), aspecto, () => { if (textura) { textura.needsUpdate = true; pedirCuadro(); } });
  textura = new THREE.CanvasTexture(f.canvas); textura.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: textura, toneMapped: false });
  for (const o of vidrios) { o.material.dispose(); o.material = m; }
  g.userData.fondo = f;
  return g;
}
// los paisajes se mueven a 5 cuadros por segundo, solo si la casita se ve; en modo tostadora se quedan quietos
if (!BAJA) setInterval(() => { if (!document.hidden) for (const g of ventanasG) if (g.userData.fondo?.animado) g.userData.fondo.pinta(performance.now() / 1000); }, 200);
async function cambiarVentana(cambios) { const r = await app.cuarto.ventana(actual, cambios); if (r.error) avisar(r.error); actualizar(r); return r; }
function abrirMenuVentana(i = 0) {
  const m = $('#menu-puerta'), lista = ventanasDe(actual), v = lista[i];
  if (!v) { cerrarMenuPuerta(); return; }
  const botones = Object.entries(CAT.ventanas).map(([id, d]) => {
    const b = document.createElement('button'); b.className = 'lugar'; b.dataset.ventana = id;
    b.innerHTML = '<span class="emo"></span><span class="n"></span><span class="gente"></span>';
    b.querySelector('.emo').textContent = d.emoji; b.querySelector('.n').textContent = d.nombre; b.querySelector('.gente').textContent = id === v.estilo ? '✔ puesta' : '';
    b.onclick = async () => { await cambiarVentana({ i, estilo: id }); cerrarMenuPuerta(); };
    return b;
  });
  const x = Object.assign(document.createElement('button'), { className: 'cerrar', textContent: '✕', title: 'Cerrar', onclick: cerrarMenuPuerta });
  const caja = Object.assign(document.createElement('div'), { className: 'caja' });
  caja.append(x, Object.assign(document.createElement('h2'), { textContent: '🪟 Cambiar ventana' }), Object.assign(document.createElement('div'), { className: 'lista' }));
  if (ventanasEditables()) {
    const accion = (nombre, texto, cambios, sigue = i, off = false) => {
      const b = Object.assign(document.createElement('button'), { textContent: texto, disabled: off, onclick: async () => { const r = await cambiarVentana(cambios); if (!r.error) abrirMenuVentana(sigue); } });
      b.dataset.accion = nombre; return b;
    };
    const cortinas = Object.assign(document.createElement('select'), { id: 'sel-cortina', ariaLabel: 'Cortinas', onchange: async () => { await cambiarVentana({ i, cortina: cortinas.value }); abrirMenuVentana(i); } });
    for (const [id, d] of Object.entries(CAT.cortinas)) cortinas.append(new Option(d.nombre, id, false, id === v.cortina));
    const filaV = Object.assign(document.createElement('div'), { className: 'fila' });
    filaV.append(accion('angosta', '➖ Angosta', { i, w: +(v.w - .1).toFixed(2) }, i, v.w <= .7), accion('ancha', '➕ Ancha', { i, w: +(v.w + .1).toFixed(2) }, i, v.w >= 1.4), cortinas,
      accion('agregar', '🪟 Otra igual', { agregar: v.estilo, w: v.w, cortina: v.cortina }, lista.length), accion('quitar', '🗑️ Quitar', { quitar: true, i }, -1),
      accion('deshacer', '↩️ Deshacer', { deshacer: true }, i, !estado.deshacerVentanas?.includes(actual)));
    caja.append(filaV);
  }
  if (fondosVentana()) caja.append(...menuFondo(i, v));
  caja.append(Object.assign(document.createElement('p'), { className: 'pista', textContent: 'Tip: arrastra la ventana para ponerla donde quieras, en la pared del fondo o en la de al lado.' }));
  caja.querySelector('.lista').append(...botones);
  m.replaceChildren(caja); m.classList.remove('oculto', 'lado');
  m.onpointerdown = (e) => { if (e.target === m) cerrarMenuPuerta(); };
}
function menuFondo(i, v) {
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const error = el('p', { id: 'fondo-error', className: 'pista', role: 'alert' });
  const poner = async (cambios) => { const r = await cambiarVentana({ i, ...cambios }); if (r.error) error.textContent = r.error; else abrirMenuVentana(i); };
  const sel = el('select', { id: 'sel-fondo', ariaLabel: 'Fondo de la ventana', onchange: () => { if (sel.value !== 'imagen') poner({ fondo: sel.value }); } });
  for (const [id, n] of Object.entries(FONDOS)) sel.append(new Option(n, id, false, id === (v.fondo || 'ninguno')));
  if (v.fondo === 'imagen') sel.append(new Option('🖼️ Mi imagen', 'imagen', false, true));
  const archivo = el('input', { id: 'archivo-fondo', type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onchange: async () => {
    const f = archivo.files[0]; archivo.value = ''; if (!f) return;
    try { await poner({ fondo: 'imagen', img: await prepararImagen(f) }); } catch (e) { error.textContent = e.message; }
  } });
  const dibujar = el('button', { textContent: '🎨 Dibujar', onclick: () => {
    const m = $('#menu-puerta'), caja = el('div', { className: 'caja' });
    caja.append(el('h2', { textContent: '🎨 Dibuja tu paisaje' }), ...crearLienzo(v.img, (img) => poner({ fondo: 'imagen', img }), () => abrirMenuVentana(i)), error);
    error.textContent = ''; m.replaceChildren(caja); m.onpointerdown = null;   // un clic fuera no debe borrar el dibujo
  } });
  dibujar.dataset.accion = 'dibujar';
  const subir = el('button', { textContent: '📷 Subir imagen', onclick: () => archivo.click() });
  const fila = el('div', { className: 'fila' }); fila.append(sel, dibujar, subir, archivo);
  return [fila, error];
}
const delCuarto = () => estado.piezas.filter((m) => m.cuarto === actual);
function ponerMuebles() {
  const vistos = new Set();
  // las luces reales son de las primeras lámparas prendidas: apagar una le cede la suya a otra
  const alumbran = new Set(delCuarto().filter((m) => LUCES.has(m.tipo) && !apagada(m)).slice(0, MAX_LUCES).map((m) => m.id));
  for (const m of delCuarto()) {
    vistos.add(m.id);
    let g = muebles.get(m.id), elegida = false;
    const luz = alumbran.has(m.id);
    const juega = !BAJA && ajusteCasa('jueguitos');
    if (g && (g.userData.luz !== luz || g.userData.juega !== juega) && arrastre?.g !== g) { elegida = seleccion === g; if (elegida) seleccion = null; scene.remove(g); liberar(g); g = null; }
    if (!g) {
      g = crearMueble(m.tipo, { luz, baja: BAJA }); g.userData.id = m.id; g.userData.tipo = m.tipo; g.userData.luz = luz; g.userData.juega = juega; if (juega) ponerJueguitos(g); scene.add(g); muebles.set(m.id, g);
    }
    g.userData.apagada = apagada(m);
    if (arrastre?.g !== g) colocar(g, m);
    if (m.tipo === 'parcela') plantarVisual(g, m);
    const color = (k) => (coloresCama() ? CAT.colores[m[k]]?.color : null);
    g.userData.colorear?.(color('sabana'), color('almohada'));
    if (elegida) elegir(g);
  }
  for (const [id, g] of muebles) if (!vistos.has(id)) { scene.remove(g); liberar(g); muebles.delete(id); if (seleccion === g) elegir(null); }
  encenderLamparas(); pintarBotonLuz(); marchar();
}
// 4.7: la tele y el monitor muestran un jueguito a 10 cuadros por segundo (no en modo tostadora ni con la casita escondida)
let turnoJuego = 0;
function ponerJueguitos(g) {
  g.traverse((o) => {
    if (!o.userData.consola) return;
    const canvas = Object.assign(document.createElement('canvas'), { width: ANCHO, height: ALTO });
    const mapa = new THREE.CanvasTexture(canvas); mapa.colorSpace = THREE.SRGBColorSpace; mapa.magFilter = THREE.NearestFilter;
    o.material.dispose(); o.material = new THREE.MeshBasicMaterial({ map: mapa, toneMapped: false });
    const juego = { x: canvas.getContext('2d'), mapa, i: turnoJuego++ };
    pintarJueguito(juego.x, juego.i, 0);
    (g.userData.lienzos ||= []).push(juego);
  });
}
setInterval(() => {
  if (document.hidden) return;
  let hay = false;
  for (const g of muebles.values()) for (const j of g.userData.lienzos || []) { pintarJueguito(j.x, j.i, performance.now() / 1000); j.mapa.needsUpdate = true; hay = true; }
  if (hay) pedirCuadro();
}, 100);
function pintarBotonLuz() {
  const b = $('#btn-luz'), p = seleccion && PIEZAS[seleccion.userData.tipo].prende;
  const si = !!seleccion && !visita && (p ? p !== 'aire' || ajusteCasa('climatizacion') : lucesManuales() && LUCES.has(seleccion.userData.tipo));
  b.classList.toggle('oculto', !si);
  if (si) b.textContent = seleccion.userData.apagada ? (p === 'fuego' ? '🔥 Encender' : p ? '🌀 Encender' : '💡 Encender') : (p ? '⏻ Apagar' : '🌑 Apagar');
}
// 3.12: las lámparas solo alumbran de noche, según el reloj de la app (el mismo de la piyama de los compas)
function encenderLamparas() {
  const noche = nocheLuz() || ((propio || estado)?.ajustesCasa || {}).lamparasSoloNoche === false;   // apagado el ajuste: prenden siempre como antes
  for (const g of muebles.values()) { const si = noche && !g.userData.apagada; g.userData.encendida = si; g.traverse((o) => {
    if (o.isPointLight) o.visible = si;
    if (o.userData.pantalla) o.material.emissiveIntensity = si ? .7 : .08;
  }); }
}

// ---------- huerto: la planta se ve según el tiempo que lleva ----------
const etapaDe = (c) => { if (!c) return 0; const p = (Date.now() - c.inicio) / Math.max(1, c.fin - c.inicio); return p >= 1 ? 2 : p >= 0.34 ? 1 : 0; };
function plantarVisual(g, m) {
  const llave = m.cultivo ? m.cultivo.tipo + etapaDe(m.cultivo) : 'vacia';
  if (g.userData.llavePlanta === llave) return false;
  g.userData.llavePlanta = llave; g.userData.plantar?.(m.cultivo?.tipo || null, etapaDe(m.cultivo)); return true;
}
setInterval(() => {
  if (!estado || document.hidden) return; let cambio = false;
  for (const [id, g] of muebles) if (g.userData.tipo === 'parcela') { const m = estado.piezas.find((x) => x.id === id); if (m && plantarVisual(g, m)) cambio = true; }
  if (cambio) pedirCuadro();
}, 10000);

// ---------- compas: duermen de noche; si andan en casa de día van de cuarto en cuarto ----------
// compa 2D: cartel de pie mirando a la cámara; no se ladea ni se aplasta, se voltea y cambia de cuadro
function animarSprite(o, t) {
  const hj = o.sprite.hoja;
  o.g.rotation.set(0, Math.atan2(camara.position.x - o.g.position.x, camara.position.z - o.g.position.z), 0);
  o.g.scale.set(o.base * o.dir, o.base, o.base);
  o.g.position.y = o.pos.y + (o.moviendo && !o.dormida && !hj?.caminar ? Math.abs(Math.sin(t / 110 + o.fase)) * 0.14 : 0);
  if (hj) { const q = { sp: o.sprite, state: o.dormida ? 'sleep' : o.moviendo ? 'walk' : 'idle', walkPhase: t * 0.006, t: t / 1000, world: { ajustes: estado } }; ponerCuadro(q, o); balancearBrazos(q, o); }
}
function quitarMascota(id) {
  const o = mascotas.get(id);
  dejar(o); scene.remove(o.g); if (o.sprite) liberar(o.g);
  else { o.g.traverse((x) => { if (x.name.startsWith('acc-')) liberar(x); }); for (const h of Object.values(o.herramientas || {})) liberar(h); }
  mascotas.delete(id); quitarZ(id);
}
let llaveModelos = '';
function registrarExternos() {   // la lista de modelos propios solo la manda la compu (ni el celular ni una visita)
  const llave = estado.modelos && JSON.stringify(estado.modelos);
  if (!llave || llave === llaveModelos) return;
  llaveModelos = llave;
  registrarModelosExternos(estado.modelos);
  for (const [id, o] of mascotas) if (o.kind.startsWith('ext_')) quitarMascota(id);
}
const LUGARES = {
  mostrador: [[0, 0, -.92]],   // detrás del mostrador, de cara a la cámara
  cama: [[-.75, .97, -.2], [.2, .97, .05], [1.1, .97, .3]],
  camagrande: [[-.8, .97, -.65], [-.8, .97, .65], [.85, .97, -.65], [.85, .97, .65]],   // separados: caben los gorditos
  sillon: [[-.6, .73, .1], [.6, .73, .1]],
  cojin: [[0, .42, 0]],
  tapete: [[-.9, .06, 0], [.9, .06, 0], [0, .06, .55]],
  nido: [[0, .35, 0]],
  puf: [[0, .75, 0]],
};
Object.assign(LUGARES, LUGARES_JARDIN_SPA);
const ORDEN_DORMIR = ['camagrande', 'cama', 'nido', 'sillon', 'cojin', 'puf', 'tapete'];
// un punto del mueble (en sus coordenadas) llevado al cuarto
const puntoDe = (m, [x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(m.esc || 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.rot || 0).add(new THREE.Vector3(m.x, m.y || 0, m.z));
// 4.5 (ajuste casa.usanMuebles): muebles que los compas usan de verdad: [globito, hacia dónde miran respecto al mueble]
const USOS = { sauna: ['♨️', 0], inodoro: ['🙈', 0], lavabo: ['🫧', Math.PI], garrafon: ['💧', Math.PI], mesaterraza: ['🍖', 0], mostrador: ['🛒', 0] };
const usanMuebles = () => ((propio || estado)?.ajustesCasa || {}).usanMuebles !== false;
function pasoDeUso(m) {   // null si no se usa o ya está ocupado
  if (!USOS[m.tipo]) return null;
  const tomados = new Set([...mascotas.values()].flatMap((o) => [o.uso, ...o.ruta.map((p) => p.uso)]).filter((u) => u?.id === m.id).map((u) => u.i));
  const i = LUGARES[m.tipo].findIndex((_, n) => !tomados.has(n));
  return i < 0 ? null : { pos: puntoDe(m, LUGARES[m.tipo][i]), uso: { id: m.id, tipo: m.tipo, i, mira: (m.rot || 0) + (LUGARES[m.tipo][i][3] ?? USOS[m.tipo][1]) } };
}
function empezarUso(o, uso) {
  o.uso = uso; if (!o.sprite) o.g.rotation.y = uso.mira;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill(); x.font = '34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(uso.emoji || USOS[uso.tipo][0], 32, 34);
  o.globo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  o.globo.scale.setScalar(0.42); o.globo.position.copy(o.pos).y += 1.4; scene.add(o.globo);
}
function soltarHerramienta(o) { o.herr?.removeFromParent(); o.herr = null; }
// 4.8: un compa despierto va a trabajar a la parcela (azada o trinche, ajuste casa.herramientas) o al horno
function trabajar(m, herramienta, emoji) {
  if (!m?.cuarto || estado.noche) return;
  const o = [...mascotas.values()].filter((x) => !x.dormida && !x.agarrada && x.uso?.tipo !== 'trabajo').sort((a, b) => (b.cuarto === m.cuarto) - (a.cuarto === m.cuarto))[0];
  const ruta = o && rutaA(o.cuarto, m.cuarto);
  if (!ruta) return;
  dejar(o);
  const pos = new THREE.Vector3(m.x, 0, Math.min(frente(m.cuarto) - .3, m.z + (PIEZAS[m.tipo].fondo || 1) / 2 + .3));
  o.ruta = [...ruta, { pos, uso: { id: m.id, tipo: 'trabajo', i: 0, mira: Math.PI, emoji } }]; o.espera = 0;
  const h = ajusteCasa('herramientas') && o.herramientas?.[herramienta];
  if (h) { o.modeloM.add(h); o.herr = h; }
}
// lo que cambió en el huerto (a mano o solos) manda a alguien a trabajar; se compara contra una copia (en el celular las piezas son las mismas)
let huertoVisto = new Map(), autoVisto = 0;
function revisarHuerto() {
  if (visita) return;
  const ahora = new Map(estado.piezas.filter((m) => m.tipo === 'parcela' && m.cuarto).map((m) => [m.id, { m, c: m.cultivo?.tipo, r: !!m.cultivo?.regada, x: m.x, z: m.z }]));
  for (const [id, n] of ahora) {
    const a = huertoVisto.get(id);
    if (!a) continue;
    if (a.c && !n.c) trabajar(n.m, 'trinche', '🥕');
    else if (n.c && (!a.c || n.r !== a.r)) trabajar(n.m, 'azada', '🌱');
    else if (n.c && (n.x !== a.x || n.z !== a.z)) trabajar(n.m, 'trinche', '🌱');
  }
  huertoVisto = ahora;
  const u = estado.eco.auto?.ultimo;
  if (u?.que === 'hornear' && u.t !== autoVisto && Date.now() - u.t < 90000) trabajar(estado.piezas.find((m) => m.id === u.pieza), null, '🍪');
  autoVisto = u?.t || 0;
}
function dejar(o) {
  soltarHerramienta(o);
  if (!o.uso) return;
  o.uso = null; o.pos.y = 0; o.g.position.y = 0;
  scene.remove(o.globo); o.globo.material.map.dispose(); o.globo.material.dispose(); o.globo = null;
}
function lugaresDe(id, tipos = null) {
  const lugares = [];
  const ps = estado.piezas.filter((m) => m.cuarto === id && LUGARES[m.tipo] && (!tipos || tipos.includes(m.tipo))).sort((a, b) => ORDEN_DORMIR.indexOf(a.tipo) - ORDEN_DORMIR.indexOf(b.tipo));
  for (const m of ps) for (const p of LUGARES[m.tipo]) lugares.push(puntoDe(m, p));
  return lugares;
}
const pisoLibre = (i) => new THREE.Vector3(-3.5 + (i % 6) * 1.4, 0, 1.6 + Math.floor(i / 6) * 1.2);
const FUNCIONES = { dormitorio: ['cama', 'camagrande', 'nido', 'closet', 'buro', 'cajonera', 'perchero'], sala: ['sillon', 'tele', 'mesacentro', 'librero'], cocina: ['refri', 'horno', 'mesa', 'estufa'], juegos: ['arcade', 'pantalla', 'consola', 'puf', 'escritorio'], jardin: ['parcela', 'estanque', 'columpio', 'banca', 'fuente', 'flores', 'mesaterraza', 'asador'], spa: ['tina', 'sauna', 'ducha', 'banquito'] };
function destinoEn(id) {   // devuelve un paso: { pos, uso? }
  const fs = estado.piezas.filter((m) => m.cuarto === id && ((FUNCIONES[id] || []).includes(m.tipo) || (usanMuebles() && USOS[m.tipo])) && !PIEZAS[m.tipo].pared);
  if (fs.length) {
    const m = fs[Math.floor(Math.random() * fs.length)], d = PIEZAS[m.tipo], uso = usanMuebles() && pasoDeUso(m);
    if (uso) return uso;
    const off = new THREE.Vector3((Math.random() - .5) * d.ancho * .6, 0, d.fondo / 2 + .55).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.rot || 0);
    return { pos: new THREE.Vector3(Math.max(-4.4, Math.min(4.4, m.x + off.x)), 0, Math.max(-2.8, Math.min(frente(id) - .4, m.z + off.z))) };
  }
  return { pos: new THREE.Vector3((Math.random() - .5) * 7, 0, -1.5 + Math.random() * frente(id)) };
}
const puertaPos = (id) => { const p = puertaDe(id); return p.lado === 'izq' ? new THREE.Vector3(-4.3, 0, p.z) : new THREE.Vector3(p.x, 0, -2.9); };
function rutaA(de, a) {   // todos los cuartos abiertos se conectan por la puerta: sale por la de aquí y entra por la de allá
  if (!estado.cuartos[a]?.abierto) return null;
  // 4.20 (casa.vecinosVivos): cruzan a la vista; entran por la puerta, cambian de cuarto detrás de la pared y salen por la de allá
  return rutaCruce(de, a, puertaDe, cruzanALaVista()).map((p) => ({ ...(p.cambia ? { cambia: p.cambia } : {}), pos: new THREE.Vector3(p.x, 0, p.z) }));
}
// 4.21.0 (ajuste casa.tiendaAtendida): quien tenga "vendedor/a" en su nombre atiende el mostrador del cuarto Tienda (cuarto/zona-tienda.js)
const irAlMostrador = (o, id) => tienda.irAlMostrador(o, id);
function elegirViaje(o, quien = [...mascotas].find(([, x]) => x === o)?.[0]) {
  if (quien && irAlMostrador(o, quien)) return;
  const abiertos = Object.keys(CUARTOS).filter((c) => estado.cuartos[c].abierto);
  const id = Math.random() < .3 ? o.cuarto : abiertos[Math.floor(Math.random() * abiertos.length)];
  const ruta = id === o.cuarto ? [] : rutaA(o.cuarto, id);
  if (!ruta) { o.espera = 3; return; }
  o.ruta = [...ruta, destinoEn(id)]; o.espera = 0;
}
const spaActivo = () => !visita && estado?.eco?.spa && Date.now() < estado.eco.spa.fin;
let spaVisto = 0;
function revisarSpa() {          // empieza un baño de burbujas: todos al spa, a la tina
  const s = estado?.eco?.spa;
  if (!s || visita || s.inicio === spaVisto) return;
  spaVisto = s.inicio;
  if (estado.noche) return;
  const sitios = lugaresDe(s.cuarto, ['tina', 'sauna']);
  let i = 0;
  for (const o of mascotas.values()) {
    if (o.dormida) continue;
    dejar(o);
    const destino = sitios.length ? sitios[i++ % sitios.length].clone() : destinoEn(s.cuarto).pos, ruta = o.cuarto === s.cuarto ? [] : rutaA(o.cuarto, s.cuarto);
    if (!ruta) continue;
    o.ruta = [...ruta, { pos: destino }]; o.espera = 0;
  }
}
// 4.7: al prender el asador, los despiertos se juntan a comer en la mesa de terraza (4 lugares por mesa)
function carneAsada(cuarto) {
  const mesas = estado.piezas.filter((m) => m.cuarto === cuarto && m.tipo === 'mesaterraza');
  if (!mesas.length || !usanMuebles() || estado.noche) return;
  let van = 0;
  for (const o of mascotas.values()) {
    if (o.dormida || o.agarrada) continue;
    dejar(o); o.ruta = [];
    const ruta = rutaA(o.cuarto, cuarto), paso = mesas.reduce((p, m) => p || pasoDeUso(m), null);
    if (!ruta || !paso) continue;
    o.ruta = [...ruta, paso]; o.espera = 0; van++;
  }
  if (van) avisar('🍖 ¡Carne asada! Todos a la mesa.');
}
function simular(dt) {
  if (!estado || estado.noche) return;
  const enSpa = spaActivo();
  for (const o of mascotas.values()) {
    if (o.dormida || o.agarrada) continue;
    if (o.pos.y && !enSpa && !o.uso) { o.pos.y = 0; o.g.position.y = 0; }
    if (enSpa && !o.ruta[0] && o.cuarto === estado.eco.spa.cuarto) { o.moviendo = false; continue; }
    if (o.espera > 0) { o.espera -= dt; o.moviendo = false; if (o.espera <= 0) { dejar(o); elegirViaje(o); } continue; }
    const paso = o.ruta[0];
    if (!paso) { o.espera = 3 + Math.random() * 8; o.moviendo = false; continue; }
    if (paso.cambia) { o.cuarto = paso.cambia; o.pos.copy(paso.pos); o.g.position.copy(o.pos); o.ruta.shift(); continue; }
    const falta = paso.pos.clone().sub(o.pos); falta.y = 0;
    const d = falta.length(), avance = 1.7 * dt;
    if (d <= avance) { o.pos.copy(paso.pos); o.ruta.shift(); paso.alLlegar?.(); if (!o.ruta.length) { o.espera = 3 + Math.random() * 8; o.moviendo = false; } if (paso.uso) { o.g.position.copy(o.pos); empezarUso(o, paso.uso); o.espera = (paso.uso.espera ?? (paso.uso.tipo === 'mostrador' ? 600 : paso.uso.tipo === 'mesaterraza' ? 25 : 8)) + Math.random() * 8; o.moviendo = false; continue; } }
    else {
      falta.multiplyScalar(avance / d); o.pos.add(falta); o.moviendo = true; o.giro = Math.atan2(falta.x, falta.z);
      if (o.sprite) o.dir = falta.dot(new THREE.Vector3().setFromMatrixColumn(camara.matrixWorld, 0)) < 0 ? -1 : 1;
    }
    o.g.position.x = o.pos.x; o.g.position.z = o.pos.z;
    if (o.giro !== undefined && !o.sprite) o.g.rotation.y += Math.atan2(Math.sin(o.giro - o.g.rotation.y), Math.cos(o.giro - o.g.rotation.y)) * Math.min(1, dt * 8);
  }
  mostrarMascotas();
}
let vistaGente = '';
function mostrarMascotas() {
  let cambio = false;
  for (const o of mascotas.values()) { const v = o.cuarto === actual && !o.oculta; if (o.g.visible !== v) { o.g.visible = v; cambio = true; } }
  if (cambio || visibles().length) pedirCuadro();
  const llave = [...mascotas.entries()].map(([i, o]) => i + o.cuarto).join();
  if (llave !== vistaGente) { vistaGente = llave; pintarPlano(); }
}
setInterval(() => { if (!document.hidden) simular(0.1); }, 100);   // con la ventana escondida nadie camina

let cargandoMascotas = 0;
async function ponerMascotas() {
  const turno = ++cargandoMascotas;
  registrarExternos();
  const enChamba = estado.eco.chamba?.pet;
  const quiero = estado.mascotas.filter((m) => (estado.aqui || m.fija) && m.id !== enChamba);   // fija: no sale al escritorio, aquí se queda
  const ids = new Set(quiero.map((m) => m.id));
  for (const id of mascotas.keys()) if (!ids.has(id)) quitarMascota(id);
  const dormir = estado.noche;
  // de noche todas a dormir: primero en el dormitorio, luego en los otros cuartos, luego en el piso
  const huecos = [];
  if (dormir) for (const id of ['dormitorio', ...Object.keys(CUARTOS).filter((c) => c !== 'dormitorio')]) if (estado.cuartos[id].abierto) for (const p of lugaresDe(id, ORDEN_DORMIR)) huecos.push({ cuarto: id, pos: p });
  let i = 0;
  for (const m of quiero) {
    let o = mascotas.get(m.id);
    const ropa = ajusteCasa('ropaEnCasa') ? ropaDe(m) : 'ninguno';
    if (!o || o.ropa !== ropa) {
      const modeloM = await modelo(m.kind);
      if (turno !== cargandoMascotas) return;
      const antes = mascotas.get(m.id);
      if (antes) quitarMascota(m.id);
      const caja = new THREE.Box3().setFromObject(modeloM), alto = caja.max.y - caja.min.y || 1, ancho = Math.max(caja.max.x - caja.min.x, caja.max.z - caja.min.z) || 1;
      vestir(modeloM, m.kind, ropa + '+azada+trinche');   // las herramientas se miden con el modelo quieto y se guardan aparte
      const herramientas = {};
      for (const k of ['azada', 'trinche']) { const h = modeloM.getObjectByName('acc-' + k); if (h) { herramientas[k] = h; h.removeFromParent(); } }
      const g = new THREE.Group(); g.add(modeloM); modeloM.position.y = -caja.min.y; g.userData.pet = m.id;
      g.traverse((x) => { if (x.isMesh) x.castShadow = true; });
      const sprite = modeloM.userData.sprite;
      o = { g, modeloM, model: modeloM, sprite, dir: 1, kind: m.kind, base: sprite ? 1.0 / alto : Math.min((m.kind === 'serpi' ? 0.75 : 1.0) / alto, (m.kind === 'serpi' ? 1.9 : 1.05) / ancho), fase: Math.random() * 6, cuarto: 'dormitorio', pos: new THREE.Vector3(), ruta: [], espera: 1 + Math.random() * 4, dormida: null };
      o.ropa = ropa; o.herramientas = herramientas;
      mascotas.set(m.id, o); scene.add(g);
      // al cambiarse de ropa se queda donde estaba
      if (antes) { Object.assign(o, { cuarto: antes.cuarto, dormida: antes.dormida }); o.pos.copy(antes.pos).y = 0; o.g.position.copy(o.pos); o.g.scale.setScalar(o.base); }
    }
    const cambioModo = o.dormida !== dormir; o.dormida = dormir;
    if (dormir) dejar(o);
    o.modeloM.userData.rig?.eyes?.forEach((e) => e.scale.set(1, dormir ? .15 : 1, 1));
    if (dormir) {
      const h = huecos[i] || { cuarto: 'dormitorio', pos: pisoLibre(i - huecos.length) }; i++;
      o.cuarto = h.cuarto; o.pos.copy(h.pos); o.ruta = [];
      o.g.position.copy(h.pos);
      o.g.rotation.set(0, Math.atan2(camara.position.x - h.pos.x, camara.position.z - h.pos.z) * (m.kind === 'serpi' ? 1 : .8), (i % 2 ? 1 : -1) * 0.18);
      o.g.scale.setScalar(o.base);
      const z = zetas.get(m.id);
      if (!z) zetas.set(m.id, crearZ(h.pos));
      else { z.userData.desde = h.pos.clone().add(new THREE.Vector3(0.2, 1.1, 0)); z.position.copy(z.userData.desde); }
    } else if (cambioModo) {
      quitarZ(m.id);
      o.pos.set(-3 + Math.random() * 4, 0, 1 + Math.random()); o.ruta = []; o.espera = 1 + Math.random() * 3;
      o.g.rotation.set(0, 0, 0); o.g.scale.setScalar(o.base); o.g.position.copy(o.pos);
    }
  }
  mostrarMascotas();
}
function quitarZ(id) { const z = zetas.get(id); if (z) { scene.remove(z); z.material.map.dispose(); z.material.dispose(); zetas.delete(id); } }
function crearZ(p) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#7C5CFF'; x.font = 'bold 48px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('z', 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  s.scale.setScalar(0.38);
  s.userData = { desde: p.clone().add(new THREE.Vector3(0.2, 1.1, 0)), vida: Math.random() * 2.6 };
  s.position.copy(s.userData.desde); scene.add(s); return s;
}

// ---------- paneles ----------
const pagable = (n) => estado.galletas >= n;
function boton(txt, fn, { primario = false, off = false, titulo = '' } = {}) {
  const b = document.createElement('button'); b.textContent = txt; if (primario) b.className = 'primario'; b.disabled = off; if (titulo) b.title = titulo;
  b.onclick = async () => { const r = await fn(); if (r?.error) avisar(r.error); if (r?.piezas) actualizar(r); };
  return b;
}
function fila(emo, nom, extra, ...botones) {
  const li = document.createElement('li');
  li.innerHTML = '<span class="emo"></span><span class="nom"></span><span class="precio"></span>';
  li.querySelector('.emo').textContent = emo; li.querySelector('.nom').textContent = nom; li.querySelector('.precio').textContent = extra || '';
  li.append(...botones); return li;
}
function pintarPlano() {
  const p = $('#plano'), gente = {};
  for (const o of mascotas.values()) gente[o.cuarto] = (gente[o.cuarto] || '') + (EMOJI[o.kind] || '🐾');
  const orden = Object.keys(CUARTOS).filter((id) => !estado.cuartos[id].oculto);   // oculto: el cel no muestra los cuartos que dependen de la PC
  p.replaceChildren(...orden.map((id) => {
    const c = CUARTOS[id], abierto = estado.cuartos[id].abierto;
    const b = document.createElement('button'); b.className = id === actual ? 'actual' : '';
    b.innerHTML = '<span class="emo"></span><span class="n"></span><span class="gente"></span>';
    b.querySelector('.emo').textContent = abierto ? c.emoji : '🔒'; b.querySelector('.n').textContent = c.nombre; b.querySelector('.gente').textContent = abierto ? (gente[id] || '') : visita ? '' : `🍪 ${c.precio}`;
    b.onclick = () => ir(id); return b;
  }));
  $('#cuartos').replaceChildren(...orden.map((id) => { const b = document.createElement('button'); b.className = id === actual ? 'actual' : ''; b.textContent = (estado.cuartos[id].abierto ? CUARTOS[id].emoji : '🔒') + ' ' + CUARTOS[id].nombre; b.onclick = () => ir(id); return b; }));
}
const busquedaOn = () => ((propio || estado)?.ajustesCasa || {}).busquedaTienda !== false;
const ICONO_CAT = { todo: '✨', descanso: '🛏️', sala: '🛋️', cocina: '🍳', juegos: '🎮', jardin: '🌿', spa: '🛁', deco: '🖼️', temporada: '🎄' };
function pintarTienda() {
  const nuevo = busquedaOn(), cats = ['todo', 'descanso', 'sala', 'cocina', 'juegos', 'jardin', 'spa', 'deco', 'temporada'], nombres = { todo: 'Todo', descanso: 'Descanso', sala: 'Sala', cocina: 'Cocina', juegos: 'Juegos', jardin: 'Jardín', spa: 'Spa', deco: 'Deco', temporada: 'Temporada' };
  const temp = Object.fromEntries((estado.temporadas || []).map((t) => [t.id, t]));
  $('#buscador').classList.toggle('oculto', !nuevo);
  if (!nuevo) { consulta = ''; soloPagable = false; orden = ''; }
  const visible = (c) => { const t = c.temporada && temp[c.temporada]; return !(t && !t.activa); };   // fuera de temporada solo se ve en su categoría
  const cuenta = (cat) => Object.values(PIEZAS).filter((c) => !c.fijo && (cat === 'todo' ? visible(c) : cat === 'temporada' ? !!c.temporada : c.cat === cat && visible(c))).length;
  $('#chips').replaceChildren(...cats.map((c) => { const b = document.createElement('button'); b.textContent = nuevo ? `${ICONO_CAT[c]} ${nombres[c]} ${cuenta(c)}` : (c === 'temporada' ? '🎄 ' : '') + nombres[c]; b.className = c === categoria ? 'activa' : ''; b.onclick = () => { categoria = c; pintarTienda(); }; return b; }));
  const ul = $('#tienda'); ul.replaceChildren();
  if (categoria === 'temporada') {
    const act = (estado.temporadas || []).filter((t) => t.activa), prox = (estado.temporadas || []).filter((t) => !t.activa).sort((a, b) => a.faltan - b.faltan)[0];
    ul.append(Object.assign(document.createElement('li'), { className: 'pista', textContent: act.length ? `Ahorita: ${act.map((t) => t.emoji + ' ' + t.nombre).join(' · ')}. Lo que compres se queda para siempre.` : `Ahorita no hay temporada. Sigue ${prox.emoji} ${prox.nombre} en ${prox.faltan} días.` }));
  }
  // 4.10: la ventana también se consigue aquí (gratis), por si quitaste todas
  if (ventanasNuevas() && ventanasEditables() && !cuarto?.userData.sinVentana && !(nuevo && consulta.trim()) && ['todo', 'deco'].includes(categoria)) {
    const hay = (estado.cuartos[actual]?.ventanas || []).length;
    const f = fila('🪟', `Ventana (${hay})`, '🍪 0 · gratis', boton('Poner', async () => { const r = await app.cuarto.ventana(actual, { agregar: 'clasica' }); if (r.error) avisar(r.error); else actualizar(r); })); f.classList.add('ventana-gratis'); ul.append(f);
  }
  let tipos = Object.keys(PIEZAS).filter((k) => !PIEZAS[k].fijo);   // lo fijo de las zonas no se vende
  if (nuevo && consulta.trim()) {
    indiceBusqueda ||= Busqueda.indexar(PIEZAS, CAT.temporadas);
    // buscando, se mira toda la tienda aunque sea de otra temporada (sale con su candadito)
    tipos = Busqueda.buscar(indiceBusqueda, consulta, categoria) || tipos;
  }
  if (nuevo && soloPagable) tipos = tipos.filter((t) => pagable(PIEZAS[t].precio));
  if (nuevo && orden) tipos = [...tipos].sort((a, b) => orden === 'nombre' ? PIEZAS[a].nombre.localeCompare(PIEZAS[b].nombre, 'es') : (PIEZAS[a].precio - PIEZAS[b].precio) * (orden === 'caro' ? -1 : 1));
  const buscando = nuevo && consulta.trim();
  let n = 0;
  for (const tipo of tipos) {
    const c = PIEZAS[tipo];
    if (c.fijo) continue;   // lo que ya viene puesto en la Tienda no se vende
    if (!buscando && categoria !== 'todo' && c.cat !== categoria) continue;
    const t = c.temporada && temp[c.temporada], fuera = t && !t.activa;
    if (fuera && categoria !== 'temporada' && !buscando) continue;
    const tiene = estado.piezas.filter((m) => m.tipo === tipo).length;
    const b = boton(fuera ? `🔒 en ${t.faltan} d` : 'Comprar', async () => { const r = await app.cuarto.comprar(tipo, actual); if (!r.error && r.nuevo) setTimeout(() => { const g = muebles.get(r.nuevo); if (g) elegir(g); }, 80); return r; }, { primario: !fuera, off: fuera || !pagable(c.precio), titulo: fuera ? `Se vende en ${t.nombre}` : pagable(c.precio) ? '' : `Te faltan ${c.precio - estado.galletas} galletas` });
    ul.append(fila(c.emoji, c.nombre + (tiene ? ` (${tiene})` : ''), `🍪 ${c.precio}` + (t && !fuera ? ` · ${t.emoji}` : ''), b)); n++;
  }
  if (!n && nuevo) {
    const li = Object.assign(document.createElement('li'), { className: 'pista', textContent: buscando ? `No encontré «${consulta.trim()}»${categoria !== 'todo' ? ` en ${nombres[categoria]}` : ''}. Prueba con otra palabra, como «luz», «dormir» o «agua».` : 'Nada por aquí con ese filtro.' });
    if (buscando && categoria !== 'todo') li.append(' ', boton('Buscar en todo', () => { categoria = 'todo'; pintarTienda(); }));
    ul.append(li);
  }
}
function iniciarBuscador() {
  const q = $('#q'); let reloj = 0;
  q.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(() => { consulta = q.value; if (estado) pintarTienda(); }, 120); });
  $('#f-pagable').addEventListener('change', (e) => { soloPagable = e.target.checked; if (estado) pintarTienda(); });
  $('#f-orden').addEventListener('change', (e) => { orden = e.target.value; if (estado) pintarTienda(); });
}
function pintarBaul() {
  const g = estado.piezas.filter((m) => !m.cuarto);
  $('#guardados').replaceChildren(...(g.length ? g.map((m) => { const d = PIEZAS[m.tipo];
    return fila(d.emoji, d.nombre, '', boton('Poner aquí', () => app.cuarto.poner(m.id, actual)), boton('💰', () => app.cuarto.vender(m.id), { titulo: `Vender por ${Math.floor(d.precio / 2)} galletas` })); })
    : [Object.assign(document.createElement('li'), { textContent: menuLateral().baulVacio })]));
  const t = menuLateral().irTienda, ir_ = $('#ir-tienda');
  if (t && !ir_) $('#p-baul').append(Object.assign(boton(t, () => ir('tienda')), { id: 'ir-tienda' }));
  else if (ir_) ir_.classList.toggle('oculto', !t);
}
function pintarEstilo() {
  const s = $('#p-estilo'), c = estado.cuartos[actual]; s.replaceChildren();
  if (ventanasNuevas() && ventanasEditables() && !cuarto?.userData.sinVentana) {
    const f = Object.assign(document.createElement('div'), { className: 'fila' });
    f.append(boton('🪟 Agregar ventana', () => app.cuarto.ventana(actual, { agregar: 'clasica' })), boton('↩️ Deshacer', () => app.cuarto.ventana(actual, { deshacer: true }), { off: !estado.deshacerVentanas?.includes(actual) }));
    s.append(Object.assign(document.createElement('h2'), { textContent: 'Ventanas' }), f, Object.assign(document.createElement('p'), { className: 'pista', textContent: 'Toca una ventana para cambiar diseño, ancho y cortinas, o quitarla.' }));
  }
  if (lucesManuales()) {
    const sel = Object.assign(document.createElement('select'), { id: 'sel-luz', ariaLabel: 'Iluminación de la casita', onchange: async () => actualizar(await app.cuarto.luz(sel.value)) });
    for (const [id, n] of [['auto', '🕒 Automático (según la hora)'], ['dia', '☀️ Día'], ['noche', '🌙 Noche']]) sel.append(new Option(n, id, false, id === (estado.luz || 'auto')));
    const f = Object.assign(document.createElement('div'), { className: 'fila' }); f.append(sel);
    s.append(Object.assign(document.createElement('h2'), { textContent: 'Iluminación' }), f, Object.assign(document.createElement('p'), { className: 'pista', textContent: 'Toca una lámpara o foco para apagarlo o encenderlo.' }));
  }
  s.append(Object.assign(document.createElement('p'), { className: 'pista', textContent: `Pared y piso de: ${CUARTOS[actual].nombre}. Lo que compras se puede usar en todos los cuartos.` }));
  for (const tipo of ['papel', 'piso']) {
    s.append(Object.assign(document.createElement('h2'), { textContent: tipo === 'papel' ? 'Papel tapiz' : 'Piso' }));
    const ul = document.createElement('ul');
    for (const [clave, e] of Object.entries(CAT.estilos[tipo])) {
      const tengo = !e.precio || estado.estilos.includes(tipo + ':' + clave), puesto = c[tipo] === clave;
      const punto = document.createElement('span'); punto.className = 'punto'; punto.style.background = e.color2 ? `linear-gradient(90deg, ${e.color} 50%, ${e.color2} 50%)` : e.color;
      const li = fila('', e.nombre, tengo ? '' : `🍪 ${e.precio}`, boton(puesto ? '✓ Puesto' : tengo ? 'Usar' : 'Comprar', () => app.cuarto.estilo(actual, tipo, clave), { off: puesto || (!tengo && !pagable(e.precio)), primario: !tengo }));
      li.querySelector('.emo').replaceWith(punto); ul.append(li);
    }
    s.append(ul);
  }
}
const dur = (min) => (min < 60 ? min + ' min' : min / 60 + ' h');
function abrirParcela(id) {
  const m = estado.piezas.find((x) => x.id === id); if (!m || visita) return;
  const reintentar = (fn, texto) => async () => { const r = await fn(); if (!r.error) setTimeout(() => avisar(texto(r)), 60); return r; };
  if (!m.cultivo) { avisar('🌱 Parcela vacía. ¿Qué siembras?', semillasHoy().map(([k, c]) => boton(`${c.emoji} ${c.nombre} · ${dur(c.minutos)} · ${c.costo} 🍪 → +${c.premio}`, reintentar(() => app.cuarto.sembrar(id, k), () => `${c.emoji} ¡Sembrada! Vuelve en ${dur(c.minutos)}`), { off: !pagable(c.costo) }))); return; }
  const c = CAT.cultivos[m.cultivo.tipo];
  if (Date.now() >= m.cultivo.fin) avisar(`${c.emoji} ¡${c.nombre} lista!`, [boton(`✂️ Cosechar · +${c.premio} 🍪`, reintentar(() => app.cuarto.cosechar(id), (r) => `¡Cosechaste! +${r.ganado} 🍪`), { primario: true })]);
  else avisar(`${c.emoji} ${c.nombre} creciendo… faltan ${mmss(m.cultivo.fin - Date.now())}`, [boton(m.cultivo.regada ? '💧 Ya regada' : '💧 Regar (adelanta un cuarto del tiempo)', reintentar(() => app.cuarto.regar(id), () => '💧 ¡Se puso feliz!'), { off: m.cultivo.regada })]);
}
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; };
function tarjeta(titulo, ...hijos) { const d = document.createElement('div'); d.className = 'tarjeta'; d.append(Object.assign(document.createElement('h3'), { textContent: titulo }), ...hijos); return d; }
const txt = (t, cls = '', id = '') => Object.assign(document.createElement('div'), { textContent: t, className: cls, id });
function pintarGalletas() {
  const s = $('#p-galletas'), e = estado.eco; s.replaceChildren();
  s.append(tarjeta(`🔥 Racha: ${e.racha || 0} ${e.racha === 1 ? 'día' : 'días'}`, txt('Entra cada día por tu regalo. Cada 7 días seguidos hay un extra grande.', 'pista')));
  const mis = tarjeta('📋 Misiones de hoy');
  if (!e.misiones.length) mis.append(txt('Las misiones aparecen con el primer saludo del día.', 'pista'));
  for (const m of e.misiones) { const b = document.createElement('div'); b.className = 'barra'; b.innerHTML = `<i style="width:${100 * m.n / m.meta}%"></i>`; mis.append(txt(`${m.hecha ? '✅' : '⬜'} ${m.texto} (${m.n}/${m.meta}) · +${m.premio} 🍪`, m.hecha ? 'hecha' : ''), b); }
  s.append(mis);
  const ch = tarjeta('💼 Compas de chamba');
  if (e.chamba) { const n = estado.mascotas.find((p) => p.id === e.chamba.pet); ch.append(txt(`${EMOJI[n?.kind] || '🐾'} ${n?.nombre || 'Tu compa'} anda chambeando… vuelve en`), txt(mmss(e.chamba.fin - Date.now()), 'gal', 'cuenta-chamba')); }
  else {
    const sel = document.createElement('select'); sel.id = 'sel-chamba';
    for (const m of estado.mascotas) sel.append(new Option(`${EMOJI[m.kind] || '🐾'} ${m.nombre}`, m.id));
    const f = document.createElement('div'); f.className = 'fila';
    f.append(...[[30, 6], [60, 14], [120, 32]].map(([min, g]) => boton(`${min < 60 ? min + ' min' : min / 60 + ' h'} · +${g} 🍪`, () => app.cuarto.chamba(sel.value, min), { off: !estado.mascotas.length })));
    ch.append(sel, f, txt(`Vuelven solitos con galletas, sin límite al día. Hoy han traído ${e.topes.chambaPagado || 0} 🍪.`, 'pista'));
  }
  s.append(ch);
  const parcelas = estado.piezas.filter((m) => m.tipo === 'parcela' && m.cuarto);
  const hu = tarjeta('🌱 Huerto del jardín');
  if (!parcelas.length) hu.append(txt('Abre el jardín y compra una parcela (categoría Jardín). Se cosecha solita con las horas, aunque cierres la app.', 'pista'));
  for (const m of parcelas) {
    const c = m.cultivo && CAT.cultivos[m.cultivo.tipo], f = document.createElement('div'); f.className = 'fila';
    if (!c) f.append(txt(`${CUARTOS[m.cuarto].emoji} Parcela vacía`), ...semillasHoy().map(([k, q]) => boton(`${q.emoji} ${q.costo} 🍪`, () => app.cuarto.sembrar(m.id, k), { off: !pagable(q.costo), titulo: `${q.nombre}: ${dur(q.minutos)} → +${q.premio} 🍪` })));
    else if (Date.now() >= m.cultivo.fin) f.append(txt(`${c.emoji} ${c.nombre} lista`), boton(`Cosechar +${c.premio} 🍪`, () => app.cuarto.cosechar(m.id), { primario: true }));
    else f.append(txt(`${c.emoji} ${c.nombre} · faltan ${mmss(m.cultivo.fin - Date.now())}`), boton(m.cultivo.regada ? '💧 regada' : '💧 Regar', () => app.cuarto.regar(m.id), { off: m.cultivo.regada }));
    hu.append(f);
  }
  if (parcelas.length) hu.append(txt('Cada cosecha paga lo que dice, sin límite al día.', 'pista'));
  if (ajusteCasa('estaciones') && estado.estacion) { const es = CAT.estaciones[estado.estacion]; hu.append(txt(`${es.emoji} Estamos en ${es.nombre.toLowerCase()}: se siembra ${Object.values(CAT.cultivos).filter((q) => q.estacion === estado.estacion).map((q) => q.emoji + ' ' + q.nombre.toLowerCase()).join(', ')}.`, 'pista')); }
  const guardado = Object.entries(estado.despensa || {}).filter(([k, n]) => n > 0 && CAT.cultivos[k]);
  if (ajusteCasa('recetas') && guardado.length) hu.append(txt('🧺 Despensa: ' + guardado.map(([k, n]) => `${n}${CAT.cultivos[k].emoji}`).join('  '), 'pista'));
  if (ajusteCasa('galletasAuto')) hu.append(txt(`🐾 Si algo lleva 10 min listo, tus compas lo cosechan, vuelven a sembrar y te dan la mitad. También hornean solos. Hoy: ${e.auto?.n || 0} 🍪.`, 'pista'));
  s.append(hu);
  const hayTina = estado.piezas.some((m) => m.cuarto && PIEZAS[m.tipo].funcion === 'spa');
  const sp = tarjeta('🛁 Spa');
  if (!hayTina) sp.append(txt('Compra una tina de burbujas o una saunita (categoría Spa) y pon una en el spa.', 'pista'));
  else sp.append(e.spa ? txt('🫧 Los compas están en pleno baño…') : boton('🫧 Baño de burbujas para todos', () => app.cuarto.banar(), { primario: true }), txt('El primero del día te da +4 🍪 y cuenta para las misiones.', 'pista'));
  s.append(sp);
  const tieneHorno = estado.piezas.some((m) => m.tipo === 'horno' && m.cuarto);
  const hr = tarjeta('🥧 Horno de la cocina');
  if (!tieneHorno) hr.append(txt('Compra un horno en la tienda (categoría Cocina) para hornear.', 'pista'));
  else if (e.horno && !(e.horno.auto && Date.now() < e.horno.fin)) {
    const r = CAT.recetas[e.horno.receta];
    if (Date.now() >= e.horno.fin) hr.append(txt(`${r.emoji} ¡${r.nombre} listo!`), boton(`Sacar · +${e.horno.premio} 🍪`, () => app.cuarto.cobrarHorno(), { primario: true }));
    else hr.append(txt(`${r.emoji} ${r.nombre} listo en`), txt(mmss(e.horno.fin - Date.now()), 'gal', 'cuenta-horno'));
  } else {
    const f = document.createElement('div'); f.className = 'fila';
    for (const [k, r] of Object.entries(CAT.recetas)) if (!r.ingredientes) f.append(boton(`${r.emoji} ${r.nombre} · ${r.minutos} min · cuesta ${r.costo} → +${r.premio}`, () => app.cuarto.hornear(k), { off: !pagable(r.costo) }));
    // 4.11: platillos con ingredientes del huerto (se comparten entre los compas al sacarlos)
    const platos = ajusteCasa('recetas') ? Object.entries(CAT.recetas).filter(([, r]) => r.ingredientes) : [];
    const g2 = document.createElement('div'); g2.className = 'fila';
    for (const [k, r] of platos) g2.append(boton(`${r.emoji} ${r.nombre} · ${nombreIngredientes(r.ingredientes)} · ${r.minutos} min → +${r.premio}`, () => app.cuarto.cocinar(k), { off: !Object.entries(r.ingredientes).every(([i, n]) => (estado.despensa?.[i] || 0) >= n) }));
    if (e.horno?.auto) hr.append(txt('🧑‍🍳 Tus compas están horneando; si pones algo, te ceden el horno.', 'pista'));
    hr.append(f, txt('Hornea las veces que quieras: sin límite al día.', 'pista'));
    if (platos.length) hr.append(txt('🍳 Platillos del huerto (usan lo que cosechas; los compas lo comparten):', 'pista'), g2);
  }
  s.append(hr);
  // 4.11: amistades entre compas y logros
  if (ajusteCasa('logros') || (estado.amistades || []).length) {
    const am = tarjeta('💞 Amistades'), pj = (estado.amistades || []).slice(0, 8);
    if (!pj.length) am.append(txt('Aún no se conocen lo suficiente: déjalos convivir en la pantalla 🐾', 'pista'));
    for (const q of pj) am.append(txt(`${q.emoji} ${q.nombreA} y ${q.nombreB} · ${q.nombre} (${Math.round(q.valor * 100)}%)`));
    am.append(txt('Los mejores amigos (40 %) se buscan para jugar, comer y dormir juntos.', 'pista'));
    s.append(am);
  }
  if (ajusteCasa('logros')) {
    const lg = estado.logros || [], hechos = lg.filter((g) => g.hecho).length, tl = tarjeta(`🏆 Logros (${hechos}/${lg.length})`);
    for (const g of lg) tl.append(txt(`${g.hecho ? '✅' : '▫️'} ${g.emoji} ${g.nombre} · ${g.texto}${g.hecho ? '' : ` (${g.n}/${g.meta})`} · +${g.premio} 🍪`));
    s.append(tl);
  }
  const hoy = tarjeta(`📊 De dónde vinieron hoy (${e.hoy.total} 🍪)`);
  const fuentes = Object.entries(e.hoy.fuentes).sort((a, b) => b[1] - a[1]);
  if (!fuentes.length) hoy.append(txt('Todavía nada hoy.', 'pista'));
  for (const [k, n] of fuentes) hoy.append(txt(`${k}: +${n}`));
  s.append(hoy);
}
setInterval(() => {
  if (!estado || visita || document.hidden) return;
  const c = $('#cuenta-chamba'); if (c && estado.eco.chamba) c.textContent = mmss(estado.eco.chamba.fin - Date.now());
  const h = $('#cuenta-horno'); if (h && estado.eco.horno) { h.textContent = mmss(estado.eco.horno.fin - Date.now()); if (Date.now() >= estado.eco.horno.fin) pintarGalletas(); }
}, 1000);
function pintarPestanas() {
  const m = menuLateral(); if (!m.pestanas.includes(pestana)) pestana = m.actual;
  document.querySelector('aside h1').textContent = m.titulo;
  for (const b of document.querySelectorAll('#pestanas button')) { b.classList.toggle('oculto', !m.pestanas.includes(b.dataset.p)); b.classList.toggle('activa', b.dataset.p === pestana); b.onclick = () => { pestana = b.dataset.p; if (pestana !== 'tienda') listaForzada = false; pintarPestanas(); }; }
  for (const p of ['tienda', 'baul', 'estilo', 'galletas']) $('#p-' + p).classList.toggle('oculto', !!visita || p !== pestana);
  $('#pestanas').classList.toggle('oculto', !!visita);
}
let letreroTemporal = false, avisoT = null;
function pintarLetrero() {
  const l = $('#letrero');
  $('#ayuda').classList.toggle('oculto', !!visita);
  if (letreroTemporal) return;
  if (visita) { l.classList.add('oculto'); return; }
  if (estado.aqui || (estado.mascotas.length && estado.mascotas.every((m) => m.fija))) { l.classList.add('oculto'); return; }
  l.classList.remove('oculto');
  l.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'De día andan en tu escritorio. En la noche o cuando las escondes, viven aquí en la casa 🏠' }),
    Object.assign(document.createElement('button'), { textContent: '🏠 Invitarlas a casa', onclick: () => app.accion('esconder', true) }));
}
function avisar(t, botones = []) {
  const l = $('#letrero'); l.classList.remove('oculto'); l.replaceChildren(Object.assign(document.createElement('span'), { textContent: t }), ...botones);
  letreroTemporal = true; clearTimeout(avisoT); avisoT = setTimeout(() => { letreroTemporal = false; pintarLetrero(); }, botones.length ? 8000 : 3200);
}
function ofrecerDesbloqueo(id) {
  const c = CUARTOS[id];
  avisar(`${c.emoji} ${c.nombre} está cerrada. Abrirla cuesta 🍪 ${c.precio}.`, [boton(`Desbloquear (${c.precio} 🍪)`, async () => { const r = await app.cuarto.desbloquear(id); if (!r.error) { letreroTemporal = false; actualizar(r); ir(id); } return r; }, { primario: true, off: !pagable(c.precio) })]);
}

// ---------- menú de la puerta: "Desplazarte a…" ----------
function cerrarMenuPuerta() { $('#menu-puerta').classList.add('oculto'); closetAbierto = null; pedirCuadro(); }

// ---------- 4.6: menú de cada compa y clóset (comparten la capa del menú de la puerta) ----------
const crear = (tag, props, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
function abrirCaja(clase, ...hijos) {
  const m = $('#menu-puerta');
  const x = crear('button', { className: 'cerrar', textContent: '✕', title: 'Cerrar', onclick: cerrarMenuPuerta });
  m.replaceChildren(crear('div', { className: 'caja' }, x, ...hijos));
  m.classList.remove('oculto'); m.classList.toggle('lado', clase === 'lado');
  m.onpointerdown = (e) => { if (e.target === m) cerrarMenuPuerta(); };
  pedirCuadro();
}
async function pedirCompa(promesa) { const r = await promesa; if (r.error) avisar(r.error); actualizar(r); return r; }
// 4.16.0 (ajuste casa.salidaPorPuerta): el compa camina a la puerta y es él quien sale (activo) o se queda (casa); nada de botón mágico
function salirPorPuerta(id, activo) {
  const o = mascotas.get(id); cerrarMenuPuerta();
  const hecho = () => pedirCompa(app.cuarto.compa(id, { activo }));
  if (!o || o.dormida) return hecho();
  dejar(o); o.espera = 0;
  o.ruta = [{ pos: puertaPos(o.cuarto), alLlegar: () => { if (activo) o.g.visible = false; hecho(); } }];
  avisar(activo ? `🚪 ${estado.mascotas.find((x) => x.id === id)?.nombre || 'Tu compa'} sale al escritorio…` : '🏠 Se queda en casa');
}
function abrirMenuCompa(id, dicho = '') {
  const c = estado.mascotas.find((x) => x.id === id); if (!c || visita) return;
  const nombre = crear('input', { id: 'compa-nombre', value: c.nombre, maxLength: 20, ariaLabel: 'Nombre' });
  const accion = (clave, texto, fn) => { const b = crear('button', { textContent: texto, onclick: fn }); b.dataset.accion = clave; return b; };
  const con = (promesa, texto) => async () => { const r = await pedirCompa(promesa()); if (!r.error) abrirMenuCompa(id, r.textos?.[0] || texto); };
  const guardarNombre = con(() => app.cuarto.compa(id, { nombre: nombre.value }), '✨ ¡Guardado!');
  nombre.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') guardarNombre(); };
  abrirCaja('',
    crear('h2', { textContent: `${EMOJI[c.kind] || '🐾'} ${c.nombre} · ⭐ Nivel ${nivelDe(c.xp || 0)}` }),
    crear('div', { className: 'fila' }, nombre, accion('nombre', 'Cambiar nombre', guardarNombre)),
    crear('div', { className: 'fila' },
      accion('galleta', '🍪 Darle una galleta', con(() => app.cuarto.galleta(id), '🍪 ¡ñam!')),
      accion('mimar', '💗 Acariciar', con(() => app.cuarto.mimar(id), '💗 ¡qué rico!')),
      accion('vestir', '👕 Vestir', () => abrirCloset(id)),
      accion('caracter', '✏️ Cómo es', () => abrirCaracter(id)),
      ...(((propio || estado)?.ajustesCasa || {}).salidaPorPuerta !== false && ((propio || estado)?.ajustesCasa || {}).salaCompas === false ? [accion('puerta', c.fija ? '🚪 Salir al escritorio' : '🏠 Quedarme en casa', () => salirPorPuerta(id, !!c.fija))] : []),
      ...(estado.sinPanel || estado.mundo === 'unico' ? [] : [accion('panel', '⚙️ Más opciones', () => { cerrarMenuPuerta(); app.accion('panel'); })])),
    crear('p', { className: 'pista', id: 'compa-dicho', textContent: dicho, role: 'status' }));
}
function abrirCloset(pet = null, mueble = closetAbierto) {
  if (visita || !estado.mascotas.length) return;
  const c = estado.mascotas.find((x) => x.id === pet) || estado.mascotas[0];
  closetAbierto = mueble;
  const elegido = (b, si) => { b.classList.toggle('elegido', si); b.ariaPressed = String(si); return b; };
  const quienes = crear('div', { className: 'fila' }, ...estado.mascotas.map((x) => { const b = crear('button', { textContent: `${EMOJI[x.kind] || '🐾'} ${x.nombre}`, onclick: () => abrirCloset(x.id) }); b.dataset.compa = x.id; return elegido(b, x.id === c.id); }));
  const poner = async (cambios) => { const r = await pedirCompa(app.cuarto.compa(c.id, cambios)); if (!r.error) abrirCloset(c.id); };
  const puesta = (k) => !(c.quitar || []).includes(k);
  const hijos = [crear('h2', { textContent: '👕 Clóset' }), quienes];
  if (globalThis.SPECIES?.[c.kind]?.sprite) hijos.push(crear('p', { className: 'pista', textContent: `${c.nombre} es un dibujo: ya trae su ropa puesta.` }));
  else {
    // un hueco por parte del cuerpo: se combinan. Cada foto es esa prenda sola.
    for (const [hueco, titulo] of [['accesorio', 'Cabeza y cara'], ['cuerpo', 'Cuerpo'], ['pies', 'Pies']]) {
      const prendas = HUECOS[hueco].map((k) => {
        const img = crear('img', { alt: '' }); miniatura(c.kind, k, 128).then((u) => { img.src = u; }).catch(() => {});
        const b = crear('button', { className: 'lugar', onclick: () => poner({ [hueco]: k }) }, img, crear('span', { textContent: nombreRopa(k) })); b.dataset.ropa = k; b.dataset.hueco = hueco;
        return elegido(b, k === 'ninguno' ? (c[hueco] || 'ninguno') === k || !puesta(c[hueco]) : c[hueco] === k && puesta(k));
      });
      hijos.push(crear('h2', { textContent: titulo }), crear('div', { className: 'lista ropero' }, ...prendas));
    }
    const nivel = nivelDe(c.xp || 0);
    const premios = [[0, 'ninguno'], ...Object.entries(PREMIOS)].map(([n, k]) => {
      const b = crear('button', { textContent: nivel >= n ? nombreRopa(k) : `🔒 ${nombreRopa(k)} (nivel ${n})`, disabled: nivel < n, onclick: () => poner({ premio: k }) }); b.dataset.premio = k;
      return elegido(b, (c.premio || 'ninguno') === k && puesta(k));
    });
    hijos.push(crear('h2', { textContent: 'Premios' }), crear('div', { className: 'fila' }, ...premios));
    if (!ajusteCasa('ropaEnCasa')) hijos.push(crear('p', { className: 'pista', textContent: 'La ropa en la casita está apagada en Ajustes: se verá en el escritorio.' }));
  }
  const arriba = $('#menu-puerta .caja')?.scrollTop || 0;
  abrirCaja('lado', ...hijos);
  $('#menu-puerta .caja').scrollTop = arriba;
}
// ---------- 4.29: el pizarrón de la sala (todos los compas de un vistazo) y "cómo es" cada uno (antes solo en la ventana vieja) ----------
async function abrirPizarron() {
  if (visita) return;
  const r = await app.zona('compas', 'lista'), compas = r?.compas || [];
  const tarjetas = compas.map((c) => {
    const img = crear('img', { alt: '' }); miniatura(c.kind, c.accesorio || 'ninguno', 96).then((u) => { img.src = u; }).catch(() => {});
    const donde = c.activo ? '🖥️ En el escritorio' : '🏠 En la casita';
    const b = crear('button', { className: 'lugar', onclick: () => abrirMenuCompa(c.id) }, img, crear('span', { textContent: `${c.nombre} · ⭐ ${nivelDe(c.xp || 0)}` }), crear('span', { className: 'gente', textContent: donde }));
    b.dataset.compa = c.id; return b;
  });
  abrirCaja('', crear('h2', { textContent: '🐾 Mis compañeros' }), crear('p', { className: 'pista', textContent: 'Toca a uno para hablarle, vestirlo o cambiarle cómo es. Para que salgan o entren, usa la puerta de la sala.' }),
    crear('div', { className: 'lista ropero' }, ...(tarjetas.length ? tarjetas : [crear('p', { className: 'pista', textContent: 'Aún no hay compañeros. Adopta uno 🥚' })])));
}
const TAMANOS = [['chico', 'Chico'], ['mediano', 'Mediano'], ['grande', 'Grande']], PERSONALIDADES = [['normal', '😊 Normal'], ['tranquilo', '😌 Tranquilo'], ['jugueton', '🤸 Juguetón'], ['dormilon', '😴 Dormilón']], DONDE = [['todo', 'Todo el escritorio'], ['izquierda', 'A la izquierda'], ['centro', 'En medio'], ['derecha', 'A la derecha']];
async function abrirCaracter(id, despedirse = false) {
  const c = ((await app.zona('compas', 'lista'))?.compas || []).find((x) => x.id === id); if (!c) return;
  const cambiar = async (cambios) => { const r = await pedirCompa(app.cuarto.compa(id, cambios)); if (!r.error) abrirCaracter(id); };
  const fila = (clave, lista) => crear('div', { className: 'fila' }, ...lista.map(([v, t]) => { const b = crear('button', { textContent: t, className: c[clave] === v ? 'elegido' : '', onclick: () => cambiar({ [clave]: v }) }); b.dataset[clave] = v; b.ariaPressed = String(c[clave] === v); return b; }));
  const vol = crear('input', { type: 'range', min: 0, max: 100, value: c.volumen, ariaLabel: 'Volumen de sus soniditos', onchange: () => cambiar({ volumen: Number(vol.value) }) });
  const adios = despedirse
    ? crear('div', { className: 'fila' }, crear('span', { textContent: `¿Seguro que quieres despedirte de ${c.nombre}?` }), accionBtn('Sí, despedirme', async () => { cerrarMenuPuerta(); await app.zona('compas', 'despedir', id); avisar(`👋 ${c.nombre} se fue. Puedes adoptar otro cuando quieras.`); }, 'despedir-si'), accionBtn('No', () => abrirCaracter(id), 'despedir-no'))
    : accionBtn(`👋 Despedirme de ${c.nombre}`, () => abrirCaracter(id, true), 'despedir');
  abrirCaja('lado', crear('h2', { textContent: `✏️ Cómo es ${c.nombre}` }),
    crear('h2', { textContent: 'Tamaño' }), fila('tam', TAMANOS), crear('h2', { textContent: 'Personalidad' }), fila('personalidad', PERSONALIDADES),
    crear('h2', { textContent: '¿Dónde vive en el escritorio?' }), fila('zona', DONDE), crear('h2', { textContent: 'Volumen de sus soniditos' }), vol, crear('div', { className: 'fila' }, adios));
}
function accionBtn(texto, fn, clave) { const b = crear('button', { textContent: texto, onclick: fn }); b.dataset.accion = clave; return b; }
function abrirMenuPuerta() {
  const m = $('#menu-puerta'), gente = {};
  for (const o of mascotas.values()) gente[o.cuarto] = (gente[o.cuarto] || '') + (EMOJI[o.kind] || '🐾');
  const lugares = Object.keys(CUARTOS).filter((id) => id !== actual && !estado.cuartos[id].oculto).map((id) => {
    const c = CUARTOS[id], abierto = estado.cuartos[id].abierto, b = document.createElement('button');
    b.className = 'lugar'; b.dataset.cuarto = id;
    b.innerHTML = '<span class="emo"></span><span class="n"></span><span class="gente"></span>';
    b.querySelector('.emo').textContent = abierto ? c.emoji : '🔒'; b.querySelector('.n').textContent = c.nombre;
    b.querySelector('.gente').textContent = abierto ? (gente[id] || '') : visita ? 'cerrada' : `🍪 ${c.precio}`;
    b.onclick = () => ir(id); return b;
  });
  const x = Object.assign(document.createElement('button'), { className: 'cerrar', textContent: '✕', title: 'Cerrar', onclick: cerrarMenuPuerta });
  const caja = Object.assign(document.createElement('div'), { className: 'caja' });
  caja.append(x, Object.assign(document.createElement('h2'), { textContent: '🚪 Desplazarte a…' }), Object.assign(document.createElement('div'), { className: 'lista' }), Object.assign(document.createElement('p'), { className: 'pista', textContent: visita ? 'Aquí solo se mira.' : 'Tip: arrastra la puerta para ponerla donde quieras, en la pared del fondo o en la de al lado.' }));
  caja.querySelector('.lista').append(...lugares);
  m.replaceChildren(caja); m.classList.remove('oculto', 'lado');
  m.onpointerdown = (e) => { if (e.target === m) cerrarMenuPuerta(); };
}

// ---------- elegir y arrastrar ----------
const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2();
const pisoPlano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), paredPlano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 3.4), izqPlano = new THREE.Plane(new THREE.Vector3(1, 0, 0), 4.9);
const techoPlano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -3.5);
// ¿en cuál pared está apuntando el ratón? la que el rayo toca primero (la del fondo o la lateral izquierda)
function puntoPared() {
  const f = new THREE.Vector3(), l = new THREE.Vector3(), okF = rayo.ray.intersectPlane(paredPlano, f) && Math.abs(f.x) < 5.4 && f.y > -.4 && f.y < 4.8;
  const okL = rayo.ray.intersectPlane(izqPlano, l) && Math.abs(l.z) < 3.9 && l.y > -.4 && l.y < 4.8;
  const df = okF ? rayo.ray.origin.distanceTo(f) : Infinity, dl = okL ? rayo.ray.origin.distanceTo(l) : Infinity;
  if (df === Infinity && dl === Infinity) return null;
  return dl < df ? { lado: 'izq', a: l.z, y: l.y } : { lado: 'fondo', a: f.x, y: f.y };
}
function aRayo(e) {
  const r = lienzo.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
}
function objetoEn(e) {
  aRayo(e);
  const compas = !visita && (menuCompaOn() || closetOn()) ? visibles().map((o) => o.g) : [];
  const hits = rayo.intersectObjects([...compas, ...muebles.values(), ...(puertaG ? [puertaG] : []), ...ventanasG, ...(cuarto ? [cuarto] : [])], true);
  for (const h of hits) {
    let p = h.object; while (p && !p.userData.pet) p = p.parent;
    if (p) return { compa: p.userData.pet };
    if (h.object.userData.puerta) return { puerta: true };
    if (h.object.userData.ventana) { let g = h.object; while (g.userData.i === undefined && g.parent) g = g.parent; return { ventana: g }; }
    let o = h.object; while (o && !o.userData.id) o = o.parent;
    if (o) return { mueble: o };
  }
  return null;
}
const datos = (g) => estado.piezas.find((m) => m.id === g.userData.id);
// el clóset que está bajo el puntero (para soltar ahí a un compa)
function closetBajo(e) {
  if (!closetOn()) return null;
  aRayo(e);
  let o = rayo.intersectObjects([...muebles.values()].filter((g) => g.userData.tipo === 'closet'), true)[0]?.object;
  while (o && !o.userData.id) o = o.parent;
  return o?.userData.id || null;
}
function soltarCompa(id, e) {
  const o = mascotas.get(id); if (!o) return;
  o.agarrada = false; o.pos.y = 0; o.g.position.copy(o.pos); o.ruta = []; o.espera = 4;
  const z = zetas.get(id); if (z) { z.userData.desde = o.pos.clone().add(new THREE.Vector3(0.2, 1.1, 0)); z.position.copy(z.userData.desde); }
  const closet = e && closetBajo(e);
  if (closet) abrirCloset(id, closet);
  pedirCuadro();
}
function pintarColoresCama(g) {
  const si = !!g && !visita && coloresCama() && !!PIEZAS[g.userData.tipo].cama;
  for (const [k, nombre] of [['sabana', 'Sábanas'], ['almohada', 'Almohadas']]) {
    const s = $('#sel-' + k); s.classList.toggle('oculto', !si);
    if (!si) continue;
    if (s.options.length < 2) { s.replaceChildren(new Option(`${nombre}: como venían`, ''), ...Object.entries(CAT.colores).map(([id, c]) => new Option(`${nombre}: ${c.nombre.toLowerCase()}`, id))); s.onchange = () => cambiar({ [k]: s.value }); }
    s.value = datos(g)?.[k] || '';
  }
}
function elegir(g) {
  if (seleccion) seleccion.traverse((x) => { if (x.isMesh && x.material.emissive && x.userData.brillo != null) { x.material.emissive.setHex(x.userData.brillo); delete x.userData.brillo; } });
  seleccion = g;
  if (g) g.traverse((x) => { if (x.isMesh && x.material.emissive && x.userData.brillo == null) { x.userData.brillo = x.material.emissive.getHex(); x.material.emissive.setHex(0x553344); } });
  $('#herramientas').classList.toggle('oculto', !g);
  if (g) {
    const c = PIEZAS[g.userData.tipo];
    $('#sel-nombre').textContent = c.emoji + ' ' + c.nombre;
    for (const b of ['#btn-girar', '#btn-izq']) $(b).classList.toggle('oculto', !!c.pared);
    for (const b of ['#btn-sube', '#btn-baja']) $(b).classList.toggle('oculto', !c.pared);
  }
  pintarBotonLuz(); pintarColoresCama(g);
  pedirCuadro();
}
// el imán: paredes y vecinos (se apaga con Alt)
function iman(m, x, z) {
  const { hx, hz } = medidas(m); let nx = x, nz = z;
  const cerca = (a, b) => Math.abs(a - b) < 0.25;
  if (cerca(x - hx, -5)) nx = -5 + hx; else if (cerca(x + hx, 5)) nx = 5 - hx;
  if (cerca(z - hz, -3.5)) nz = -3.5 + hz; else if (cerca(z + hz, frente())) nz = frente() - hz;
  for (const o of estado.piezas) {
    if (o.id === m.id || o.cuarto !== actual || PIEZAS[o.tipo].pared || PIEZAS[o.tipo].techo || o.sobre) continue;
    const e = medidas(o), solapaZ = Math.abs(nz - o.z) < hz + e.hz + 0.05, solapaX = Math.abs(nx - o.x) < hx + e.hx + 0.05;
    if (solapaZ && cerca(nx - hx, o.x + e.hx)) nx = o.x + e.hx + hx;
    else if (solapaZ && cerca(nx + hx, o.x - e.hx)) nx = o.x - e.hx - hx;
    if (solapaX && cerca(nz - hz, o.z + e.hz)) nz = o.z + e.hz + hz;
    else if (solapaX && cerca(nz + hz, o.z - e.hz)) nz = o.z - e.hz - hz;
  }
  return [nx, nz];
}
const esApilable = (d) => !!(d.apilable || (apilarLibre() && d.apilableLibre));
const alturaSuperficie = (d) => d.superficie || (apilarLibre() ? d.superficieLibre : 0) || 0;
function superficieBajo(m, x, z) {
  if (!esApilable(PIEZAS[m.tipo])) return null;
  let mejor = null;
  for (const o of estado.piezas) {
    const d = PIEZAS[o.tipo];
    if (o.id === m.id || o.cuarto !== actual || !alturaSuperficie(d) || o.sobre) continue;
    const e = medidas(o);
    if (Math.abs(x - o.x) <= e.hx && Math.abs(z - o.z) <= e.hz) mejor = o;
  }
  return mejor;
}
lienzo.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && camaraLibre()) return;                     // derecho y medio son de la cámara
  const o = objetoEn(e);
  const z = zonaEn(); if (z && !visita) { abrirVista(z); return; }   // 4.18: los objetos de la zona abren su vista
  if (o?.puerta) {                                                  // clic = menú "Desplazarte a…"; arrastrar = acomodarla
    elegir(null);
    if (visita) { abrirMenuPuerta(); return; }
    lienzo.setPointerCapture(e.pointerId);
    arrastre = { g: puertaG, puerta: true, movio: false, ini: [e.clientX, e.clientY] };
    return;
  }
  if (o?.ventana) {                                                 // clic = elegir otra ventana; arrastrar = acomodarla
    elegir(null);
    if (visita) return;
    lienzo.setPointerCapture(e.pointerId);
    arrastre = { g: o.ventana, ventana: true, movio: false, ini: [e.clientX, e.clientY] };
    return;
  }
  cerrarMenuPuerta();
  if (visita) { lienzo.style.cursor = 'default'; return; }          // de visita solo se mira
  if (o?.compa) {                                                   // clic = su menú; arrastrar = cargarlo (y soltarlo en el clóset)
    elegir(null); lienzo.setPointerCapture(e.pointerId);
    arrastre = { g: mascotas.get(o.compa).g, compa: o.compa, movio: false, ini: [e.clientX, e.clientY] };
    return;
  }
  const g = o?.mueble || null;
  elegir(g);
  if (!g) return;
  lienzo.setPointerCapture(e.pointerId);
  arrastre = { g, movio: false, ini: [e.clientX, e.clientY] };
});
lienzo.addEventListener('pointermove', (e) => {
  if (!arrastre) { const o = objetoEn(e); lienzo.style.cursor = o?.puerta || o?.ventana || o?.compa ? 'pointer' : o?.mueble ? 'grab' : 'default'; return; }
  if (!arrastre.movio && Math.hypot(e.clientX - arrastre.ini[0], e.clientY - arrastre.ini[1]) < 4) return;
  aRayo(e);
  if (arrastre.compa) {
    const o = mascotas.get(arrastre.compa), p = new THREE.Vector3();
    if (!o || !rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -.6), p)) return;
    dejar(o); o.agarrada = true; o.moviendo = false;
    o.pos.set(Math.max(-4.4, Math.min(4.4, p.x)), .6, Math.max(-3, Math.min(frente() - .4, p.z))); o.g.position.copy(o.pos);
    arrastre.movio = true; lienzo.style.cursor = 'grabbing'; pedirCuadro(); return;
  }
  if (arrastre.puerta) {
    const w = puntoPared(); if (!w) return;
    const lim = (w.lado === 'izq' ? 3.5 : 5) - .85, a = Math.max(-lim, Math.min(lim, Math.round(w.a * 10) / 10));
    colocarPuerta(arrastre.g, w.lado, a);
    arrastre.final = w.lado === 'izq' ? { lado: 'izq', z: a } : { lado: 'fondo', x: a };
    arrastre.movio = true; lienzo.style.cursor = 'grabbing'; pedirCuadro(); return;
  }
  if (arrastre.ventana) {
    const w = puntoPared(); if (!w) return;
    const i = arrastre.g.userData.i, lim = limVentana(w.lado, ventanasDe(actual)[i]), a = Math.max(-lim, Math.min(lim, Math.round(w.a * 10) / 10));
    colocarVentana(arrastre.g, w.lado, a);
    arrastre.final = { i, lado: w.lado, a };
    arrastre.movio = true; lienzo.style.cursor = 'grabbing'; pedirCuadro(); return;
  }
  const m = datos(arrastre.g), d = PIEZAS[m.tipo], p = new THREE.Vector3();
  if (!d.pared && !rayo.ray.intersectPlane(d.techo ? techoPlano : pisoPlano, p)) return;
  const { hx, hz } = medidas(m);
  if (d.pared) {
    const w = puntoPared(); if (!w) return;
    const lim = (w.lado === 'izq' ? 3.5 : 5) - hx - .1, a = Math.max(-lim, Math.min(lim, w.a)), y = Math.max(.8, Math.min(3.7, Math.round(w.y * 10) / 10));
    colocarPared(arrastre.g, d, m.esc || 1, w.lado, a, y);
    arrastre.final = w.lado === 'izq' ? { lado: 'izq', z: +a.toFixed(2), y } : { lado: 'fondo', x: +a.toFixed(2), y };
  } else {
    let x = Math.max(-5 + hx + .05, Math.min(5 - hx - .05, p.x)), z = Math.max(-3.5 + hz + .05, Math.min(frente() - hz - .05, p.z)), y = 0, sobre = null;
    const base = superficieBajo(m, x, z);
    if (base) { sobre = base.id; y = (base.y || 0) + alturaSuperficie(PIEZAS[base.tipo]) * (base.esc || 1); }
    else if (!e.altKey && !d.techo) [x, z] = iman(m, x, z);
    arrastre.g.position.set(x, y, z);
    arrastre.final = { x: +x.toFixed(2), z: +z.toFixed(2), y: +y.toFixed(3), sobre };
  }
  arrastre.movio = true;
  lienzo.style.cursor = 'grabbing';
  pedirCuadro();
});
lienzo.addEventListener('pointercancel', () => { if (arrastre?.compa) { soltarCompa(arrastre.compa); arrastre = null; } });
lienzo.addEventListener('pointerup', async (e) => {
  const a = arrastre; arrastre = null;
  if (a?.compa) {
    if (a.movio) soltarCompa(a.compa, e);
    else if (menuCompaOn()) abrirMenuCompa(a.compa);
    return;
  }
  if (a?.ventana) {
    lienzo.style.cursor = 'pointer';
    if (!a.movio) { abrirMenuVentana(a.g.userData.i); return; }
    await cambiarVentana(a.final); return;
  }
  if (a?.puerta) {
    lienzo.style.cursor = 'pointer';
    if (!a.movio) { abrirMenuPuerta(); return; }
    const r = await app.cuarto.puerta(actual, a.final);
    if (r.error) avisar(r.error);
    actualizar(r); return;
  }
  if (a && !a.movio && a.g.userData.tipo === 'closet' && closetOn()) { abrirCloset(null, a.g.userData.id); return; }
  if (a && !a.movio && a.g.userData.tipo === 'parcela') { abrirParcela(a.g.userData.id); return; }
  if (a && !a.movio && a.g.userData.tipo === 'estanque' && ajusteCasa('pesca')) { app.accion('pesca'); return; }   // 🎣 el estanque del jardín abre la pesca
  if (!a?.movio) return;
  const r = await app.cuarto.mover(a.g.userData.id, { ...a.final, contar: true });
  if (r.error) avisar(r.error);
  actualizar(r);
});
async function cambiar(cambios) { if (!seleccion) return; const r = await app.cuarto.mover(seleccion.userData.id, cambios); if (r.error) avisar(r.error); actualizar(r); }
const dosPi = Math.PI * 2;
$('#btn-girar').onclick = () => cambiar({ rot: +(((datos(seleccion).rot || 0) + Math.PI / 4) % dosPi).toFixed(4) });
$('#btn-izq').onclick = () => cambiar({ rot: +(((datos(seleccion).rot || 0) - Math.PI / 4) % dosPi).toFixed(4) });
$('#btn-mas').onclick = () => cambiar({ esc: +((datos(seleccion).esc || 1) + .1).toFixed(2) });
$('#btn-menos').onclick = () => cambiar({ esc: +((datos(seleccion).esc || 1) - .1).toFixed(2) });
$('#btn-sube').onclick = () => cambiar({ y: +((datos(seleccion).y || 0) + .2).toFixed(2) });
$('#btn-baja').onclick = () => cambiar({ y: +((datos(seleccion).y || 0) - .2).toFixed(2) });
$('#btn-luz').onclick = async () => {
  if (!seleccion) return;
  const prender = seleccion.userData.apagada, p = PIEZAS[seleccion.userData.tipo].prende;
  await cambiar({ apagada: !prender });
  if (p) {
    if (prender && p === 'fuego') carneAsada(actual);
    else if (prender && !visibles().length) avisar('🌀 Quedó encendido: andará cuando haya alguien en el cuarto.');
  } else if (prender && !nocheLuz() && estado.ajustesCasa?.lamparasSoloNoche !== false) avisar('💡 Quedó encendida: se verá cuando sea de noche.');
};
$('#btn-guardar').onclick = async () => { if (!seleccion) return; const id = seleccion.userData.id; elegir(null); actualizar(await app.cuarto.guardar(id, true)); };
$('#btn-vender').onclick = async () => {
  if (!seleccion) return;
  const id = seleccion.userData.id; elegir(null);
  const r = await app.cuarto.vender(id); actualizar(r);
  if (!r.error) avisar(`Vendido 💰 +${r.ganado} 🍪`);
};
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { cerrarMenuPuerta(); Pantalla.cerrar(); }
  if (!seleccion || e.target.tagName === 'SELECT') return;
  if (e.key === 'r' || e.key === 'R') $('#btn-girar').click();
  else if (e.key === 'Escape') elegir(null);
});


// ---------- cámara de escritorio: arrastrar el fondo (o botón medio) mueve, botón derecho gira, la rueda acerca ----------
// En Android la pone puente.js con los dedos (window.cvCamaraListo): aquí no se duplica.
const camaraLibre = () => !window.cvCamaraListo && ((propio || estado)?.ajustesCasa || {}).camaraLibre !== false;
const MIRA = new THREE.Vector3(-0.3, 1, -0.6), LEJOS = new THREE.Vector3(6.5, 7.2, 10.5).sub(MIRA), ARRIBA = new THREE.Vector3(0, 1, 0);
const VISTA0 = { zoom: 1, giro: 0, x: 0, z: 0 }, vista = { ...VISTA0 };
const entre = (v, a, b) => Math.max(a, Math.min(b, v));
function moverCamara({ zoom = 1, giro = 0, dx = 0, dy = 0 }) {       // dx, dy: píxeles que "se jala" el piso
  const az = Math.atan2(LEJOS.x, LEJOS.z) + vista.giro, k = 2 * LEJOS.length() * vista.zoom * Math.tan(camara.fov * Math.PI / 360) / Math.max(1, lienzo.clientHeight);
  vista.x = entre(vista.x - Math.cos(az) * dx * k - Math.sin(az) * dy * k * 2, -4, 4);
  vista.z = entre(vista.z + Math.sin(az) * dx * k - Math.cos(az) * dy * k * 2, -3, frente() - .5);
  vista.zoom = entre(vista.zoom * zoom, 0.45, 1.5);
  vista.giro = entre(vista.giro + giro, -0.9, 0.8);                  // más allá se vería la casa por detrás de las paredes
  aplicarCamara();
}
function aplicarCamara() {
  const hondo = frente() - 3.5, t = MIRA.clone().add(new THREE.Vector3(vista.x, 0, hondo / 2 + vista.z));
  camara.position.copy(LEJOS).applyAxisAngle(ARRIBA, vista.giro).multiplyScalar(vista.zoom * (1 + hondo * .09)).add(t);
  camara.lookAt(t); camara.updateMatrixWorld(); pedirCuadro();
}
function restablecerCamara() { Object.assign(vista, VISTA0); aplicarCamara(); }
function pintarCamara() {
  $('#camara').classList.toggle('oculto', !camaraLibre());
  if (!camaraLibre() && !window.cvCamaraListo && Object.keys(VISTA0).some((k) => vista[k] !== VISTA0[k])) restablecerCamara();
}
const PASOS_CAMARA = { izq: { giro: -0.2 }, der: { giro: 0.2 }, mas: { zoom: 0.85 }, menos: { zoom: 1 / 0.85 }, arriba: { dy: 40 }, abajo: { dy: -40 }, oeste: { dx: 60 }, este: { dx: -60 } };
for (const b of document.querySelectorAll('#camara button')) b.onclick = () => (PASOS_CAMARA[b.dataset.cam] ? moverCamara(PASOS_CAMARA[b.dataset.cam]) : restablecerCamara());
let jalon = null;
lienzo.addEventListener('pointerdown', (e) => {                       // va después del de arriba: si agarró algo, `arrastre` ya está puesto
  if (!camaraLibre() || arrastre || e.button > 2) return;
  e.preventDefault(); lienzo.setPointerCapture(e.pointerId);
  jalon = { gira: e.button === 2, x: e.clientX, y: e.clientY };
});
lienzo.addEventListener('pointermove', (e) => {
  if (!jalon) return;
  const dx = e.clientX - jalon.x, dy = e.clientY - jalon.y;
  jalon.x = e.clientX; jalon.y = e.clientY; lienzo.style.cursor = 'move';
  moverCamara(jalon.gira ? { giro: -dx * 0.006 } : { dx, dy });
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) lienzo.addEventListener(t, () => { jalon = null; });
lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
lienzo.addEventListener('wheel', (e) => { if (!camaraLibre()) return; e.preventDefault(); moverCamara({ zoom: Math.exp(e.deltaY * 0.0012) }); }, { passive: false });

// ---------- visitas a la casita del otro (solo mirar) ----------
let listaVisitas = [];
async function cargarVisitas() { try { listaVisitas = await app.visitas.lista(); } catch { listaVisitas = []; } if (estado && !visita) pintarVisitas(); }
function pintarVisitas() {
  const caja = $('#visitas'); if (!caja) return;
  const hijos = [];
  if (visita) {
    hijos.push(Object.assign(document.createElement('p'), { className: 'pista', textContent: `👀 Visitando la casita de ${visita.nombre}. Aquí solo se mira, no se toca nada.` }),
      boton('🏠 Volver a mi casa', async () => { salirVisita(); return {}; }, { primario: true }));
  } else if (listaVisitas.length) {
    hijos.push(Object.assign(document.createElement('h2'), { textContent: 'Visitar' }));
    for (const v of listaVisitas) hijos.push(boton(`🏠 Casita de ${v.nombre}${v.conectada ? '' : ' (apagada)'}`, async () => { await entrarVisita(v); return {}; }, { off: !v.conectada, titulo: v.conectada ? 'Ir de visita (+2 🍪 al día)' : 'Su compu no está conectada ahora' }));
  }
  caja.replaceChildren(...hijos);
}
function limpiarEscena() {
  elegir(null);
  for (const [i, g] of muebles) { scene.remove(g); liberar(g); muebles.delete(i); }
  for (const id of mascotas.keys()) quitarMascota(id);
  llaveCuarto = ''; llaveVentana = ''; vistaGente = ''; cargandoMascotas++;
}
async function entrarVisita(v) {
  avisar(`Tocando la puerta de ${v.nombre}… 🚪`);
  const r = await app.visitas.pedir(v.id);
  if (r?.error || !r?.casa) { avisar(r?.error || 'No pude entrar ahorita 😅'); return; }
  await mostrarVisita(v, r.casa);
}
async function mostrarVisita(v, c) {
  propio = estado;
  for (const id of Object.keys(CUARTOS)) c.cuartos[id] ||= { abierto: false, papel: CUARTOS[id].papel, piso: CUARTOS[id].piso };
  visita = { id: v.id, nombre: c.nombre || v.nombre };
  limpiarEscena();
  estado = { cuartos: c.cuartos, piezas: c.piezas || [], estilos: [], galletas: propio.galletas, noche: !!c.noche, luz: c.luz, escondidos: false, aqui: true, temporadas: [],
    mascotas: (c.mascotas || []).map((m) => ({ ...m, id: 'v:' + m.id })), eco: { racha: 0, misiones: [], hoy: { fuentes: {}, total: 0 }, topes: {} }, topeHuerto: 0 };
  actual = estado.cuartos.sala?.abierto ? 'sala' : 'dormitorio';
  pintarTodo(); await ponerMascotas(); pedirCuadro();
  avisar(`¡Bienvenida a la casita de ${visita.nombre}! 🏠`);
}
function salirVisita() {
  if (!visita) return;
  visita = null; limpiarEscena(); estado = propio; propio = null;
  actual = 'dormitorio'; pintarTodo(); ponerMascotas().then(() => { revisarSpa(); revisarHuerto(); }); pedirCuadro();
}

// ---------- estado ----------
iniciarBuscador();
// ---------- zonas (4.18): cuartos fijos ya decorados cuyos objetos abren una vista (datos en zonas.json; lógica en src/zonas.js) ----------
let zonaG = null, llaveZona = '';
const tienda = crearZonaTienda({ app, $, PIEZAS, CUARTOS, mascotas, estado: () => estado, actual: () => actual, rutaA, avisar, actualizar: (d) => actualizar(d), pedirCuadro: () => pedirCuadro(), verLista: () => { listaForzada = true; pestana = 'tienda'; categoria = 'todo'; pintarPestanas(); }, ajuste: (k) => ((propio || estado)?.ajustesCasa || {})[k] });
function ponerZona() {
  ZonaCompu.alCambiar();
  const lista = (estado.zonas?.objetos || {})[actual] || [], dz = (o) => (estado.zonas?.datos || {})[o.zona] || {};
  const llave = actual + '|' + lista.map((o) => o.id + ':' + (o.insignia ? dz(o)[o.insignia] || 0 : '') + ':' + (o.brillo ? !!dz(o)[o.brillo] : '')).join();
  if (llave === llaveZona) return;
  llaveZona = llave;
  if (zonaG) { scene.remove(zonaG); liberar(zonaG); }
  zonaG = new THREE.Group(); let kRot = 0;
  for (const o of lista) {
    if (!PIEZAS[o.tipo]) continue;
    const g = crearMueble(o.tipo, o.estante ? { color: tienda.tintaDe(o.estante) } : {}); colocar(g, o);
    const brilla = o.brillo && dz(o)[o.brillo], n = o.insignia ? Number(dz(o)[o.insignia]) || 0 : 0;
    g.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.userData.zona = o; if (brilla && x.material?.emissive) { x.material = x.material.clone(); x.material.emissive.set(0xffe08a); x.material.emissiveIntensity = .45; } } });
    zonaG.add(g); if (o.rotulo) zonaG.add(rotulo({ ...o, rotulo: n ? `${o.rotulo} · ${n > 99 ? '99+' : n}` : o.rotulo }, g, kRot++));
  }
  scene.add(zonaG); pedirCuadro();
}
// letrero flotante con el nombre de lo que abre: así se entiende sin leer un manual
function rotulo(o, g, k = 0) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 72;
  const css = getComputedStyle(document.documentElement), v = (k, otro) => css.getPropertyValue(k).trim() || otro;   // 4.34: los rótulos usan los colores del tema
  const x = c.getContext('2d'); x.fillStyle = v('--panel', '#fffaf3'); x.strokeStyle = v('--rosa', '#c98aa0'); x.lineWidth = 5; x.beginPath(); x.roundRect(4, 4, 312, 64, 30); x.fill(); x.stroke();
  x.fillStyle = v('--tinta', '#4a2c3a'); let ft = 38; x.font = `bold ${ft}px sans-serif`; while (x.measureText(o.rotulo).width > 286 && ft > 20) x.font = `bold ${--ft}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.rotulo, 160, 38);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false, toneMapped: false }));
  const alto = new THREE.Box3().setFromObject(g).max.y;
  const chico = matchMedia('(max-width: 800px), (max-height: 520px)').matches;   // pantalla de teléfono: letreros de tamaño fijo en pantalla y separados (letrerosChicos)
  s.position.set(g.position.x, Math.max(1.2, alto + .35), g.position.z); s.userData.zona = o; s.renderOrder = 5;
  if (chico) { s.material.sizeAttenuation = false; s.userData.chico = { y0: s.position.y, x0: s.position.x, w: 138, h: 31 }; } else s.scale.set(2.3, .52, 1);
  return s;
}
// letreros de teléfono: mismo tamaño en pantalla (se leen) y subidos lo justo para no encimarse; también lo usa cv android-ui
const pxLetreros = () => { const A = lienzo.clientHeight || innerHeight; return { A, k: 2 * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) / A }; };
const CONTROLES_FIJOS = ['#cuartos', '#cuartos-sig', '#aj-btn', '#atajos', '.giro-botones', '#pestanas', '#barrita', '#m-galletas', '#herramientas'];
function controlesFijos() {   // rectángulos (centro y tamaño, en px) de los controles que flotan sobre la escena: los letreros no se les ponen encima
  const r = [];
  for (const q of CONTROLES_FIJOS) for (const e of document.querySelectorAll(q)) { const b = e.getBoundingClientRect(), c = getComputedStyle(e); if (b.width > 1 && b.height > 1 && c.display !== 'none' && c.visibility !== 'hidden') r.push({ x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }); }
  return r;
}
function letrerosChicos() {
  if (!zonaG?.visible) return;
  const ls = zonaG.children.filter((c) => c.userData.chico); if (!ls.length) return;
  const { A, k } = pxLetreros(), W = lienzo.clientWidth || innerWidth, v = new THREE.Vector3();
  camara.updateMatrixWorld();
  for (const l of ls) { const c = l.userData.chico; l.scale.set(c.w * k, c.h * k, 1); l.position.y = c.y0; l.position.x = c.x0; }
  const pts = ls.map((l) => { v.copy(l.position).project(camara); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * A, w: l.userData.chico.w, h: l.userData.chico.h, z: v.z }; });
  const dx = pts.map((p) => { const nx = Math.min(Math.max(p.x, p.w / 2 + 3), W - p.w / 2 - 3), d = nx - p.x; p.x = nx; return d; });   // que no se corten por el borde
  const sube = acomodarRotulos(pts, { alto: A, bloqueos: controlesFijos() }), der = new THREE.Vector3().setFromMatrixColumn(camara.matrixWorld, 0);
  ls.forEach((l, i) => { l.userData.chico.px = { x: pts[i].x, y: pts[i].y - sube[i], w: pts[i].w, h: pts[i].h }; const m = k * distancia(l); l.position.y = l.userData.chico.y0 + sube[i] * m; l.position.addScaledVector(der, dx[i] * m); });
}
const distancia = (l) => camara.position.distanceTo(l.position);
function zonaEn() { if (!zonaG) return null; const h = rayo.intersectObjects(zonaG.children, true)[0], o = h?.object.userData.zona; return o?.pestana || o?.accion ? o : null; }
let _sala = null;   // 4.20 Sala de compañeros (cuarto/zona-salaCompas.js)
const sala = () => (_sala ||= crearSala({ app, mascotas, estado: () => estado, zonaG: () => zonaG, dejar, rutaA, avisar, actualizar, abrirCaja, cerrarCaja: cerrarMenuPuerta, crear }));
let _objetos = null;
const objetos = () => (_objetos ||= crearObjetos({ app, abrirCaja, cerrarCaja: cerrarMenuPuerta, crear, avisar }));
// en el cel los ajustes son la hoja propia de Android (window.cvAbrirAjustes, la pone puente.js); en la PC no existe y se usa la pantalla de la compu
const abrirPant = (p) => (p === 'ajustes' && window.cvAbrirAjustes ? window.cvAbrirAjustes() : Pantalla.abrir(p));
async function abrirVista(o) {   // abre su vista en lista, o le pide a su zona que haga algo (los compas lo hacen a mano)
  if (o.zona === 'tienda') { tienda.alTocar(o); return; }   // la Tienda se atiende dentro de la casita (cuarto/zona-tienda.js)
  if (o.zona === 'salaCompas' && objetos().conoce(o.accion)) { objetos().tocar(o); return; }   // fiesta, adoptar, notas, juguetes
  if (o.accion) {
    const r = await app.zona(o.zona, o.accion, o.id);
    if (r?.error) avisar(r.error); else if (r?.elegir) sala().menu(o, r.elegir, o.accion === 'salir' ? '🚪 ¿Quién sale?' : '🔔 ¿A quién llamas?'); else if (r?.pasos) sala().correr(r); else if (r?.piezas) actualizar(r);
    return;
  }
  if (estado.mundo === 'unico' && o.pestana === 'mascotas') { if (/closet|espejo/.test(o.id)) abrirCloset(null, null); else abrirPizarron().catch((e) => console.error('pizarrón: ' + e.message)); return; }   // 4.29: los compas se ven y se visten dentro de la casita
  if (estado.mundo === 'unico' && PANTALLA[o.pestana]) { abrirPant(PANTALLA[o.pestana]); return; }   // 4.29: la compu y los ajustes se hacen DENTRO de la casita
  app.accion('panel', o.pestana);
}
const PANTALLA = { compu: 'escritorio', ajustes: 'ajustes', red: 'buzon', telefono: 'telefono', diario: 'diario', album: 'album', recordatorios: 'recordatorios', juegos: 'juegos' };   // pestaña → qué abre la pantalla
// lista clásica de atajos: siempre a la mano en el mundo único (por si no encuentras el objeto)
function pintarAtajos() {
  const n = $('#atajos'); if (!n) return;
  const si = estado.mundo === 'unico' && !visita;
  n.classList.toggle('oculto', !si); if (!si) return;
  n.replaceChildren(...(estado.zonas?.atajos || []).map((a) => { const b = document.createElement('button'); b.textContent = a.emoji; b.title = a.nombre; b.ariaLabel = a.nombre; b.dataset.vista = a.id; b.onclick = () => (a.pestana === 'mascotas' && abrirPizarron) ? abrirPizarron() : (PANTALLA[a.pestana] ? abrirPant(PANTALLA[a.pestana]) : app.accion('panel', a.pestana)); return b; }));
}
function pintarBarrita() {
  const n = $('#barrita'); if (!n) return;
  const cfg = (propio || estado)?.ajustesCasa || {};
  const si = Barrita.visible({ mundo: estado?.mundo, barrita: cfg.barrita, visita });
  n.classList.toggle('oculto', !si); if (!si) return;
  n.replaceChildren(...Barrita.items(BARRITA, estado).map((i) => {
    if (i.tipo === 'dato') return Object.assign(document.createElement('span'), { className: 'dato', textContent: i.texto, title: i.titulo });
    const b = Object.assign(document.createElement('button'), { textContent: i.texto, title: i.titulo, ariaLabel: i.titulo, className: i.activo ? 'activa' : '' });
    b.dataset.barrita = i.id;
    b.onclick = () => { if (i.abre) app.accion('panel', i.abre); else { app.accion(i.accion, i.valor); if (i.aviso) avisar(i.aviso); } };
    return b;
  }));
}
function pintarTodo() { ponerCuarto(); ponerZona(); pintarVisitas(); pintarPlano(); pintarTienda(); pintarBaul(); pintarEstilo(); pintarGalletas(); pintarPestanas(); pintarLetrero(); ponerPuerta(); ponerVentanas(); ponerMuebles(); pintarCamara(); pintarBarrita(); }
// 4.14: tema de color por temporada (variables que manda el proceso principal; ver src/temas.js)
let temaPuesto = [], temaAct = null;
const ponerAdornos = () => pintarAdornos($('#adorno'), temaAct, actual, Math.round(($('#escena').clientWidth || innerWidth) / innerWidth * 100));   // 4.25: adornos animados de la zona (src/adornos.mjs)
let tAdornos = 0; addEventListener('resize', () => { clearTimeout(tAdornos); tAdornos = setTimeout(() => temaAct && ponerAdornos(), 400); });
function aplicarTema(t) {
  if (!t) return;
  temaAct = t; ponerAdornos();
  document.documentElement.dataset.quieto = t.quieto ? '1' : '';
  const oscuro = matchMedia('(prefers-color-scheme: dark)').matches, clave = t.id + (oscuro ? '-o' : '');
  if (clave === document.documentElement.dataset.tema) return;
  const r = document.documentElement, v = (oscuro && Object.keys(t.cuartoOscuro || {}).length) ? t.cuartoOscuro : (t.cuarto || {});
  for (const k of temaPuesto) r.style.removeProperty(k);
  temaPuesto = Object.keys(v);
  for (const k of temaPuesto) r.style.setProperty(k, v[k]);
  r.dataset.tema = clave;
  if (typeof ponerZona === 'function' && estado?.zonas) ponerZona();   // repinta los rótulos con los colores nuevos
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => temaAct && aplicarTema(temaAct));   // 4.30: el tema sigue al modo claro/oscuro
let _mensajero = null;   // S11 compa mensajero (cuarto/mensajero.js)
const mensajero = () => (_mensajero ||= crearMensajero({ app, mascotas, zonaG: () => zonaG, dejar, rutaA, avisar }));
function actualizar(d) {
  if (!d || !d.piezas) return;
  if (visita) { propio = d; $('#galletas').textContent = d.galletas; return; }      // de visita no se repinta nada de la casa propia
  estado = d;
  aplicarTema(d.tema);
  $('#buzon-casa').classList.toggle('oculto', !d.buzonNuevos); $('#buzon-casa b').textContent = d.buzonNuevos || '';
  if (d.irA && CUARTOS[d.irA] && d.irA !== actual) { ir(d.irA); return; }
  if (!estado.cuartos[actual]?.abierto) actual = 'dormitorio';
  pintarAtajos();
  $('#galletas').textContent = estado.galletas;
  pintarTodo(); ponerMascotas().then(() => { revisarSpa(); revisarHuerto(); if (d.mundo === 'unico') mensajero().revisar(); }); pedirCuadro();
}
Pantalla.vincular({ stickers: async () => { const l = []; for (const m of estado.mascotas.filter((x) => x.activo)) l.push({ nombre: m.nombre, dataURL: await miniatura(m.kind, ropaDe({ ...m, premio: null, quitar: null }), 512) }); return l; }, app, mascotas, THREE, pantallaDe: (x, y, z) => window.__cuarto.pantallaDe(x, y, z), estado: () => estado, actual: () => actual, rutaA, dejar, avisar, pedirCuadro, nombreDe: (id) => estado.mascotas.find((m) => m.id === id)?.nombre || 'Un compa' });
ZonaCompu.vincular({ app, mascotas, estado: () => estado, actual: () => actual, rutaA, dejar, avisar, boton, pedirCuadro, zonaGrupo: () => zonaG, nombreDe: (id) => estado.mascotas.find((m) => m.id === id)?.nombre || 'Un compa' });
app.cuarto.alCambiar(actualizar);
actualizar(await app.cuarto.inicio());
tamanio();
cargarVisitas(); setInterval(() => { if (!document.hidden) cargarVisitas(); }, 30000);
setInterval(async () => { if (!document.hidden && !arrastre) actualizar(await app.cuarto.inicio()); }, 60000);

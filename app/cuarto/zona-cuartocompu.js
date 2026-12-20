// Cuarto de la compu en la casita (4.22.0). Solo DIBUJA y mueve a los compas: qué anda mal y qué dicen lo decide
// src/cuarto-compu.js (en main); los datos llegan en estado.zonas.datos.cuartocompu. Apagable: casa.cuartoCompu.
// cuarto.js lo vincula con una sola línea: ZonaCompu.vincular({...}) y ZonaCompu.alCambiar() en cada cambio de estado.
import * as THREE from 'three';

const ZONA = 'cuartocompu', CUARTO = 'cuartocompu';
const REVISAR_CADA = 30000, REPETIR_SI = 10 * 60000, REPETIR_NO = 30 * 60000;
let ctx = null, ultimaRevision = 0, revisando = false;
const visto = {};        // problema → hora hasta la que no se vuelve a mandar a nadie
const trabajando = new Map();   // problema → { compa, listo }

const datos = () => ctx.estado()?.zonas?.datos?.[ZONA] || null;
const activo = () => ctx.estado()?.ajustesCasa?.cuartoCompu !== false && !!datos();
const objeto = (lugar) => (ctx.estado()?.zonas?.objetos?.[CUARTO] || []).find((o) => o.id === 'zona-' + lugar);

// la pila solo la conoce esta ventana (navigator.getBattery); una compu de escritorio dice "cargando"
async function pila() {
  try { const b = await navigator.getBattery(); return { nivel: b.level, cargando: b.charging }; } catch { return null; }
}

export function vincular(c) { ctx = c; }

// se llama en cada cambio de estado (y al entrar al cuarto)
export function alCambiar() {
  if (!ctx || !activo()) return;
  ponerBrillo();
  const t = Date.now();
  if (!revisando && t - ultimaRevision > REVISAR_CADA && ctx.actual() === CUARTO) revisar();
  for (const r of datos().reparto || []) mandar(r);
  preguntarPendiente();
}

async function revisar() {
  revisando = true; ultimaRevision = Date.now();
  try { await ctx.app.zona(ZONA, 'revisar', await pila()); } finally { revisando = false; }
  ctx.pedirCuadro();
}

// la pantalla de la compu late cuando algo anda mal
function ponerBrillo() {
  const d = datos(), g = ctx.zonaGrupo?.(), pant = g?.getObjectByName('pantallaCompu');
  if (pant) pant.userData.late = !!d.mal;
}
export function animar(t) {   // lo llama el bucle de dibujo; barato: solo si hay algo que late
  const g = ctx?.zonaGrupo?.(), pant = g?.getObjectByName('pantallaCompu');
  if (pant?.material?.emissive && pant.userData.late) { pant.material.emissiveIntensity = .4 + Math.abs(Math.sin(t / 350)) * .6; ctx.pedirCuadro(); }
}

// manda a un compa libre al objeto que le toca (solo si no lo atendió hace poco)
function mandar({ compa, problema, lugar, tarea }) {
  const p = (datos().problemas || []).find((x) => x.id === problema), o = ctx.mascotas.get(compa), ob = objeto(lugar);
  if (!p || !o || !ob || o.dormida || o.agarrada || o.uso || (visto[problema] || 0) > Date.now() || trabajando.has(problema)) return;
  const ruta = ctx.rutaA(o.cuarto, CUARTO);
  if (!ruta) return;
  ctx.dejar(o);
  const pos = new THREE.Vector3(ob.x, 0, ob.z + .95);
  const uso = { id: 'zona-' + lugar, tipo: 'zona', i: 0, mira: 0, espera: p.pregunta ? 120 : 10, emoji: datos().emojis?.[lugar] || '🖥️' };
  const t = { compa, problema, lugar, tarea, listo: false };
  trabajando.set(problema, t);
  o.ruta = [...ruta, { pos, uso, alLlegar: () => { t.listo = true; if (!p.pregunta) { visto[problema] = Date.now() + REPETIR_SI; avisarTexto(p.texto); soltar(problema, 9000); } } }];
  o.espera = 0;
}
function soltar(problema, ms) {   // el compa se queda un ratito y se va a pasear
  setTimeout(() => { const t = trabajando.get(problema); trabajando.delete(problema); const o = t && ctx.mascotas.get(t.compa); if (o) { o.espera = .1; } }, ms);
}
const avisarTexto = (t) => { if (ctx.actual() === CUARTO) ctx.avisar(t); };

// preguntas (memoria, disco): el compa espera frente a la compu hasta que digas que sí o que no. Nada se borra sin tu sí.
let preguntando = null;
function preguntarPendiente() {
  for (const [id, t] of trabajando) {   // el compa se fue (se cansó de esperar): se libera el problema
    const o = ctx.mascotas.get(t.compa);
    if (t.listo && !t.dentro && (!o || o.uso?.id !== 'zona-' + t.lugar)) trabajando.delete(id);
  }
  if (preguntando || ctx.actual() !== CUARTO) return;
  for (const [id, t] of trabajando) {
    const p = (datos().problemas || []).find((x) => x.id === id);
    if (!t.listo || !p?.pregunta || t.dentro) continue;
    preguntando = id;
    ctx.avisar(`${ctx.nombreDe(t.compa)}: ${p.texto}`, [
      ctx.boton('Sí, arréglala', () => arreglar(id, t, p), { primario: true }),
      ctx.boton('Ahorita no', () => { visto[id] = Date.now() + REPETIR_NO; preguntando = null; ctx.avisar(datos().frases.ahoritaNo); soltar(id, 500); }),
    ]);
    setTimeout(() => { if (preguntando === id) preguntando = null; }, 8500);   // si no contestas, vuelve a preguntar
    return;
  }
}
async function arreglar(id, t, p) {
  preguntando = null; t.dentro = true;
  const o = ctx.mascotas.get(t.compa);
  if (o) o.oculta = true;   // se mete a la pantalla
  ctx.avisar(datos().frases.arreglando); ctx.pedirCuadro();
  const [r] = await Promise.all([ctx.app.zona(ZONA, 'arreglar', id), new Promise((res) => setTimeout(res, 3500))]);
  if (o) { o.oculta = false; }
  visto[id] = Date.now() + REPETIR_SI;
  ctx.avisar(r?.frase || datos().frases.sinCambio);
  soltar(id, 2500); ultimaRevision = 0; ctx.pedirCuadro();
}

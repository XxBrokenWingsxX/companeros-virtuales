// Puente Android: hace de window.app (lo que en Windows hace main.js + preload-cuarto.js)
// usando la misma lógica de la casita (app/src/casa.js) y guardando en localStorage.
import { crearCasa } from '../../app/src/casa.js';

const LLAVE = 'cv.vida';
const vidaInicial = () => ({ galletas: 12, pets: {}, amistad: {}, juegos: { carrerasGanadas: 0, escondidas: 0 } });
let vida;
try { vida = { ...vidaInicial(), ...JSON.parse(localStorage.getItem(LLAVE) || '{}') }; } catch { vida = vidaInicial(); }
const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(vida)); } catch {} };
// ajustes de la casita: los mismos valores por omisión que Windows
const AJUSTES = { apilarLibre: true, ventanasNuevas: true, lamparasSoloNoche: true, arbustosFijos: true, busquedaTienda: true, ranaViva: true };
const MASCOTAS = ['capi', 'tibu', 'zana'].map((k) => ({ id: k, kind: k, nombre: k[0].toUpperCase() + k.slice(1) }));
const oyentes = [];
const casa = crearCasa({ vida: () => vida, guardar, avisar: () => setTimeout(avisarTodos, 0), ajuste: () => AJUSTES });

const noche = () => { const h = new Date().getHours(); return h >= 22 || h < 8; };
function datos(extra = {}) {
  const v = casa.vista();
  const piezas = AJUSTES.arbustosFijos === false ? v.piezas.filter((p) => !p.seto) : v.piezas;
  return { ...v, piezas, ajustesCasa: { ...AJUSTES }, galletas: vida.galletas || 0, noche: noche(), escondidos: false, aqui: true, mascotas: MASCOTAS, ...extra };
}
function avisarTodos() { const d = datos(); for (const cb of oyentes) cb(d); }
const cambio = (extra) => { guardar(); setTimeout(avisarTodos, 0); return datos(extra); };
const conCasa = (fn) => (...a) => { const r = fn(...a); return cambio(r?.error ? { error: r.error } : r && typeof r === 'object' ? { ...r } : {}); };
const obj = (c) => (c && typeof c === 'object' ? c : {});

casa.casa();
setInterval(() => { try { casa.tick(); avisarTodos(); } catch {} }, 20000);

window.app = {
  cuarto: {
    inicio: async () => datos(),
    comprar: async (...a) => conCasa((t, c) => casa.comprar(String(t), String(c)))(...a),
    mover: async (...a) => conCasa((id, c) => { const r = casa.mover(String(id), obj(c)); if (c && c.contar) casa.evento('decorar'); return r; })(...a),
    puerta: async (...a) => conCasa((c, x) => casa.moverPuerta(String(c), obj(x)))(...a),
    ventana: async (...a) => conCasa((c, x) => casa.moverVentana(String(c), obj(x)))(...a),
    guardar: async (...a) => conCasa((id, si) => casa.guardarEnBaul(String(id), !!si))(...a),
    poner: async (...a) => conCasa((id, c) => casa.ponerDesdeBaul(String(id), String(c)))(...a),
    vender: async (...a) => conCasa((id) => casa.vender(String(id)))(...a),
    desbloquear: async (...a) => conCasa((c) => casa.desbloquear(String(c)))(...a),
    estilo: async (...a) => conCasa((c, t, k) => casa.estilo(String(c), String(t), String(k)))(...a),
    chamba: async (...a) => conCasa((p, m) => casa.chambear(String(p), Number(m)))(...a),
    hornear: async (...a) => conCasa((r) => casa.hornear(String(r)))(...a),
    cobrarHorno: async (...a) => conCasa(() => casa.cobrarHorno())(...a),
    sembrar: async (...a) => conCasa((id, c) => casa.sembrar(String(id), String(c)))(...a),
    regar: async (...a) => conCasa((id) => casa.regar(String(id)))(...a),
    cosechar: async (...a) => conCasa((id) => casa.cosechar(String(id)))(...a),
    banar: async (...a) => conCasa(() => casa.banar())(...a),
    alCambiar: (cb) => oyentes.push(cb),
  },
  visitas: { lista: async () => [], pedir: async () => ({ error: 'Las visitas aún no están en Android' }) },
  loadModel: async (cual) => new Uint8Array(await (await fetch(cual === 'nuevo' ? '../assets/capi-nuevo.glb' : '../assets/capi.glb')).arrayBuffer()),
  accion: () => {},
};
// ganar el día de hoy (misiones, regalo diario), igual que Windows al abrir
try { casa.nuevoDia(); guardar(); } catch {}

// Puente Android: hace de window.app (lo que en Windows hace main.js + preload-cuarto.js)
// usando la misma lógica de la casita (app/src/casa.js) y guardando en localStorage.
import { crearCasa } from '../../app/src/casa.js';

const LLAVE = 'cv.vida';
const vidaInicial = () => ({ galletas: 12, pets: {}, amistad: {}, juegos: { carrerasGanadas: 0, escondidas: 0 } });
let vida;
try { vida = { ...vidaInicial(), ...JSON.parse(localStorage.getItem(LLAVE) || '{}') }; } catch { vida = vidaInicial(); }
const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(vida)); } catch {} };
// ajustes de la casita: los mismos valores por omisión que Windows
const LLAVE_AJ = 'cv.ajustes';
const PRUEBAS = { activo: false };
try { Object.assign(PRUEBAS, JSON.parse(localStorage.getItem('cv.pruebas') || '{}')); } catch {}
const AJUSTES = { apilarLibre: true, ventanasNuevas: true, lamparasSoloNoche: true, arbustosFijos: true, busquedaTienda: true, ranaViva: true };
try { Object.assign(AJUSTES, JSON.parse(localStorage.getItem(LLAVE_AJ) || '{}')); } catch {}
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

// ---------- menú de Ajustes dentro de la app (en Android no hay panel aparte como en Windows) ----------
const OPCIONES = [
  ['apilarLibre', 'Apilar cosas chicas sobre muebles', 'Pon objetos encima de camas, sillones y mesas.'],
  ['ventanasNuevas', 'Ventanas con diseños nuevos', 'Seis diseños de ventana que se pueden mover.'],
  ['lamparasSoloNoche', 'Lámparas solo de noche', 'Las luces se prenden cuando oscurece.'],
  ['arbustosFijos', 'Setos del jardín', 'Quítalos si prefieres el jardín despejado.'],
  ['busquedaTienda', 'Buscador en la tienda', 'Busca muebles escribiendo, por ejemplo «algo para dormir».'],
  ['ranaViva', 'Ranita con vida', 'La ranita del jardín se mueve sola.'],
];
function menuAjustes() {
  const css = document.createElement('style');
  css.textContent = `#aj-btn{position:fixed;right:10px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:20;width:44px;height:44px;border-radius:50%;font-size:22px;padding:0;background:var(--panel,#fff);box-shadow:0 4px 14px rgba(90,50,60,.18)}
#aj{position:fixed;inset:0;z-index:30;display:none;background:rgba(58,46,57,.45);align-items:flex-end;justify-content:center}#aj.abierto{display:flex}
#aj .hoja{background:var(--panel,#FFFDFB);color:var(--tinta,#3A2E39);width:min(520px,100%);max-height:88%;overflow-y:auto;border-radius:20px 20px 0 0;padding:16px 16px calc(env(safe-area-inset-bottom,0px) + 18px)}
#aj h2{margin:0 0 4px;font-size:20px;text-transform:none;letter-spacing:0}#aj label{display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #F0E2D6}
#aj label span{flex:1}#aj small{display:block;color:#8A7A8C}#aj input{width:24px;height:24px}#aj .fila{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}`;
  document.head.append(css);
  const btn = Object.assign(document.createElement('button'), { id: 'aj-btn', textContent: '⚙️', title: 'Ajustes' });
  const hoja = document.createElement('div'); hoja.id = 'aj'; hoja.innerHTML = '<div class="hoja"><h2>⚙️ Ajustes</h2><div id="aj-lista"></div><h2 style="margin-top:14px">🧪 Modo de prueba</h2><label><span>Activar modo de prueba<small>Para probar todo rápido. Apagado por omisión.</small></span><input type="checkbox" id="aj-prueba"></label><div id="aj-prueba-bt" class="fila" style="display:none"><button id="aj-g1">+1,000 🍪</button><button id="aj-g2">+100,000 🍪</button><button id="aj-ti">⏩ Terminar esperas</button></div><div class="fila"><button id="aj-cerrar" class="primario">Listo</button><button id="aj-borrar">Borrar mi progreso</button></div><p class="pista">Compañeros virtuales para Android · versión de prueba A1. Todo se guarda solo en este teléfono.</p></div>';
  document.body.append(btn, hoja);
  const lista = hoja.querySelector('#aj-lista');
  for (const [k, titulo, ayuda] of OPCIONES) {
    const l = document.createElement('label'); l.innerHTML = `<span>${titulo}<small>${ayuda}</small></span><input type="checkbox">`;
    const c = l.querySelector('input'); c.checked = AJUSTES[k] !== false;
    c.onchange = () => { AJUSTES[k] = c.checked; try { localStorage.setItem(LLAVE_AJ, JSON.stringify(AJUSTES)); } catch {} avisarTodos(); };
    lista.append(l);
  }
  const pr = hoja.querySelector('#aj-prueba'), bt = hoja.querySelector('#aj-prueba-bt');
  const verPrueba = () => { bt.style.display = pr.checked ? 'flex' : 'none'; };
  pr.checked = !!PRUEBAS.activo; verPrueba();
  pr.onchange = () => { PRUEBAS.activo = pr.checked; try { localStorage.setItem('cv.pruebas', JSON.stringify(PRUEBAS)); } catch {} verPrueba(); };
  const dar = (n) => () => { if (!PRUEBAS.activo) return; vida.galletas = (vida.galletas || 0) + n; cambio(); };
  hoja.querySelector('#aj-g1').onclick = dar(1000); hoja.querySelector('#aj-g2').onclick = dar(100000);
  hoja.querySelector('#aj-ti').onclick = () => { // deja listos cultivos, horno, chamba y spa
    if (!PRUEBAS.activo) return; const c = vida.casa, t = Date.now() - 1000;
    for (const p of c?.piezas || []) if (p.cultivo) p.cultivo.fin = Math.min(p.cultivo.fin, t);
    for (const k of ['horno', 'chamba', 'spa']) if (c?.eco?.[k]) c.eco[k].fin = Math.min(c.eco[k].fin, t);
    try { casa.tick(); } catch {} cambio();
  };
  btn.onclick = () => hoja.classList.add('abierto');
  hoja.querySelector('#aj-cerrar').onclick = () => hoja.classList.remove('abierto');
  hoja.onclick = (e) => { if (e.target === hoja) hoja.classList.remove('abierto'); };
  hoja.querySelector('#aj-borrar').onclick = (e) => {
    if (e.target.dataset.seguro !== '1') { e.target.dataset.seguro = '1'; e.target.textContent = 'Toca otra vez para confirmar'; setTimeout(() => { e.target.dataset.seguro = ''; e.target.textContent = 'Borrar mi progreso'; }, 4000); return; }
    localStorage.removeItem(LLAVE); location.reload();
  };
}
document.addEventListener('DOMContentLoaded', menuAjustes);
if (document.readyState !== 'loading') menuAjustes();

// ---------- interfaz móvil: barra de pestañas abajo + hoja deslizable + chip de galletas ----------
function interfazMovil() {
  if (!matchMedia('(max-width: 800px), (max-height: 520px)').matches) return;
  const aside = document.querySelector('aside'), pest = document.querySelector('#pestanas'), esc = document.querySelector('#escena');
  if (!aside || !pest || document.getElementById('asa')) return;
  const asa = Object.assign(document.createElement('div'), { id: 'asa' }); aside.prepend(asa);
  document.body.append(pest);
  const chip = Object.assign(document.createElement('div'), { id: 'm-galletas' }); esc.append(chip);
  const fuente = document.getElementById('galletas');
  const poner = () => { chip.textContent = '🍪 ' + (fuente?.textContent ?? '0'); };
  poner(); new MutationObserver(poner).observe(fuente, { childList: true, characterData: true, subtree: true });
  const cerrar = () => { aside.classList.remove('abierta'); pest.classList.remove('hoja-abierta'); };
  asa.onclick = cerrar; esc.addEventListener('pointerdown', () => { if (aside.classList.contains('abierta')) cerrar(); });
  pest.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (aside.classList.contains('abierta') && b.dataset.p === pest.dataset.ult) { cerrar(); pest.dataset.ult = ''; return; }
    pest.dataset.ult = b.dataset.p; aside.classList.add('abierta');
  }, true);
}
document.addEventListener('DOMContentLoaded', () => setTimeout(interfazMovil, 0));
if (document.readyState !== 'loading') setTimeout(interfazMovil, 0);

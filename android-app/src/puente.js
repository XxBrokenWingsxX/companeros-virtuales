// Puente Android: hace de window.app (lo que en Windows hace main.js + preload-cuarto.js)
// usando la misma lógica de la casita (app/src/casa.js) y guardando en localStorage.
import { crearCasa, cambiosCompa } from '../../app/src/casa.js';
import { HUECOS } from '../../app/renderer/ropa-nombres.js';
import { crearCliente } from './red-cliente.js';
import { sanear as sanearCasa } from '../../app/src/visitas.js';
import { crearSonidos } from '../../app/renderer/sonidos.js';
import { elegir as elegirCartita } from '../../app/src/cartitas.js';
import { entradas, sinVer } from '../../app/src/novedades.js';
import NOVEDADES from '../../app/novedades.json';
import ZONAS from '../../app/src/zonas.js';
import ZONAS_DATOS from '../../app/zonas.json';
import TEMAS_JSON from '../temas-movil.json';

// Mundo único en el cel: solo las zonas que funcionan sin la PC (tienda con su mostrador y estantes). Las que dependen de Windows
// (compu, recuerdos, sala de compañeros) no se dibujan aquí; apagable: MOVIL.mundoUnico
// De cada zona, solo los objetos que funcionan sin la PC. Fuera: los juegos (son ventanas de Windows), la puerta y el timbre de la sala
// (mueven compas entre escritorio y casita), guirnalda/cajita/corcho/baúl (actúan sobre el escritorio de Windows).
const OBJETOS_MOVIL = { tienda: null, gestion: ['ajustes'], salaCompas: { fuera: ['puerta', 'timbre', 'guirnalda', 'cajita', 'corcho', 'bauljuguetes'] } };
// cuartos fijos que dependen de Windows: no se muestran en el cel
const SOLO_PC = ['cuartocompu', 'recuerdos'];
const zonasMovil = () => {
  const D = JSON.parse(ZONAS_DATOS), zonas = {};
  for (const [k, f] of Object.entries(OBJETOS_MOVIL)) zonas[k] = { ...D.zonas[k], objetos: D.zonas[k].objetos.filter((o) => (Array.isArray(f) ? f.includes(o.id) : f?.fuera ? !f.fuera.includes(o.id) : true)) };
  return { objetos: ZONAS.paraCasita({ ...D, zonas }), atajos: ZONAS.atajos(D).filter((a) => a.id === 'mascotas') };
};

const LLAVE = 'cv.vida';
const INSTALACION_NUEVA = !localStorage.getItem(LLAVE);   // antes de que la casita guarde nada
const vidaInicial = () => ({ galletas: 12, pets: {}, amistad: {}, juegos: { carrerasGanadas: 0, escondidas: 0 } });
let vida;
try { vida = { ...vidaInicial(), ...JSON.parse(localStorage.getItem(LLAVE) || '{}') }; } catch { vida = vidaInicial(); }
const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(vida)); } catch {} };
// ajustes de la casita: los mismos valores por omisión que Windows
const LLAVE_AJ = 'cv.ajustes';
const PRUEBAS = { activo: false };
// ajustes propios de Android (apagables): ahorro 'auto' | 'si' | 'no'; avisar de versiones nuevas
const MOVIL = { tema: 'auto', mundoUnico: true, ahorro: 'auto', avisarActualizacion: true, novedades: true, burbuja: false, burbujaKind: 'capi', sonidos: true, tiernos: true, volumen: 60, girar: true, visitas: true, cartitas: true, compas: ['capi', 'tibu', 'zana'] };
try { Object.assign(MOVIL, JSON.parse(localStorage.getItem('cv.movil') || '{}')); } catch {}
const guardarMovil = () => { try { localStorage.setItem('cv.movil', JSON.stringify(MOVIL)); } catch {} };
// ---------- colores: claro / intermedio / oscuro (android-app/temas-movil.json); 'auto' sigue el modo oscuro del teléfono ----------
const TEMAS = JSON.parse(TEMAS_JSON).temas;
const temaId = () => (TEMAS[MOVIL.tema] ? MOVIL.tema : matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
const temaVista = () => { const id = temaId(), t = TEMAS[id]; return { id: 'movil-' + id, nombre: t.nombre, cuarto: t.vars, cuartoOscuro: {}, panel: t.vars, panelOscuro: {}, quieto: false, adornos: false, adornosDatos: {} }; };
function aplicarColores() {
  const t = TEMAS[temaId()], r = document.documentElement;
  for (const [k, v] of Object.entries(t.vars)) r.style.setProperty(k, v);
  r.style.colorScheme = t.oscuro ? 'dark' : 'light'; r.dataset.temaMovil = temaId();
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.vars['--fondo']);
}
aplicarColores();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!TEMAS[MOVIL.tema]) { aplicarColores(); setTimeout(() => avisarTodos(), 0); } });
try { Object.assign(PRUEBAS, JSON.parse(localStorage.getItem('cv.pruebas') || '{}')); } catch {}
const AJUSTES = { apilarLibre: true, ventanasNuevas: true, lamparasSoloNoche: true, arbustosFijos: true, busquedaTienda: true, ranaViva: true, ventanasEditables: true, objetosSpa: true, lucesManuales: true, fondosVentana: true, usanMuebles: true, closet: true, menuCompa: true, ropaEnCasa: true, coloresCama: true, galletasAuto: true, herramientas: true };
try { Object.assign(AJUSTES, JSON.parse(localStorage.getItem(LLAVE_AJ) || '{}')); } catch {}
// 4.8: se elige quién vive en la casita (los tres de siempre conservan su id y su nombre)
const NOMBRES = { capi: 'Capi', tibu: 'Tibu', zana: 'Zana', cala: 'Calabaza', flan: 'El Pomposo', yemita: 'Guevito', bolita: 'Balli', serpi: 'Serpi', murloc: 'Murlocito', mailo: 'Mailo' };
const MASCOTAS = Object.entries(NOMBRES).map(([k, nombre]) => ({ id: k, kind: k, nombre }));
// 4.6: nombre y ropa de cada compa (en la PC viven en sus ajustes; aquí, en el teléfono)
const COMPAS = {};
try { Object.assign(COMPAS, JSON.parse(localStorage.getItem('cv.compas') || '{}')); } catch {}
const mascotas = () => MASCOTAS.filter((m) => MOVIL.compas.includes(m.id)).map((m) => ({ ...m, ...COMPAS[m.id], xp: vida.pets?.[m.id]?.xp || 0 }));
const oyentes = [];
const casa = crearCasa({ vida: () => vida, guardar, avisar: () => setTimeout(avisarTodos, 0), ajuste: () => AJUSTES });

const noche = () => { const h = new Date().getHours(); return h >= 22 || h < 8; };
function datos(extra = {}) {
  const v = casa.vista();
  const piezas = v.piezas.filter((p) => !(p.seto && AJUSTES.arbustosFijos === false) && !(p.spaFijo && AJUSTES.objetosSpa === false));
  const cuartos = MOVIL.mundoUnico === false ? v.cuartos : Object.fromEntries(Object.entries(v.cuartos).map(([k, c]) => [k, SOLO_PC.includes(k) ? { ...c, abierto: false, oculto: true } : c]));
  return { ...v, cuartos, piezas, ajustesCasa: { ...AJUSTES, volumen: AJUSTES.sonidoAire === false ? 0 : 60 }, galletas: vida.galletas || 0, noche: noche(), escondidos: false, aqui: true, mascotas: mascotas(), sinPanel: true, tema: temaVista(), tiendaClara: true, ...(MOVIL.mundoUnico === false ? {} : { mundo: 'unico', zonas: { ...zonasMovil(), datos: { salaCompas: { encendida: false, filas: [], cojines: {} } } } }), ...extra };
}
function avisarTodos() { const d = datos(); for (const cb of oyentes) cb(d); }
const cambio = (extra) => { guardar(); setTimeout(avisarTodos, 0); return datos(extra); };
const conCasa = (fn) => (...a) => { const r = fn(...a); return cambio(r?.error ? { error: r.error } : r && typeof r === 'object' ? { ...r } : {}); };
const obj = (c) => (c && typeof c === 'object' ? c : {});

// botón "atrás" de Android: cierra la capa de arriba (menú de puerta, ajustes, hoja) y solo al final sale de la app
const capas = []; let ignorarAtras = 0;
function abrirCapa(cerrar) { if (capas.includes(cerrar)) return; capas.push(cerrar); history.pushState({ cv: capas.length }, ''); }
function capaCerrada(cerrar) { const i = capas.indexOf(cerrar); if (i < 0) return; capas.splice(i, 1); ignorarAtras++; history.back(); }
addEventListener('popstate', () => { if (ignorarAtras > 0) { ignorarAtras--; return; } const c = capas.pop(); if (c) c(); });
casa.casa();
setInterval(() => { try { casa.tick(); avisarTodos(); } catch {} }, 20000);

window.app = {
  cuarto: {
    inicio: async () => datos(),
    comprar: async (...a) => conCasa((t, c) => casa.comprar(String(t), String(c)))(...a),
    mover: async (...a) => conCasa((id, c) => { const r = casa.mover(String(id), obj(c)); if (c && c.contar) casa.evento('decorar'); return r; })(...a),
    puerta: async (...a) => conCasa((c, x) => casa.moverPuerta(String(c), obj(x)))(...a),
    ventana: async (...a) => conCasa((c, x) => casa.moverVentana(String(c), obj(x)))(...a),
    luz: async (...a) => conCasa((m) => casa.luz(String(m)))(...a),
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
    compa: async (...a) => conCasa((id, c) => { const k = String(id); COMPAS[k] = { ...COMPAS[k], ...cambiosCompa(COMPAS[k] || {}, c, HUECOS) }; try { localStorage.setItem('cv.compas', JSON.stringify(COMPAS)); } catch {} return { ok: true }; })(...a),
    galleta: async (...a) => conCasa((id) => casa.darGalleta(String(id)))(...a),
    mimar: async (...a) => conCasa((id) => casa.mimar(String(id)))(...a),
    alCambiar: (cb) => oyentes.push(cb),
  },
  visitas: { lista: async () => (MOVIL.visitas === false ? [] : red.emparejados().map((e) => ({ id: e.id, nombre: e.nombre, conectada: true }))), pedir: (id) => visitarPC(String(id)) },
  loadModel: async (cual) => new Uint8Array(await (await fetch(cual === 'nuevo' ? '../assets/capi-nuevo.glb' : '../assets/capi.glb')).arrayBuffer()),
  accion: () => {},
  zona: async (z, a) => (z === 'compas' && a === 'lista' ? { compas: mascotas().map((m) => ({ id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio || 'ninguno', xp: m.xp || 0, activo: false })) } : { error: 'Eso solo está en la compu' }),
  mensajero: { pide: async () => null, entregadas: async () => ({}) },
};
// ---------- sonidos tiernos (los mismos soniditos y voces de Windows; WebAudio, sin archivos). Apagable: MOVIL.sonidos ----------
const mundoSonido = { get general() { return { sonidos: MOVIL.sonidos !== false, sonidosTiernos: MOVIL.tiernos !== false, balbuceo: MOVIL.sonidos !== false, volumen: MOVIL.volumen ?? 60, balbuceoVol: 60 }; }, dnd: false, protector: false };
const sonar = crearSonidos(mundoSonido);
const SUENA = { comprar: 'campana', vender: 'pop', luz: 'pop', poner: 'pop', guardar: 'pop', sembrar: 'pop', regar: 'pop', cosechar: 'gana', hornear: 'campana', cobrarHorno: 'llega', banar: 'wii', chamba: 'llega', desbloquear: 'gana', estilo: 'pop', ventana: 'pop', puerta: 'pop', compa: 'pop', galleta: 'nam', mimar: 'wii', mover: 'pop' };
const HABLA = { galleta: '¡ñam ñam, gracias!', mimar: '¡mimitos, qué rico!', cosechar: '¡qué bonito huerto!' };
for (const [k, f] of Object.entries(window.app.cuarto)) {
  if (!SUENA[k] || typeof f !== 'function') continue;
  window.app.cuarto[k] = async (...a) => {
    const r = await f(...a);
    try {
      if (r?.error) sonar('error');
      else if (k !== 'mover' || a[1]?.contar) {   // arrastrar un mueble solo suena al soltarlo en su lugar
        sonar(SUENA[k]);
        const m = HABLA[k] && mascotas().find((x) => x.id === String(a[0]));
        if (m) sonar.habla({ kind: m.kind, cfg: { nombre: m.nombre } }, HABLA[k]);
      }
    } catch {}
    return r;
  };
}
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
  ['ventanasEditables', 'Editar las ventanas', 'Agrega, quita, ensancha y pon cortinas; apagado: una por cuarto.'],
  ['fondosVentana', 'Fondos en las ventanas', 'Paisajes animados, tus dibujos o fotos.'],
  ['lucesManuales', 'Elegir la iluminación', 'Día o noche a mano y apagar cada lámpara.'],
  ['objetosSpa', 'Repisa y toalla del spa', 'Quítalas si prefieres el spa despejado.'],
  ['usanMuebles', 'Los compas usan los muebles', 'Sauna, baño y garrafón de agua.'],
  ['closet', 'Clóset interactivo', 'Tócalo o suelta un compa encima para vestirlo.'],
  ['menuCompa', 'Menú de cada compa', 'Tócalo: nombre, galleta, caricia y ropa. También se arrastra.'],
  ['ropaEnCasa', 'Ver su ropa en la casita', 'Los compas traen puesto lo que les elijas.'],
  ['coloresCama', 'Colores de la cama', 'Sábanas y almohadas a tu gusto.'],
  ['climatizacion', 'Ventiladores y minisplit', 'Echan aire y se apagan solos si no hay nadie.'],
  ['sonidoAire', 'Sonido del aire', 'Un zumbido suave mientras andan.'],
  ['jueguitos', 'Jueguitos en la tele', 'La tele y el monitor muestran jueguitos (no en modo ahorro).'],
  ['galletasAuto', 'Los compas cosechan y hornean solos', 'Rinde la mitad, máximo 24 galletas al día.'],
  ['herramientas', 'Azada y trinche en el huerto', 'Las usan cuando trabajan los cultivos.'],
];
function menuAjustes() {
  const css = document.createElement('style');
  css.textContent = `#aj-btn{position:fixed;right:10px;top:calc(var(--sa-t,0px) + 10px);z-index:20;width:44px;height:44px;border-radius:50%;font-size:22px;padding:0;background:var(--panel,#fff);box-shadow:0 4px 14px rgba(90,50,60,.18)}
#aj{position:fixed;inset:0;z-index:30;display:none;background:rgba(58,46,57,.45);align-items:flex-end;justify-content:center}#aj.abierto{display:flex}
@media (orientation:landscape) and (max-height:520px){#aj{align-items:center;padding:calc(var(--sa-t,0px) + 8px) calc(var(--sa-r,0px) + 8px) calc(var(--sa-b,0px) + 8px) calc(var(--sa-l,0px) + 8px)}#aj .aj-hoja{border-radius:22px;max-height:100%}}
#aj .aj-cab{position:sticky;top:-16px;z-index:3;display:flex;align-items:center;justify-content:space-between;background:var(--panel,#fff);margin:-16px -16px 6px;padding:12px 12px 8px 16px;border-bottom:1px solid var(--borde)}#aj .aj-cab h2{margin:0}#aj-x{flex:none;width:44px;height:44px;border-radius:50%;padding:0;font-size:20px;display:grid;place-items:center;background:var(--boton);color:var(--tinta);border:1px solid var(--borde)}#aj .aj-hoja{background:var(--panel,#FFFDFB);color:var(--tinta,#3A2E39);width:min(520px,100%);max-height:calc(100dvh - var(--sa-t,0px) - 12px);overflow-y:auto;border-radius:20px 20px 0 0;position:relative;padding:16px 16px calc(var(--sa-b,0px) + 18px)}
#aj h2{margin:0 0 4px;font-size:20px;text-transform:none;letter-spacing:0}#aj label{display:flex;gap:12px;align-items:center;padding:12px 4px;border-bottom:1px solid var(--borde,#EBD5C6)}#aj label:last-child{border-bottom:0}#aj h3.aj-sec{margin:6px 0 8px;font-size:15px}.aj-tema{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}.aj-tema button{flex:1 1 auto;min-height:44px;border:2px solid var(--borde);border-radius:14px;background:var(--boton);color:var(--tinta);font-size:15px}.aj-tema button.on{border-color:var(--rosa);background:var(--rosa);color:#fff!important;font-weight:700}
#aj label span{flex:1}#aj small{display:block;color:var(--suave,#6B5A6E)}#aj input[type=checkbox]{accent-color:var(--rosa);border-radius:8px}#aj select,#aj input[type=text]{background:var(--boton);color:var(--tinta);border:2px solid var(--borde);border-radius:12px;padding:6px 10px;min-height:40px}#aj input{width:24px;height:24px}#aj .fila{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}`;
  document.head.append(css);
  const btn = Object.assign(document.createElement('button'), { id: 'aj-btn', textContent: '⚙️', title: 'Ajustes' });
  const hoja = document.createElement('div'); hoja.id = 'aj'; hoja.innerHTML = `<div class="aj-hoja"><h2>⚙️ Ajustes</h2><h3 class="aj-sec">🎨 Colores</h3><div id="aj-tema" class="aj-tema" role="radiogroup" aria-label="Colores de la interfaz"></div><div id="aj-lista"></div><h2 style="margin-top:14px">🏠 Quién vive en la casita</h2><div id="aj-compas"></div><h2 style="margin-top:14px">🫧 Compa flotante</h2>
<label><span>Mostrar un compa sobre otras apps<small id="aj-b-txt">Se arrastra con el dedo y un toque abre la app. Apagado por omisión.</small></span><input type="checkbox" id="aj-b"></label>
<label><span>¿Cuál compa?</span><select id="aj-b-kind"></select></label>
<div class="fila"><button id="aj-b-bat">🔋 Ajustes de batería del teléfono</button></div>
<p class="pista">Si tu teléfono es Huawei: en Batería → Inicio de aplicaciones elige esta app y deja "Administrar manualmente" con todo activado, para que Android no cierre al compa.</p>
<h2 style="margin-top:14px">💻 Mi PC</h2>
<p class="pista" id="aj-pc-txt">Sincroniza tu casita y galletas con la app de la PC por la Wi-Fi de casa. Sin nube. Apagado por omisión.</p>
<div class="fila"><button id="aj-pc-buscar">🔎 Buscar mi PC</button><button id="aj-pc-sync" style="display:none">🔄 Sincronizar ahora</button><button id="aj-pc-olvidar" style="display:none">Olvidar PC</button></div>
<div id="aj-pc-lista"></div>
<label><span>Escribir la IP a mano<small>Por si tu router no deja encontrarla (ej. 192.168.1.20)</small></span><input type="text" id="aj-pc-ip" placeholder="192.168.1.20:47821" style="width:140px;height:34px"></label>
<div class="fila"><button id="aj-pc-ipbtn">Emparejar con esa IP</button></div>
<h2 style="margin-top:14px">🔔 Sonidos</h2>
<label><span>Sonidos y balbuceos<small>Soniditos al comprar, cosechar, dar galletas y mimar.</small></span><input type="checkbox" id="aj-son"></label>
<label><span>Voces tiernas<small>Más agudas y dulces.</small></span><input type="checkbox" id="aj-tierno"></label>
<label><span>Volumen</span><input type="range" min="10" max="100" step="10" id="aj-vol" style="width:140px;height:34px"></label>
<div class="fila"><button id="aj-son-prueba">▶️ Probar</button></div>
<h2 style="margin-top:14px">🎥 Cámara</h2>
<label><span>Girar la vista<small>Con dos dedos (como una perilla) o con los botones ⟲ ⟳ de abajo a la izquierda.</small></span><input type="checkbox" id="aj-giro"></label>
<h2 style="margin-top:14px">🏠 Visitas y cartitas</h2>
<label><span>Visitar la casita de mi PC<small>Aparece en la pestaña de visitas cuando estás emparejada. Solo se mira.</small></span><input type="checkbox" id="aj-vis"></label>
<label><span>Recibir cartitas<small>Una sorpresa al día. Se piden a tu PC emparejada cuando hay Wi-Fi de casa.</small></span><input type="checkbox" id="aj-cartas"></label>
<h2 style="margin-top:14px">🔋 Batería y versión</h2>
<label><span>Modo ahorro<small>Baja la calidad (sin suavizado, resolución normal) para gastar menos batería.</small></span><select id="aj-ahorro"><option value="auto">Automático (batería baja)</option><option value="si">Siempre</option><option value="no">Nunca</option></select></label>
<label><span>Avisarme de versiones nuevas<small>Revisa en internet al abrir (máximo cada 6 horas) y te deja bajar el APK nuevo.</small></span><input type="checkbox" id="aj-upd"></label>
<label><span>Contarme las novedades<small>Una ventanita con los cambios después de actualizar.</small></span><input type="checkbox" id="aj-nov"></label>
<div class="fila"><button id="aj-buscar">🔄 Buscar versión nueva</button><button id="aj-vernov">✨ Ver novedades</button></div><p class="pista" id="aj-ver"></p>
<h2 style="margin-top:14px">🧪 Modo de prueba</h2><label><span>Activar modo de prueba<small>Para probar todo rápido. Apagado por omisión.</small></span><input type="checkbox" id="aj-prueba"></label><div id="aj-prueba-bt" class="fila" style="display:none"><button id="aj-g1">+1,000 🍪</button><button id="aj-g2">+100,000 🍪</button><button id="aj-ti">⏩ Terminar esperas</button></div><div class="fila"><button id="aj-cerrar" class="primario">Listo</button><button id="aj-borrar">Borrar mi progreso</button></div><p class="pista">Compañeros virtuales para Android · versión de prueba A1. Todo se guarda solo en este teléfono.</p></div>`;
  document.body.append(btn, hoja);
  const lista = hoja.querySelector('#aj-lista');
  for (const [k, titulo, ayuda] of OPCIONES) {
    const l = document.createElement('label'); l.innerHTML = `<span>${titulo}<small>${ayuda}</small></span><input type="checkbox">`;
    const c = l.querySelector('input'); c.checked = AJUSTES[k] !== false;
    c.onchange = () => { AJUSTES[k] = c.checked; try { localStorage.setItem(LLAVE_AJ, JSON.stringify(AJUSTES)); } catch {} avisarTodos(); };
    lista.append(l);
  }
  for (const m of MASCOTAS) {
    const l = document.createElement('label'); l.innerHTML = `<span>${m.nombre}</span><input type="checkbox">`;
    const c = l.querySelector('input'); c.checked = MOVIL.compas.includes(m.id);
    c.onchange = () => { MOVIL.compas = c.checked ? [...MOVIL.compas, m.id] : MOVIL.compas.filter((x) => x !== m.id); guardarMovil(); avisarTodos(); };
    hoja.querySelector('#aj-compas').append(l);
  }
  const sel = hoja.querySelector('#aj-ahorro'), upd = hoja.querySelector('#aj-upd');
  sel.value = MOVIL.ahorro; upd.checked = !!MOVIL.avisarActualizacion;
  sel.onchange = () => { MOVIL.ahorro = sel.value; guardarMovil(); sessionStorage.removeItem('cv.ahorroListo'); location.reload(); };
  upd.onchange = () => { MOVIL.avisarActualizacion = upd.checked; guardarMovil(); };
  hoja.querySelector('#aj-ver').textContent = 'Versión de prueba · compilación ' + (window.CV_BUILD || 'local').slice(0, 7);
  hoja.querySelector('#aj-buscar').onclick = async (e) => { e.target.textContent = 'Buscando…'; const r = await buscarActualizacion(true); e.target.textContent = r === 'nueva' ? '¡Hay una nueva! Mira abajo' : r === 'igual' ? '✓ Ya tienes la última' : 'No pude revisar (¿sin internet?)'; };
  const nov = hoja.querySelector('#aj-nov');
  nov.checked = MOVIL.novedades !== false;
  nov.onchange = () => { MOVIL.novedades = nov.checked; guardarMovil(); };
  hoja.querySelector('#aj-vernov').onclick = () => verNovedades(entradas(NOV, VERSION));
  burbujaUI(hoja);
  pcUI(hoja);
  extrasUI(hoja);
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
  const cierraAj = () => hoja.classList.remove('abierto');
  const cerrarAj = () => { cierraAj(); capaCerrada(cierraAj); };
  btn.onclick = () => { hoja.classList.add('abierto'); abrirCapa(cierraAj); };
  { const x = Object.assign(document.createElement('button'), { id: 'aj-x', textContent: '✕', title: 'Cerrar', ariaLabel: 'Cerrar ajustes' }); x.onclick = () => cerrarAj(); { const h = hoja.querySelector('.aj-hoja'), titulo = h.querySelector('h2'), cab = Object.assign(document.createElement('div'), { className: 'aj-cab' }); cab.append(titulo, x); h.prepend(cab); } }   // ✕ siempre a la vista (la hoja es larga)
  { // selector de colores: Automático / Claro / Intermedio / Oscuro (se guarda en MOVIL.tema y se aplica a todo al instante)
    const caja = hoja.querySelector('#aj-tema'), op = [['auto', '📱 Automático'], ...Object.entries(TEMAS).map(([k, t]) => [k, ({ claro: '☀️', medio: '🌤️', oscuro: '🌙' }[k] || '🎨') + ' ' + t.nombre])];
    const pinta = () => { for (const b of caja.children) { const on = b.dataset.t === (TEMAS[MOVIL.tema] ? MOVIL.tema : 'auto'); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); } };
    for (const [k, txt] of op) caja.append(Object.assign(document.createElement('button'), { textContent: txt, role: 'radio', onclick: () => { MOVIL.tema = k; guardarMovil(); aplicarColores(); avisarTodos(); pinta(); } })), (caja.lastChild.dataset.t = k);
    pinta();
  }
  window.cvAbrirAjustes = () => btn.onclick();   // los objetos de ajustes de la casita abren esta hoja (ver abrirPant en cuarto.js)
  hoja.querySelector('#aj-cerrar').onclick = cerrarAj;
  hoja.onclick = (e) => { if (e.target === hoja) cerrarAj(); };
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
  const cierraHoja = () => aside.classList.remove('abierta');
  const cerrar = () => { cierraHoja(); capaCerrada(cierraHoja); };
  const cab = Object.assign(document.createElement('div'), { id: 'aside-cab' }), tit = Object.assign(document.createElement('b'), { id: 'aside-tit' }), equis = Object.assign(document.createElement('button'), { id: 'aside-x', textContent: '✕', title: 'Cerrar', ariaLabel: 'Cerrar' });
  cab.append(tit, equis); aside.prepend(cab); asa.after?.(cab); aside.prepend(asa);
  asa.onclick = cerrar; equis.onclick = cerrar; esc.addEventListener('pointerdown', () => { if (aside.classList.contains('abierta')) cerrar(); });
  pest.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (aside.classList.contains('abierta') && b.dataset.p === pest.dataset.ult) { cerrar(); pest.dataset.ult = ''; return; }
    pest.dataset.ult = b.dataset.p; tit.textContent = b.textContent.trim(); aside.classList.add('abierta'); abrirCapa(cierraHoja);
  }, true);
}
// la fila de cuartos se desliza: botón › que lo dice y la pestaña del cuarto actual siempre a la vista
function filaCuartos() {
  const fila = document.getElementById('cuartos'); if (!fila || document.getElementById('cuartos-sig')) return;
  const sig = Object.assign(document.createElement('button'), { id: 'cuartos-sig', textContent: '›', title: 'Más cuartos', ariaLabel: 'Más cuartos' });
  sig.onclick = () => fila.scrollBy({ left: fila.clientWidth * .6, behavior: 'smooth' });
  fila.parentElement.append(sig);
  const ver = () => { const hay = fila.scrollWidth - fila.clientWidth - fila.scrollLeft > 6; sig.style.display = hay ? '' : 'none'; fila.classList.toggle('con-mas', hay); };
  fila.addEventListener('scroll', ver, { passive: true }); addEventListener('resize', ver);
  new MutationObserver(() => { fila.querySelector('.actual')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); ver(); }).observe(fila, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  ver();
}
// con un menú o la charla de la tienda abiertos, los letreros 3D de los objetos se esconden (no se encimen ni queden bajo el panel)
function rotulosConMenu() {
  const vigila = ['menu-puerta', 'charla'].map((id) => document.getElementById(id)).filter(Boolean), aside = document.querySelector('aside');
  const f = () => { const zg = window.__cuarto?.zonaG; if (!zg) return; const abierto = vigila.some((e) => !e.classList.contains('oculto')) || aside?.classList.contains('abierta'); if (zg.visible === abierto) { zg.visible = !abierto; window.__cuarto?.pedirCuadro?.(); } };
  const mo = new MutationObserver(f); for (const e of [...vigila, aside].filter(Boolean)) mo.observe(e, { attributes: true, attributeFilter: ['class'] });
  setInterval(f, 700);
}
document.addEventListener('DOMContentLoaded', () => setTimeout(() => { filaCuartos(); rotulosConMenu(); }, 100));
if (document.readyState !== 'loading') setTimeout(() => { filaCuartos(); rotulosConMenu(); }, 100);
document.addEventListener('DOMContentLoaded', () => setTimeout(interfazMovil, 0));
if (document.readyState !== 'loading') setTimeout(interfazMovil, 0);

// ---------- cámara táctil: un dedo en el piso vacío mueve la vista, dos dedos acercan/alejan, doble toque reinicia ----------
(() => {
  let cam = null, pedir = () => {}, arrastrando = () => false, lienzo = null;
  const vista = { zoom: 1, x: 0, z: 0, giro: 0 };
  const P0 = [6.5, 7.2, 10.5], T0 = [-0.3, 1, -0.6];
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  function aplicar() {
    if (!cam) return;
    const V = cam.position.constructor, asp = cam.aspect || 1;
    const dir = new V(P0[0] - T0[0], P0[1] - T0[1], P0[2] - T0[2]).applyAxisAngle(new V(0, 1, 0), MOVIL.girar === false ? 0 : vista.giro);
    const hondo = window.cvHondo || 0;                          // el jardín es más profundo (lo pone cuarto.js)
    const ajuste = lim(1.25 / asp, 1, 2) * vista.zoom * (1 + hondo * 0.09);   // en vertical se aleja para que quepa todo el cuarto
    const t = new V(T0[0] + vista.x, T0[1], T0[2] + hondo / 2 + vista.z);
    cam.position.copy(t).addScaledVector(dir, ajuste); cam.lookAt(t);
    cam.fov = asp < 1.5 ? Math.min(46, 34 * 1.5 / asp) : 34;
  }
  const girarPor = (d) => { vista.giro = lim(vista.giro + d, -0.9, 0.8); aplicar(); cam.updateProjectionMatrix(); pedir(); };   // más allá se vería la casa por detrás de las paredes
  window.cvGiro = girarPor;
  window.cvCamaraListo = (o) => { cam = o.camara; pedir = o.pedir; arrastrando = o.arrastrando; lienzo = o.lienzo; enganchar(); aplicar(); };
  window.cvCamaraAjustar = aplicar;
  function enganchar() {
    const dedos = new Map(); let d0 = 0, z0 = 1, a0 = 0, g0 = 0, ultimo = 0;
    lienzo.addEventListener('pointerdown', (e) => {
      if (arrastrando()) return;
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) { const [a, b] = [...dedos.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = vista.zoom; a0 = Math.atan2(b[1] - a[1], b[0] - a[0]); g0 = vista.giro; }
      const t = Date.now(); if (dedos.size === 1 && t - ultimo < 320) { vista.zoom = 1; vista.x = 0; vista.z = 0; vista.giro = 0; aplicar(); cam.updateProjectionMatrix(); pedir(); } ultimo = t;
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (!dedos.has(e.pointerId) || arrastrando()) return;
      const [px, py] = dedos.get(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) {
        const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d0 > 10) vista.zoom = lim(z0 * d0 / d, 0.45, 1.5);
        if (MOVIL.girar !== false) { let da = Math.atan2(b[1] - a[1], b[0] - a[0]) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) > 0.05) vista.giro = lim(g0 + da, -0.9, 0.8); }   // girar los dedos gira la casita
      } else if (dedos.size === 1) {
        const dist = cam.position.distanceTo(new cam.position.constructor(T0[0] + vista.x, T0[1], T0[2] + vista.z));
        const k = 2 * dist * Math.tan(cam.fov * Math.PI / 360) / lienzo.clientHeight;      // metros por píxel
        const dx = (e.clientX - px) * k, dy = (e.clientY - py) * k;
        const gi = MOVIL.girar === false ? 0 : vista.giro, cg = Math.cos(gi), sg = Math.sin(gi);
        const gira = ([x, z]) => [x * cg + z * sg, -x * sg + z * cg];   // la misma rotación que lleva la cámara
        const f = gira([-0.52, -0.85]), r = gira([0.85, -0.52]);   // hacia el fondo y hacia la derecha, sobre el piso
        vista.x = lim(vista.x - r[0] * dx + f[0] * dy * 2, -6, 6);
        vista.z = lim(vista.z - r[1] * dx + f[1] * dy * 2, -5, 5);
      }
      aplicar(); cam.updateProjectionMatrix(); pedir();
    });
    const fin = (e) => dedos.delete(e.pointerId);
    lienzo.addEventListener('pointerup', fin); lienzo.addEventListener('pointercancel', fin);
  }
})();

// ---------- toque fantasma: el toque que abre el menú de la puerta/ventana no debe elegir la opción que queda bajo el dedo ----------
(() => {
  let abiertoEn = 0;
  const enganchar = () => {
    const m = document.getElementById('menu-puerta'); if (!m) return;
    let visible = !m.classList.contains('oculto');
    const cierraMenu = () => m.classList.add('oculto');
    new MutationObserver(() => { const v = !m.classList.contains('oculto'); if (v && !visible) { abiertoEn = Date.now(); abrirCapa(cierraMenu); } if (!v && visible) capaCerrada(cierraMenu); visible = v; }).observe(m, { attributes: true, attributeFilter: ['class'] });
    const bloquear = (e) => { if (Date.now() - abiertoEn < 450 && m.contains(e.target)) { e.stopImmediatePropagation(); e.preventDefault(); } };
    for (const t of ['click', 'pointerup', 'pointerdown', 'mouseup', 'mousedown', 'touchend']) m.addEventListener(t, bloquear, true);
  };
  document.addEventListener('DOMContentLoaded', enganchar);
  if (document.readyState !== 'loading') enganchar();
})();

// ---------- modo ahorro: es el "modo tostadora" de Windows (?t=1: sin suavizado, resolución 1x, sombras simples) ----------
(async () => {
  const tiene = new URLSearchParams(location.search).get('t') === '1';
  let quiero = MOVIL.ahorro === 'si';
  if (MOVIL.ahorro === 'auto' && navigator.getBattery) { try { const b = await navigator.getBattery(); quiero = !b.charging && b.level < 0.25; } catch {} }
  if (quiero !== tiene && !sessionStorage.getItem('cv.ahorroListo')) { sessionStorage.setItem('cv.ahorroListo', '1'); location.replace(location.pathname + (quiero ? '?t=1' : '')); }
})();

// ---------- actualización: compara la compilación instalada con la última del repositorio y deja bajar el APK ----------
const APK = 'https://github.com/XxBrokenWingsxX/companeros-virtuales/raw/android-app-apk/cv-casita-debug.apk';
async function buscarActualizacion(manual) {
  try {
    if (!window.CV_BUILD) return manual ? 'error' : 'nada';
    const r = await fetch('https://api.github.com/repos/XxBrokenWingsxX/companeros-virtuales/commits/android-app-apk', { cache: 'no-store' });
    if (!r.ok) return 'error';
    const msg = (await r.json()).commit?.message || '';
    const ultima = (msg.match(/([0-9a-f]{40})/) || [])[1];
    if (!ultima) return 'error';
    localStorage.setItem('cv.updRevisado', String(Date.now()));
    if (ultima === window.CV_BUILD) return 'igual';
    avisoActualizacion(); return 'nueva';
  } catch { return 'error'; }
}
function avisoActualizacion() {
  if (document.getElementById('upd')) return;
  const d = document.createElement('div'); d.id = 'upd';
  d.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(var(--sa-t,0px) + 100px);z-index:25;background:var(--panel,#fff);color:var(--tinta,#333);border-radius:16px;padding:10px 12px;box-shadow:0 6px 22px rgba(0,0,0,.25);display:flex;gap:8px;align-items:center';
  d.innerHTML = '<span style="flex:1">✨ Hay una versión nueva</span><button class="primario" id="upd-ir">Bajar</button><button id="upd-no">Luego</button>';
  document.body.append(d);
  d.querySelector('#upd-ir').onclick = () => { location.href = APK; };
  d.querySelector('#upd-no').onclick = () => d.remove();
}
setTimeout(() => { const ult = +localStorage.getItem('cv.updRevisado') || 0; if (MOVIL.avisarActualizacion && Date.now() - ult > 6 * 3600e3) buscarActualizacion(false); }, 4000);

// ---------- ventanita "¿Qué hay de nuevo?" (una vez tras actualizar) ----------
const NOV = JSON.parse(NOVEDADES), VERSION = entradas(NOV, '999.0.0')[0].version;
function verNovedades(l) {
  const el = (tag, texto, estilo = '') => { const e = document.createElement(tag); e.textContent = texto; e.style.cssText = estilo; return e; };
  const fondo = el('div', '', 'position:fixed;inset:0;z-index:40;background:rgba(58,46,57,.45);display:grid;place-items:center');
  const caja = el('div', '', 'background:var(--panel,#fff);color:var(--tinta,#333);border-radius:20px;padding:16px;width:min(420px,90vw);max-height:80vh;overflow-y:auto');
  caja.append(el('h2', '✨ ¿Qué hay de nuevo?', 'margin:0;text-transform:none;letter-spacing:0'));
  for (const n of l) { const ul = el('ul', '', 'padding-left:20px'); ul.append(...n.cambios.map((c) => el('li', c, 'margin:4px 0'))); caja.append(el('h3', `${n.titulo} · ${n.version}`), ul); }
  const ok = el('button', '¡Listo!'); ok.className = 'primario';
  const quitar = () => fondo.remove();
  ok.onclick = () => { quitar(); capaCerrada(quitar); };
  caja.append(ok); fondo.append(caja); document.body.append(fondo); abrirCapa(quitar);
}
setTimeout(() => {
  if (localStorage.getItem('cv.novedadesVista') === VERSION) return;
  const l = INSTALACION_NUEVA || MOVIL.novedades === false ? [] : sinVer(NOV, VERSION, localStorage.getItem('cv.novedadesVista'));
  localStorage.setItem('cv.novedadesVista', VERSION);
  if (l.length) verNovedades(l);
}, 1500);

// ---------- compa flotante (servicio nativo Android; ver nativo/) ----------
const Burbuja = () => window.Capacitor?.Plugins?.Burbuja;
async function burbujaSincronizar(pedirSiFalta) {
  const B = Burbuja(); if (!B) return 'nada';
  const e = await B.estado();
  if (!MOVIL.burbuja) { if (e.activa) await B.detener(); return 'apagada'; }
  if (!e.permiso) { if (pedirSiFalta) await B.pedirPermiso(); return 'sin-permiso'; }
  if (!e.activa) await B.iniciar({ kind: MOVIL.burbujaKind, ahorro: MOVIL.ahorro === 'si' || new URLSearchParams(location.search).get('t') === '1' });
  return 'activa';
}
function burbujaUI(hoja) {
  const chk = hoja.querySelector('#aj-b'), sel = hoja.querySelector('#aj-b-kind'), txt = hoja.querySelector('#aj-b-txt');
  sel.append(...MASCOTAS.map((m) => new Option(m.nombre, m.id)));
  chk.checked = !!MOVIL.burbuja; sel.value = MOVIL.burbujaKind;
  const pinta = (r) => { txt.textContent = r === 'sin-permiso' ? 'Falta un permiso: activa "Mostrar sobre otras apps" para esta app y vuelve aquí.' : r === 'activa' ? 'Flotando. Arrástralo; un toque abre la app.' : 'Se arrastra con el dedo y un toque abre la app. Apagado por omisión.'; };
  if (!Burbuja()) { chk.disabled = sel.disabled = true; txt.textContent = 'Solo disponible en la app instalada en el teléfono.'; return; }
  chk.onchange = async () => { MOVIL.burbuja = chk.checked; guardarMovil(); pinta(await burbujaSincronizar(true)); };
  sel.onchange = async () => { MOVIL.burbujaKind = sel.value; guardarMovil(); if (MOVIL.burbuja) { await Burbuja().detener(); pinta(await burbujaSincronizar(false)); } };
  hoja.querySelector('#aj-b-bat').onclick = () => Burbuja().ajustesBateria();
  burbujaSincronizar(false).then(pinta);
}
// al volver de la pantalla de permisos, arranca la burbuja si ya se concedió
document.addEventListener('visibilitychange', () => { if (!document.hidden && MOVIL.burbuja) burbujaSincronizar(false); });
setTimeout(() => { if (MOVIL.burbuja) burbujaSincronizar(false); }, 3000);

// ---------- sincronizar con la PC (protocolo de red de casa; ver red-cliente.js y app/src/sincronizar.js) ----------
const red = crearCliente({ nombre: 'Celular', guardar: (e) => { try { localStorage.setItem('cv.red', JSON.stringify(e)); } catch {} }, cargar: () => { try { return JSON.parse(localStorage.getItem('cv.red') || 'null'); } catch { return null; } } });
const PARTES_SYNC = ['galletas', 'amistad', 'juegos', 'casa'];
const ultimoSync = () => +localStorage.getItem('cv.ultimoSync') || 0;
async function sincronizarConPC(eq) {
  const c = await red.conectar(eq, { alMensaje: (m) => { if (m.t === 'progreso-datos') esperando?.(m); } });
  let esperando = null;
  try {
    const respuesta = new Promise((ok, mal) => { esperando = ok; setTimeout(() => mal(new Error('La PC no contestó. ¿Tiene la app abierta?')), 20000); });
    const mia = {}; for (const k of PARTES_SYNC) if (vida[k] !== undefined) mia[k] = JSON.parse(JSON.stringify(vida[k]));
    await c.enviar({ t: 'progreso-sync', vida: mia, sabe: 480 });   // = SABE de app/src/sincronizar.js
    const r = await respuesta;
    if (r.error) throw new Error(r.error.includes('apagada') ? 'En la PC activa «Sincronizar el progreso con mi celular» en Ajustes (red).' : r.error);
    localStorage.setItem('cv.vida.respaldo', JSON.stringify(vida));   // copia de seguridad antes de aplicar lo mezclado
    Object.assign(vida, r.vida); guardar(); localStorage.setItem('cv.ultimoSync', String(Date.now())); avisarTodos();
    return r.resumen;
  } finally { c.cerrar(); }
}
function pcUI(hoja) {
  const $ = (q) => hoja.querySelector(q), txt = $('#aj-pc-txt'), lista = $('#aj-pc-lista');
  const pinta = () => {
    const eq = red.emparejados()[0];
    $('#aj-pc-sync').style.display = $('#aj-pc-olvidar').style.display = eq ? '' : 'none';
    $('#aj-pc-buscar').style.display = $('#aj-pc-ipbtn').parentElement.style.display = eq ? 'none' : '';
    const t = ultimoSync();
    txt.textContent = eq ? `Emparejado con «${eq.nombre}». ${t ? 'Última sincronización: ' + new Date(t).toLocaleString() : 'Aún no has sincronizado.'}` : 'Sincroniza tu casita y galletas con la app de la PC por la Wi-Fi de casa. Sin nube. En la PC debes activar «Sincronizar el progreso con mi celular».';
  };
  pinta();
  const emparejar = async (host, puerto) => {
    const caja = document.createElement('div');
    caja.style.cssText = 'position:fixed;inset:0;z-index:40;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px';
    caja.innerHTML = '<div style="background:var(--panel,#fff);color:var(--tinta,#333);border-radius:20px;padding:18px;max-width:360px;text-align:center"><h2 style="margin:0 0 6px">Emparejar con tu PC</h2><p id="e-t">Conectando…</p><div id="e-c" style="font-size:40px;font-weight:800;letter-spacing:3px;margin:8px 0"></div><div id="e-b" class="fila" style="justify-content:center"></div></div>';
    document.body.append(caja);
    const t = caja.querySelector('#e-t'), cod = caja.querySelector('#e-c'), bt = caja.querySelector('#e-b');
    try {
      const r = await red.emparejar(host, puerto, {
        alCodigo: (c, nombre) => { cod.textContent = c; t.textContent = `¿Ves el MISMO número en la PC (${nombre})?`; },
        confirmar: () => new Promise((ok) => { bt.innerHTML = '<button class="primario" id="e-si">Sí, es el mismo</button><button id="e-no">No</button>'; bt.querySelector('#e-si').onclick = () => { bt.innerHTML = ''; t.textContent = 'Confirma también en la PC…'; ok(true); }; bt.querySelector('#e-no').onclick = () => ok(false); }),
      });
      t.textContent = r.ok ? '¡Listo! Emparejadas.' : 'No se emparejó.'; cod.textContent = '';
    } catch (e) { t.textContent = e.message || 'No se pudo emparejar.'; cod.textContent = ''; }
    bt.innerHTML = '<button class="primario" id="e-ok">Cerrar</button>'; bt.querySelector('#e-ok').onclick = () => { caja.remove(); pinta(); };
  };
  $('#aj-pc-buscar').onclick = async (e) => {
    const N = window.Capacitor?.Plugins?.Descubrir; if (!N) { txt.textContent = 'Buscar solo funciona en la app instalada. Escribe la IP a mano.'; return; }
    e.target.textContent = 'Buscando…'; lista.innerHTML = '';
    try {
      let { equipos, error } = await N.buscar();
      let escaneo = false;
      if (!equipos.length) { e.target.textContent = 'Buscando en toda la red…'; const r2 = await N.escanear({ puerto: 47821 }); equipos = r2.equipos || []; escaneo = true; error = error || r2.error; }
      if (!equipos.length) lista.textContent = 'No encontré ninguna PC' + (error ? ' (' + error + ')' : '') + '. Revisa que la app de la PC esté abierta, que estén en la MISMA Wi-Fi y que sea la versión 4.1.0 o más nueva. Puedes escribir la IP a mano.';
      for (const q of equipos) { const b = Object.assign(document.createElement('button'), { textContent: '💻 ' + (q.equipo || q.nombre) + ' · ' + q.host + ':' + q.puerto + (escaneo ? ' (por escaneo)' : '') }); b.style.margin = '4px 4px 0 0'; b.onclick = () => emparejar(q.host, q.puerto); lista.append(b); }
    } catch (err) { lista.textContent = 'No pude buscar: ' + (err.message || err); }
    e.target.textContent = '🔎 Buscar mi PC';
  };
  $('#aj-pc-ipbtn').onclick = () => { const [ip, p] = $('#aj-pc-ip').value.trim().split(':'); if (/^[\w.-]+$/.test(ip || '')) emparejar(ip, Number(p) || 47821); };   // acepta 192.168.1.20 o 192.168.1.20:47822
  $('#aj-pc-sync').onclick = async (e) => {
    e.target.textContent = 'Sincronizando…'; e.target.disabled = true;
    try { const r = await sincronizarConPC(red.emparejados()[0]); txt.textContent = `✓ Listo. Galletas: ${r?.galletas?.final ?? '?'} · muebles nuevos: ${r?.mueblesNuevos ?? 0}`; setTimeout(pinta, 5000); }
    catch (err) { txt.textContent = '⚠️ ' + (err.message || err); }
    e.target.textContent = '🔄 Sincronizar ahora'; e.target.disabled = false;
  };
  $('#aj-pc-olvidar').onclick = (e) => {
    if (e.target.dataset.seguro !== '1') { e.target.dataset.seguro = '1'; e.target.textContent = 'Toca otra vez para olvidarla'; setTimeout(() => { e.target.dataset.seguro = ''; e.target.textContent = 'Olvidar PC'; }, 4000); return; }
    red.olvidar(red.emparejados()[0].id); e.target.dataset.seguro = ''; e.target.textContent = 'Olvidar PC'; pinta();
  };
}

// ---------- visitar la casita de la PC (solo mirar; protocolo casa-pide / casa-datos de app/src/visitas.js) ----------
async function visitarPC(id) {
  const eq = red.emparejados().find((e) => e.id === id);
  if (!eq) return { error: 'Esa PC ya no está emparejada.' };
  let c = null;
  try {
    let listo = null;
    const datos = new Promise((ok) => { listo = ok; });
    c = await red.conectar(eq, { alMensaje: (m) => { if (m.t === 'casa-datos') listo(m); } });
    await c.enviar({ t: 'casa-pide', sabe: 480 });   // = SABE de app/src/sincronizar.js
    const m = await Promise.race([datos, new Promise((ok) => setTimeout(() => ok(null), 8000))]);
    if (!m) return { error: 'Nadie abrió la puerta. ¿La PC tiene la app abierta?' };
    if (m.error) return { error: m.error === 'ritmo' ? 'Acabas de visitar esa casa, espera unos segundos.' : 'Esa compu no pudo abrirte la puerta ahorita.' };
    const vista = sanearCasa(m.casa);   // todo lo que llega de la red se vuelve a limpiar aquí
    if (!vista) return { error: 'La casa llegó rara y no pude mostrarla.' };
    try { casa.evento('visita-hecha'); guardar(); } catch {}
    return { ok: true, casa: vista };
  } catch (e) { return { error: 'No pude llegar a la PC (' + (e.message || e) + '). ¿Están en la misma Wi-Fi?' }; }
  finally { try { c?.cerrar(); } catch {} }
}

// ---------- botones para girar la vista, ajustes extra y cartitas ----------
function botonesGiro() {
  const caja = document.createElement('div'); caja.className = 'giro-botones';
  caja.style.cssText = 'position:fixed;left:10px;bottom:calc(var(--sa-b,0px) + var(--barra,58px) + 70px);z-index:20;display:flex;flex-direction:column;gap:8px';
  for (const [txt, d, tt] of [['⟲', -0.2, 'Girar a la izquierda'], ['⟳', 0.2, 'Girar a la derecha']]) {
    const b = Object.assign(document.createElement('button'), { textContent: txt, title: tt }); b.style.cssText = 'width:44px;height:44px;border-radius:50%;font-size:22px;padding:0;background:var(--panel,#fff);box-shadow:0 4px 14px rgba(90,50,60,.18)';
    b.onclick = () => window.cvGiro?.(d); caja.append(b);
  }
  document.body.append(caja);
  window.cvGiroBotones = () => { caja.style.display = MOVIL.girar === false ? 'none' : 'flex'; };
  window.cvGiroBotones();
}
document.addEventListener('DOMContentLoaded', botonesGiro);
if (document.readyState !== 'loading') botonesGiro();

function extrasUI(hoja) {
  const $ = (q) => hoja.querySelector(q);
  const casilla = (id, k, alCambiar) => { const c = $(id); c.checked = MOVIL[k] !== false; c.onchange = () => { MOVIL[k] = c.checked; guardarMovil(); alCambiar?.(); }; };
  casilla('#aj-son', 'sonidos'); casilla('#aj-tierno', 'tiernos'); casilla('#aj-giro', 'girar', () => window.cvGiroBotones?.()); casilla('#aj-vis', 'visitas'); casilla('#aj-cartas', 'cartitas');
  const vol = $('#aj-vol'); vol.value = MOVIL.volumen ?? 60; vol.onchange = () => { MOVIL.volumen = Number(vol.value); guardarMovil(); sonar('pop'); };
  $('#aj-son-prueba').onclick = () => { sonar('campana'); setTimeout(() => sonar.habla({ kind: MOVIL.burbujaKind || 'capi', cfg: { nombre: '' } }, '¡Hola, hola, qué gusto verte por aquí!'), 700); };
}

// ---------- cartitas: una sorpresa al día. El texto vive en la PC (cartitas-para-enviar.json), nunca en el repo; aquí solo se guarda lo que llegó ----------
const limpiarCartas = (l) => (Array.isArray(l) ? l : []).map((c) => (typeof c === 'string' ? { texto: c } : c)).filter((c) => c && typeof c.texto === 'string' && c.texto.trim()).slice(0, 60).map((c) => ({ texto: c.texto.trim().slice(0, 300), fecha: /^\d\d-\d\d$/.test(c.fecha || '') ? c.fecha : '' }));
const leerJSON = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? def; } catch { return def; } };
async function pedirCartitas() {
  const eq = red.emparejados()[0];
  if (!eq || MOVIL.cartitas === false || Date.now() - (+localStorage.getItem('cv.cartitasPedidas') || 0) < 12 * 3600e3) return;
  let c = null;
  try {
    let llego = null; const p = new Promise((ok) => { llego = ok; });
    c = await red.conectar(eq, { alMensaje: (m) => { if (m.t === 'cartitas') llego(m); } });
    localStorage.setItem('cv.cartitasPedidas', String(Date.now()));
    await c.enviar({ t: 'cartitas-pide' });
    const m = await Promise.race([p, new Promise((ok) => setTimeout(() => ok(null), 6000))]);
    const l = m ? limpiarCartas(m.cartas) : [];
    if (l.length) { localStorage.setItem('cv.cartitas', JSON.stringify(l)); await c.enviar({ t: 'entregado', que: 'cartitas' }); }
  } catch {} finally { try { c?.cerrar(); } catch {} }
}
function mostrarCartita(texto) {
  const el = (tag, txt, estilo = '') => { const e = document.createElement(tag); e.textContent = txt; e.style.cssText = estilo; return e; };
  const fondo = el('div', '', 'position:fixed;inset:0;z-index:45;background:rgba(58,46,57,.5);display:grid;place-items:center');
  const caja = el('div', '', 'background:#FFF6F0;color:var(--tinta,#3A2E39);border-radius:20px;padding:18px;width:min(380px,88vw);max-height:78vh;overflow-y:auto;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.3)');
  const ok = el('button', 'Guardar con cariño 💗'); ok.className = 'primario';
  const quitar = () => fondo.remove();
  ok.onclick = () => { quitar(); capaCerrada(quitar); };
  caja.append(el('div', '💌', 'font-size:34px'), el('h2', 'Una cartita para ti', 'margin:4px 0 10px;text-transform:none;letter-spacing:0'), el('p', texto, 'font-size:17px;line-height:1.45;white-space:pre-wrap'), ok);
  fondo.append(caja); document.body.append(fondo); abrirCapa(quitar);
}
function revisarCartita() {
  if (MOVIL.cartitas === false) return;
  const cartas = leerJSON('cv.cartitas', []); if (!cartas.length) return;
  const estado = leerJSON('cv.cartitasEstado', {});
  const t = elegirCartita(cartas, estado);
  if (t) { localStorage.setItem('cv.cartitasEstado', JSON.stringify(estado)); mostrarCartita(t); }
}
setTimeout(async () => { await pedirCartitas(); setTimeout(revisarCartita, 1500); }, 12000);

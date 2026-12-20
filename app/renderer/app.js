// Ventana de las mascotas: bucle de animación, ratón, interacciones entre mascotas,
// partículas, globos de texto y todo lo que se dibuja encima del escritorio.
import { Escena3D } from './escena3d.js';
import { crearReacciones } from './reacciones.js';
import { crearSonidos } from './sonidos.js';
import { crearJuguetes } from './juguetes.js';
import { crearJuegos } from './juegos.js';
import { crearPuzles } from './puzles.js';
import { crearRedVisual } from './red-visual.js';
import { crearExtras } from './extras.js';
import { crearRitmo } from './ritmo.js';
import { crearIA } from './ia.js';
import { crearVida } from './vida.js';
import { crearAmistades } from './amistades.js';
import { crearSocial } from './social.js';
import { crearHabitantes } from './habitantes.js';
import { crearEscritorioVivo } from './escritorio-vivo.js';

// Fuera de Electron (pruebas en navegador) usamos un "escritorio" falso
const desk = window.desk || {
  setIgnoreMouse() {}, ropaActual() {}, pulsoRaton() {}, onCommand() {}, guardarVida() {}, migrar() {}, accion() {},
  loadModel: async (cual) => new Uint8Array(await (await fetch(cual === 'nuevo' ? '../assets/capi-nuevo.glb' : '../assets/capi.glb')).arrayBuffer()),
  inicio: async () => ({ ajustes: null, vida: null, estado: {} }),
  poner: async () => {}, guardarFoto: async () => {}, eco: async () => ({ galletas: 0, textos: [] }),
  red: { aceptar() {}, rechazar() {}, abrirArchivo() {}, regreso() {} },
};

const shadowCanvas = document.getElementById('sombras');
const glCanvas = document.getElementById('capi');
const fxCanvas = document.getElementById('escena');
const sctx = shadowCanvas.getContext('2d');
const ctx = fxCanvas.getContext('2d');
// Si el equipo no tiene WebGL, todo se dibuja en 2D y la app sigue funcionando.
let escena3d = null;
try { escena3d = new Escena3D(glCanvas, { baja: new URLSearchParams(location.search).get('t') === '1' }); } catch (err) {
  console.error('Sin WebGL, las mascotas van en 2D:', err);
  for (const sp of Object.values(SPECIES)) sp.is3d = false;
}

const tostadora = () => !!world.ajustes?.sistema?.tostadora;
const world = {
  W: 0, H: 0, ground: 0,
  pets: [], particles: [],
  desk, ajustes: null, general: {}, vida: { galletas: 0, pets: {}, amistad: {}, juegos: {} },
  dnd: false, protector: false, juego: null, toast: null,
  spawn(type, x, y) {
    if (tostadora() && this.particles.length > 40) return;   // modo tostadora: pocas partículas a la vez
    const p = { type, x, y, vx: rand(-20, 20), vy: rand(-70, -40), life: 0, max: rand(1.4, 2.2), rot: rand(-0.4, 0.4), size: rand(9, 14) };
    if (type === 'star') { const a = rand(0, Math.PI * 2), s = rand(120, 260); p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s - 120; p.max = 0.9; }
    if (type === 'z') { p.vx = rand(8, 22); p.vy = -28; p.max = 2.4; p.size = 13; }
    if (type === 'note') { p.vx = rand(-25, 25); p.vy = rand(-90, -60); p.max = 1.8; p.size = 20; p.glyph = Math.random() < 0.5 ? '♪' : '♫'; p.color = pick(['#7C5CFF', '#FF5C8A', '#2BB3D9', '#FFB020']); }
    if (type === 'gota') { p.vx = rand(-40, 40); p.vy = rand(-120, -60); p.max = 0.9; p.size = 5; }
    if (type === 'copo') { p.vx = rand(-15, 15); p.vy = rand(30, 60); p.max = 14; p.size = rand(8, 14); }
    if (type === 'polvo') { p.vx = rand(-50, 50); p.vy = rand(-45, -15); p.max = rand(0.6, 1.1); p.size = rand(6, 11); }
    this.particles.push(p);
  },
  burst(type, x, y, n) { if (tostadora()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) this.spawn(type, x + rand(-18, 18), y + rand(-8, 8)); },
  // dice algo la mascota más cercana (o sale un aviso abajo si no hay ninguna libre)
  decir(texto, x = null) {
    const ps = world.pets.filter((p) => !p.oculto && !p.dragged);
    if (ps.length) {
      const p = x == null ? ps[Math.floor(Math.random() * ps.length)] : ps.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
      p.say(texto, 3, true);
    } else world.toast = { texto, t: 3.5 };
  },
  guardarVida() { clearTimeout(world._tv); world._tv = setTimeout(guardarVidaYa, 1500); },
  // reloj de la app (las pruebas lo adelantan con relojExtra para simular un día entero)
  relojExtra: 0,
  ahora() { return new Date(Date.now() + world.relojExtra); },
};
window.__mascotas = world; // para depurar desde las DevTools
world.__escena = escena3d;

function guardarVidaYa() {
  if (!world.listo) return;   // todavía no llega lo guardado: no lo pisamos
  for (const p of world.pets) if (p.cfg.id && !p.visitante) world.vida.pets[p.cfg.id] = { ...world.vida.pets[p.cfg.id], hambre: +p.hambre.toFixed(3), energia: +p.energy.toFixed(3) };
  desk.guardarVida(world.vida);
}

world.sonar = crearSonidos(world);
const juguetes = crearJuguetes(world);
const juegos = crearJuegos(world);
const puzles = crearPuzles(world);
world.puzles = puzles;   // para las pruebas
const redVisual = crearRedVisual(world);
const extras = crearExtras(world);
const habitantes = crearHabitantes(world, { recordatorio: extras.recordatorio });
world.habitantes = habitantes;
const escritorioVivo = crearEscritorioVivo(world);
world.escritorioVivo = escritorioVivo;
const ritmo = crearRitmo(world);
const ia = crearIA(world);
world.ia = ia;
const vidaMod = crearVida(world);
const amistadesVivas = crearAmistades(world);
const socialVivo = crearSocial(world);
world.ganar = vidaMod.ganar; world.carino = vidaMod.carino; world.nivel = vidaMod.info;
world.__vida = vidaMod;

// "Dibujo 3D más liviano": en pantallas muy escaladas (150 %, 200 %) las capas de dibujo no pasan de 1.5x
let dprUsado = 0;
const dprEfectivo = () => { const d = window.devicePixelRatio || 1; return world.ajustes?.sistema?.ahorroCanvas !== false ? Math.min(d, 1.5) : d; };
function resize() {
  const dpr = dprUsado = world.dpr = dprEfectivo();
  world.W = window.innerWidth; world.H = window.innerHeight;
  world.ground = world.H - 4;
  for (const c of [shadowCanvas, fxCanvas]) { c.width = world.W * dpr; c.height = world.H * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
  escena3d?.resize(world.W, world.H, dpr);
  juguetes.colocar();
  for (const p of world.pets) { if (!p.ausente) p.x = clamp(p.x, p.w / 2, world.W - p.w / 2); if (!p.air && !p.dragged) p.y = p.suelo; }
}
window.addEventListener('resize', resize);
resize();

// ---------- mascotas según los ajustes ----------
function sincronizarMascotas() {
  const activos = (world.ajustes?.mascotas || []).filter((m) => m.activo && SPECIES[m.kind]);
  for (const p of [...world.pets]) {
    if (p.visitante) continue;
    const cfg = activos.find((m) => m.id === p.cfg.id);
    if (!cfg) {   // la desactivaron: se despide con estrellitas
      world.burst('star', p.x, p.y - p.h / 2, 5);
      world.pets.splice(world.pets.indexOf(p), 1);
      if (p === drag?.pet) drag = null;
      p.endMode();
      continue;
    }
    p.aplicarCfg(cfg);
  }
  for (const cfg of activos) {
    if (world.pets.some((p) => p.cfg.id === cfg.id)) continue;
    const p = new Pet(cfg.kind, 0, world, cfg);
    const [a, b] = p.limites();
    p.x = rand(a, b);
    const v = world.vida.pets?.[cfg.id];
    if (v) { p.hambre = v.hambre ?? p.hambre; p.energy = v.energia ?? p.energy; }
    world.pets.push(p);
  }
}

function aplicarAjustes(a) {
  world.ajustes = a;
  world.general = a.general;
  registrarExternos();
  sincronizarMascotas();
}
// cambió la lista de modelos propios (uno nuevo, otro con ajustes distintos o uno quitado): se sueltan los dibujos para rehacerlos
function refrescarExternos() {
  if (escena3d) {
    for (const cual of Object.keys(escena3d.scans)) if (cual.startsWith('ext:')) escena3d.soltarEscaneo(cual);
    for (const [id, o] of [...escena3d.objs]) { if (world.pets.find((p) => p.id === id)?.sp?.ext) { escena3d.scene.remove(o.outer); escena3d.objs.delete(id); escena3d.liberar(o); } }
  }
  aplicarAjustes(world.ajustes);
  for (const p of world.pets) if (SPECIES[p.kind]) p.sp = SPECIES[p.kind];
}
// modelos propios (.glb): se registran como especies mientras el ajuste general.modelosExternos esté prendido
function registrarExternos() {
  registrarModelosExternos(world.general?.modelosExternos === false ? [] : world.modelosExt || []);
  if (!escena3d) for (const sp of Object.values(SPECIES)) if (sp.ext) sp.is3d = false;   // sin WebGL se dibujan en 2D
}

function ponerNoMolestar(v) {
  if (world.dnd === v) return;
  world.dnd = v;
  for (const p of world.pets) {
    if (p.oculto || p.ocupada || p.dragged) continue;
    if (v) { p.endMode(); p.bubble = null; if (!p.air && p.state !== 'sleep') p.setState('idle', rand(0.2, 1.5)); }
    else if (p.state === 'sleep') p.wake('¡buenas! ya estamos de vuelta');
  }
}

// ---------- arranque ----------
const onMedia = crearReacciones(world);
window.__simularMedio = onMedia; // para probar desde las DevTools

(async () => {
  const ini = await desk.inicio();
  world.modelosExt = ini.modelos || [];
  if (ini.vida) world.vida = { ...world.vida, ...ini.vida };
  world.vida.juegos ||= {}; world.vida.pets ||= {}; world.vida.amistad ||= {};
  // la versión de prueba guardaba la lista en el navegador; se pasa al archivo una vez
  try {
    const viejo = JSON.parse(localStorage.getItem('mascotas'));
    if (Array.isArray(viejo)) { desk.migrar(viejo); localStorage.removeItem('mascotas'); }
  } catch {}
  aplicarAjustes(ini.ajustes || { mascotas: ['capi', 'tibu', 'flan'].map((k, i) => ({ id: 'd' + i, kind: k, nombre: SPECIES[k].nombre, activo: true, tam: 'mediano', accesorio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70 })), general: { sonidos: true, volumen: 60, tamGeneral: 1 }, juguetes: {}, notas: [] });
  world.listo = true;
  extras.iniciarBateria();
  extras.cadaMinuto(true);
  if (ini.estado?.pomodoro?.fin) extras.pomodoro(ini.estado.pomodoro);
})();

// los dos escaneos de Capi (el original y el nuevo) se cargan solos cuando alguna mascota los usa (ver Escena3D.pedirEscaneo);
// si uno falla, solo ese se dibuja en 2D
if (escena3d) {
  escena3d.cargador = async (cual) => { const buf = await desk.loadModel(cual); return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); };
  escena3d.alFallar = (cual, err) => {
    const kind = cual.startsWith('ext:') ? 'ext_' + cual.slice(4) : cual === 'nuevo' ? 'capiScan2' : 'capiScan';
    console.error('No se pudo cargar el modelo (' + cual + '), ese se dibuja en 2D:', err); if (SPECIES[kind]) SPECIES[kind].is3d = false;
  };
} else { SPECIES.capiScan.is3d = false; SPECIES.capiScan2.is3d = false; }

// el panel necesita saber qué trae puesto cada compa (disfraces, clima, premios…) para dejar quitar cualquier prenda
let ropaEnviada = '';
setInterval(() => {
  if (!world.listo) return;
  const r = {}; for (const p of world.pets) if (!p.visitante && p.cfg?.id) r[p.cfg.id] = p.ropaCompleta();
  const s = JSON.stringify(r);
  if (s !== ropaEnviada) { ropaEnviada = s; desk.ropaActual?.(r); }
}, 1500);

desk.onCommand((cmd, arg) => {
  switch (cmd) {
    case 'ajustes': aplicarAjustes(arg); break;
    case 'modelos': world.modelosExt = arg || []; refrescarExternos(); break;
    case 'vida': world.vida = { ...world.vida, ...arg }; break;
    case 'eco-aviso': world.decir(arg); break;
    case 'compartir-platillo': {   // 4.11: el platillo del horno se comparte: abrazo grupal y más cariño entre todos
      const ps = world.pets.filter((p) => !p.oculto && !p.visitante);
      ps.forEach((p, i) => setTimeout(() => { if (p.state === 'sleep') p.wake('¡huele rico! 😋'); p.say('¡qué rico, gracias! 🍽️', 2.5); world.burst('heart', p.x, p.top, 3); }, i * 160));
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) sumarAmistad(ps[i], ps[j], 0.03);
      break;
    }
    case 'galletas-auto': {   // 4.8: cosecharon u hornearon solos: uno lo cuenta mientras se come la suya
      const p = world.pets.find((q) => q.free());
      if (!p || world.dnd) { world.decir(arg); break; }
      p.carga = '🍪'; p.setState('comer', 4); world.sonar('nam', p); p.say(arg, 4);
      setTimeout(() => { if (p.carga === '🍪') p.carga = null; }, 4500);
      break;
    }
    case 'media': if (!world.dnd) onMedia(arg); else world.media = { ...(world.media || {}), activo: false }; break;
    case 'no-molestar': ponerNoMolestar(!!arg); break;
    case 'pausa': pausar('oculta', !!arg); break;
    case 'raton-reset': if (!drag) { ignoring = true; hovered = null; } break;   // main volvió a dejar pasar el ratón
    case 'raton-estado': if (!drag) { ignoring = !!arg; if (arg) hovered = null; } break;   // el sondeo de main cambió el modo por su cuenta
    case 'despertar': revisarCiclo(true); break;   // regresó de suspender / desbloqueo
    case 'sleep-all': world.pets.forEach((p) => !p.air && !p.dragged && !p.ocupada && p.sleep()); break;
    case 'wake-all': world.pets.forEach((p) => p.state === 'sleep' && p.wake()); break;
    case 'party': world.pets.forEach((p, i) => setTimeout(() => { if (!p.dragged && !p.oculto && !p.ocupada) { if (p.state === 'sleep') p.wake('¡fiesta!'); p.endMode(); p.jump(rand(650, 850), true); world.burst('heart', p.x, p.top, 3); world.sonar('boing', p); } }, i * 180)); break;
    case 'cumple-compa': {   // 4.10: arg = { compas: [{ id, nombre, anios }], galletas }
      const c = arg?.compas || [];
      world.pets.forEach((p, i) => setTimeout(() => { if (!p.dragged && !p.oculto && !p.ocupada) { if (p.state === 'sleep') p.wake('¡fiesta!'); p.endMode(); p.jump(rand(650, 850), true); world.burst('heart', p.x, p.top, 4); world.sonar('gana', p); } }, i * 180));
      for (const x of c) {
        const p = world.pets.find((q) => q.cfg.id === x.id); if (!p) continue;
        setTimeout(() => { p.say(`¡Hoy cumplo ${x.anios} ${x.anios === 1 ? 'añito' : 'años'}! 🎂`, 5, true); p.carga = '🎂'; setTimeout(() => { if (p.carga === '🎂') p.carga = null; }, 30000); }, 900);
      }
      setTimeout(() => world.pets.find((q) => q.free())?.say(`¡Feliz cumple, ${c.map((x) => x.nombre).join(' y ')}! +${arg?.galletas || 0} 🍪 de regalo`, 4.5, true), 2800);
      break;
    }
    case 'album-anual-listo': setTimeout(() => world.pets.find((q) => q.free())?.say(`¡Ya está tu álbum del ${arg}! 📖 míralo en el panel (Álbum)`, 5, true), 3000); break;
    case 'recordatorio': extras.recordatorio(arg); break;
    case 'pomodoro': extras.pomodoro(arg); break;
    case 'cpu': if (habitantes.activo('cuerpo')) { const d = world.habitat.pc || {}; habitantes.pc({ cpu: arg, ram: d.ram || 0, disco: d.disco || 0 }); } else extras.cpu(arg); break;
    case 'habitat': habitantes.mensaje(arg); break;
    case 'captura': escritorioVivo.posar(); break;
    case 'descarga': extras.descarga(arg); break;
    case 'mensaje': extras.mensaje(arg); break;
    case 'ordenado': extras.ordenado(arg); break;
    case 'compu': extras.compu(arg); break;
    case 'gaming': pausarTodo(!!arg?.activo); if (!arg?.activo) saludoGaming(arg || {}); break;
    case 'lol': resultadoLol(arg || {}); break;
    case 'clima': extras.clima(arg); break;
    case 'foto': extras.foto(); break;
    case 'protector': extras.protector(!!arg); protectorInicio = null; break;
    case 'escondidas': juegos.escondidas(); break;
    case 'carreras': juegos.carreras(); break;
    case 'parejas': case 'simon': case 'vasitos': case 'estrellitas': puzles[cmd](); break;
    case 'pesca': if (world.ajustes?.casa?.pesca !== false) puzles.pesca(); break;
    case 'galleta': juguetes.ponerGalleta(); break;
    case 'aviso': world.decir(arg); break;
    case 'panel-rect': world.panelRect = arg; if (arg && lastMouse && enPanel(lastMouse.x, lastMouse.y) && !drag) { hovered = null; setIgnore(true); } break;
    case 'llamar': { const p = world.pets.find((q) => q.cfg.id === arg && !q.oculto); if (p) { if (p.state === 'sleep') p.wake(); p.jump(700, true); p.say(`¡aquí estoy! soy ${p.nombre}`, 2.5, true); world.sonar('boing', p); } break; }
    case 'red:sale': redVisual.sale(arg); break;
    case 'red:mensaje': redVisual.mensaje(arg); break;
    case 'red:oferta': redVisual.oferta(arg); break;
    case 'red:progreso': redVisual.progreso(arg); break;
    case 'red:recibido': redVisual.recibido(arg); break;
    case 'red:visita': redVisual.visita(arg); break;
    case 'red:regreso': redVisual.regreso(arg); break;
    case 'red:en-espera': redVisual.enEspera(arg); break;
    case 'red:entregado': redVisual.entregado(arg); break;
    case 'red:enviado': redVisual.enviado(arg); break;
  }
});

setInterval(guardarVidaYa, 30000);
window.addEventListener('beforeunload', guardarVidaYa);

// ---------- ratón: mascotas, juguetes, notas y botones ----------
let ignoring = true;
let drag = null;
let hovered = null;
let lastMouse = null;
let clickTimer = null;
let protectorInicio = null;
let zonasActuales = [];

function setIgnore(v) { if (v !== ignoring) { ignoring = v; desk.setIgnoreMouse(v); } }
function petAt(x, y) {
  for (let i = world.pets.length - 1; i >= 0; i--) { const p = world.pets[i]; if (!p.oculto && p.contains(x, y)) return p; }
  return null;
}
// donde está la ventana "Mis compañeros", los clics son para ella y no para las mascotas
const enPanel = (x, y) => { const r = world.panelRect; return !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; };
function zonaAt(x, y) {
  for (let i = zonasActuales.length - 1; i >= 0; i--) { const z = zonasActuales[i]; if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z; }
  return null;
}

// el protector se quita al mover el ratón o tocar una tecla
function salirProtector(e) {
  if (!world.protector) return false;
  if (e.type === 'mousemove') {
    protectorInicio ||= { x: e.clientX, y: e.clientY };
    if (Math.hypot(e.clientX - protectorInicio.x, e.clientY - protectorInicio.y) < 10) return true;
  }
  desk.accion('protector-fin');
  return true;
}
window.addEventListener('keydown', (e) => salirProtector(e));

// la IA de convivencia mira dónde está el cursor (y si hay algo que lo use: arrastre, juguete o panel)
world.cursorInfo = () => lastMouse && { x: lastMouse.x, y: lastMouse.y, drag: !!drag, zona: !!zonaAt(lastMouse.x, lastMouse.y), panel: enPanel(lastMouse.x, lastMouse.y) };

let ultimoPulso = 0, ultimaNota = 0;
function notaRaton(t) { const n = performance.now(); if (n - ultimaNota > 2000) { ultimaNota = n; desk.anotar(t); } }   // al app.log, máx. una vez cada 2 s

window.addEventListener('mousemove', (e) => {
  const t = performance.now();
  if (t - ultimoPulso > 700) { ultimoPulso = t; desk.pulsoRaton(); }   // le avisa a main que el ratón sí llega
  // se perdió el "soltar": no dejar atorado. Pero algunos ratones/controladores mandan buttons=0 en los primeros
  // movimientos de un arrastre real; por eso exige varios seguidos y que ya haya pasado un momento desde el clic.
  if (drag && e.isTrusted) {
    if (e.buttons === 0) {
      drag.sinBoton = (drag.sinBoton || 0) + 1;
      if (drag.sinBoton >= 4 && performance.now() - (drag.t0 || 0) > 250) {
        notaRaton('arrastre soltado: ' + drag.sinBoton + ' movimientos sin botón');
        window.dispatchEvent(new MouseEvent('mouseup'));
      }
    } else drag.sinBoton = 0;
  }
  despertarCuadros();
  if (salirProtector(e)) return;
  const x = e.clientX, y = e.clientY;
  ia.cursor(x, y);
  if (drag?.zona) {
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 6) { drag.moved = true; drag.zona.arrastrar?.inicio?.(); }
    if (drag.moved) {
      drag.zona.arrastrar?.mover?.(x, y, drag);
      const now = performance.now(); drag.hist.push({ x, y, t: now });
      while (drag.hist.length > 2 && now - drag.hist[0].t > 90) drag.hist.shift();
    }
  } else if (drag) {
    const p = drag.pet;
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 6 && !p.ocupada) { drag.moved = true; p.startDrag(); }
    if (drag.moved) {
      p.x = clamp(x - drag.ox, p.w / 2, world.W - p.w / 2);
      p.y = Math.min(world.ground, y - drag.oy);
      const now = performance.now();
      drag.hist.push({ x: p.x, y: p.y, t: now });
      while (drag.hist.length > 2 && now - drag.hist[0].t > 90) drag.hist.shift();
      const h0 = drag.hist[0];
      p.dragVx = now - h0.t > 0 ? ((p.x - h0.x) / (now - h0.t)) * 1000 : 0;
    }
  } else {
    const tapado = enPanel(x, y);
    const z = tapado ? null : zonaAt(x, y);
    hovered = z || tapado ? null : petAt(x, y);
    setIgnore(!z && !hovered);
    fxCanvas.style.cursor = z ? z.cursor || 'pointer' : hovered ? 'grab' : 'default';
    if (hovered && lastMouse && e.buttons === 0 && hovered.contains(lastMouse.x, lastMouse.y)) hovered.petBy(Math.hypot(x - lastMouse.x, y - lastMouse.y));
  }
  lastMouse = { x, y };
});

window.addEventListener('mousedown', (e) => {
  if (salirProtector(e) || e.button !== 0) return;
  if (enPanel(e.clientX, e.clientY)) { notaRaton('clic dentro del panel; lo dejo pasar'); setIgnore(true); return; }
  const z = zonaAt(e.clientX, e.clientY);
  if (z) { drag = { zona: z, t0: performance.now(), sx: e.clientX, sy: e.clientY, ox: e.clientX - z.x, oy: e.clientY - z.y, moved: false, hist: [] }; return; }
  const p = petAt(e.clientX, e.clientY);
  if (!p) { notaRaton('clic sin compa debajo (' + Math.round(e.clientX) + ',' + Math.round(e.clientY) + ')'); return; }
  ia.mimo(p);
  drag = { pet: p, sx: e.clientX, sy: e.clientY, ox: e.clientX - p.x, oy: e.clientY - p.y, moved: false, t0: performance.now(), hist: [] };
  fxCanvas.style.cursor = 'grabbing';
  publicarZonas(true);
});

window.addEventListener('mouseup', () => {
  if (!drag) return;
  const d = drag; drag = null;
  publicarZonas(true);
  const vel = () => {
    const h = d.hist; if (h.length < 2) return [0, 0];
    const a = h[0], b = h[h.length - 1], dt = (b.t - a.t) / 1000;
    return dt > 0 ? [(b.x - a.x) / dt, (b.y - a.y) / dt] : [0, 0];
  };
  if (d.zona) {
    if (!d.moved) d.zona.clic?.(); else d.zona.arrastrar?.soltar?.(...vel());
    return;
  }
  const { pet, moved } = d;
  fxCanvas.style.cursor = 'grab';
  if (!moved) {
    if (juegos.apostar(pet)) return;
    if (pet.alClic) { pet.alClic(); return; }
    // un clic = saltito feliz (o despertar); doble clic = a dormir
    if (clickTimer && clickTimer.pet === pet) {
      clearTimeout(clickTimer.id); clickTimer = null;
      if (pet.ocupada) return;
      if (pet.state === 'sleep') pet.wake(); else if (!pet.air) pet.sleep();
    } else {
      const id = setTimeout(() => { clickTimer = null; pet.poke(); }, 260);
      clickTimer = { pet, id };
    }
    return;
  }
  const [vx, vy] = vel();
  // la velocidad del arrastre se mide en la posición de la mascota
  world.ultimoArrastre = Date.now(); world.carino(pet);
  pet.dizzyNext = Math.hypot(vx, vy) > 1400;   // si lo lanzas fuerte, se marea
  pet.release(vx, vy);
  world.sonar('wii', pet);
});

// ---------- interacciones entre mascotas (y amistades) ----------
const claveAmigos = (a, b) => [a.cfg.id || a.kind + a.id, b.cfg.id || b.kind + b.id].sort().join('|');
world.sumarAmistad = (a, b, n) => sumarAmistad(a, b, n);
world.amistadEntre = (a, b) => amistad(a, b);
function sumarAmistad(a, b, n) {
  if (a.visitante || b.visitante) return;
  const k = claveAmigos(a, b), am = world.vida.amistad;
  am[k] = Math.min(1, (am[k] || 0) + n);
  world.guardarVida();
}
const amistad = (a, b) => world.vida.amistad?.[claveAmigos(a, b)] || 0;

function interactions(dt) {
  const pets = world.pets.filter((p) => !p.oculto);
  for (let i = 0; i < pets.length; i++) {
    for (let j = i + 1; j < pets.length; j++) {
      const a = pets[i], b = pets[j];
      // caer encima de otra: ¡la panza sirve de trampolín!
      for (const [p, q] of [[a, b], [b, a]]) {
        if (!p.air || p.vy <= 0 || q.air || q.dragged || p.cruzando) continue;
        if (Math.abs(p.x - q.x) > (p.w + q.w) * 0.3) continue;
        const top = q.y - q.h * 0.9;
        if (p.prevY <= top && p.y >= top) {
          p.y = top; p.vy = -Math.max(560, p.vy * 0.75); p.vx += (Math.sign(p.x - q.x) || 1) * 170;
          p.setState('happy'); p.expr = 'happy'; p.kick(0.3);
          q.kick(0.4); world.sonar('boing', q);
          if (q.state === 'sleep') q.wake('¡oye, estaba dormido!'); else q.say(pick(FRASES.aplastado), 1.4);
          world.burst('star', q.x, top, 3);
        }
      }
      // panzazo: se acercan corriendo y chocan panzas
      if (a.state === 'approach' && b.state === 'approach' && a.partner === b && Math.abs(a.x - b.x) < (a.w + b.w) * 0.4) {
        const mx = (a.x + b.x) / 2, my = Math.min(a.top, b.top) + 30;
        for (const p of [a, b]) {
          p.partner = null; p.mode = null;
          p.air = true; p.vx = -p.dir * 260; p.vy = -440;
          p.setState('happy'); p.expr = 'happy'; p.kick(0.45);
          p.cooldown = rand(18, 30);
        }
        a.say(pick(FRASES.panzazo), 1.6);
        world.burst('heart', mx, my, 4); world.burst('star', mx, my + 20, 3);
        world.sonar('boing', a);
        sumarAmistad(a, b, 0.04);
        continue;
      }
      // que no se encimen demasiado cuando están quietas
      const overlap = (a.w + b.w) * 0.36 - Math.abs(a.x - b.x);
      const quietas = (p) => !p.air && !p.dragged && p.state !== 'approach' && p.state !== 'sleep' && p.state !== 'carrera' && !p.ocupada;
      if (overlap > 0 && quietas(a) && quietas(b)) {
        const s = (a.x < b.x ? -1 : 1) * Math.min(overlap, 60 * dt);
        a.x = clamp(a.x + s, a.w / 2, world.W - a.w / 2); b.x = clamp(b.x - s, b.w / 2, world.W - b.w / 2);
      }
      if (a.cooldown > 0 || b.cooldown > 0 || world.dnd || world.protector) continue;
      const d = Math.abs(a.x - b.x), am = amistad(a, b);
      const prisa = (0.7 + am * 1.5) * Math.max(a.pers.charla, b.pers.charla);
      if (a.free() && b.free() && d < 280 + am * 300 && Math.random() < dt * prisa) {
        const [lead, other] = Math.random() < 0.5 ? [a, b] : [b, a];
        lead.partner = other; other.partner = lead;
        if (am > 0.45 && Math.random() < 0.3) {
          vidaMod.abrazar(lead, other);
        } else if (Math.random() < 0.55) {
          lead.mode = 'lead'; other.mode = 'follow';
          lead.setState('chat', 2.8); other.setState('chat', 2.8);
          lead.say(am > 0.6 && Math.random() < 0.4 ? `¡${other.nombre}, mi mejor amigo! ♥` : pick(FRASES.saludo), 1.6);
          other.pendingSay = { text: pick(FRASES.respuesta), delay: 1.2 };
          sumarAmistad(a, b, 0.02);
        } else {
          lead.mode = other.mode = 'bump';
          lead.setState('approach', 3); other.setState('approach', 3);
          lead.say('¡panzazo!', 1.2);
        }
      } else {
        // si una duerme, la otra a veces se acurruca a su lado (más si son amigas)
        for (const [p, q] of [[a, b], [b, a]]) {
          if (q.state === 'sleep' && !q.enCama && p.free() && p.energy < 0.8 && Math.random() < dt * (0.05 + am * 0.1)) {
            p.mode = 'nap'; p.cooldown = 30;
            p.setState('walk'); p.hurry = 1.4;
            p.targetX = clamp(q.x + (p.x < q.x ? -1 : 1) * (p.w + q.w) * 0.42, p.w / 2, world.W - p.w / 2);
            p.say(am > 0.5 ? `¿siesta, ${q.nombre}? ♥` : '¿siesta? ¡yo también!', 1.6);
            sumarAmistad(a, b, 0.03);
          }
        }
      }
    }
  }
}

// ---------- dibujo de sombras, partículas y globos ----------
function drawShadow(p) {
  // la sombra cae en el piso de abajo: la ventana donde está parada o, si no, la pantalla
  const piso = p.sobre ? p.sobre.y : (p.air && world.habitantes?.pisoBajo(p)) || world.ground;
  const hgt = Math.max(0, piso - p.y);
  const s = clamp(1 - hgt / 500, 0.35, 1);
  sctx.fillStyle = `rgba(30,20,25,${0.22 * s})`;
  sctx.beginPath(); sctx.ellipse(p.x, piso, p.w * 0.42 * s, 7 * s, 0, 0, Math.PI * 2); sctx.fill();
}

function heartPath(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.3);
  c.bezierCurveTo(x - s * 1.1, y - s * 0.5, x - s * 0.5, y - s * 1.2, x, y - s * 0.55);
  c.bezierCurveTo(x + s * 0.5, y - s * 1.2, x + s * 1.1, y - s * 0.5, x, y + s * 0.3);
}
function starPath(c, x, y, r, rot) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath();
}

function updateParticles(dt) {
  const ps = world.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life += dt;
    if (p.life >= p.max || p.y > world.H + 20) { ps.splice(i, 1); continue; }
    if (p.type === 'star' || p.type === 'gota') p.vy += 500 * dt;
    if (p.type === 'heart' || p.type === 'note') p.vx = Math.sin(p.life * 5 + p.rot * 10) * 25;
    if (p.type === 'copo') p.vx = Math.sin(p.life * 1.5 + p.rot * 10) * 20;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * (p.type === 'star' ? 6 : 0);
  }
}

function drawParticles() {
  for (const p of world.particles) {
    const k = p.life / p.max;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    if (p.type === 'heart') {
      heartPath(ctx, p.x, p.y, p.size * (0.6 + Math.min(1, p.life * 4) * 0.4));
      ctx.fillStyle = '#FF6F91'; ctx.fill(); ctx.strokeStyle = '#C2416A'; ctx.lineWidth = 2; ctx.stroke();
    } else if (p.type === 'star') {
      starPath(ctx, p.x, p.y, 8, p.rot); ctx.fillStyle = '#FFD45C'; ctx.fill(); ctx.strokeStyle = '#C99412'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (p.type === 'note') {
      ctx.font = `bold ${Math.round(p.size)}px "Segoe UI Symbol", "Segoe UI", sans-serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = p.color;
      ctx.strokeText(p.glyph, p.x, p.y); ctx.fillText(p.glyph, p.x, p.y);
    } else if (p.type === 'z') {
      ctx.font = `bold ${Math.round(p.size + k * 10)}px "Segoe UI", sans-serif`;
      ctx.fillStyle = '#6C7BD9'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3;
      ctx.strokeText('z', p.x, p.y); ctx.fillText('z', p.x, p.y);
    } else if (p.type === 'gota') {
      ctx.fillStyle = '#7CC8FF'; ctx.strokeStyle = '#2B7BB9'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - p.size * 1.6); ctx.quadraticCurveTo(p.x + p.size, p.y, p.x, p.y + p.size * 0.6); ctx.quadraticCurveTo(p.x - p.size, p.y, p.x, p.y - p.size * 1.6); ctx.fill(); ctx.stroke();
    } else if (p.type === 'polvo') {
      ctx.globalAlpha *= 0.55; ctx.fillStyle = '#C9BBA8';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k), 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'copo') {
      ctx.font = `${Math.round(p.size)}px "Segoe UI Symbol", sans-serif`; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#9CC9F0'; ctx.lineWidth = 2;
      ctx.strokeText('❄', p.x, p.y); ctx.fillText('❄', p.x, p.y);
    }
  }
  ctx.globalAlpha = 1;
}

function drawBubble(p, hit) {
  const b = p.bubble;
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(b.text).width;
  const bw = tw + 24, bh = 32;
  const { sy } = p.pose();
  const extra = p.letrero ? 60 : 0;
  let bx = clamp(p.x - bw / 2, 6, world.W - bw - 6);
  let by = Math.max(6, p.y - p.h * sy - bh - 18 - extra);
  const a = Math.min(1, b.t * 4);
  ctx.globalAlpha = a;
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#3A2E39'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill(); ctx.stroke();
  const tx = clamp(p.x, bx + 16, bx + bw - 16);
  ctx.beginPath(); ctx.moveTo(tx - 7, by + bh - 1); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh - 1);
  ctx.fill(); ctx.beginPath(); ctx.moveTo(tx - 7, by + bh); ctx.lineTo(tx, by + bh + 9); ctx.lineTo(tx + 7, by + bh); ctx.stroke();
  ctx.fillStyle = '#3A2E39'; ctx.textBaseline = 'middle';
  ctx.fillText(b.text, bx + 12, by + bh / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
  return { bx, by, bw, bh };
}

// botones debajo del globo (recibir un archivo, etc.)
function drawBotones(p, hit) {
  const { sy } = p.pose();
  ctx.font = '700 14px "Segoe UI", sans-serif';
  const anchos = p.botones.map((b) => ctx.measureText(b.texto).width + 26);
  const total = anchos.reduce((a, b) => a + b, 0) + (anchos.length - 1) * 8;
  let x = clamp(p.x - total / 2, 6, world.W - total - 6);
  const y = Math.max(46, p.y - p.h * sy - 14 - 34 + 44);
  p.botones.forEach((b, i) => {
    const w = anchos[i];
    ctx.fillStyle = b.color; ctx.strokeStyle = '#3A2E39'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, 30, 15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#20161F'; ctx.textAlign = 'center'; ctx.fillText(b.texto, x + w / 2, y + 20); ctx.textAlign = 'left';
    hit({ x, y, w, h: 30, cursor: 'pointer', clic: b.clic });
    x += w + 8;
  });
}

function drawEtiqueta(p) {
  const texto = p.visitante ? `${p.nombre} · de ${p.visitante.de.nombre}` : p.nombre;
  ctx.font = '700 12px "Segoe UI", sans-serif';
  const w = ctx.measureText(texto).width + 16, x = clamp(p.x - w / 2, 4, world.W - w - 4), y = p.y - 26;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = p.visitante ? '#7C5CFF' : '#3A2E39'; ctx.beginPath(); ctx.roundRect(x, y, w, 20, 10); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(texto, x + 8, y + 14);
  ctx.globalAlpha = 1;
}

function drawToast(dt) {
  const t = world.toast;
  if (!t) return;
  t.t -= dt; if (t.t <= 0) { world.toast = null; return; }
  ctx.font = '600 15px "Segoe UI", sans-serif';
  const w = ctx.measureText(t.texto).width + 32, x = world.W / 2 - w / 2, y = world.H - 70;
  ctx.globalAlpha = Math.min(1, t.t * 3);
  ctx.fillStyle = 'rgba(58,46,57,.92)'; ctx.beginPath(); ctx.roundRect(x, y, w, 38, 19); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.fillText(t.texto, x + 16, y + 24);
  ctx.globalAlpha = 1;
}

// ---------- bucle ----------
let last = performance.now(), pausado = false, siguiente = null;
// Pausas: con el Modo gaming o con la ventana escondida no se dibuja nada (0 % de CPU y GPU).
const pausas = new Set();
function pausar(motivo, v) {
  if (v) pausas.add(motivo); else pausas.delete(motivo);
  world.pausaGaming = pausas.has('gaming');
  world.pausado = pausas.size > 0;
  if (v) { ritmo.apagar?.(); if (siguiente) { clearTimeout(siguiente); siguiente = null; pausado = true; } return; }
  if (!pausas.size && pausado) { pausado = false; last = performance.now(); requestAnimationFrame(frame); }
}
function pausarTodo(v) { pausar('gaming', v); }
// Cuadros por segundo según lo que pasa: 60 cuando las tocas, cargas o brincan (y al caminar si pides
// "súper fluida"), 30 caminando o respirando, y casi nada cuando todas duermen o no hay ninguna a la vista.
const CAMINANDO = new Set(['walk', 'approach', 'carrera', 'barrer', 'comer']);
// Modo tostadora (PC lenta): mitad de cuadros, y el 3D sin suavizado ni resolución extra (eso lo decide main al cargar la ventana: ?t=1)
const TOSTA_FPS = { 60: 30, 30: 20, 15: 10, 5: 3 };
function fpsObjetivo() { const o = fpsBase(); return tostadora() ? (TOSTA_FPS[o] ?? o) : o; }
function fpsBase() {
  if (drag || hovered || juegos.activo || puzles.activo || world.flash > 0 || world.tomarFoto) return 60;
  let visibles = 0, despiertas = 0;
  const fluida = !!world.ajustes?.sistema?.fluida;
  for (const p of world.pets) {
    if (p.oculto) continue;
    visibles++;
    if (p.air || p.dragged) return 60;
    if (CAMINANDO.has(p.state)) { if (fluida) return 60; despiertas++; continue; }
    if (p.state !== 'sleep') despiertas++;
  }
  if (despiertas || world.particles.length || world.protector) return 30;
  return visibles ? 15 : 5;
}
function programar() {
  const obj = fpsObjetivo();
  if (obj <= 15) siguiente = setTimeout(() => { siguiente = null; requestAnimationFrame(frame); }, 1000 / obj - 8);
  else requestAnimationFrame(frame);
}
// si estaba en cámara lenta y la tocas, despierta al instante
function despertarCuadros() {
  if (!siguiente) return;
  clearTimeout(siguiente); siguiente = null; requestAnimationFrame(frame);
}
function actualizarMundo(dt) {
  world.beat = (world.beat || 0) + dt * ((world.media?.bpm || 100) / 60);
  for (const p of world.pets) p.update(dt);
  interactions(dt);
  ia.actualizar(dt);
  juguetes.actualizar(dt);
  juegos.actualizar(dt);
  puzles.actualizar(dt);
  redVisual.actualizar(dt);
  if (world.listo) { extras.actualizar(dt); habitantes.actualizar(dt); escritorioVivo.actualizar(dt); }
  ritmo.actualizar(dt);
  if (world.listo) { vidaMod.actualizar(dt); amistadesVivas.actualizar(dt); socialVivo.actualizar(dt); }
  updateParticles(dt);
}
// LoL: el resultado viene del cliente de LoL de esta compu, así que ya no hay que preguntar
function resultadoLol(d) {
  const ps = world.pets.filter((q) => !q.oculto && !q.visitante && !q.air);
  const p = ps.find((q) => !q.ocupada) || ps[0];
  if (!p) return;
  if (p.state === 'sleep') p.wake('');
  const kda = `${d.kills}/${d.deaths}/${d.assists}`;
  if (d.gano) {
    p.say(`¡GANASTE${d.campeon ? ' con ' + d.campeon : ''}! 🏆 ${kda}`, 6, true);
    world.sonar('gana', p);
    ps.forEach((q, i) => setTimeout(() => { if (q.state === 'sleep') q.wake(''); if (!q.ocupada || q === p) { q.jump(rand(650, 850), true); world.burst('star', q.x, q.top, 5); } }, i * 160));
    if (d.racha >= 3) setTimeout(() => ps[1]?.say(`¡${d.racha} días seguidos jugando! 🔥`, 3.5, true), 2500);
  } else {
    p.say(pick([`la próxima es tuya${d.campeon ? ', ' + d.campeon + ' te debe una' : ''} 🤗`, '¡estuvo reñida! ven, un apapacho 🤗', 'no pasa nada, ¡a la siguiente! 💪']), 5, true);
    world.burst('heart', p.x, p.top, 8);
    ps.filter((q) => q !== p && !q.ocupada).slice(0, 2).forEach((q) => { if (q.state === 'sleep') q.wake(''); q.goTo(p.x + (q.x < p.x ? -1 : 1) * (p.w * 0.7), (r) => { r.dir = r.x < p.x ? 1 : -1; world.burst('heart', r.x, r.top, 3); r.setState('idle', 2); }, 1.4); });
  }
}

function saludoGaming(d) {
  if (!d.saludo || !(d.minutos >= 3)) return;
  setTimeout(() => {
    const p = world.pets.find((q) => !q.oculto && !q.ocupada && !q.visitante && !q.air) || world.pets[0];
    if (!p) return;
    if (p.state === 'sleep') p.wake('');
    const t = d.minutos >= 60 ? `${Math.floor(d.minutos / 60)} h ${d.minutos % 60 ? (d.minutos % 60) + ' min' : ''}`.trim() : `${d.minutos} min`;
    p.say(`¡jugaste ${t}! ¿ganaste? 🎮`, 12, true); p.jump(600, true); world.sonar('llega', p);
    const yaOcupada = p.ocupada;
    p.ocupada = true;
    const cerrar = () => { p.botones = null; p.ocupada = yaOcupada || false; };
    p.botones = [
      { texto: '¡Sí! 🏆', color: '#FFD45C', clic: () => { cerrar(); p.say('¡eres la mejor! 🏆✨', 3, true); world.pets.forEach((q, i) => setTimeout(() => { if (!q.oculto && !q.ocupada) { q.jump(rand(650, 820), true); world.burst('star', q.x, q.top, 4); } }, i * 150)); world.sonar('gana', p); } },
      { texto: 'Nop 😅', color: '#C9BFCB', clic: () => { cerrar(); p.say('¡la próxima seguro! te doy un apapacho 🤗', 3.5, true); world.burst('heart', p.x, p.top, 6); } },
    ];
    setTimeout(() => { if (p.botones) cerrar(); }, 20000);
  }, 1800);
}
// Le decimos a main dónde están los compas y los botones para que él revise el cursor por su cuenta
// (por si el gancho de ratón de Electron muere después de suspender; ver sondearRaton en main.js).
let zonasEnviadas = '', ultimoEnvioZonas = 0;
function publicarZonas(forzar) {
  const t = performance.now();
  if (!forzar && t - ultimoEnvioZonas < 60) return;
  const rects = [];
  for (const p of world.pets) {
    if (p.oculto) continue;
    rects.push({ x: Math.ceil(p.x - p.w * 0.52), y: Math.ceil(p.y - p.h * 1.12), w: Math.floor(p.w * 1.04) - 2, h: Math.floor(p.h * 1.12 + 6) - 2 });   // un pelín más chico que contains(), para no oscilar en el borde
  }
  for (const z of zonasActuales) if (!enPanel(z.x + z.w / 2, z.y + z.h / 2)) rects.push({ x: Math.round(z.x), y: Math.round(z.y), w: Math.round(z.w), h: Math.round(z.h) });
  const clave = JSON.stringify(rects) + (drag ? 'd' : '');
  if (!forzar && clave === zonasEnviadas) return;
  zonasEnviadas = clave; ultimoEnvioZonas = t;
  desk.zonasRaton({ rects, arrastre: !!drag });
}
// Si el dibujo se detiene (un error en un cuadro, o la compu despertó y el navegador dejó de pedir cuadros),
// los compas se quedan congelados aunque estén a la vista. Un vigilante lo revive.
let ultimoCuadro = performance.now(), erroresCuadro = 0;
function revisarCiclo(forzar) {
  if (world.pausado) return;
  if (forzar || performance.now() - ultimoCuadro > 4000) {
    if (!forzar) console.warn('el dibujo llevaba', Math.round(performance.now() - ultimoCuadro), 'ms detenido; lo reinicio');
    last = performance.now(); clearTimeout(siguiente); siguiente = null;
    requestAnimationFrame(frame);
    setTimeout(() => { if (performance.now() - ultimoCuadro > 2500 && !world.pausado) { last = performance.now(); frame(performance.now()); } }, 1500);   // por si ni requestAnimationFrame responde
  }
}
setInterval(() => revisarCiclo(false), 2000);
function frame(now) {
  ultimoCuadro = performance.now();
  try { cuadro(now); }
  catch (e) {
    if (erroresCuadro++ < 20) console.error('error en un cuadro:', e);
    if (!world.pausado) setTimeout(() => requestAnimationFrame(frame), 100);   // no dejar que un error pare todo el dibujo
  }
}
let hayJuego = false;
function cuadro(now) {
  if (world.pausado) { pausado = true; return; }
  const obj = fpsObjetivo();
  if (obj > 15 && now - last < 1000 / obj - 3) { requestAnimationFrame(frame); return; }   // todavía no le toca
  world.cuadros = (world.cuadros || 0) + 1;
  if (!!world.juego !== hayJuego) { hayJuego = !!world.juego; if (!hayJuego) desk.accion('juego-fin'); }   // al terminar un minijuego main vuelve a abrir el panel
  const total = Math.min(0.25, (now - last) / 1000);
  (world.tiempoFps ||= {})[obj] = (world.tiempoFps[obj] || 0) + total;   // cuánto tiempo pasa en cada ritmo
  last = now;
  // a pocos cuadros por segundo avanzamos en pasitos para que brincos y choques sigan igual
  const n = Math.max(1, Math.ceil(total / 0.035)), dt = total / n;
  for (let i = 0; i < n; i++) actualizarMundo(dt);

  const zonas = [];
  const hit = (z) => zonas.push(z);

  // si la mascota se quitó de debajo del cursor, los clics vuelven a pasar al escritorio de inmediato
  if (hovered && !drag && lastMouse && (hovered.oculto || !hovered.contains(lastMouse.x, lastMouse.y))) {
    hovered = null;
    if (!zonaAt(lastMouse.x, lastMouse.y)) { setIgnore(true); fxCanvas.style.cursor = 'default'; }
  }

  sctx.clearRect(0, 0, world.W, world.H);
  ctx.clearRect(0, 0, world.W, world.H);
  extras.dibujarProtector(sctx);
  juguetes.dibujarFondo(sctx);
  for (const p of world.pets) if (!p.oculto && !p.recorte) drawShadow(p);

  if (dprEfectivo() !== dprUsado) resize();   // se prendió o apagó "Dibujo 3D más liviano"
  if (escena3d) { escena3d.saltar = world.ajustes?.sistema?.saltarCuadros !== false; escena3d.sync(world.pets, total); escena3d.render(); }

  // las arrastradas van encima de todo
  const order = world.pets.filter((p) => !p.oculto).sort((a, b) => (a.dragged ? 1 : 0) - (b.dragged ? 1 : 0));
  for (const p of order) {
    if (p.sp.is3d && escena3d?.ready(p)) continue;
    if (!p.recorte) { p.draw2D(ctx); continue; }
    const r = p.recorte;   // detrás de una ventana: solo se pinta lo que queda a la vista
    ctx.save(); ctx.beginPath();
    if (r.lado === 'izq') ctx.rect(0, 0, r.v, world.H); else if (r.lado === 'der') ctx.rect(r.v, 0, world.W - r.v, world.H); else ctx.rect(0, 0, world.W, r.v);
    ctx.clip(); p.draw2D(ctx); ctx.restore();
  }
  juguetes.dibujarFrente(ctx);
  juguetes.zonas(hit);
  extras.dibujarNotas(ctx);
  extras.zonasNotas(hit);
  habitantes.dibujar(ctx);
  juegos.dibujar(ctx);
  juegos.zonas(hit);
  puzles.dibujar(ctx);
  puzles.zonas(hit);
  for (const p of order) extras.dibujarPet(ctx, p);
  drawParticles();
  for (const p of order) {
    if (p === hovered || p.visitante) drawEtiqueta(p);
    if (p.bubble) drawBubble(p, hit);
    if (p.botones) drawBotones(p, hit);
  }
  redVisual.dibujar(ctx);
  redVisual.zonas(hit);
  drawToast(total);

  if (world.tomarFoto) extras.componerFoto([shadowCanvas, glCanvas, fxCanvas]);
  if (world.flash > 0) {
    world.flash -= total * 2.5;
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, world.flash) * 0.85})`; ctx.fillRect(0, 0, world.W, world.H);
  }
  zonasActuales = zonas;
  publicarZonas(false);

  programar();
}
requestAnimationFrame(frame);

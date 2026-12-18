// 3.4.0 "Viven en la PC": la parte de la app que mira la compu y se lo cuenta a los compas.
// Aquí solo hay cuentas puras (sin Electron ni Windows) para poder probarlas; main.js las conecta.

// Cuánto tiempo llevas usando la compu sin parar. Una pausa corta (menos de 5 min) no reinicia la cuenta;
// 5 min sin tocar nada cuentan como descanso de verdad.
class Uso {
  constructor(cadaMin = 60) { this.cadaMin = cadaMin; this.reiniciar(); this.lejos = 0; }
  reiniciar() { this.desde = null; this.proximo = this.cadaMin; }
  // idleSeg: segundos sin tocar teclado ni ratón. Regresa { minutos, avisarDescanso, volvio }
  tic(idleSeg, ahora = Date.now()) {
    const r = { minutos: 0, avisarDescanso: false, volvio: 0 };
    if (idleSeg >= 300) {   // descanso de verdad
      if (this.desde) this.reiniciar();
      this.lejos = Math.max(this.lejos, idleSeg / 60);
      return r;
    }
    if (idleSeg < 120) {    // la estás usando
      if (!this.desde) { this.desde = ahora; this.proximo = this.cadaMin; if (this.lejos >= 10) r.volvio = Math.round(this.lejos); this.lejos = 0; }
    }
    r.minutos = this.desde ? (ahora - this.desde) / 60000 : 0;
    if (this.desde && r.minutos >= this.proximo) {
      r.avisarDescanso = true;
      this.proximo = Math.floor(r.minutos / this.cadaMin) * this.cadaMin + this.cadaMin;
    }
    return r;
  }
  minutosActual(ahora = Date.now()) { return this.desde ? (ahora - this.desde) / 60000 : 0; }
  // si ya avisó otra cosa (el recordatorio de estirarse), esperamos otro tanto
  posponer(ahora = Date.now()) { if (this.desde) this.proximo = (ahora - this.desde) / 60000 + this.cadaMin; }
}

// Convierte los rectángulos de ventanas (píxeles de pantalla) a las coordenadas de la capa de los compas (DIP).
// aDip({x, y}) → {x, y} la da Electron; origen es la esquina de la capa.
function ventanasADip(lista, aDip, origen = { x: 0, y: 0 }, max = 8) {
  if (!Array.isArray(lista)) return [];
  const out = [];
  for (const r of lista.slice(0, max)) {
    if (![r?.x, r?.y, r?.w, r?.h].every(Number.isFinite)) continue;
    const a = aDip({ x: r.x, y: r.y }), b = aDip({ x: r.x + r.w, y: r.y + r.h });
    out.push({ x: Math.round(a.x - origen.x), y: Math.round(a.y - origen.y), w: Math.round(b.x - a.x), h: Math.round(b.y - a.y) });
  }
  return out;
}

// Solo el nombre del programa, en minúsculas y sin ruta ni extensión. Nunca el título de la ventana.
function nombreApp(fg, pidPropio) {
  if (!fg || !fg.pid || fg.pid === pidPropio) return '';
  return String(fg.nombre || '').toLowerCase().replace(/\.exe$/, '').replace(/[^\p{L}\p{N}._+ -]/gu, '').slice(0, 60);
}

// disco de Windows (C:) lleno en %; en otros sistemas, el primero
function discoPrincipal(discos, unidad = (process.env.SystemDrive || 'C:').toUpperCase()) {
  const d = discos.find((x) => String(x.nombre).toUpperCase() === unidad) || discos[0];
  return d ? d.pct : 0;
}

const DEFECTO = { activo: true, charla: 'normal', cuerpo: true, bateriaRed: true, hora: true, descansos: true, descansoCada: 60, ventanas: true, apps: true, callarReuniones: true, ventanasSentarse: true, ventanasAsomarse: true, ventanasEsconderse: true };
const habitat = (a) => ({ ...DEFECTO, ...(a?.habitat || {}) });
// el modo tostadora (PC lenta) apaga lo decorativo: mirar ventanas, comentar apps y el cuerpo que suda con el CPU
const DECORATIVAS = new Set(['ventanas', 'apps', 'cuerpo', 'ventanasAsomarse', 'ventanasEsconderse']);
const activa = (a, k) => { const h = habitat(a); if (a?.sistema?.tostadora && DECORATIVAS.has(k)) return false; return h.activo !== false && h[k] !== false; };

// Cada cuántos ms el vigilante nativo mira las posiciones de las ventanas (0 = pausado). Con el ahorro apagado, siempre 300 como antes.
function ritmoPosiciones(a, escondidos = false) {
  if (a?.sistema?.ahorroVigilante === false) return 300;
  if (escondidos || !activa(a, 'ventanas')) return 0;
  return 300;
}

// Lo que ya tenía configurado en versiones anteriores pasa a las opciones nuevas (una sola vez).
function migrar(a) {
  if (!a.habitat || a.habitat.migrado) return false;
  if (a.sistema?.bateria === false) a.habitat.bateriaRed = false;
  if (a.sistema?.cpu === false) a.habitat.cuerpo = false;
  if (a.recordatorios?.estirar?.activo === false) a.habitat.descansos = false;
  a.habitat.migrado = true;
  return true;
}

module.exports = { Uso, ventanasADip, nombreApp, discoPrincipal, habitat, activa, migrar, ritmoPosiciones, DEFECTO };

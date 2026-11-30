// Modo gaming: cuando hay un juego al frente, la app se aparta y le deja la compu al juego.
//  - las mascotas se apagan de verdad (no solo se esconden)
//  - plan de energía "Alto rendimiento" (y al salir, el que estaba)
//  - el juego con prioridad "Por encima de lo normal" (nunca "Tiempo real")
//  - OneDrive se pausa (se cierra y se vuelve a abrir al salir) y otros sincronizadores bajan de prioridad
// Antes de cambiar algo se anota en modo-gaming.json; al salir del juego, al cerrar la app o al
// arrancar después de un cierre de golpe, se regresa todo como estaba.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { log } = require('./registro');

const WIN = process.platform === 'win32';
const ALTO_RENDIMIENTO = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c';
// nunca son juegos aunque estén en pantalla completa (videos, navegadores, presentaciones)
const NO_JUEGOS = /^(chrome|msedge|firefox|opera|brave|vivaldi|vlc|mpv|mpc-hc64|mpc-be64|potplayermini64|wmplayer|video\.ui|microsoft\.media\.player|netflix|disney.*|primevideo|spotify|powerpnt|explorer|applicationframehost|searchhost|shellexperiencehost|startmenuexperiencehost|lockapp|companeros.*|compañeros.*|electron|obs64|discord)$/i;
// Clientes y lanzadores (LoL, Riot Client): viven en la carpeta de Riot Games pero NO son el juego.
// En el cliente los compas tienen que seguir saliendo; solo se apagan dentro de la partida
// (League of Legends.exe, VALORANT-Win64-Shipping...).
const CLIENTES_JUEGO = /^(leagueclient|leagueclientux|leagueclientuxrender|leaguecrashhandler(64)?|riotclientservices|riotclientux|riotclientuxrender|riotclientcrashhandler|riot client|battle\.net|battlenet)(\.exe)?$/i;
// carpetas donde viven los juegos de las tiendas
const CARPETAS_JUEGOS = /\\(steamapps\\common|epic games|riot games|xboxgames|gog galaxy\\games|gog games|ea games|ubisoft game launcher\\games|battle\.net|minecraft|roblox)\\/i;
const SINCRONIZADORES = { googledrivefs: 'Google Drive', dropbox: 'Dropbox', megasync: 'MEGA', icloudservices: 'iCloud' };

function correr(exe, args, ms = 15000) {
  return new Promise((res) => execFile(exe, args, { windowsHide: true, timeout: ms }, (err, out) => res(err ? null : String(out))));
}
// Servicio nativo (Rust): primero él; si no está o falla, el camino de siempre (tasklist / powercfg)
function nativoPorDefecto() {
  if (!WIN) return null;
  try { return require('./powershell').pedirNativo; } catch { return null; }
}
async function pedirN(nativo, pide, args, ms = 8000) {
  if (!nativo) throw new Error('sin servicio nativo');
  return nativo(pide, args, ms);
}
async function procesos(nativo = nativoPorDefecto()) {   // [{nombre, pid}]
  try {
    const r = await pedirN(nativo, 'gaming.procesos', {});
    if (Array.isArray(r)) return r.map((p) => ({ nombre: String(p.nombre), pid: Number(p.pid) }));
  } catch (e) { /* respaldo abajo */ }
  if (!WIN) return [];
  const out = await correr('tasklist', ['/fo', 'csv', '/nh']);
  if (!out) return [];
  return out.split(/\r?\n/).map((l) => l.match(/^"([^"]+)","(\d+)"/)).filter(Boolean).map((m) => ({ nombre: m[1].replace(/\.exe$/i, ''), pid: Number(m[2]) }));
}
// plan de energía: { activo: guid, hayAlto: bool } o null si no se pudo leer
async function leerPlan(nativo = nativoPorDefecto()) {
  try {
    const r = await pedirN(nativo, 'gaming.energia', { accion: 'obtener' });
    if (r && typeof r.activo === 'string') return { activo: r.activo, hayAlto: !!r.hay_alto_rendimiento };
  } catch (e) { /* respaldo abajo */ }
  const actual = (await correr('powercfg', ['/getactivescheme']))?.match(/([0-9a-f]{8}-[0-9a-f-]{27})/i)?.[1];
  const lista = (await correr('powercfg', ['/list'])) || '';
  return actual ? { activo: actual, hayAlto: lista.toLowerCase().includes(ALTO_RENDIMIENTO) } : null;
}
async function fijarPlan(guid, nativo = nativoPorDefecto()) {   // true si quedó
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(guid))) return false;   // solo GUIDs, nunca texto libre
  try {
    const r = await pedirN(nativo, 'gaming.energia', { accion: 'fijar', guid });
    if (r && r.ok) return true;
  } catch (e) { /* respaldo abajo */ }
  return (await correr('powercfg', ['/setactive', guid])) !== null;
}
// GPU NVIDIA por el servicio nativo; null si no hay (o no hay servicio): salud.js sigue con nvidia-smi
async function gpuNativo(nativo = nativoPorDefecto()) {
  try { const r = await pedirN(nativo, 'gaming.gpu', {}); return r && typeof r.uso === 'number' ? r : null; } catch { return null; }
}
function sigueVivo(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
function prioridad(pid, cual) {
  try { os.setPriority(pid, os.constants.priority[cual]); return true; } catch (e) { log('gaming: prioridad', pid, cual, e.message); return false; }
}

class ModoGaming {
  constructor({ carpeta, ajustes, gpu, alCambiar, nativo, windows }) {
    this.archivo = path.join(carpeta, 'modo-gaming.json');
    this.ajustes = ajustes;           // () => A().gaming
    this.gpu = gpu || (() => gpuNativo(this.nativo));   // () => Promise<{uso}>
    this.nativo = nativo === undefined ? nativoPorDefecto() : nativo;   // (pide, args, ms) => Promise; se inyecta en pruebas
    this.win = windows === undefined ? WIN : windows;
    this.alCambiar = alCambiar;       // (estado) => avisa a la app
    this.estado = null;               // lo que cambiamos y cómo estaba
    this.fg = null; this.pantalla = 0; this.gpuAlta = 0; this.sinJuego = 0;
  }

  // ---------- detección ----------
  // d = { estado, fg: { pid, nombre, ruta } } de vigia.ps1
  ver(d) { this.pantalla = d.estado; this.fg = d.fg || null; this.evaluar(); }
  esJuego(fg, pantalla) {
    if (!fg?.nombre) return null;
    const n = fg.nombre.toLowerCase();
    const marcados = (this.ajustes().juegos || []).map((j) => j.toLowerCase());
    if (marcados.includes(n)) return 'marcado';
    if (NO_JUEGOS.test(n) || CLIENTES_JUEGO.test(n)) return null;
    if (pantalla === 3) return 'pantalla completa (Direct3D)';
    if (fg.ruta && CARPETAS_JUEGOS.test(fg.ruta)) return 'carpeta de juegos';
    if ((pantalla === 2 || pantalla === 7) && this.gpuAlta >= 2) return 'pantalla completa y tarjeta trabajando';
    return null;
  }
  async revisarGPU() {   // cada 10 s, solo si hay algo en pantalla completa
    if (this.pantalla !== 2 && this.pantalla !== 7) { this.gpuAlta = 0; return; }
    const g = await this.gpu();
    this.gpuAlta = g && g.uso >= 50 ? this.gpuAlta + 1 : 0;
    this.evaluar();
  }
  evaluar() {
    const conf = this.ajustes();
    const motivo = conf.activo ? this.esJuego(this.fg, this.pantalla) : null;
    if (motivo && !this.estado && !this.entrando) { this.sinJuego = 0; this.entrando = true; this.entrar(this.fg, motivo).finally(() => { this.entrando = false; }); }
  }
  async tic() {   // cada 5 s
    await this.revisarGPU();
    if (!this.estado || this.entrando) return;
    const vivo = sigueVivo(this.estado.juego.pid);
    // alt+tab rapidito no cuenta: sale si el juego se cerró, o si lleva ~20 s sin estar al frente
    const alFrente = this.fg?.pid === this.estado.juego.pid;
    if (alFrente) this.sinJuego = 0; else this.sinJuego++;
    if (!vivo || this.sinJuego >= 4) await this.salir(!vivo ? 'se cerró el juego' : 'ya no está al frente');
  }

  // ---------- entrar / salir ----------
  guardar() { try { fs.writeFileSync(this.archivo, JSON.stringify(this.estado, null, 1)); } catch (e) { log('gaming: no pude guardar', e.message); } }
  async entrar(fg, motivo) {
    const conf = this.ajustes();
    this.estado = { juego: { pid: fg.pid, nombre: fg.nombre, ruta: fg.ruta || null }, motivo, desde: Date.now(), plan: null, prioridad: [], cerrados: [] };
    this.guardar();   // primero anotamos, luego cambiamos
    log('gaming: entra', fg.nombre, '(' + motivo + ')');
    this.alCambiar({ activo: true, juego: fg.nombre, motivo });
    if (!this.win) return;
    if (conf.energia !== false) {
      const p = await leerPlan(this.nativo);
      if (p && p.activo.toLowerCase() !== ALTO_RENDIMIENTO && p.hayAlto) {
        this.estado.plan = p.activo; this.guardar();
        if (!(await fijarPlan(ALTO_RENDIMIENTO, this.nativo))) { this.estado.plan = null; this.guardar(); }
      }
    }
    if (conf.prioridad !== false && prioridad(fg.pid, 'PRIORITY_ABOVE_NORMAL')) { this.estado.prioridad.push({ pid: fg.pid, nombre: fg.nombre }); this.guardar(); }
    const ps = await procesos(this.nativo);
    if (conf.sincronizadores !== false) {
      for (const p of ps) {
        const k = p.nombre.toLowerCase();
        if (SINCRONIZADORES[k] && prioridad(p.pid, 'PRIORITY_LOW')) { this.estado.prioridad.push({ pid: p.pid, nombre: p.nombre }); }
      }
      this.guardar();
    }
    if (conf.onedrive !== false) {
      const od = ps.find((p) => p.nombre.toLowerCase() === 'onedrive');
      const exe = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'OneDrive', 'OneDrive.exe');
      if (od && fs.existsSync(exe)) {
        this.estado.cerrados.push({ nombre: 'OneDrive', exe, args: ['/background'] }); this.guardar();
        await correr(exe, ['/shutdown']);   // OneDrive se cierra limpio y retoma la sincronización al volver
      }
    }
  }
  async salir(porque = 'manual') {
    const e = this.estado || this.leerPendiente();
    if (!e) return;
    log('gaming: sale (' + porque + ')');
    if (this.win) {
      if (e.plan) await fijarPlan(e.plan, this.nativo);
      for (const p of e.prioridad || []) prioridad(p.pid, 'PRIORITY_NORMAL');   // si ya se cerró, no pasa nada
      for (const c of e.cerrados || []) {
        // solo reabrimos lo que nosotros cerramos (OneDrive), aunque alguien edite el archivo de estado
        const od = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'OneDrive', 'OneDrive.exe');
        if (path.resolve(String(c.exe)).toLowerCase() !== od.toLowerCase()) { log('gaming: no reabro algo que no conozco', c.exe); continue; }
        c.args = ['/background'];
        try { spawn(c.exe, c.args || [], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (err) { log('gaming: no pude reabrir', c.nombre, err.message); }
      }
    }
    this.estado = null; this.sinJuego = 0;
    try { fs.unlinkSync(this.archivo); } catch {}
    const minutos = Math.round((Date.now() - (e.desde || Date.now())) / 60000);
    this.alCambiar({ activo: false, juego: e.juego?.nombre, ruta: e.juego?.ruta, desde: e.desde, minutos, porque });
  }
  leerPendiente() { try { return JSON.parse(fs.readFileSync(this.archivo, 'utf8')); } catch { return null; } }
  // al arrancar: si la app se cerró de golpe a media partida, regresamos todo
  async recuperar() {
    const e = this.leerPendiente();
    if (!e) return false;
    log('gaming: había cambios sin regresar, los regreso');
    this.estado = e; await this.salir('arranque (se había quedado puesto)');
    return true;
  }
  info() { return this.estado ? { activo: true, juego: this.estado.juego.nombre, desde: this.estado.desde, motivo: this.estado.motivo, plan: !!this.estado.plan, prioridad: this.estado.prioridad.length, cerrados: this.estado.cerrados.map((c) => c.nombre) } : { activo: false }; }
}

module.exports = { ModoGaming, NO_JUEGOS, CLIENTES_JUEGO, CARPETAS_JUEGOS, procesos, leerPlan, fijarPlan, gpuNativo };

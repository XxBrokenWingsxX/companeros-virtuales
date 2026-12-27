// Compañeros virtuales: proceso principal de Electron.
// Es el único que habla con Windows, con el disco y con la red. Las ventanas solo dibujan:
//   - "mascotas": transparente, sin marco y siempre encima; los clics la atraviesan salvo
//     cuando el ratón está sobre una mascota, una nota o un botón.
//   - "panel": la ventana "Mis compañeros" para elegir, personalizar y todo lo demás.
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, globalShortcut, powerMonitor, shell, dialog, clipboard, Notification, session, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { iniciarRegistro, log } = require('./src/registro');
const { crearVerificador } = require('./src/firma');
// 1.1.1: se estrena la firma solo avisando; cuando se confirme en las dos compus pasa a 'exigir'
const MODO_FIRMA = 'avisar';
const objetosSala = require('./src/objetos-sala');
const { Almacen, ajustesIniciales, vidaInicial, nuevaMascota, ACCESORIOS, CUERPO, PIES } = require('./src/ajustes');
const { iniciarMedios } = require('./src/medios');
const { crearActualizador } = require('./src/actualizaciones');
const { vigilarCPU, vigilarDescargas, vigilarPantallaCompleta } = require('./src/sistema');
const salud = require('./src/salud');
const pantallaCompu = require('./src/pantalla'), cuartoCompu = require('./src/cuarto-compu'), zonaCuartoCompu = require('./src/zona-cuartocompu');
const { ModoGaming, CLIENTES_JUEGO } = require('./src/gaming');
const { buscarCiudad, vigilarClima } = require('./src/clima');
const { Red } = require('./src/red');
const { crearBuzon } = require('./src/buzon');
const MENSAJERO = require('./src/mensajero'), MENSAJERO_DATOS = require('./mensajero.json');   // S11: compa mensajero
const FECHAS = require('./src/fechas'), FECHAS_PUBLICAS = require('./fechas-especiales.json');   // S11: fechas especiales
const ZONAS = require('./src/zonas'), ZONAS_DATOS = require('./zonas.json'), ZONAS_CASITA = ZONAS.paraCasita(ZONAS_DATOS);   // 4.18: un solo mundo
const ADORNOS_DATOS = require('./adornos.json'), { enTemporada: enTemporadaCasa } = require('./src/casa');
const TEMAS = require('./src/temas'), TEMAS_DATOS = require('./temas.json'), ESTACIONES_CAT = require('./cuarto/catalogo.json').estaciones;
const { vigia, pedirNativo } = require('./src/powershell');
const { crearAvisos, formaDeTitulo } = require('./src/avisos');
const { crearCartitas, leer: leerCartitas, recibir: recibirCartitas, MAX_CARTAS } = require('./src/cartitas');
const { crearCalendario } = require('./src/calendario');
const ordenar = require('./src/ordenar');
const guardian = require('./src/guardian');
const capturas = require('./src/captura');
const { crearEstadisticas } = require('./src/estadisticas');
const { crearDiario } = require('./src/diario');
const { crearVisitas } = require('./src/visitas');
const { esperarResultado, esLol } = require('./src/lol');
const habitat = require('./src/habitat');

const DEBUG = process.argv.includes('--debug');
// al iniciar sesión o justo después de una actualización silenciosa el panel no se abre solo (gasta ~400 MB de RAM y estorba)
const OCULTO_AL_INICIAR = ['--al-iniciar', '--updated', '--force-run'].some((a) => process.argv.includes(a));
let cerrandoApp = false;

// Para pruebas se puede usar otra carpeta de datos (dos copias en la misma compu)
if (process.env.COMPANEROS_DATOS) app.setPath('userData', process.env.COMPANEROS_DATOS);
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('mx.david.companerosvirtuales');

const CARPETA = app.getPath('userData');
iniciarRegistro(CARPETA);
process.on('uncaughtException', (e) => log('ERROR no atrapado', e));
process.on('unhandledRejection', (e) => log('ERROR promesa', e));

// 5.0 S6 (src/partida.js): primero una restauración pendiente, luego la copia de seguridad si la versión cambió; todo ANTES de leer los datos
const PARTIDA = require('./src/partida');
try { PARTIDA.aplicarPendiente(CARPETA, { version: require('./package.json').version, log, fotos: path.join(app.getPath('pictures'), 'Compañeros virtuales') }); PARTIDA.respaldarSiCambioVersion(CARPETA, require('./package.json').version); } catch (e) { log('partida al arrancar:', e.message); }
const ajustes = new Almacen(path.join(CARPETA, 'ajustes.json'), ajustesIniciales);
const vida = new Almacen(path.join(CARPETA, 'vida.json'), vidaInicial);
const A = () => ajustes.datos;
const { Modelos } = require('./src/modelos');
const modelos = new Modelos(CARPETA, log);   // .glb propios: viven solo en esta compu
const estadisticas = crearEstadisticas(path.join(CARPETA, 'juegos.json'));
// ajustes de versiones anteriores (3.x, 4.x) al día: src/datos-al-dia.js
if (require('./src/datos-al-dia').datosAlDia(A())) ajustes.guardar();
if (process.env.CV_PRUEBAS_LEGACY) A().interfaz = { ...A().interfaz, mundo: 'clasico', mundoMigrado: true };   // solo pruebas: las suites de siempre arrancan en Legacy (la ventana de siempre)   // 4.31: el mundo único (la casita) es lo normal; Legacy sigue en Ajustes

// Estrategia para esconder/mostrar la ventana de los compas (archivo opcional estrategia-ventana.txt en la carpeta de datos):
//  'opacidad' (por defecto): la ventana NUNCA se esconde de verdad; se pone transparente y sin ratón. Evita el bug de Windows
//  en el que, después de hide()+show(), la ventana deja de recibir clics aunque se vea la manita.
//  'recrear': al volver a mostrar se crea una ventana nueva.  'hide': lo de antes.
let ESTRATEGIA = 'opacidad';
try { const t = require('fs').readFileSync(require('path').join(app.getPath('userData'), 'estrategia-ventana.txt'), 'utf8').trim(); if (['opacidad', 'recrear', 'hide'].includes(t)) ESTRATEGIA = t; } catch {}
let ocultoSuave = false;
const ventanaVisible = () => !!win && !win.isDestroyed() && win.isVisible() && !ocultoSuave;
let win = null, panel = null, cuartoWin = null, tray = null, red = null;
let escondidos = false, pantallaCompleta = false, protector = false;
let ultimoMedio = null;
let limpiando = null;
let gaming = null, enJuego = null;
const paradas = [];
const pendientesRecordatorio = [];

// ---------- utilidades ----------
function send(cmd, arg) { if (win && !win.isDestroyed()) win.webContents.send('command', cmd, arg); }
function aPanel(canal, arg) { if (panel && !panel.isDestroyed()) panel.webContents.send(canal, arg); }
function avisarModelos() { send('modelos', modelos.lista); aPanel('modelos', modelos.lista); avisarCuarto(); }
function avisarAjustes() {
  send('ajustes', A());
  aPanel('ajustes', A());
  actualizarTray();
}
function ponerRuta(obj, ruta, valor) {
  const partes = String(ruta).split('.');
  if (partes.some((p) => p === '__proto__' || p === 'constructor' || p === 'prototype' || !p)) return;   // nada de trucos con el prototipo
  let o = obj;
  for (let i = 0; i < partes.length - 1; i++) o = o[partes[i]] ??= {};
  o[partes.at(-1)] = valor;
}
const enHorario = (h) => {
  if (!h?.activo) return false;
  const ahora = new Date(), m = ahora.getHours() * 60 + ahora.getMinutes();
  const [a, b] = [h.desde, h.hasta].map((s) => { const [x, y] = String(s).split(':').map(Number); return x * 60 + (y || 0); });
  return a <= b ? m >= a && m < b : m >= a || m < b;
};
function noMolestar() {
  const n = A().noMolestar;
  return { manual: !!n.manual, horario: enHorario(n.horario), pantallaCompleta: n.pantallaCompleta && pantallaCompleta };
}
const ocupado = () => { const d = noMolestar(); return d.manual || d.horario || d.pantallaCompleta || !!enJuego; };

// ---------- pantalla completa ----------
// Windows 11 a veces dice "pantalla completa" cuando lo que está al frente es el escritorio vacío, el menú
// Inicio o la búsqueda (sobre todo con la barra de tareas a un lado). Eso NO cuenta: solo cuenta si al
// frente hay una app de verdad que no sea nosotros.
const SHELL_WINDOWS = /^(explorer|searchhost|searchapp|searchui|shellexperiencehost|startmenuexperiencehost|shellhost|lockapp|textinputhost|widgets|widgetservice|systemsettings|taskmgr)$/i;
function esPantallaCompletaDeVerdad(v, d) {
  if (!v) return false;
  const fg = d?.fg;
  if (!fg || !fg.pid) return false;                    // nada al frente
  if (fg.pid === process.pid) return false;            // nuestras propias ventanas
  if (SHELL_WINDOWS.test(fg.nombre || '')) return false;
  if (CLIENTES_JUEGO.test(fg.nombre || '')) return false;   // cliente de LoL / Riot: ahí los compas siguen a la vista
  if (/compa(ñ|n)eros/i.test(fg.nombre || '')) return false;
  return true;
}

// Electron en Windows deja de "ver pasar" el ratón por la ventana transparente después de esconderla,
// mostrarla o cambiarle el tamaño: entonces ya no se pueden agarrar las mascotas. Después de cada cosa
// así lo volvemos a activar y le decimos a la ventana que empiece de cero.
global.__pantallaCompleta = (v, d) => esPantallaCompletaDeVerdad(v, d);   // para las pruebas
// Soltar el ratón de verdad: tras esconder y volver a mostrar la ventana, Windows puede conservar el estilo
// "transparente al ratón" aunque Electron crea que ya lo quitó (y no hace nada si cree que ya está así).
// Pasar primero por el otro modo obliga a reescribir el estilo de la ventana.
function capturarRaton() {
  if (!win || win.isDestroyed()) return;
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setIgnoreMouseEvents(false);
}
// tras mostrar la ventana, Windows tarda en asentarla: volvemos a armar el ratón un poco después
let timersMostrar = [];
function rearmarTrasMostrar() {
  timersMostrar.forEach(clearTimeout);
  timersMostrar = [150, 700, 2000].map((ms) => setTimeout(() => { if (win && !win.isDestroyed() && ventanaVisible() && !protector) { reactivarRaton(); avisarRectPanel(); } }, ms));
}
function reactivarRaton() {
  if (!win || win.isDestroyed() || protector) return;
  // Electron no hace nada si ya estaba en ese modo; hay que apagar el reenvío y volverlo a prender para
  // que de verdad ponga otro gancho de ratón en Windows (el viejo pudo ser quitado sin avisar).
  win.setIgnoreMouseEvents(false);
  win.setIgnoreMouseEvents(true, { forward: true });
  ignorando = true;
  send('raton-reset');
}

// Vigilante del ratón: Windows quita los ganchos de ratón que tardan en responder (compu pesada, juegos).
// Si el cursor se mueve sobre la ventana y ella no recibió ningún movimiento en 3 s, el gancho murió.
let ultimoPulsoRaton = Date.now(), ultimoCursor = null, ultimoRescate = 0, rescatesRaton = 0;
function sobreVentana(b, pt) { return !!b && pt.x >= b.x && pt.x < b.x + b.width && pt.y >= b.y && pt.y < b.y + b.height; }
global.__raton = { vigilar: () => vigilarRaton(), rescates: () => rescatesRaton, viejo: () => { ultimoPulsoRaton = 0; }, pulso: () => { ultimoPulsoRaton = Date.now(); } };   // para las pruebas
function vigilarRaton() {
  if (!win || win.isDestroyed() || protector || !ventanaVisible()) { ultimoCursor = null; return; }
  const pt = screen.getCursorScreenPoint(), antes = ultimoCursor;
  ultimoCursor = pt;
  if (!antes || (antes.x === pt.x && antes.y === pt.y)) return;   // el cursor no se movió
  const ahora = Date.now();
  if (ahora - ultimoPulsoRaton < 3000 || ahora - ultimoRescate < 10000) return;
  if (!sobreVentana(win.getBounds(), pt)) return;
  // encima de otra ventana nuestra (panel, cuartito) es normal no recibir nada
  for (const w of [panel, cuartoWin]) if (w && !w.isDestroyed() && w.isVisible() && sobreVentana(w.getBounds(), pt)) return;
  ultimoRescate = ahora; rescatesRaton++;
  log('ratón: la ventana dejó de recibir movimientos; reinstalo el gancho');
  reactivarRaton();
}

// Segundo seguro, que NO depende del gancho de ratón de Electron (el que Windows quita sin avisar tras
// suspender o con la compu pesada): la ventana de las mascotas nos manda dónde están los compas y los
// botones, y aquí revisamos el cursor con GetCursorPos (screen.getCursorScreenPoint), que siempre responde.
// Si el cursor está sobre un compa, la ventana deja de ignorar el ratón aunque el gancho esté muerto; y si
// se quedó sin ignorarlo con el cursor lejos, lo vuelve a soltar para no tapar el escritorio.
let ptSondeo = null, movioRaton = 0;   // 4.10: para sondear con calma cuando el cursor no se mueve
let ignorando = true, zonasRaton = { rects: [], arrastre: false, t: 0 }, sondeoRescates = 0, sondeoLog = 0;
function otraVentanaNuestra(pt) {
  for (const w of [panel, cuartoWin]) if (w && !w.isDestroyed() && w.isVisible() && sobreVentana(w.getBounds(), pt)) return true;
  return false;
}
function dentroDeZonas(pt, b, margen) {
  const x = pt.x - b.x, y = pt.y - b.y;
  return zonasRaton.rects.some((z) => x >= z.x - margen && x <= z.x + z.w + margen && y >= z.y - margen && y <= z.y + z.h + margen);
}
function sondearRaton() {
  if (!win || win.isDestroyed() || protector || !ventanaVisible() || zonasRaton.arrastre) return;
  if (!zonasRaton.rects.length && ignorando) return;
  const pt = screen.getCursorScreenPoint(), b = win.getBounds();
  if (!ptSondeo || ptSondeo.x !== pt.x || ptSondeo.y !== pt.y) { ptSondeo = pt; movioRaton = Date.now(); }
  if (ignorando) {
    if (!dentroDeZonas(pt, b, 0) || otraVentanaNuestra(pt)) return;
    capturarRaton(); ignorando = false;
    send('raton-estado', false);
    // si el gancho estaba vivo, el renderer ya lo hizo él mismo y esto es solo un empujón; si llevaba rato sin
    // recibir nada, el gancho murió y este es justo el caso que antes dejaba los compas sin poder tocarse
    if (Date.now() - ultimoPulsoRaton > 3000) {
      sondeoRescates++;
      if (Date.now() - sondeoLog > 60000) { sondeoLog = Date.now(); log('ratón: el gancho no avisaba; el sondeo del cursor lo cubrió (' + sondeoRescates + ' veces)'); }
    }
  } else if (!dentroDeZonas(pt, b, 14) || otraVentanaNuestra(pt)) {
    win.setIgnoreMouseEvents(true, { forward: true }); ignorando = true;
    send('raton-estado', true);
  }
}
global.__sondeo = { correr: () => sondearRaton(), ignorando: () => ignorando, zonas: (z) => { zonasRaton = { rects: z, arrastre: false, t: Date.now() }; }, rescates: () => sondeoRescates, rects: () => zonasRaton.rects };   // para las pruebas

// Después de suspender, bloquear/desbloquear o cambiar de pantalla Windows puede quitar el gancho, bajar la
// ventana de "siempre encima" o dejar al renderer congelado. Lo revisamos varias veces mientras la compu
// termina de despertar (hay cosas que tardan segundos en volver).
let timersRecuperar = [];
function recuperarVentana(motivo) {
  log('ventana: recupero tras ' + motivo);
  timersRecuperar.forEach(clearTimeout);
  timersRecuperar = [0, 1500, 5000, 12000].map((ms) => setTimeout(() => {
    if (!win || win.isDestroyed() || protector) return;
    try {
      if (ventanaVisible()) win.setAlwaysOnTop(true, 'screen-saver');
      ultimaArea = '';            // fuerza el reacomodo aunque el tamaño no cambie
      acomodarVentana(motivo);    // setBounds + reactivarRaton si algo cambió
      reactivarRaton();           // y siempre, aunque el tamaño no haya cambiado
      avisarRectPanel();
      send('despertar', motivo);  // el renderer revisa que su ciclo de dibujo siga vivo
    } catch (e) { log('recuperarVentana', e.message); }
  }, ms));
}

// ---------- ventana de las mascotas ----------
// El área donde viven: la pantalla principal menos la barra de tareas (abajo, arriba o a un lado).
// Si la barra se oculta sola, el área de trabajo es TODA la pantalla, y una ventana "siempre encima" que
// cubre todo el monitor hace que Windows crea que hay algo en pantalla completa: la barra ya no sale al
// acercar el ratón y las mascotas se esconden solas. Por eso dejamos 2 px libres en ese caso.
function areaMascotas() {
  const d = screen.getPrimaryDisplay();
  const b = d.bounds, a = { ...d.workArea };
  if (a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height) a.height -= 2;
  return a;
}
function ladoBarra() {
  const d = screen.getPrimaryDisplay(), b = d.bounds, a = d.workArea;
  if (a.x > b.x) return 'izquierda';
  if (a.y > b.y) return 'arriba';
  if (a.width < b.width) return 'derecha';
  if (a.height < b.height) return 'abajo';
  return 'oculta';
}
let ultimaArea = '';
function acomodarVentana(motivo) {
  if (!win || win.isDestroyed() || protector) return;
  const a = areaMascotas(), clave = JSON.stringify(a);
  const actual = win.getBounds();
  if (clave !== ultimaArea || actual.x !== a.x || actual.y !== a.y || actual.width !== a.width || actual.height !== a.height) {
    ultimaArea = clave;
    log('pantalla (' + motivo + '): barra ' + ladoBarra() + ', área', a, 'escala', screen.getPrimaryDisplay().scaleFactor);
    win.setBounds(a);
    reactivarRaton();
  }
}
// Windows avisa del cambio antes de terminar de mover la barra: revisamos otra vez un poquito después
let timersArea = [];
function reacomodar(motivo) {
  timersArea.forEach(clearTimeout);
  timersArea = [0, 600, 2000].map((ms) => setTimeout(() => acomodarVentana(motivo), ms));
}

// Modo tostadora (PC lenta): el suavizado y la resolución del 3D se deciden al cargar la ventana, por eso viaja en la dirección (?t=1)
const tostadoraQuery = () => (A().sistema?.tostadora ? '1' : '0');
function recargarPorTostadora() {
  if (win && !win.isDestroyed()) {
    win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query: { t: tostadoraQuery() } });
    win.webContents.once('did-finish-load', () => { reactivarRaton(); aplicarVisibilidad(); });
  }
  if (cuartoWin && !cuartoWin.isDestroyed()) cuartoWin.loadFile(path.join(__dirname, 'cuarto', 'cuarto.html'), { query: { t: tostadoraQuery() } });
  log('modo tostadora:', A().sistema.tostadora ? 'encendido' : 'apagado');
}

function crearVentana() {
  const { x, y, width, height } = areaMascotas();
  win = new BrowserWindow({
    x, y, width, height,
    transparent: true, frame: false, resizable: false, movable: false, hasShadow: false,
    skipTaskbar: true, alwaysOnTop: true, focusable: false, show: false,
    backgroundColor: '#00000000',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true);
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'), { query: { t: tostadoraQuery() } });
  win.once('ready-to-show', () => { win.showInactive(); acomodarVentana('inicio'); reactivarRaton(); aplicarVisibilidad(); });
  win.webContents.on('render-process-gone', (_e, d) => { log('la ventana de mascotas se cayó', d); setTimeout(() => { if (!win.isDestroyed()) win.reload(); }, 1500); });
  if (DEBUG) win.webContents.openDevTools({ mode: 'detach' });
}

// escondidas a mano, en pantalla completa (juegos) o mostradas
let yaSeMostro = false;
function recrearVentana() {
  try { win.destroy(); } catch {}
  win = null; ocultoSuave = false; yaSeMostro = true;
  crearVentana();
}
function aplicarVisibilidad() {
  aplicarRitmoPosiciones();
  setTimeout(avisarCuarto, 0);
  if (!win || win.isDestroyed()) return;
  const dnd = noMolestar();
  const ocultar = escondidos || (dnd.pantallaCompleta && !protector) || !!enJuego;
  if (ocultar && ventanaVisible()) {
    log('ventana: escondida (' + ESTRATEGIA + ')');
    if (ESTRATEGIA === 'opacidad') { ocultoSuave = true; win.setIgnoreMouseEvents(true); ignorando = true; win.setOpacity(0); }
    else win.hide();
  }
  if (!ocultar && !ventanaVisible()) {
    log('ventana: se vuelve a mostrar (' + ESTRATEGIA + ')');
    if (ocultoSuave) {
      ocultoSuave = false; win.setOpacity(1); win.setAlwaysOnTop(true, 'screen-saver'); acomodarVentana('volvió a mostrarse'); reactivarRaton(); rearmarTrasMostrar();
    } else if (ESTRATEGIA === 'recrear' && !win.isDestroyed() && win.isVisible() === false && yaSeMostro) {
      recrearVentana(); return;
    } else { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); acomodarVentana('volvió a mostrarse'); reactivarRaton(); rearmarTrasMostrar(); }
    yaSeMostro = true;
  }
  send('pausa', ocultar);   // escondida no dibuja nada
  send('no-molestar', dnd.manual || dnd.horario);
  red?.setOcupado(ocupado());
  aPanel('estado', estadoApp());
  actualizarTray();
  if (!ocultar && !ocupado()) soltarRecordatorios();
}

function esconder(v = !escondidos) { escondidos = v; aplicarVisibilidad(); }

function estadoApp() {
  return { escondidos, noMolestar: noMolestar(), pomodoro: pomodoro && { fase: pomodoro.fase, fin: pomodoro.fin }, version: require('./package.json').version, primeraVez: A().primeraVez, ritmoFuente };
}
let ritmoFuente = null;   // 'real' | 'estimado' | null: lo avisa la ventana de los compas

// ---------- cuartito 3D (ventana aparte; solo existe mientras está abierta) ----------
const { crearCasa, cambiosCompa } = require('./src/casa');
const { crearAnual } = require('./src/anual');
const anual = crearAnual(path.join(CARPETA, 'anual.json'));   // 4.10: cumpleaños de los compas y álbum del año
const casa = crearCasa({
  alGanar: (motivo, n) => anual.galletas(motivo, n),
  vida: () => vida.datos, guardar: () => { vida.guardar(); },
  avisar: (texto, pet, que) => { send(que === 'auto' ? 'galletas-auto' : 'eco-aviso', texto); setTimeout(cambioCuarto, 0); },
  ajuste: () => A().casa || {},
  mascotas: () => A().mascotas.map((m) => ({ id: m.id, nombre: m.nombre })),
});
// 4.10: el día que un compa cumple años contigo hay fiesta, pastel y galletas; a fin de año avisamos del álbum
function revisarCumples() {
  try {
    anual.registrar(A().mascotas);
    const f = A().fechas || {}, hoy = new Date();
    if (f.cumpleCompas !== false && !anual.yaFelicitado()) {
      const c = anual.cumpleaneros(A().mascotas);
      if (c.length) {
        const premio = 25 * c.length, g = casa.ganar('cumpleaños de los compas', premio);
        anual.felicitado(); cambioCuarto();
        send('cumple-compa', { compas: c, galletas: g });
        log('cumpleaños: ' + c.map((x) => `${x.nombre} (${x.anios})`).join(', '));
      }
    }
    if (f.albumAnual !== false && hoy.getMonth() === 11 && hoy.getDate() >= 28 && anual.datos().albumAvisado !== hoy.getFullYear() && anual.album(hoy.getFullYear()).hayDatos) {
      anual.datos().albumAvisado = hoy.getFullYear(); anual.guardar();
      send('album-anual-listo', hoy.getFullYear());
    }
  } catch (e) { log('cumpleaños', e.message); }
}
global.__anual = { anual, revisarCumples };   // para las pruebas
function horaPiyama() {
  const r = A().rutinas || {};
  if (r.activo === false) return false;
  const min = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), a = min(r.piyama || '22:00'), b = min(r.desayuno || '08:00');
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
// 3.16.1: con el ajuste casa.arbustosFijos apagado se ocultan los setos del jardín (piezas con seto:true); 4.3: casa.objetosSpa, lo mismo con spaFijo
function vistaCasa() { const v = casa.vista(), a = A().casa || {}; return { ...v, piezas: v.piezas.filter((p) => !(p.seto && a.arbustosFijos === false) && !(p.spaFijo && a.objetosSpa === false)) }; }
// 4.7: volumen de lo que suena dentro de la casita (el aire): 0 con los sonidos apagados, en silencio o con un juego abierto
function volumenCasa() { const g = A().general || {}; return g.sonidos === false || ocupado() ? 0 : g.volumen ?? 60; }
// 4.8: quién vive en la casita se elige aparte (mascota.enCasa; sin elegir sigue a `activo`). Quien no está en el escritorio se queda en casa.
const viveEnCasa = (m) => m.enCasa ?? m.activo;
function datosCuarto(extra = {}) {
  const noche = horaPiyama();
  return {
    ...vistaCasa(), ajustesCasa: { apilarLibre: (A().casa || {}).apilarLibre !== false, ventanasNuevas: (A().casa || {}).ventanasNuevas !== false, lamparasSoloNoche: (A().casa || {}).lamparasSoloNoche !== false, arbustosFijos: (A().casa || {}).arbustosFijos !== false, busquedaTienda: (A().casa || {}).busquedaTienda !== false, ranaViva: (A().casa || {}).ranaViva !== false, ventanasEditables: (A().casa || {}).ventanasEditables !== false, camaraLibre: (A().casa || {}).camaraLibre !== false, lucesManuales: (A().casa || {}).lucesManuales !== false, fondosVentana: (A().casa || {}).fondosVentana !== false, usanMuebles: (A().casa || {}).usanMuebles !== false, ...Object.fromEntries(['closet', 'menuCompa', 'ropaEnCasa', 'coloresCama', 'climatizacion', 'jueguitos', 'galletasAuto', 'herramientas', 'estaciones', 'recetas', 'logros', 'camaraDeslizante', 'salidaPorPuerta', 'tiendaAtendida', 'comprarHablando', 'vecinosVivos', 'pesca', 'cuartoCompu', 'salaRecuerdos', 'salaCompas', 'mensajero', 'barrita'].map((k) => [k, (A().casa || {})[k] !== false])), casaCompleta: (A().casa || {}).casaCompleta === true, volumen: volumenCasa() }, galletas: vida.datos.galletas || 0, noche, escondidos, aqui: escondidos || noche,
    tema: temaActual(), buzonNuevos: buzon.noLeidos().length, noMolestar: !!(A().noMolestar || {}).manual, mundo: mundoUnico() ? 'unico' : 'clasico',
    zonas: { objetos: ZONAS_CASITA, atajos: ZONAS.atajos(ZONAS_DATOS), datos: datosDeZonas() },
    mascotas: A().mascotas.filter(viveEnCasa).map(({ id, kind, nombre, accesorio, cuerpo, pies, premio, quitar, activo }) => ({ id, kind, nombre, accesorio, cuerpo, pies, premio, quitar, fija: !activo, xp: vida.datos.pets?.[id]?.xp || 0 })),
    modelos: (A().general || {}).modelosExternos === false ? [] : modelos.lista, sprites: A().sprites, ...extra,
  };
}
// 4.14: tema de color vigente (por fecha o el elegido); cada ventana toma su grupo de variables
const temaActual = () => ({ ...TEMAS.vista(TEMAS_DATOS, TEMAS.resolver((A().interfaz || {}).tema, new Date(), ESTACIONES_CAT, TEMAS_DATOS)), quieto: !!(A().sistema || {}).tostadora, adornos: (A().interfaz || {}).adornos !== false, adornosDatos: ADORNOS_DATOS, festivos: Object.keys(ADORNOS_DATOS.festivos).filter((f) => enTemporadaCasa(f, new Date())) });
let ultimoTema = null;
function avisarTema(forzar) { const t = temaActual(); if (!forzar && t.id === ultimoTema) return; ultimoTema = t.id; aPanel('tema', t); avisarCuarto(); }
function avisarCuarto() { if (cuartoWin && !cuartoWin.isDestroyed()) cuartoWin.webContents.send('cuarto', datosCuarto()); }
function cambioCuarto(extra) { vida.guardar(); send('vida', vida.datos); setTimeout(avisarCuarto, 0); return datosCuarto(extra); }
// ---------- un solo mundo (4.18, ajuste interfaz.mundo: unico | clasico; ver src/zonas.js y zonas.json) ----------
const mundoUnico = () => ZONAS.modo(A().interfaz) === 'unico' && !A().primeraVez;   // la bienvenida vive en la ventana de siempre: mientras es primera vez, esa
// cada zona puede mandarle datos a la casita (llegan por el canal 'cuarto' en datos.zonas.datos[zona]) y recibir acciones
// por el canal 'zona:accion'. Los hilos de cada zona registran aquí sus funciones (la lógica vive en src/zona-*.js).
const DATOS_ZONA = {};      // zona → () => datos
const ACCIONES_ZONA = {};   // zona → { accion: (...args) => resultado }
function datosDeZonas() { const r = {}; for (const [z, f] of Object.entries(DATOS_ZONA)) { try { r[z] = f(); } catch (e) { log('zona ' + z + ': ' + e.message); } } return r; }
// 4.23 Sala de recuerdos: lo sin leer del buzón y "un día como hoy" (lógica pura en src/zona-recuerdos.js); se calcula una vez por minuto
const ZONA_RECUERDOS = require('./src/zona-recuerdos');
let cacheRecuerdos = { t: 0, v: null };
function estadoRecuerdos() {
  if (cacheRecuerdos.v && Date.now() - cacheRecuerdos.t < 60000 && cacheRecuerdos.nuevos === buzon.noLeidos().length) return cacheRecuerdos.v;
  const activo = (A().casa || {}).salaRecuerdos !== false;
  const fuentes = activo ? { fotos: listaAlbum(), diario: diarioLista(), buzon: buzon.lista(), dias: anual.datos().dias } : { buzon: buzon.lista() };
  cacheRecuerdos = { t: Date.now(), v: ZONA_RECUERDOS.estado(fuentes, new Date(), activo), nuevos: buzon.noLeidos().length };
  return cacheRecuerdos.v;
}
DATOS_ZONA.recuerdos = estadoRecuerdos;
{ const e = ZONAS.validar(ZONAS_DATOS, require('./cuarto/catalogo.json')); if (e.length) log('zonas.json: ' + e.join(' | ')); }
// 4.19 Sala de compañeros (src/zona-salaCompas.js, puro). La puerta/timbre sin compa devuelven quién puede ir; con compa aplican el cambio de lugar.
const SALA = require('./src/zona-salaCompas');
const salaDatos = () => ({ encendida: (A().casa || {}).salaCompas !== false, filas: SALA.filas(A().mascotas), cojines: SALA.reparto(ZONAS_DATOS.zonas.salaCompas, A().mascotas) });
const salaMover = (destino) => (_obj, id) => {
  const filas = SALA.filas(A().mascotas), lugar = destino === 'escritorio' ? 'casa' : 'escritorio';
  if (id === undefined) return { elegir: filas.filter((f) => f.lugar === lugar).map(({ id: i, nombre }) => ({ id: i, nombre })) };
  const m = A().mascotas.find((x) => x.id === String(id)); if (!m) return { error: 'No encontré a ese compa.' };
  const despues = destino === 'casa' ? A().mascotas.map((x) => (x.id === m.id ? { ...x, activo: false, enCasa: true } : x)) : A().mascotas;
  const r = SALA.pasos(ZONAS_DATOS.zonas.salaCompas, m, destino, { encendida: salaDatos().encendida, cojin: SALA.reparto(ZONAS_DATOS.zonas.salaCompas, despues)[m.id] });
  return r.error ? { error: r.error } : { pasos: r.pasos, compa: m.id };   // el cambio de lugar lo aplica la casita cuando el compa cruza (cuarto:compa)
};
DATOS_ZONA.salaCompas = salaDatos;
ACCIONES_ZONA.salaCompas = { salir: salaMover('escritorio'), llamar: salaMover('casa'), decorar: () => ({ ok: true, decorar: true }) };
function abrirCuarto(irA) {
  if (cuartoWin && !cuartoWin.isDestroyed()) { if (cuartoWin.isMinimized()) cuartoWin.restore(); cuartoWin.show(); cuartoWin.focus(); if (irA) cuartoWin.webContents.send('cuarto', datosCuarto({ irA })); return; }
  cuartoWin = new BrowserWindow({
    width: 1100, height: 700, minWidth: 760, minHeight: 480,
    title: 'Mi casita', icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#FFF8F1', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload-cuarto.js'), contextIsolation: true, nodeIntegration: false },
  });
  cuartoWin.removeMenu();
  cuartoWin.loadFile(path.join(__dirname, 'cuarto', 'cuarto.html'), { query: { t: tostadoraQuery(), ...(irA ? { ir: irA } : {}) } });
  cuartoWin.once('ready-to-show', () => cuartoWin.show());
  // al minimizar o cerrar la casita se vuelve a abrir "Mis compañeros" solo
  cuartoWin.on('minimize', () => { if (!mundoUnico()) panelAlSalir(); });
  cuartoWin.on('closed', () => { cuartoWin = null; if (!mundoUnico()) panelAlSalir(); });   // en el mundo único la casita ES la app: cerrarla no abre otra ventana
  for (const ev of ['move', 'resize', 'maximize', 'unmaximize', 'restore']) cuartoWin.on(ev, acomodarVista);
  if (DEBUG) cuartoWin.webContents.openDevTools({ mode: 'detach' });
}

// ---------- ventana "Mis compañeros" ----------
// en el mundo único, "Mis compañeros" es la Sala de gestión, y cada pantalla del panel se abre como vista en lista encima de la casita
function acomodarVista() { if (panel && !panel.isDestroyed() && panel.getParentWindow() && cuartoWin && !cuartoWin.isDestroyed()) panel.setBounds(ZONAS.marcoVista(cuartoWin.getContentBounds())); }
function abrirPanel(pestana) {
  if (mundoUnico() && !pestana) { abrirCuarto('gestion'); return; }
  if (panel && !panel.isDestroyed() && !!panel.getParentWindow() !== mundoUnico()) panel.close();   // cambió el modo: se rehace
  if (mundoUnico() && !(cuartoWin && !cuartoWin.isDestroyed())) { abrirCuarto('gestion'); cuartoWin.once('ready-to-show', () => abrirPanel(pestana)); return; }
  if (panel && !panel.isDestroyed()) {
    if (panel.isMinimized()) panel.restore();
    panel.show(); panel.focus();
    if (pestana) aPanel('ir-a', pestana);
    return;
  }
  const enMundo = mundoUnico();
  panel = new BrowserWindow({
    width: 1040, height: 780, minWidth: 760, minHeight: 560,
    title: 'Mis compañeros', icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#FFF8F1', autoHideMenuBar: true, show: false,
    ...(enMundo ? { parent: cuartoWin, frame: false, movable: false, minimizable: false, skipTaskbar: true, ...ZONAS.marcoVista(cuartoWin.getContentBounds()), minWidth: 0, minHeight: 0 } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload-panel.js'), contextIsolation: true, nodeIntegration: false },
  });
  panel.removeMenu();
  panel.loadFile(path.join(__dirname, 'panel', 'panel.html'), { ...(pestana ? { hash: pestana } : {}), ...(enMundo ? { query: { mundo: '1' } } : {}) });
  panel.once('ready-to-show', () => panel.show());
  // las mascotas no deben robarle los clics a esta ventana: le decimos al escritorio dónde está
  for (const ev of ['show', 'hide', 'move', 'resize', 'minimize', 'restore', 'maximize', 'unmaximize']) panel.on(ev, avisarRectPanel);
  panel.on('closed', () => { panel = null; avisarRectPanel(); });
  if (DEBUG) panel.webContents.openDevTools({ mode: 'detach' });
}

// El panel se cierra de verdad (no solo se esconde) cuando estorba o no se usa, porque su ventana gasta ~400 MB de RAM.
// Cuando algo lo cierra por un rato (minijuego) o lo dejó atrás (la casita), aquí se vuelve a abrir solo.
let panelPendiente = null;
function panelAlSalir(pestana) {
  if (cerrandoApp) return;
  if (mundoUnico() && !pestana && !panelPendiente) return;   // en el mundo único no se abre solo: la casita es la app
  const quien = panelPendiente; panelPendiente = null;
  if (enJuego || pantallaCompleta) return;   // no le tapamos la partida a nadie
  if (panel && !panel.isDestroyed() && panel.isVisible() && !panel.isMinimized()) return;
  setTimeout(() => { if (!cerrandoApp) abrirPanel(pestana || quien || undefined); }, 150);
}

function avisarRectPanel() {
  if (!win || win.isDestroyed()) return;
  if (!panel || panel.isDestroyed() || !panel.isVisible() || panel.isMinimized()) { send('panel-rect', null); return; }
  const p = panel.getBounds(), w = win.getBounds();
  send('panel-rect', { x: p.x - w.x, y: p.y - w.y, w: p.width, h: p.height });
}

// ---------- Modo gaming ----------
function crearGaming() {
  gaming = new ModoGaming({
    carpeta: CARPETA, ajustes: () => A().gaming, gpu: () => salud.gpu(),
    alCambiar: (e) => {
      if (e.activo) { enJuego = { juego: e.juego, desde: Date.now() }; send('gaming', { activo: true }); }
      else {
        enJuego = null;
        const deVerdad = !String(e.porque).startsWith('arranque');
        if (deVerdad) { estadisticas.anotar(e); anual.jugado(e.minutos); }
        let saludo = A().gaming.saludo !== false && e.porque !== 'manual' && deVerdad;
        // LoL: en vez de preguntar "¿ganaste?", lo leemos del cliente y festejamos (o apapachamos)
        if (saludo && A().gaming.lol !== false && esLol(e.juego) && e.minutos >= 3) {
          saludo = false;
          esperarResultado({ rutaJuego: e.ruta, desde: e.desde, yaVista: estadisticas.ultimaLol() }).then((p) => {
            if (p && estadisticas.anotarLol(p)) { log('lol:', p.gano ? 'ganó' : 'perdió'); if (p.gano) { const g = casa.evento('victoria'); if (g.galletas) { cambioCuarto(); send('eco-aviso', `¡victoria! +${g.galletas} 🍪`); } } send('lol', { ...p, minutos: e.minutos, racha: estadisticas.semana().racha }); }
            else send('gaming', { activo: false, juego: e.juego, minutos: e.minutos, saludo: true });
            aPanel('estadisticas', estadisticas.semana());
          }).catch((err) => log('lol', err.message));
        }
        send('gaming', { activo: false, juego: e.juego, minutos: e.minutos, saludo });
        aPanel('estadisticas', estadisticas.semana());
      }
      aplicarVisibilidad(); aPanel('gaming', gaming.info()); actualizarTray();
    },
  });
  global.__gaming = gaming; global.__estadisticas = estadisticas;   // para las pruebas automáticas
  gaming.recuperar().catch((e) => log('gaming recuperar', e.message));
}

// ---------- Mi compu: las mascotas avisan si algo anda mal ----------
// Cada cosa avisa una sola vez cada tanto, para no ser latosas.
const ultimoAviso = {};
function avisarCompu(clave, cadaHoras, texto) {
  const ahora = Date.now();
  if (ultimoAviso[clave] && ahora - ultimoAviso[clave] < cadaHoras * 3600000) return;
  if (ocupado() || escondidos || !ventanaVisible()) return;   // si está jugando o con "no molestar", después
  ultimoAviso[clave] = ahora;
  log('aviso compu:', clave, texto);
  send('compu', { tipo: 'aviso', clave, texto });
}
// limpiezas de "Mi compu" (las piden el panel y el cuarto de la compu; siempre con el sí de la usuaria)
async function accionCompu(tipo) {
  const que = { memoria: 'liberarMemoria', papelera: 'vaciarPapelera', temporales: 'limpiarTemporales' }[tipo];
  if (!que || limpiando) return { ok: false, ocupado: !!limpiando };
  limpiando = tipo;
  send('compu', { tipo: 'limpia', que: tipo });
  let r;
  try { r = await salud[que](); } catch (e) { log('compu', tipo, e.message); r = { ok: false }; }
  limpiando = null;
  send('compu', { tipo: 'listo', que: tipo, ...r });
  return r;
}
// 4.22: qué anda mal lo decide src/cuarto-compu.js (umbrales y textos en cuarto-compu.json); aquí solo se lee la PC y se avisa
let diagCompu = { problemas: [], memAlta: 0 }, pilaCompu = null, ultimaTempZona = null;
async function leerCompu(vueltas = 0) {
  if (process.env.CV_COMPU_FALSA) { try { return JSON.parse(process.env.CV_COMPU_FALSA); } catch {} }   // solo para pruebas: una PC enferma de mentiritas
  const g = await salud.gpu();
  if (vueltas % 5 === 1) ultimaTempZona = (await salud.ps('salud.ps1'))?.tempZona ?? ultimaTempZona;   // la zona térmica cuesta más leerla: cada ~10 minutos
  return { memoria: salud.memoria(), discos: salud.discos(), gpu: g, tempZona: ultimaTempZona, pila: pilaCompu, encendida: require('os').uptime() };
}
const cuartoCompuActivo = () => (A().casa || {}).cuartoCompu !== false;
const repartoCompu = () => cuartoCompu.repartir(diagCompu.problemas, A().mascotas.filter(viveEnCasa).map((m) => m.id));
DATOS_ZONA[cuartoCompu.ZONA] = () => (cuartoCompuActivo() ? zonaCuartoCompu.estado(diagCompu, repartoCompu()) : zonaCuartoCompu.estado());
function vigilarSalud() {
  let vueltas = 0;
  const revisar = async () => {
    if (A().sistema.avisosCompu === false || enJuego) return;
    vueltas++;
    const antes = diagCompu.problemas.map((p) => p.id).join();
    diagCompu = cuartoCompu.diagnosticar(await leerCompu(vueltas), diagCompu);
    for (const p of diagCompu.problemas) if (p.id !== 'pila') avisarCompu(p.id, { memoria: 1, disco: 12, gpu: 0.5, cpu: 0.5, reiniciar: 24 }[p.id] ?? 6, p.texto);
    if (diagCompu.problemas.map((p) => p.id).join() !== antes) avisarCuarto();   // el foquito y la insignia viajan en los datos de la zona
  };
  setTimeout(revisar, 60000);
  const id = setInterval(revisar, 120000);
  return () => clearInterval(id);
}

// ---------- Los compas viven en la PC (3.4.0) ----------
// Aquí solo se mira y se avisa; lo que hacen los compas con eso se decide en renderer/habitantes.js.
const usoPC = new habitat.Uso(habitat.habitat(A()).descansoCada);
let appFg = '', appTimer = null, discoPct = 0, discoVisto = 0, ultimasVentanas = '';
// lo que están viendo ahorita (para el cuadrito de Ajustes y para la bitácora); solo números y el nombre del programa
const hab = { cpu: null, ram: null, disco: null, ventanasVistas: null, ventanasUsables: 0, app: '', t: 0, tVentanas: 0 };
function habMotivoCallados() {
  const d = noMolestar();
  if (!habitat.activa(A(), 'cuerpo') && !habitat.activa(A(), 'ventanas')) return 'apagados en Ajustes';
  if (escondidos) return 'escondidos';
  if (d.manual) return 'No molestar está puesto';
  if (d.horario) return 'es tu horario de No molestar';
  if (d.pantallaCompleta) return 'hay algo en pantalla completa';
  if (enJuego) return 'estás jugando';
  return '';
}
function habitatSend(d) { if (win && !win.isDestroyed() && ventanaVisible()) send('habitat', d); }
// lo que está al frente: solo el nombre del programa, y solo si lleva 4 segundos ahí
function habitatApp(fg) {
  const n = habitat.nombreApp(fg, process.pid);
  if (n === appFg) return;
  appFg = n; clearTimeout(appTimer);
  if (n) { hab.app = n; log('habitat: programa al frente:', n); }
  if (!n) return;
  appTimer = setTimeout(() => { if (habitat.activa(A(), 'apps') && !ocupado() && !escondidos) habitatSend({ tipo: 'app', nombre: n }); }, 4000);
}
// CPU, memoria y disco, cada 5 segundos
function enviarPC(cpu) {
  if (Date.now() - discoVisto > 60000) { discoVisto = Date.now(); try { discoPct = habitat.discoPrincipal(salud.discos()); } catch {} }
  let ram = null; try { ram = salud.memoria().pct; } catch {}
  const primera = hab.cpu === null;
  Object.assign(hab, { cpu, ram, disco: discoPct, t: Date.now() });
  if (primera) log(`habitat: primera lectura cpu ${cpu}% ram ${ram}% disco ${discoPct}%`);
  if (!habitat.activa(A(), 'cuerpo') || ocupado() || escondidos) return;
  habitatSend({ tipo: 'pc', cpu, ram, disco: discoPct });
}
// dónde están las ventanas (solo números) → coordenadas de la capa de los compas
let ultimaCruda = null;
function ventanasHabitat(lista, forzar = false) {
  if (!win || win.isDestroyed()) return;
  ultimaCruda = lista;
  const b = win.getBounds();
  hab.tVentanas = Date.now();
  const aDip = (p) => { try { return screen.screenToDipPoint(p); } catch { const f = screen.getPrimaryDisplay().scaleFactor || 1; return { x: p.x / f, y: p.y / f }; } };
  const out = habitat.ventanasADip(lista, aDip, { x: b.x, y: b.y });
  const clave = JSON.stringify(out);
  const usables = out.filter((r) => r.w >= 220 && r.y >= 90 && r.y <= b.height - 90).length;
  if (hab.ventanasVistas !== out.length || hab.ventanasUsables !== usables) log(`habitat: ventanas ${out.length} (${usables} donde pueden subirse)`);
  hab.ventanasVistas = out.length; hab.ventanasUsables = usables;
  if (clave === ultimasVentanas && !forzar) return;
  ultimasVentanas = clave;
  habitatSend({ tipo: 'ventanas', lista: out });
}
function iniciarHabitat() {
  const paraVentanas = vigia('posiciones', (d) => { if (habitat.activa(A(), 'ventanas')) ventanasHabitat(d.lista); });
  aplicarRitmoPosiciones(true);
  // uso de la compu: cada 20 s se mira cuánto llevas sin parar
  const id = setInterval(() => {
    usoPC.cadaMin = Math.max(15, Number(habitat.habitat(A()).descansoCada) || 60);
    const r = usoPC.tic(powerMonitor.getSystemIdleTime());
    if (!habitat.activa(A(), 'hora') || ocupado() || escondidos) return;
    if (r.avisarDescanso) ultimoEstirar = Date.now();   // así el recordatorio de "estirarse" no se repite enseguida
    habitatSend({ tipo: 'uso', ...r });
  }, 20000);
  // el Rust solo avisa cuando algo cambia: de vez en cuando se repite la última lista para que nadie se quede en una ventana vieja
  const idV = setInterval(() => { aplicarRitmoPosiciones(true); if (ultimaCruda && habitat.activa(A(), 'ventanas')) ventanasHabitat(ultimaCruda, true); }, 6000);
  // si la compu se acaba de prender (o abrió la app al iniciar sesión, o despertó de suspender), los compas saludan
  const saludoPC = () => { if (habitat.activa(A(), 'hora')) setTimeout(() => habitatSend({ tipo: 'encendido' }), 2500); };
  if (require('os').uptime() < 300 || OCULTO_AL_INICIAR) saludoPC();
  powerMonitor.on('resume', saludoPC);
  return () => { clearInterval(id); clearInterval(idV); powerMonitor.removeListener('resume', saludoPC); paraVentanas(); clearTimeout(appTimer); };
}
// presentación: una sola vez, para que se note que ahora "viven" en la compu
function presentarHabitat() {
  if (A().habitat?.presentado || A().primeraVez || OCULTO_AL_INICIAR) return;
  setTimeout(() => {
    if (!habitat.activa(A(), 'activo') && A().habitat?.activo === false) return;
    if (ocupado() || escondidos) return;
    A().habitat = { ...habitat.habitat(A()), ...(A().habitat || {}), presentado: true }; ajustes.guardar();
    habitatSend({ tipo: 'presentacion' });
    log('habitat: presentación');
  }, 9000);
}
let ritmoPosEnviado = null;
function aplicarRitmoPosiciones(reenviar = false) {
  const ms = habitat.ritmoPosiciones(A(), escondidos);
  if (ms === ritmoPosEnviado && !reenviar) return;
  ritmoPosEnviado = ms;
  pedirNativo('posiciones.ritmo', { ms }, 3000).catch(() => { ritmoPosEnviado = null; });   // si el vigilante es viejo o aún no arranca, se reintenta
}
function alCambiarHabitat() {
  aplicarRitmoPosiciones();
  if (!habitat.activa(A(), 'ventanas')) { ultimasVentanas = ''; habitatSend({ tipo: 'ventanas', lista: [] }); }
}

// ---------- bandeja ----------
function crearTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Compañeros virtuales');
  tray.on('click', () => abrirPanel());
  tray.on('double-click', () => abrirPanel());
  actualizarTray();
}

const SIMULACIONES = {
  musica: { app: 'Spotify.exe', status: 'Playing', title: 'Canción de prueba', artist: 'Capi y sus amigos', album: '', genres: '' },
  lofi: { app: 'Spotify.exe', status: 'Playing', title: 'lofi beats para estudiar', artist: 'Chill Capi', album: '', genres: '' },
  rock: { app: 'Spotify.exe', status: 'Playing', title: 'Rock del tronquito', artist: 'Los Castores Metal', album: '', genres: 'Rock' },
  video: { app: 'chrome', status: 'Playing', title: 'Los castores más tiernos del mundo', artist: 'Canal de Animalitos', album: '', genres: '' },
  pausa: { app: 'Spotify.exe', status: 'Paused', title: 'Canción de prueba', artist: 'Capi y sus amigos', album: '', genres: '' },
};

function actualizarTray() {
  if (!tray) return;
  const dnd = noMolestar();
  const plantilla = [
    { label: 'Mis compañeros…', click: () => abrirPanel() },
    { label: '🏠 Cuartito…', click: () => abrirCuarto() },
    { type: 'separator' },
    { label: escondidos ? 'Mostrar a todos    (Ctrl+Alt+P)' : 'Esconder a todos    (Ctrl+Alt+P)', click: () => esconder() },
    { label: 'No molestar', type: 'checkbox', checked: dnd.manual, click: (i) => { A().noMolestar.manual = i.checked; ajustes.guardar(); avisarAjustes(); aplicarVisibilidad(); } },
    ...(enJuego ? [{ label: `🎮 Modo gaming: ${enJuego.juego} (quitar)`, click: () => gaming?.salir('manual') }] : []),
    { label: pomodoro ? 'Terminar Pomodoro' : 'Empezar Pomodoro', click: () => (pomodoro ? pararPomodoro() : empezarPomodoro()) },
    { type: 'separator' },
    { label: 'Tomar foto a mis compañeros', click: () => send('foto') },
    { label: 'Fiesta (todas saltan)', click: () => send('party') },
    { label: 'Despertar el ratón (si no puedes tocarlos)', click: () => { log('ratón: reinicio a mano desde la bandeja'); reactivarRaton(); } },
  ];
  if (DEBUG) plantilla.push({ label: 'Probar reacciones', submenu: [
    { label: 'Suena una canción', click: () => enviarMedio(SIMULACIONES.musica) },
    { label: 'Suena lofi tranquilo', click: () => enviarMedio(SIMULACIONES.lofi) },
    { label: 'Suena rock', click: () => enviarMedio(SIMULACIONES.rock) },
    { label: 'Ver un video de YouTube', click: () => enviarMedio(SIMULACIONES.video) },
    { label: 'Pausa', click: () => enviarMedio(SIMULACIONES.pausa) },
    { label: 'Protector de pantalla', click: () => iniciarProtector() },
  ] });
  plantilla.push({ type: 'separator' }, { label: 'Salir', click: () => app.quit() });
  tray.setContextMenu(Menu.buildFromTemplate(plantilla));
}

// ---------- música y videos ----------
function enviarMedio(d) {
  ultimoMedio = d;
  if (A().general.reaccionarMedios) send('media', d);
}

// ---------- recordatorios (agua, estirarse, citas) ----------
let ultimaAgua = Date.now(), ultimoEstirar = Date.now();
function revisarRecordatorios() {
  const r = A().recordatorios, ahora = Date.now();
  if (r.agua.activo && ahora - ultimaAgua > r.agua.cada * 60000) { ultimaAgua = ahora; recordar({ tipo: 'agua', texto: '¡Hora de tomar agüita! 💧' }); }
  if (r.estirar.activo && ahora - ultimoEstirar > r.estirar.cada * 60000) { ultimoEstirar = ahora; usoPC.posponer(); recordar({ tipo: 'estirar', texto: '¡A estirarse un poquito! 🙆' }); }
  let cambio = false;
  for (const c of r.citas) {
    if (c.avisado || !c.fecha || !c.hora) continue;
    const cuando = new Date(`${c.fecha}T${c.hora}:00`).getTime();
    if (!c.previo && cuando - ahora <= 10 * 60000 && cuando - ahora > 60000) { c.previo = true; cambio = true; recordar({ tipo: 'cita', texto: `En 10 minutos: ${c.texto} 📅` }); }
    if (ahora >= cuando) { c.avisado = true; cambio = true; recordar({ tipo: 'cita', texto: `¡Ya es hora! ${c.texto} 📅`, importante: true }); }
  }
  // las citas viejas ya avisadas se borran solas después de un día
  const antes = r.citas.length;
  r.citas = r.citas.filter((c) => !c.avisado || Date.now() - new Date(`${c.fecha}T${c.hora}:00`).getTime() < 86400000);
  if (cambio || antes !== r.citas.length) { ajustes.guardar(); avisarAjustes(); }
}

// ---------- avisos (2.0): mensajes, calendario y Descargas ----------
// Mensajes: solo "te escribieron en WhatsApp". Nunca quién ni qué; solo se mira el contador del título.
const avisosMensajes = crearAvisos();
const formasDiscord = new Set();
function mensajesNuevos(titulos) {
  for (const t of Array.isArray(titulos) ? titulos : []) {   // Discord: anota la forma de su título (sin nombres) para aprender cómo avisa; una vez por forma
    if (/discord/i.test(t)) { const f = formaDeTitulo(t); if (!formasDiscord.has(f) && formasDiscord.size < 12) { formasDiscord.add(f); log('discord: forma del título →', f); } }
  }
  const apps = avisosMensajes.ver(Array.isArray(titulos) ? titulos.map(String) : []);
  if (!apps.length || !A().avisos.mensajes) return;
  if (ocupado() || escondidos || !ventanaVisible()) return;   // jugando o en "no molestar": nada (ya lo verá en la app)
  log('mensaje nuevo en', apps.join(', '));
  send('mensaje', { app: apps[0] });
}
// Calendario: la dirección secreta vive solo en esta compu
const calendario = crearCalendario({ ajustes: () => A().avisos.calendario, avisar: (r) => recordar(r), fetcher: (u, o) => require('electron').net.fetch(u, o), log });
// Cartitas sorpresa: una al día, desde un archivo que solo vive en esta compu
const buzon = crearBuzon({ carpeta: CARPETA, activo: () => A().avisos.buzon !== false, log });
// 4.14: lo sin leer se muestra en el panel (insignia) y en la casita; al volver (suspensión, bloqueo o rato lejos) se resume
const avisarBuzon = () => { aPanel('buzon', { nuevos: buzon.noLeidos().length }); avisarCuarto(); };
let ultimoResumen = Date.now();
function resumenAlVolver() {
  const r = buzon.resumenDesde(ultimoResumen); ultimoResumen = Date.now();
  if (!r.n) return;
  recordar({ texto: `Mientras no estabas llegaron ${r.n} ${r.n === 1 ? 'mensaje' : 'mensajes'}${r.de.length ? ' (de ' + r.de.slice(0, 3).join(', ') + ')' : ''}. Están en el buzón 📬`, importante: true });
}
// la cartita entra al buzón hasta que ya salió (no antes: es sorpresa)
const cartitas = crearCartitas({ carpeta: CARPETA, activo: () => A().avisos.cartitas !== false, avisar: (r) => { buzon.guardar('cartita', '', r.texto); recordar(r); }, log });
// S11 compa mensajero: lleva a pie al buzón de la casita las cartas que llegaron de otra compu (solo en el mundo único; apagable: casa.mensajero)
const mensajero = MENSAJERO.crearMensajero({ carpeta: CARPETA, activo: () => mundoUnico() && (A().casa || {}).mensajero !== false, datos: MENSAJERO_DATOS, zonas: ZONAS_DATOS, log });
{ const e = MENSAJERO.validar(MENSAJERO_DATOS, ZONAS_DATOS); if (e.length) log('mensajero.json: ' + e.join(' | ')); }
global.__mensajero = { buzon, mensajero, A };   // para las pruebas
// S11 fechas especiales: hoy toca ¿qué? (lo público viene de fechas-especiales.json; cumple/aniversario, de los ajustes de esta compu)
const fechaDeHoy = () => FECHAS.conAjustes(FECHAS.deHoy(FECHAS_PUBLICAS, A().fechas, new Date()), (A().fechas || {}).fiestas);
function revisarFechas() {
  try {
    const t = FECHAS.tarjeta(fechaDeHoy());
    if (t && buzon.guardar('mensaje', 'Tus compas', '🎊 ' + t.texto, t.clave)) avisarBuzon();   // una sola vez por fecha (misma clave); el mensajero la lleva al buzón
  } catch (e) { log('fechas', e.message); }
}
// Descargas: la mascota te la trae y, si ya hay muchas sueltas, ofrece ordenarlas (siempre preguntando)
const deshacerOrden = () => path.join(CARPETA, 'ordenar-deshacer.json');
function alDescargar(d) {
  if (!A().sistema.descargas) return;
  let ofrecer = false;
  if (A().sistema.ofrecerOrdenar && Date.now() - (A().sistema.ultimaOferta || 0) > 3 * 86400000) {
    if (ordenar.sueltos(app.getPath('downloads')) >= 20) { ofrecer = true; A().sistema.ultimaOferta = Date.now(); ajustes.guardar(); }
  }
  // guardián: una vez por semana, si hay varios duplicados o instaladores viejos, avisa (el panel pregunta y todo va a la Papelera)
  let ofrecerGuardian = false;
  if (A().escritorio?.guardian && Date.now() - (A().sistema.ultimaOfertaGuardian || 0) > 7 * 86400000) {
    try { if (guardian.analizar(app.getPath('downloads')).length >= 3) { ofrecerGuardian = true; A().sistema.ultimaOfertaGuardian = Date.now(); ajustes.guardar(); } } catch (e) { log('guardián:', e.message); }
  }
  send('descarga', { ...d, ofrecer, ofrecerGuardian });
}
// captura de pantalla: los compas posan (solo se mira si hay una imagen en el portapapeles o un archivo nuevo, nunca su contenido)
function vigilarCapturas() {
  const alCapturar = (origen) => {
    if (!A().escritorio?.posar || ocupado() || escondidos || !ventanaVisible()) return;
    log('captura de pantalla (' + origen + '): a posar');
    send('captura', { origen });
  };
  const det = capturas.crearDetector(alCapturar);
  // Electron 45: el portapapeles del proceso principal es asíncrono (has() contesta con una promesa)
  const id = setInterval(async () => { if (A().escritorio?.posar) { try { det.portapapeles((await clipboard.has('image/png')) ? ['image/png'] : []); } catch (e) { log('captura: no pude mirar el portapapeles', e.message); } } }, 1500);
  // al apretar ImprPant / Win+Mayús+S (solo esas teclas, nunca lo que se escribe): posan al instante. Apagable: escritorio.posarTecla
  let fallosTecla = 0;
  const idTecla = setInterval(async () => {
    if (fallosTecla >= 3 || !A().escritorio?.posar || A().escritorio?.posarTecla === false) return;
    try { det.tecla((await pedirNativo('escritorio.captura', {}, 1000))?.captura); fallosTecla = 0; } catch { fallosTecla++; }
  }, 250);
  const stop = capturas.vigilarCarpeta(path.join(app.getPath('pictures'), 'Screenshots'), () => det.archivo());
  return () => { clearInterval(id); clearInterval(idTecla); stop(); };
}

function recordar(r) {
  // con "no molestar" o escondidas, se guarda para después (las citas importantes avisan igual con una notificación)
  if (ocupado() || escondidos || !ventanaVisible()) {
    if (r.importante && Notification.isSupported()) new Notification({ title: 'Compañeros virtuales', body: r.texto, silent: false }).show();
    else pendientesRecordatorio.push(r);
    return;
  }
  send('recordatorio', r);
}
function soltarRecordatorios() {
  while (pendientesRecordatorio.length) send('recordatorio', pendientesRecordatorio.shift());
}

// ---------- Pomodoro ----------
let pomodoro = null;
function empezarPomodoro() {
  const p = A().pomodoro;
  clearTimeout(pomodoro?.timer);
  pomodoro = { fase: 'trabajo', fin: Date.now() + p.trabajo * 60000 };
  pomodoro.timer = setTimeout(() => descansoPomodoro(), p.trabajo * 60000);
  send('pomodoro', { fase: 'trabajo', fin: pomodoro.fin });
  aPanel('estado', estadoApp()); actualizarTray();
}
function descansoPomodoro() {
  const p = A().pomodoro;
  pomodoro = { fase: 'descanso', fin: Date.now() + p.descanso * 60000 };
  pomodoro.timer = setTimeout(() => { pararPomodoro(true); }, p.descanso * 60000);
  send('pomodoro', { fase: 'descanso', fin: pomodoro.fin });
  if (escondidos && Notification.isSupported()) new Notification({ title: 'Pomodoro', body: '¡Tiempo de descanso! 🎉' }).show();
  aPanel('estado', estadoApp()); actualizarTray();
}
function pararPomodoro(terminado = false) {
  clearTimeout(pomodoro?.timer);
  pomodoro = null;
  send('pomodoro', { fase: terminado ? 'fin' : 'parado' });
  aPanel('estado', estadoApp()); actualizarTray();
}

// ---------- protector de pantalla ----------
function iniciarProtector() {
  if (protector || escondidos || !win) return;
  protector = true;
  win.setBounds(screen.getPrimaryDisplay().bounds);
  win.setIgnoreMouseEvents(false); ignorando = false;
  send('protector', true);
  aplicarVisibilidad();
}
function terminarProtector() {
  if (!protector) return;
  protector = false;
  ultimaArea = '';
  acomodarVentana('fin del protector');
  win.setIgnoreMouseEvents(true, { forward: true }); ignorando = true;
  send('protector', false);
  aplicarVisibilidad();
}
function revisarInactividad() {
  const p = A().protector;
  if (!p.activo || protector || escondidos || ocupado()) return;
  if (powerMonitor.getSystemIdleTime() >= p.minutos * 60) iniciarProtector();
}

// ---------- álbum y stickers ----------
const carpetaAlbum = () => path.join(app.getPath('pictures'), 'Compañeros virtuales');
function guardarPNG(carpeta, nombre, dataURL) {
  fs.mkdirSync(carpeta, { recursive: true });
  const ruta = path.join(carpeta, nombre);
  fs.writeFileSync(ruta, Buffer.from(dataURL.split(',')[1], 'base64'));
  return ruta;
}
function listaAlbum() {
  try {
    return fs.readdirSync(carpetaAlbum()).filter((f) => /^foto-.*\.png$/.test(f)).sort().reverse()
      .map((f) => ({ nombre: f, url: 'file:///' + path.join(carpetaAlbum(), f).replace(/\\/g, '/') }));
  } catch { return []; }
}

// ---------- red de casa ----------
function iniciarRed() {
  red = new Red({ carpeta: CARPETA, ajustes: A, guardar: () => { ajustes.guardar(); avisarAjustes(); }, descargas: path.join(app.getPath('downloads'), 'Compañeros'), puerto: Number(process.env.COMPANEROS_PUERTO) || undefined });
  red.on('equipos', (l) => aPanel('red:equipos', l));
  red.on('aviso', (t) => { send('aviso', t); aPanel('aviso', t); });
  red.on('emparejar', (d) => { abrirPanel('red'); setTimeout(() => aPanel('red:emparejar', d), 600); });
  red.on('emparejado', (d) => { aPanel('red:emparejado', d); send('aviso', d.ok ? `¡Ya somos amigos de ${d.nombre}! 🤝` : 'No se emparejaron.'); });
  // 4.14: el mensaje se guarda en el buzón apenas llega (también con "no molestar"); no se repite si la otra compu lo reintenta
  red.on('mensaje-en-espera', (d) => { buzon.guardar('mensaje', d.de.nombre, d.texto, d.clave); avisarBuzon(); });
  red.on('mensaje', (d) => { const nuevo = buzon.guardar('mensaje', d.de.nombre, d.texto, d.clave); if (nuevo || d.liberado) send('red:mensaje', d); avisarBuzon(); });
  red.on('visita', (d) => send('red:visita', d));
  red.on('regreso', (d) => send('red:regreso', d));
  red.on('oferta', (d) => send('red:oferta', d));
  red.on('progreso', (d) => { send('red:progreso', d); aPanel('red:progreso', d); });
  red.on('archivo-recibido', (d) => { buzon.guardar('archivo', d.de?.nombre, d.nombre); avisarBuzon(); send('red:recibido', d); });
  red.on('archivo-enviado', (d) => { send('red:enviado', d); aPanel('aviso', `${d.nombre} llegó a ${d.de.nombre} ✔`); });
  red.on('archivo-rechazado', (d) => send('aviso', `${d.de.nombre} no quiso ${d.nombre} por ahora`));
  red.on('en-espera', (d) => send('red:en-espera', d));
  red.on('entregado', (d) => (d.que === 'cartitas' ? aPanel('aviso', `💌 Las cartitas ya están en ${d.de.nombre} ✔`) : send('red:entregado', d)));
  // cartitas que manda la compu emparejada: se guardan calladitas (es sorpresa). Apagable: avisos.cartitas
  red.on('cartitas', ({ cartas, listo }) => {
    if (A().avisos.cartitas === false) return;
    try { if (recibirCartitas(CARPETA, cartas)) listo(); } catch (e) { log('cartitas recibir', e.message); }
  });
  // un cel pide sus cartitas: si esta compu tiene cartitas-para-enviar.json se las manda (solo emparejadas; sin archivo no pasa nada)
  red.on('cartitas-pide', ({ responder }) => {
    if (A().avisos.cartitas === false) return;
    try { const cartas = leerCartitas(path.join(CARPETA, 'cartitas-para-enviar.json')).slice(0, MAX_CARTAS); if (cartas.length) responder(cartas); } catch (e) { log('cartitas pide', e.message); }
  });
  // sincronizar progreso con un cel (apagable: red.sincronizarProgreso). Copia de seguridad antes de mezclar.
  red.on('progreso', ({ de, m, responder }) => {
    try {
      const sync = (vida.datos.sync ||= { bases: {} });
      const r = require('./src/sincronizar').atender(vida.datos, m, sync.bases[de.id]);
      if (r.error) { responder({ t: 'progreso-datos', error: r.error }); return; }
      try { fs.copyFileSync(path.join(CARPETA, 'vida.json'), path.join(CARPETA, 'vida.antes-de-sincronizar.json')); } catch {}
      Object.assign(vida.datos, r.vidaNueva); sync.bases[de.id] = r.base; vida.guardar();
      log('sincronizar: mezclado con', de.nombre, JSON.stringify(r.resumen));
      cambioCuarto(); responder(r.respuesta);
    } catch (e) { log('sincronizar: falló', e.message); responder({ t: 'progreso-datos', error: 'No se pudo mezclar el progreso.' }); }
  });
  red.on('portapapeles', (d) => { ultimoClip = d.texto; clipboard.writeText(d.texto); send('aviso', `📋 ${d.de.nombre} te pasó un texto, ya puedes pegarlo`); });
  // diario de pareja: viaja solo con las compus emparejadas, por la misma conexión cifrada
  diario = crearDiario({
    carpeta: CARPETA, log,
    yo: () => ({ id: red.identidad.id, nombre: (A().diario?.firma || '').trim() || A().red.nombreEquipo }),
    red: () => (A().red.activo ? red : null),
    alCambiar: () => { clearTimeout(diario?._t); diario._t = setTimeout(() => aPanel('diario', diarioLista()), 300); },
    alLlegar: (e) => {
      // una mascota avisa (una vez cada rato, y solo de cosas recientes)
      if (Date.now() - ultimoAvisoDiario < 10 * 60000 || Date.now() - e.cuando > 2 * 86400000) return;
      ultimoAvisoDiario = Date.now();
      recordar({ tipo: 'diario', texto: `💌 ${e.autorNombre || 'Alguien'} escribió en el diario`, abrir: 'diario' });
    },
  });
  red.on('conectado', (d) => diario.alConectar(d.id));
  red.on('diario', (d) => diario.recibir(d).catch((e) => log('diario', e.message)));
  // visitar la casita del otro (solo lectura, solo entre emparejadas)
  visitas = crearVisitas({ red, ajustes: A, log, snapshot: snapshotCasa });
  visitas.on('visitante', (v) => {
    send('eco-aviso', `🏠 ${v.nombre} visitó tu casita`);
    try { casa.evento('visita-recibida'); } catch {}
    recordar({ tipo: 'visita', texto: `🏠 ${v.nombre} visitó tu casita`, abrir: 'cuarto' });
  });
  visitas.on('visita-hecha', () => { try { casa.evento('visita-hecha'); } catch {} cambioCuarto(); });
  if (A().red.activo) red.iniciar();
}
let visitas = null;
// lo que ve el visitante: solo lo colocado, sin precios ni monedas (el módulo lo vuelve a limpiar)
function etapaCultivoLocal(c, ahora) { const p = (ahora - c.inicio) / ((c.fin - c.inicio) || 1); return p < 0.34 ? 0 : p < 1 ? 1 : 2; }
function snapshotCasa() {
  let etapa = etapaCultivoLocal;
  try { const f = require('./src/casa').etapaCultivo; if (typeof f === 'function') etapa = f; } catch {}
  const v = casa.vista(), ahora = Date.now(), aMano = (A().casa || {}).lucesManuales !== false;
  const cuartos = {};
  for (const [id, c] of Object.entries(v.cuartos || {})) cuartos[id] = { abierto: !!(c.abierto ?? c.desbloqueado ?? c.comprado), papel: c.papel, piso: c.piso, puerta: c.puerta, ventana: c.ventana, ventanas: (A().casa || {}).ventanasEditables !== false ? c.ventanas : undefined };
  const piezas = (v.piezas || []).filter((p) => p.cuarto).map((p) => {
    const o = { id: p.id, tipo: p.tipo, cuarto: p.cuarto, x: p.x, y: p.y, z: p.z, rot: p.rot, esc: p.esc, sobre: p.sobre || null, lado: p.lado === 'izq' ? 'izq' : undefined };
    if (p.apagada && (aMano || casa.catalogo.piezas[p.tipo]?.prende)) o.apagada = true;
    if ((A().casa || {}).coloresCama !== false) Object.assign(o, { sabana: p.sabana, almohada: p.almohada });
    if (p.cultivo?.tipo) { try { o.cultivo = { tipo: p.cultivo.tipo, etapa: etapa(p.cultivo, ahora) }; } catch {} }
    return o;
  });
  return { nombre: (A().diario?.firma || '').trim() || A().red.nombreEquipo, noche: horaPiyama(), luz: aMano ? v.luz : undefined, cuartos, piezas, mascotas: A().mascotas.filter(viveEnCasa).map((m) => {
    const ve = (A().casa || {}).ropaEnCasa !== false, puesta = (x) => (ve && !(m.quitar || []).includes(x) ? x : undefined);
    return { id: m.id, kind: m.kind, nombre: m.nombre, accesorio: puesta(m.accesorio), cuerpo: puesta(m.cuerpo), pies: puesta(m.pies), premio: puesta(m.premio) };
  }) };
}
let diario = null, ultimoAvisoDiario = 0;
const diarioLista = () => (diario ? diario.lista().map((e) => ({ ...e, foto: e.foto ? require('url').pathToFileURL(e.foto).href : null })) : []);

let ultimoClip = null;
function vigilarPortapapeles() {
  const id = setInterval(async () => {
    if (!red || !A().red.portapapeles || !red.conexiones.size) return;
    const t = await clipboard.readText().catch(() => '');
    if (ultimoClip === null) { ultimoClip = t; return; }
    if (t && t !== ultimoClip && t.length < 100000) { ultimoClip = t; red.portapapeles(t); }
  }, 1500);
  return () => clearInterval(id);
}

// ---------- actualizaciones (GitHub Releases, solitas y en silencio) ----------
let actualizador = null;
function iniciarActualizaciones() {
  if (!app.isPackaged) return;
  // OJO: electron-builder quita "build" del package.json que va dentro del instalador, así que la
  // configuración se lee de resources/app-update.yml (es el mismo archivo que usa electron-updater).
  let conf = '';
  try { conf = fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8'); } catch {}
  if (!/owner:/.test(conf) || /PON-TU-USUARIO/.test(conf)) { log('updater: sin repositorio configurado'); return; }
  try {
    const { autoUpdater } = require('electron-updater');
    // solo se instala lo que trae nuestra firma casera (en 'avisar' solo se anota; ver src/firma.js)
    autoUpdater.verifyUpdateCodeSignature = crearVerificador({
      modo: () => A().sistema?.firma || MODO_FIRMA,
      alRevisar: (r) => { A().ultimaFirma = r; ajustes.guardar(); },
    });
    actualizador = crearActualizador({
      updater: autoUpdater,
      ocupado: () => !!enJuego || pantallaCompleta || !!pomodoro || !!red?.transfiriendo?.(),
      inactivoSeg: () => powerMonitor.getSystemIdleTime(),
      alInstalar: (v) => { A().actualizadaA = v; ajustes.guardar(true); vida.guardar(true); },
    });
    paradas.push(() => actualizador.parar());
    global.__actualizador = actualizador; global.__autoUpdater = autoUpdater;   // para las pruebas
  } catch (e) { log('updater', e); }
}
function buscarActualizaciones(manual = false) {
  if (!actualizador) { if (manual) aPanel('aviso', app.isPackaged ? 'Todavía no hay dónde buscar actualizaciones.' : 'Las actualizaciones solo funcionan en la app instalada.'); return; }
  actualizador.buscar(manual ? (m) => aPanel('aviso', m) : null);
}
// la primera vez que abre después de actualizarse, una mascota lo cuenta
function avisarSiSeActualizo() {
  const v = require('./package.json').version;
  const antes = A().versionVista;
  if (antes === v) return;
  A().versionVista = v; ajustes.guardar();
  if (antes && !A().primeraVez) setTimeout(() => send('aviso', `¡Me actualicé! Ahora soy la versión ${v} ✨`), 6000);
}

// ---------- ventanita "¿Qué hay de nuevo?" (una sola vez tras actualizar; la pinta el panel) ----------
const novedades = require('./src/novedades');
const ahoraNo = () => ocupado() || pantallaCompleta || protector || !!panelPendiente;   // sale después
function novedadesPorVer() {
  const v = require('./package.json').version;
  if (A().novedadesVista === v) return [];
  // instalación nueva o apagada: se da por vista sin enseñar nada
  const l = A().primeraVez || A().general.novedades === false ? [] : novedades.sinVer(require('./novedades.json'), v, A().novedadesVista);
  if (!l.length) { A().novedadesVista = v; ajustes.guardar(); }
  return l;
}
function revisarNovedades() {
  if (!novedadesPorVer().length || ahoraNo()) return;
  if (panel && !panel.isDestroyed()) aPanel('novedades'); else abrirPanel();
}
global.__revisarNovedades = revisarNovedades;   // para las pruebas

// ---------- inicio con Windows ----------
function aplicarInicioConWindows() {
  if (!app.isPackaged) return;   // en desarrollo no registramos electron.exe
  app.setLoginItemSettings({ openAtLogin: !!A().general.iniciarConWindows, args: ['--al-iniciar'] });
}

// ---------- IPC ----------
function registrarIPC() {
  ipcMain.handle('load-model', (_e, cual) => {
    if (typeof cual === 'string' && cual.startsWith('ext:')) return modelos.bytes(cual.slice(4));   // modelo propio de la dueña
    return fs.readFileSync(path.join(__dirname, 'assets', cual === 'nuevo' ? 'capi-nuevo.glb' : 'capi.glb'));
  });
  // lo que trae puesto cada compa ahora mismo (lo manda la ventana de los compas; el panel lo pide para dejar quitar prendas)
  let ropaActual = {};
  ipcMain.on('ropa:actual', (_e, r) => { if (r && typeof r === 'object') ropaActual = r; });
  ipcMain.handle('ropa:actual', () => ropaActual);
  ipcMain.handle('modelos:lista', () => modelos.lista);
  ipcMain.handle('modelos:importar', async () => {
    const r = await dialog.showOpenDialog(panel || undefined, { title: 'Elige modelos (.glb), imágenes de cuerpo entero (.png) o un .zip con todos', filters: [{ name: 'Modelos, imágenes o .zip', extensions: ['glb', 'png', 'zip'] }], properties: ['openFile', 'multiSelections'] });
    if (r.canceled || !r.filePaths.length) return { nuevos: [], errores: [] };
    const res = modelos.importar(r.filePaths);
    if (res.nuevos.length) avisarModelos();
    return res;
  });
  ipcMain.handle('modelos:editar', (_e, id, cambios) => { const m = modelos.editar(id, cambios); if (m) avisarModelos(); return m; });
  ipcMain.handle('modelos:quitar', (_e, id) => {
    if (!modelos.quitar(id)) return false;
    const antes = A().mascotas.length;
    A().mascotas = A().mascotas.filter((m) => m.kind !== 'ext_' + id);   // los compas de ese modelo se van con él
    if (A().mascotas.length !== antes) ajustes.guardar();
    avisarModelos(); avisarAjustes();
    return true;
  });
  ipcMain.on('raton-pulso', () => { ultimoPulsoRaton = Date.now(); });
  ipcMain.on('set-ignore-mouse', (_e, ignore) => { if (win && !win.isDestroyed() && !protector) { if (ignore) win.setIgnoreMouseEvents(true, { forward: true }); else capturarRaton(); ignorando = !!ignore; } });
  ipcMain.on('raton-nota', (_e, t) => log('ratón (ventana): ' + t + ' | ignorando=' + ignorando));
  ipcMain.on('zonas-raton', (_e, z) => { if (z && Array.isArray(z.rects)) zonasRaton = { rects: z.rects.slice(0, 80), arrastre: !!z.arrastre, t: Date.now() }; });
  ipcMain.handle('inicio', () => { casa.casa(); return { ajustes: A(), vida: vida.datos, estado: estadoApp(), modelos: modelos.lista, debug: DEBUG }; });
  ipcMain.on('vida', (_e, v) => { vida.datos = { ...v, cuarto: vida.datos.cuarto ?? v.cuarto, casa: vida.datos.casa ?? v.casa }; vida.guardar(); if (cuartoWin) { clearTimeout(cuartoWin._t); cuartoWin._t = setTimeout(avisarCuarto, 500); } });
  // la versión de prueba guardaba la lista en el navegador: la pasamos al archivo una sola vez
  ipcMain.on('migrar', (_e, lista) => {
    if (!ajustes.nuevo || !Array.isArray(lista) || !lista.length) return;
    ajustes.nuevo = false;
    const ms = A().mascotas;
    for (const m of ms) m.activo = false;
    for (const k of lista) {
      const libre = ms.find((m) => m.kind === k && !m.activo);
      if (libre) libre.activo = true; else ms.push(nuevaMascota(k));
    }
    ajustes.guardar(); avisarAjustes();
  });
  const ponerAjuste = (ruta, valor) => {
    ponerRuta(A(), ruta, valor);
    ajustes.guardar();
    if (ruta.startsWith('general.iniciarConWindows')) aplicarInicioConWindows();
    if (ruta.startsWith('noMolestar')) aplicarVisibilidad();
    if (ruta === 'general.reaccionarMedios') send('media', valor && ultimoMedio ? ultimoMedio : { status: 'None' });
    if (ruta.startsWith('avisos.calendario')) calendario.refrescar(true).then(() => aPanel('calendario', calendario.estado()));
    if (ruta.startsWith('habitat') || ruta === 'sistema.tostadora' || ruta === 'sistema.ahorroVigilante') alCambiarHabitat();
    if (ruta === 'sistema.tostadora') recargarPorTostadora();
    if (ruta === 'mascotas' || ruta.startsWith('casa.') || ruta === 'general.sonidos' || ruta === 'general.volumen') avisarCuarto();                 // la casita cambia al momento (apilar, ventanas)
    if (ruta === 'red.activo' && red) { if (valor) red.iniciar(); else red.parar(); }
    if (ruta.startsWith('red.nombreEquipo') && red) { /* se anuncia con el nombre nuevo al reiniciar */ }
    if (ruta === 'interfaz.tema' || ruta === 'interfaz.adornos' || ruta === 'sistema.tostadora') avisarTema(true);
    if (ruta === 'interfaz.mundo') { if (panel && !panel.isDestroyed()) setTimeout(() => panel && !panel.isDestroyed() && panel.close(), 300); avisarCuarto(); }
    avisarAjustes();
    return A();
  };
  ipcMain.handle('ajustes:poner', (_e, ruta, valor) => ponerAjuste(ruta, valor));
  // 4.29 pantalla de la compu dentro de la casita (src/pantalla.js): solo ajustes de la lista, y limpiezas de la lista
  ACCIONES_ZONA[pantallaCompu.ZONA] = {
    juegos: () => ({ juegos: pantallaCompu.PANT.juegos }),
    async [pantallaCompu.ACCIONES.abrir]() { return { resumen: pantallaCompu.resumen(await salud.estado(true)), ajustes: pantallaCompu.ajustes(A()), iconos: pantallaCompu.PANT.iconos, titulo: pantallaCompu.PANT.titulo, frases: pantallaCompu.PANT.frases }; },
    [pantallaCompu.ACCIONES.ajustes]() { return { ajustes: pantallaCompu.ajustes(A()) }; },
    [pantallaCompu.ACCIONES.poner](ruta, valor) { const v = pantallaCompu.validar(ruta, valor); if (!v.ok) return { error: v.error }; ponerAjuste(String(ruta), v.valor); return { ok: true, valor: v.valor }; },
    [pantallaCompu.ACCIONES.guion](tipo) { return pantallaCompu.LIMPIEZAS.includes(tipo) ? { guion: pantallaCompu.guion(pantallaCompu.PANT.iconos.find((x) => x.limpia === tipo)?.anim) } : { guion: [] }; },
    async [pantallaCompu.ACCIONES.limpiar](tipo) { if (!pantallaCompu.LIMPIEZAS.includes(tipo)) return { ok: false, error: 'Eso no se puede limpiar.' }; const r = await accionCompu(tipo); return { ...r, frase: pantallaCompu.frase(tipo, r) }; },
  };
  // 4.29 buzón dentro de la casita: solo lo recibido (src/buzon.js); mandar cartas y visitas aún vive en la lista clásica
  ACCIONES_ZONA.buzon = {
    lista: () => ({ cartas: buzon.lista().slice(0, 80) }),
    leer(ids) { buzon.marcarLeidos(Array.isArray(ids) ? ids.map(String) : undefined); avisarBuzon(); return { cartas: buzon.lista().slice(0, 80) }; },
  };
  // 4.29 compañeros dentro de la casita (pizarrón de la sala y menú de cada compa): lista completa y despedirse
  const listaCompas = () => ({ compas: A().mascotas.map((m) => ({ id: m.id, kind: m.kind, nombre: m.nombre, activo: !!m.activo, enCasa: m.enCasa ?? m.activo, tam: m.tam, personalidad: m.personalidad || 'normal', zona: m.zona || 'todo', volumen: m.volumen ?? 70, accesorio: m.accesorio, cuerpo: m.cuerpo, pies: m.pies, premio: m.premio, xp: vida.datos.pets?.[m.id]?.xp || 0 })) });
  ACCIONES_ZONA.compas = {
    lista: listaCompas,
    despedir(id) { ponerAjuste('mascotas', A().mascotas.filter((m) => m.id !== String(id))); avisarCuarto(); return listaCompas(); },
  };
  // 4.29 recordatorios dentro de la casita (pizarrón del reloj): agua, estirarse, pomodoro, citas y fechas
  const datosRecordatorios = () => ({ recordatorios: A().recordatorios, pomodoro: A().pomodoro, pomodoroAhora: pomodoro && { fase: pomodoro.fase, fin: pomodoro.fin }, fechas: A().fechas, catalogo: require('./ajustes-mundo.json').recordatorios });
  ACCIONES_ZONA.recordatorios = {
    abrir: datosRecordatorios,
    poner(ruta, valor) { const v = pantallaCompu.validar(ruta, valor); if (!v.ok) return { error: v.error }; ponerAjuste(String(ruta), v.valor); return datosRecordatorios(); },
    pomodoro(empezar) { if (empezar) empezarPomodoro(); else pararPomodoro(); return datosRecordatorios(); },
    agregarCita(d) { const c = pantallaCompu.cita(d); if (c.error) return { error: c.error }; ponerAjuste('recordatorios.citas', [...A().recordatorios.citas, c.cita]); return datosRecordatorios(); },
    quitarCita(id) { ponerAjuste('recordatorios.citas', A().recordatorios.citas.filter((x) => x.id !== String(id))); return datosRecordatorios(); },
    guardarCumple(d) { const c = pantallaCompu.cumple(d); if (c.error) return { error: c.error }; ponerAjuste('fechas.cumple', c.cumple); return datosRecordatorios(); },
    agregarFecha(d) { const f = pantallaCompu.fechaEspecial(d); if (f.error) return { error: f.error }; ponerAjuste('fechas.especiales', [...A().fechas.especiales, f.fecha]); return datosRecordatorios(); },
    quitarFecha(i) { ponerAjuste('fechas.especiales', A().fechas.especiales.filter((_, j) => j !== Number(i))); return datosRecordatorios(); },
  };
  ipcMain.handle('ajustes:nueva-mascota', (_e, kind, base) => {
    const nueva = nuevaMascota(kind);
    const m = { ...nueva, ...(base || {}), id: nueva.id, kind, activo: true };
    A().mascotas.push(m); ajustes.guardar(); avisarAjustes();
    return m;
  });
  // 4.30: cajita de adopción, corcho de notas y baúl de juguetes de la sala (lógica en src/objetos-sala.js; lista de acciones en objetos-sala.json)
  ipcMain.handle('objetos:accion', (_e, accion, args) => {
    if (!objetosSala.D.acciones.includes(accion)) return { error: 'Ese objeto no sabe hacer eso.' };
    const r = objetosSala.hacer(A(), accion, args, nuevaMascota);
    if (r?.ok) { ajustes.guardar(); avisarAjustes(); avisarCuarto(); if (accion === 'adoptar') aplicarVisibilidad(); }
    return r;
  });
  ipcMain.handle('estado', () => estadoApp());
  ipcMain.handle('habitat:estado', () => {
    const h = habitat.habitat(A()), ahora = Date.now();
    return { activo: h.activo !== false, cpu: hab.cpu, ram: hab.ram, disco: hab.disco, hace: hab.t ? Math.round((ahora - hab.t) / 1000) : null,
      ventanasVistas: hab.ventanasVistas, ventanasUsables: hab.ventanasUsables, app: hab.app, callados: habMotivoCallados(), minutos: Math.round(usoPC.minutosActual?.() || 0) };
  });
  // Modo gaming
  ipcMain.handle('gaming:info', () => gaming?.info() || { activo: false });
  ipcMain.handle('gaming:semana', () => estadisticas.semana());
  ipcMain.handle('gaming:quitar', async () => { await gaming?.salir('manual'); return gaming?.info(); });
  ipcMain.handle('gaming:elegir-juego', async () => {
    const r = await dialog.showOpenDialog(panel || undefined, { title: '¿Cuál es el juego?', filters: [{ name: 'Juegos', extensions: ['exe'] }], properties: ['openFile'] });
    if (r.canceled || !r.filePaths[0]) return null;
    const nombre = path.basename(r.filePaths[0]).replace(/\.exe$/i, '');
    const g = A().gaming;
    if (!g.juegos.some((j) => j.toLowerCase() === nombre.toLowerCase())) g.juegos.push(nombre);
    ajustes.guardar(); avisarAjustes();
    return nombre;
  });
  // Mi compu
  ipcMain.handle('compu:estado', (_e, completo) => salud.estado(completo !== false));
  ipcMain.handle('compu:accion', (_e, tipo) => accionCompu(tipo));
  // 4.22 cuarto de la compu: acciones de la zona (la casita las llama con app.zona('cuartocompu', accion, ...))
  ACCIONES_ZONA[cuartoCompu.ZONA] = {
    async [cuartoCompu.ACCIONES.revisar](pila) {
      if (!cuartoCompuActivo()) return zonaCuartoCompu.estado();
      if (pila && typeof pila === 'object' && Number.isFinite(Number(pila.nivel))) pilaCompu = { nivel: Number(pila.nivel), cargando: !!pila.cargando };
      diagCompu = cuartoCompu.diagnosticar(await leerCompu(), diagCompu);
      return zonaCuartoCompu.estado(diagCompu, repartoCompu());
    },
    async [cuartoCompu.ACCIONES.arreglar](id) {
      const tipo = cuartoCompu.accionDe(String(id));
      if (!tipo || !cuartoCompuActivo()) return { ok: false };
      const r = await accionCompu(tipo);
      return { ...r, frase: cuartoCompu.frase(r.ok ? 'listo' : 'sinCambio', r) };
    },
  };
  ipcMain.on('accion', (_e, a) => {
    switch (a.tipo) {
      case 'esconder': esconder(a.valor); avisarCuarto(); break;
      case 'no-molestar': A().noMolestar.manual = !A().noMolestar.manual; ajustes.guardar(); avisarAjustes(); aplicarVisibilidad(); avisarCuarto(); break;   // 4.30: barrita de la casita
      // los puzles, las escondidas y la carrera se juegan en el centro de la pantalla, justo donde queda "Mis compañeros": se esconde para no tapar el tablero ni los clics (3.2.1)
      case 'parejas': case 'simon': case 'vasitos': case 'estrellitas': case 'pesca': case 'escondidas': case 'carreras':
        // el panel se cierra (libera su memoria) y vuelve a abrirse solo cuando termina el minijuego
        if (panel && !panel.isDestroyed() && panel.isVisible()) { panelPendiente = 'juegos'; panel.close(); }
        send(a.tipo, a.valor); break;
      case 'juego-fin': if (panelPendiente) panelAlSalir(panelPendiente); break;
      case 'pomodoro': a.valor ? empezarPomodoro() : pararPomodoro(); break;
      case 'protector-fin': terminarProtector(); break;
      case 'protector': iniciarProtector(); break;
      case 'ritmo-fuente': if (a.valor !== ritmoFuente) { ritmoFuente = a.valor || null; aPanel('estado', estadoApp()); } break;
      case 'panel': abrirPanel(a.valor || a.pestana); break;
      case 'cuarto': abrirCuarto(); break;
      case 'bienvenida-lista': A().primeraVez = false; ajustes.guardar(); if (mundoUnico()) { setTimeout(() => panel && !panel.isDestroyed() && panel.close(), 300); abrirCuarto('gestion'); } break;   // 4.31: tras la bienvenida, a la casita
      default: send(a.tipo, a.valor);   // juegos, fiesta, juguetes, foto...
    }
  });
  ipcMain.handle('vida:obtener', () => vida.datos);
  ipcMain.handle('novedades', (_e, todas) => {
    const v = require('./package.json').version;
    if (todas) return novedades.entradas(require('./novedades.json'), v);
    const l = ahoraNo() ? [] : novedadesPorVer();
    if (l.length) { A().novedadesVista = v; ajustes.guardar(); }
    return l;
  });
  // visitar la casita de otra compu emparejada (solo lectura)
  ipcMain.handle('visita:lista', () => (red ? red.lista().filter((e) => e.emparejado).map(({ id, nombre, conectado }) => ({ id, nombre, conectada: !!conectado })) : []));
  ipcMain.handle('visita:pedir', (_e, id) => (visitas ? visitas.pedir(String(id)) : { error: 'La red de casa está apagada.' }));
  // diario de pareja
  ipcMain.handle('diario:lista', () => ({ entradas: diarioLista(), compartido: (A().red.emparejados || []).map((e) => e.nombre), conectadas: red ? red.conectados().length : 0 }));
  const diarioAgregar = (d) => { try { diario.agregar({ texto: d?.texto, foto: d?.foto }); const g = casa.evento('diario'); if (g.galletas || g.textos.length) { cambioCuarto(); send('eco-aviso', g.textos[0] || `+${g.galletas} 🍪`); } return { ok: true, entradas: diarioLista() }; } catch (e) { return { ok: false, error: e.message }; } };
  const diarioBorrar = (id) => { const ok = !!diario?.borrar(String(id)); return { ok, entradas: diarioLista() }; };
  ipcMain.handle('diario:agregar', (_e, d) => diarioAgregar(d));
  ipcMain.handle('diario:borrar', (_e, id) => diarioBorrar(id));
  // 4.29 diario y álbum dentro de la casita (cuarto/pantalla.js)
  ACCIONES_ZONA.diario = { lista: () => ({ entradas: diarioLista(), compartido: (A().red.emparejados || []).map((e) => e.nombre), firma: A().diario?.firma || '' }), agregar: diarioAgregar, borrar: diarioBorrar };
  // 5.0 S6 guardar y restaurar la partida dentro de la casita (src/partida.js). Restaurar deja la partida pendiente y reinicia: se aplica al arrancar.
  const reiniciarApp = () => setTimeout(() => { app.relaunch(); app.quit(); }, 600);
  const leerResumen = (ruta) => { const r = PARTIDA.leerArchivo(String(ruta)); return r.ok ? { ok: true, ruta: String(ruta), resumen: { ...PARTIDA.resumen(r.partida), extras: r.extras } } : { error: r.error }; };
  ACCIONES_ZONA[PARTIDA.ZONA] = {
    [PARTIDA.ACCIONES.lista]() { return { copias: PARTIDA.listarRespaldos(CARPETA) }; },
    async [PARTIDA.ACCIONES.guardar]() {
      ajustes.guardar(true); vida.guardar(true);
      const r = await dialog.showSaveDialog(cuartoWin || undefined, { title: 'Guardar mi partida', defaultPath: path.join(app.getPath('documents'), PARTIDA.nombreSugerido()), filters: [{ name: 'Partida de Compañeros virtuales', extensions: ['zip'] }] });
      if (r.canceled || !r.filePath) return { cancelado: true };
      const g = PARTIDA.guardarZip(CARPETA, r.filePath, { version: require('./package.json').version, fotos: carpetaAlbum() });
      log('partida guardada en archivo:', g.ok ? g.archivos.join(', ') : g.error);
      return g.ok ? { ok: true, ruta: r.filePath, archivos: g.archivos, extra: g.extra } : { error: g.error };
    },
    async [PARTIDA.ACCIONES.elegir]() {
      const r = await dialog.showOpenDialog(cuartoWin || undefined, { title: 'Elige tu partida guardada', filters: [{ name: 'Partida de Compañeros virtuales', extensions: ['zip', 'json'] }], properties: ['openFile'] });
      return r.canceled || !r.filePaths[0] ? { cancelado: true } : leerResumen(r.filePaths[0]);
    },
    [PARTIDA.ACCIONES.restaurarArchivo](ruta) {
      const l = PARTIDA.leerArchivo(String(ruta)); if (!l.ok) return { error: l.error };
      const r = PARTIDA.programarRestauracion(CARPETA, l.partida, { zip: l.zip }); if (!r.ok) return { error: r.error };
      log('partida: restaurando desde archivo, reiniciando'); reiniciarApp(); return { ok: true };
    },
    [PARTIDA.ACCIONES.restaurarCopia](nombre) {
      const r = PARTIDA.restaurarRespaldo(CARPETA, nombre); if (!r.ok) return { error: r.error };
      log('partida: restaurando copia', nombre, ', reiniciando'); reiniciarApp(); return { ok: true };
    },
  };
  ACCIONES_ZONA.novedades = { lista: () => novedades.entradas(require('./novedades.json'), require('./package.json').version) };   // 4.37 las novedades se leen en la compu de la casita
  ACCIONES_ZONA.album = {
    lista: () => ({ fotos: listaAlbum() }),
    // 4.37 "tu año con los compas" (mismo cálculo que la lista clásica)
    anual: () => (A().fechas?.albumAnual === false ? { apagado: true } : anual.album(new Date().getFullYear(), A().mascotas.map(({ id, nombre }) => ({ id, nombre })))),
    borrar(nombre) { try { fs.unlinkSync(path.join(carpetaAlbum(), path.basename(String(nombre)))); } catch {} return { fotos: listaAlbum() }; },
    abrir() { fs.mkdirSync(carpetaAlbum(), { recursive: true }); shell.openPath(carpetaAlbum()); return { ok: true }; },
    // 4.35 stickers de los compas (la casita dibuja las imágenes; aquí solo se guardan, mismo sitio que en la lista clásica)
    stickers(lista) {
      const ok = (Array.isArray(lista) ? lista : []).slice(0, 20).filter((x) => x && typeof x.nombre === 'string' && typeof x.dataURL === 'string' && x.dataURL.startsWith('data:image/png'));
      if (!ok.length) return { error: 'No hay compas para hacerles sticker.' };
      const dir = path.join(carpetaAlbum(), 'Stickers');
      for (const x of ok) guardarPNG(dir, `${x.nombre.replace(/[<>:"/\\|?*]/g, '_')}.png`, x.dataURL);
      shell.openPath(dir); return { ok: true, n: ok.length };
    },
  };
  // 4.35 calendario de Google dentro del corcho de recordatorios (mismas funciones que la lista clásica)
  const datosCalendario = () => { const c = A().avisos.calendario || {}; return { activo: !!c.activo, url: c.url || '', estado: calendario.estado() }; };
  Object.assign(ACCIONES_ZONA.recordatorios, {
    calendario: datosCalendario,
    async calendarioProbar(url) {
      const u = String(url || '').trim();
      if (u && !/^(https?|webcal):\/\/\S{6,1000}$/i.test(u)) return { error: 'Esa dirección no parece de un calendario (debe empezar con https://).' };
      if (u !== (A().avisos.calendario.url || '')) ponerAjuste('avisos.calendario.url', u);
      if (u && !A().avisos.calendario.activo) ponerAjuste('avisos.calendario.activo', true);
      if (!u) ponerAjuste('avisos.calendario.activo', false);
      await calendario.refrescar(true); return datosCalendario();
    },
  });
  // avisos: calendario y Descargas
  ipcMain.handle('calendario:estado', () => calendario.estado());
  ipcMain.handle('anual:album', () => (A().fechas?.albumAnual === false ? { apagado: true } : anual.album(new Date().getFullYear(), A().mascotas.map(({ id, nombre }) => ({ id, nombre })))));
  ipcMain.handle('calendario:probar', async () => { await calendario.refrescar(true); return calendario.estado(); });
  ipcMain.handle('descargas:plan', () => { const plan = ordenar.planear(app.getPath('downloads')); return { plan: plan.slice(0, 400), total: plan.length, resumen: ordenar.resumen(plan), deshacer: ordenar.hayDeshacer(deshacerOrden()) }; });
  ipcMain.handle('descargas:ordenar', (_e, nombres) => {
    if (!Array.isArray(nombres)) return { movidos: 0, fallos: [] };
    const r = ordenar.aplicar(app.getPath('downloads'), nombres.map(String), deshacerOrden());
    log('ordenar descargas:', r.movidos, 'movidos', r.fallos.length, 'fallos');
    if (r.movidos) send('ordenado', r.resumen);
    return r;
  });
  ipcMain.handle('descargas:deshacer', () => { const r = ordenar.deshacer(app.getPath('downloads'), deshacerOrden()); log('deshacer orden:', JSON.stringify(r)); return r; });
  ipcMain.handle('guardian:plan', () => { const plan = guardian.analizar(app.getPath('downloads')); return { plan: plan.slice(0, 200), total: plan.length, bytes: plan.reduce((s, p) => s + p.tam, 0) }; });
  ipcMain.handle('guardian:limpiar', async (_e, nombres) => {
    if (!Array.isArray(nombres)) return { enviados: 0, fallos: [], bytes: 0 };
    const r = await guardian.limpiar(app.getPath('downloads'), nombres.map(String), (ruta) => shell.trashItem(ruta));
    log('guardián: a la Papelera', r.enviados, 'fallos', r.fallos.length);
    return r;
  });
  ipcMain.handle('descargas:abrir', () => shell.openPath(app.getPath('downloads')));
  // 4.36 cuarto de la compu: Descargas (ordenar y guardián), modo gaming y la semana jugando, sin la lista clásica
  const planDescargas = () => { const plan = ordenar.planear(app.getPath('downloads')); return { plan: plan.slice(0, 400), total: plan.length, resumen: ordenar.resumen(plan), deshacer: ordenar.hayDeshacer(deshacerOrden()) }; };
  ACCIONES_ZONA.descargas = {
    plan: planDescargas,
    ordenar(nombres) { if (!Array.isArray(nombres)) return { movidos: 0, fallos: [] }; const r = ordenar.aplicar(app.getPath('downloads'), nombres.map(String), deshacerOrden()); if (r.movidos) send('ordenado', r.resumen); return r; },
    deshacer() { return ordenar.deshacer(app.getPath('downloads'), deshacerOrden()); },
    abrir() { shell.openPath(app.getPath('downloads')); return { ok: true }; },
    guardianPlan() { const plan = guardian.analizar(app.getPath('downloads')); return { plan: plan.slice(0, 200), total: plan.length, bytes: plan.reduce((t, p) => t + p.tam, 0) }; },
    async guardianLimpiar(nombres) { if (!Array.isArray(nombres)) return { enviados: 0, fallos: [], bytes: 0 }; return guardian.limpiar(app.getPath('downloads'), nombres.map(String), (ruta) => shell.trashItem(ruta)); },
  };
  const datosGaming = () => ({ info: gaming?.info() || { activo: false }, juegos: A().gaming.juegos || [], encendido: A().gaming.activo !== false, semana: estadisticas.semana() });
  ACCIONES_ZONA.gaming = {
    lista: datosGaming,
    async quitar() { await gaming?.salir('manual'); return datosGaming(); },
    async elegir() {
      const r = await dialog.showOpenDialog(cuartoWin || undefined, { title: '¿Cuál es el juego?', filters: [{ name: 'Juegos', extensions: ['exe'] }], properties: ['openFile'] });
      if (r.canceled || !r.filePaths[0]) return datosGaming();
      const nombre = path.basename(r.filePaths[0]).replace(/\.exe$/i, ''), g = A().gaming;
      if (!g.juegos.some((j) => j.toLowerCase() === nombre.toLowerCase())) g.juegos.push(nombre);
      ajustes.guardar(); avisarAjustes(); return { ...datosGaming(), aviso: `🎮 ${nombre} marcado como juego` };
    },
    quitarJuego(nombre) { ponerAjuste('gaming.juegos', (A().gaming.juegos || []).filter((j) => j !== String(nombre))); return datosGaming(); },
  };
  // cuartito
  const num = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
  ipcMain.handle('cuarto:inicio', () => datosCuarto());
  ipcMain.handle('zona:accion', (_e, zona, accion, ...args) => { const f = ACCIONES_ZONA[String(zona)]?.[String(accion)]; if (!f) return { error: 'Esa zona no sabe hacer eso.' }; try { return f(...args); } catch (e) { return { error: e.message }; } });
  const conCasa = (fn) => (_e, ...a) => { const r = fn(...a); return cambioCuarto(r?.error ? { error: r.error } : r && typeof r === 'object' ? { ...r } : {}); };
  ipcMain.handle('cuarto:comprar', conCasa((tipo, cuarto) => casa.comprar(String(tipo), String(cuarto))));
  ipcMain.handle('cuarto:mover', conCasa((id, cambios) => { const r = casa.mover(String(id), cambios && typeof cambios === 'object' ? cambios : {}); if (cambios && cambios.contar) casa.evento('decorar'); return r; }));
  ipcMain.handle('cuarto:puerta', conCasa((cuarto, cambios) => casa.moverPuerta(String(cuarto), cambios && typeof cambios === 'object' ? cambios : {})));
  ipcMain.handle('cuarto:ventana', conCasa((cuarto, cambios) => casa.moverVentana(String(cuarto), cambios && typeof cambios === 'object' ? cambios : {})));
  ipcMain.handle('cuarto:luz', conCasa((modo) => casa.luz(String(modo))));
  ipcMain.handle('cuarto:guardar', conCasa((id, si) => casa.guardarEnBaul(String(id), !!si)));
  ipcMain.handle('cuarto:poner', conCasa((id, cuarto) => casa.ponerDesdeBaul(String(id), String(cuarto))));
  ipcMain.handle('cuarto:vender', conCasa((id) => casa.vender(String(id))));
  ipcMain.handle('cuarto:desbloquear', conCasa((cuarto) => casa.desbloquear(String(cuarto))));
  ipcMain.handle('cuarto:estilo', conCasa((cuarto, tipo, clave) => casa.estilo(String(cuarto), String(tipo), String(clave))));
  ipcMain.handle('cuarto:chamba', conCasa((pet, minutos) => casa.chambear(String(pet), Number(minutos))));
  ipcMain.handle('cuarto:hornear', conCasa((receta) => casa.hornear(String(receta))));
  ipcMain.handle('cuarto:cocinar', conCasa((receta) => casa.cocinar(String(receta))));
  ipcMain.handle('cuarto:cobrar-horno', conCasa(() => { const r = casa.cobrarHorno(); if (r.comparten) send('compartir-platillo'); return r; }));   // 4.11: un platillo se comparte entre los compas
  // 4.6: clóset y menú de cada compa. La ropa y el nombre viven en los ajustes; galletas y puntos, en la vida
  const compa = (id) => A().mascotas.find((m) => m.id === String(id));
  ipcMain.handle('cuarto:compa', conCasa((id, cambios) => { const m = compa(id); if (!m) return { error: 'No encontré a ese compa.' }; Object.assign(m, cambiosCompa(m, cambios, { accesorio: ACCESORIOS, cuerpo: CUERPO, pies: PIES })); ajustes.guardar(); avisarAjustes(); return { ok: true }; }));
  ipcMain.handle('cuarto:galleta', conCasa((id) => (compa(id) ? casa.darGalleta(String(id)) : { error: 'No encontré a ese compa.' })));
  ipcMain.handle('cuarto:mimar', conCasa((id) => (compa(id) ? casa.mimar(String(id)) : { error: 'No encontré a ese compa.' })));
  // huerto y spa (3.1)
  ipcMain.handle('cuarto:sembrar', conCasa((id, cultivo) => casa.sembrar(String(id), String(cultivo))));
  ipcMain.handle('cuarto:regar', conCasa((id) => casa.regar(String(id))));
  ipcMain.handle('cuarto:cosechar', conCasa((id) => casa.cosechar(String(id))));
  ipcMain.handle('cuarto:banar', conCasa(() => { const r = casa.banar(); if (r.ok) send('eco-aviso', '🛁 ¡hora del baño de burbujas! 🫧'); return r; }));
  // escondidas: dónde están los iconos del escritorio (coordenadas de la capa de los compas). Si algo falla, lista vacía.
  ipcMain.handle('juego:escondites', async () => {
    try {
      const r = await pedirNativo('escritorio.iconos', {}, 1500);
      if (!win || win.isDestroyed()) return { iconos: [] };
      const b = win.getBounds();
      const aDip = (p) => { try { return screen.screenToDipPoint(p); } catch { const f = screen.getPrimaryDisplay().scaleFactor || 1; return { x: p.x / f, y: p.y / f }; } };
      const iconos = habitat.ventanasADip(r?.iconos, aDip, { x: b.x, y: b.y }, 80).filter((q) => q.x >= 0 && q.y >= 0 && q.x + q.w <= b.width && q.y + q.h <= b.height);
      log(`escondidas: ${iconos.length} iconos del escritorio`);
      return { iconos };
    } catch (e) { log('escondidas: sin iconos (' + (e?.message || e) + ')'); return { iconos: [] }; }
  });
  // eventos de la economía desde las mascotas (cada uno devuelve galletas y avisos)
  ipcMain.handle('eco:evento', (_e, tipo, dato) => {
    if (!['dia', 'pomodoro', 'minijuego', 'acariciar', 'comer', 'foto', 'diario', 'victoria', 'puzle'].includes(tipo)) return { galletas: 0, textos: [] };
    const r = tipo === 'dia' ? casa.nuevoDia() : casa.evento(tipo, dato || {});
    if (tipo === 'minijuego' || tipo === 'puzle') anual.minijuego();
    if (tipo === 'dia' && r?.racha) anual.racha(r.racha);
    if (r) cambioCuarto();
    return r || { galletas: 0, textos: [] };
  });
  ipcMain.handle('vida:poner', (_e, ruta, valor) => { ponerRuta(vida.datos, ruta, valor); vida.guardar(); send('vida', vida.datos); return vida.datos; });
  // álbum y stickers
  ipcMain.handle('album:guardar', (_e, dataURL) => {
    const f = new Date().toISOString().replace(/[:.]/g, '-');
    const ruta = guardarPNG(carpetaAlbum(), `foto-${f}.png`, dataURL);
    casa.evento('foto'); cambioCuarto();
    aPanel('album', listaAlbum());
    return ruta;
  });
  ipcMain.handle('album:lista', () => listaAlbum());
  ipcMain.handle('recuerdos:hoy', () => estadoRecuerdos().recuerdos);   // 4.23: "un día como hoy" en la pestaña Álbum
  ipcMain.handle('album:borrar', (_e, nombre) => { try { fs.unlinkSync(path.join(carpetaAlbum(), path.basename(nombre))); } catch {} return listaAlbum(); });
  ipcMain.on('album:abrir', () => { fs.mkdirSync(carpetaAlbum(), { recursive: true }); shell.openPath(carpetaAlbum()); });
  ipcMain.handle('stickers:guardar', (_e, lista) => {
    const dir = path.join(carpetaAlbum(), 'Stickers');
    for (const s of lista) guardarPNG(dir, `${s.nombre.replace(/[<>:"/\\|?*]/g, '_')}.png`, s.dataURL);
    shell.openPath(dir);
    return dir;
  });
  // clima
  ipcMain.handle('clima:buscar', async (_e, nombre) => { try { return await buscarCiudad(nombre); } catch (e) { log('clima', e.message); return null; } });
  ipcMain.on('clima:ahora', () => clima?.ahora().catch((e) => log('clima', e.message)));
  // red de casa
  ipcMain.handle('red:lista', () => red?.lista() || []);
  ipcMain.handle('red:yo', () => ({ id: red?.identidad.id, nombre: A().red.nombreEquipo, ips: ipsLocales() }));
  ipcMain.on('red:emparejar', (_e, destino) => red?.emparejar(destino));
  ipcMain.on('red:confirmar', (_e, ok) => red?.confirmarEmparejar(ok));
  ipcMain.on('red:olvidar', (_e, id) => red?.olvidar(id));
  ipcMain.on('red:aceptar', (_e, fid) => red?.aceptar(fid));
  ipcMain.on('red:rechazar', (_e, fid) => red?.rechazar(fid));
  // solo mostramos archivos que estén en la carpeta de recibidos
  ipcMain.on('red:abrir-archivo', (_e, ruta) => {
    const base = path.join(app.getPath('downloads'), 'Compañeros'), r = path.resolve(String(ruta));
    if (r.toLowerCase().startsWith(base.toLowerCase() + path.sep)) shell.showItemInFolder(r);
  });
  ipcMain.handle('red:mensaje', (_e, { para, mascota, texto }) => {
    const ok = red?.mensaje(para, mascota, texto);
    if (ok) send('red:sale', { mascotaId: mascota.id, que: 'mensaje', para: nombreDe(para) });
    return ok;
  });
  // el envío de cartitas solo existe en la compu que tenga cartitas-para-enviar.json (en las demás ni se ve el botón)
  ipcMain.handle('red:cartitas', (_e, { para } = {}) => {
    const cartas = leerCartitas(path.join(CARPETA, 'cartitas-para-enviar.json')).slice(0, MAX_CARTAS);
    return { n: cartas.length, ok: !!(para && cartas.length && red?.cartitas(para, cartas)) };
  });
  ipcMain.handle('red:visita', (_e, { para, mascota, minutos }) => {
    const vid = Math.random().toString(36).slice(2);
    const ok = red?.visita(para, mascota, minutos, vid);
    if (ok) send('red:sale', { mascotaId: mascota.id, que: 'visita', para: nombreDe(para), vid, minutos });
    return ok;
  });
  ipcMain.on('red:regreso', (_e, { para, vid, regalo }) => red?.regreso(para, vid, regalo));
  ipcMain.handle('red:archivo', async (_e, { para, mascota, rutas }) => {
    if (!rutas?.length) {
      const r = await dialog.showOpenDialog(panel || undefined, { title: '¿Qué archivo le llevamos?', properties: ['openFile', 'multiSelections'] });
      if (r.canceled) return null;
      rutas = r.filePaths;
    }
    const hechos = rutas.map((ruta) => red?.enviarArchivo(para, ruta, mascota)).filter(Boolean);
    if (hechos.length) send('red:sale', { mascotaId: mascota.id, que: 'archivo', para: nombreDe(para), nombre: hechos.map((h) => h.nombre).join(', ') });
    return hechos;
  });
  // 4.35 teléfono de la Sala de recuerdos: otras compus dentro de la casita (mismas funciones de red que la lista clásica)
  const OPCIONES_RED = ['red.portapapeles', 'red.sincronizarProgreso', 'red.activo', 'red.nombreEquipo'];
  const mascotaRed = (id) => { const m = A().mascotas.find((x) => x.id === String(id)); return m && { id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio, cuerpo: m.cuerpo, pies: m.pies, tam: m.tam }; };
  const cartasPropias = () => { try { return leerCartitas(path.join(CARPETA, 'cartitas-para-enviar.json')).slice(0, MAX_CARTAS); } catch { return []; } };
  const destinoRed = (para, id) => { const m = mascotaRed(id); if (!para || !red) return { error: 'Primero conecta otra compu 🏡' }; if (!m) return { error: 'Activa un compa para que lo lleve 🐾' }; return { m, para: String(para) }; };
  const datosTelefono = () => ({
    equipos: red?.lista() || [], yo: { nombre: A().red.nombreEquipo || '', ips: ipsLocales() },
    compas: A().mascotas.filter((m) => m.activo).map(({ id, nombre }) => ({ id, nombre })), cartitas: cartasPropias().length,
    opciones: { portapapeles: !!A().red.portapapeles, sincronizarProgreso: !!A().red.sincronizarProgreso, activo: A().red.activo !== false, nombreEquipo: A().red.nombreEquipo || '' },
  });
  ACCIONES_ZONA.telefono = {
    lista: datosTelefono,
    emparejar(destino) { if (!red || !String(destino || '').trim()) return { error: 'No encontré esa compu.' }; red.emparejar(String(destino).trim()); return { ok: true, aviso: 'Conectando… 📞' }; },
    olvidar(id) { red?.olvidar(String(id)); return datosTelefono(); },
    mensaje(para, id, texto) {
      const d = destinoRed(para, id), t = String(texto || '').trim().slice(0, 500); if (d.error) return d; if (!t) return { error: 'Escribe algo en la carta ✉️' };
      if (!red.mensaje(d.para, d.m, t)) return { error: 'No pude mandarla ahorita.' };
      send('red:sale', { mascotaId: d.m.id, que: 'mensaje', para: nombreDe(d.para) }); return { ok: true, aviso: `✉️ ${d.m.nombre} va en camino` };
    },
    cartitas(para) { const c = cartasPropias(); if (!para || !c.length || !red?.cartitas(String(para), c)) return { error: 'Primero conecta otra compu 🏡' }; return { ok: true, aviso: `💌 Mandando ${c.length} cartitas… te aviso cuando lleguen` }; },
    visita(para, id, minutos) {
      const d = destinoRed(para, id); if (d.error) return d;
      const min = Math.min(240, Math.max(1, Number(minutos) || 15)), vid = Math.random().toString(36).slice(2);
      if (!red.visita(d.para, d.m, min, vid)) return { error: 'No pude mandarlo de visita ahorita.' };
      send('red:sale', { mascotaId: d.m.id, que: 'visita', para: nombreDe(d.para), vid, minutos: min }); return { ok: true, aviso: `🧳 ${d.m.nombre} se fue de visita` };
    },
    async archivo(para, id) {
      const d = destinoRed(para, id); if (d.error) return d;
      const r = await dialog.showOpenDialog(cuartoWin || undefined, { title: '¿Qué archivo le llevamos?', properties: ['openFile', 'multiSelections'] });
      if (r.canceled || !r.filePaths.length) return { ok: false };
      const hechos = r.filePaths.map((ruta) => red.enviarArchivo(d.para, ruta, d.m)).filter(Boolean);
      if (!hechos.length) return { error: 'No pude mandar ese archivo.' };
      send('red:sale', { mascotaId: d.m.id, que: 'archivo', para: nombreDe(d.para), nombre: hechos.map((h) => h.nombre).join(', ') });
      return { ok: true, aviso: `📦 ${d.m.nombre} lleva ${hechos.length === 1 ? hechos[0].nombre : hechos.length + ' archivos'}` };
    },
    opcion(ruta, valor) { if (!OPCIONES_RED.includes(String(ruta))) return { error: 'Esa opción no está en el teléfono.' }; ponerAjuste(String(ruta), ruta === 'red.nombreEquipo' ? String(valor || '').slice(0, 30) : !!valor); return datosTelefono(); },
  };
  // S11: el 3D pide el siguiente viaje del mensajero y avisa cuando ya dejó las cartas
  ipcMain.handle('mensajero:pide', () => mensajero.siguiente(buzon.lista(), A().mascotas));
  ipcMain.handle('mensajero:entregadas', (_e, ids) => { mensajero.entregadas(Array.isArray(ids) ? ids.map(String).slice(0, 50) : []); return true; });
  ipcMain.handle('fechas:hoy', () => fechaDeHoy());
  ipcMain.handle('buzon:lista', () => buzon.lista());
  ipcMain.handle('buzon:leer', (_e, ids) => { buzon.marcarLeidos(Array.isArray(ids) ? ids.map(String) : undefined); avisarBuzon(); return buzon.lista(); });
  ipcMain.handle('tema:actual', () => temaActual());
  setInterval(() => avisarTema(false), 3600000);   // cambia sola de temporada aunque la app lleve días abierta
  ipcMain.on('abrir-descargas', () => { const d = path.join(app.getPath('downloads'), 'Compañeros'); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); });
  ipcMain.on('app:actualizar', () => buscarActualizaciones(true));
  ipcMain.on('app:bitacora', () => shell.openPath(path.join(CARPETA, 'logs')));
  ipcMain.on('app:salir', () => app.quit());
}

const nombreDe = (id) => A().red.emparejados.find((e) => e.id === id)?.nombre || 'la otra compu';
function ipsLocales() {
  return Object.values(require('os').networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
}

// ---------- arranque ----------
let clima = null;
// las ventanas solo muestran nuestros archivos: nada de navegar a otro lado ni abrir ventanas nuevas
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-navigate', (ev, url) => { if (!url.startsWith('file://')) { ev.preventDefault(); log('bloqueé navegación a', url); } });
  wc.on('will-redirect', (ev, url) => { if (!url.startsWith('file://')) ev.preventDefault(); });
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-attach-webview', (ev) => ev.preventDefault());
});

app.whenReady().then(() => {
  // solo lo que usamos (captura de pantalla/sonido para la música y las fotos), y solo desde nuestros archivos
  session.defaultSession.setPermissionRequestHandler((wc, permiso, cb) => cb(['media', 'display-capture'].includes(permiso) && wc.getURL().startsWith('file://')));
  log('versión', app.getVersion(), 'empaquetada:', app.isPackaged);
  // primera vez en una compu modesta (2 núcleos o 4 GB de RAM o menos): empieza en modo tostadora
  if (A().primeraVez && (require('os').cpus().length <= 2 || require('os').totalmem() <= 4.5e9)) { A().sistema.tostadora = true; ajustes.guardar(); log('compu modesta: modo tostadora desde el inicio'); }
  registrarIPC();
  crearVentana();
  crearTray();
  crearGaming();
  aplicarInicioConWindows();

  // ritmo real: la ventana de mascotas puede escuchar el audio que sale de la compu (solo para medir el beat)
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((s) => cb({ video: s[0], audio: 'loopback' })).catch(() => cb({}));
  });

  try { globalShortcut.register('Control+Alt+P', () => esconder()); } catch (e) { log('atajo', e); }

  win.webContents.on('did-finish-load', () => aplicarVisibilidad());   // también si la ventana se recarga
  win.webContents.once('did-finish-load', () => {
    avisarSiSeActualizo();
    novedadesPorVer();   // ya: así una instalación nueva queda marcada antes de que termine la bienvenida
    setTimeout(revisarNovedades, 8000);
    const idNovedades = setInterval(revisarNovedades, 30000);
    paradas.push(() => clearInterval(idNovedades));
    presentarHabitat();
    avisarRectPanel();
    paradas.push(iniciarMedios(enviarMedio));
    paradas.push(vigilarPantallaCompleta((v0, d) => {
      const v = esPantallaCompletaDeVerdad(v0, d);
      if (v !== pantallaCompleta) { log('pantalla completa:', v); pantallaCompleta = v; aplicarVisibilidad(); }
      gaming?.ver(d);
      habitatApp(d.fg);
    }));
    paradas.push(vigilarCPU((c) => { if (A().sistema.cpu && !habitat.activa(A(), 'cuerpo')) send('cpu', c); enviarPC(c); }));
    paradas.push(iniciarHabitat());
    paradas.push(vigilarSalud());
    const idGaming = setInterval(() => gaming?.tic().catch((e) => log('gaming tic', e.message)), 5000);
    paradas.push(() => clearInterval(idGaming));
    paradas.push(vigilarDescargas(app.getPath('downloads'), alDescargar));
    paradas.push(vigilarCapturas());
    paradas.push(vigia('ventanas', (d) => mensajesNuevos(d.titulos)));
    calendario.refrescar();
    clima = vigilarClima(() => A().clima, (c) => { send('clima', c); aPanel('clima', c); });
    paradas.push(() => clima.parar());
    paradas.push(vigilarPortapapeles());
    iniciarRed();
    // primera vez (o si la abren desde el menú Inicio): mostramos el panel con la bienvenida
    if (A().primeraVez || !OCULTO_AL_INICIAR) setTimeout(() => abrirPanel(), 1200);
  });

  setInterval(revisarRecordatorios, 30000);
  setTimeout(() => cartitas.revisar(), 45000); setInterval(() => cartitas.revisar(), 15 * 60000);   // al rato de abrir y luego cada 15 min (solo sale una al día)
  // el calendario solo se mira si está prendido; con ahorroTimers, cada minuto en vez de cada 30 s (revisar() avisa 15 min antes)
  const turnoCalendario = () => {
    if (A().avisos?.calendario?.activo) { calendario.refrescar().catch(() => {}); calendario.revisar(); }
    setTimeout(turnoCalendario, A().sistema?.ahorroTimers !== false ? 60000 : 30000);
  };
  turnoCalendario();
  setInterval(revisarInactividad, 20000);
  casa.casa();   // migra el cuartito de antes si hace falta
  setInterval(() => { try { casa.tick(); avisarCuarto(); anual.encendida(); } catch (e) { log('casa tick', e.message); } }, 20000);
  anual.encendida(); anual.poda();
  setTimeout(revisarFechas, 20000); setInterval(revisarFechas, 30 * 60000);   // S11: tarjetita de la fecha especial (al rato de abrir y luego cada media hora)
  setTimeout(revisarCumples, 25000); setInterval(revisarCumples, 30 * 60000);   // al rato de abrir y luego cada media hora (solo felicita una vez al día)
  setInterval(() => aplicarVisibilidad(), 60000);   // por si empieza o termina el horario de "no molestar"
  iniciarActualizaciones();

  powerMonitor.on('lock-screen', () => terminarProtector());
  // barra movida, auto-ocultar, resolución, escala, monitor nuevo o desconectado
  for (const ev of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(ev, () => reacomodar(ev));
  powerMonitor.on('suspend', () => log('ventana: la compu se va a suspender'));
  powerMonitor.on('resume', () => { reacomodar('regresó de suspender'); recuperarVentana('regresó de suspender'); setTimeout(resumenAlVolver, 10000); });   // 10 s: da tiempo a reconectar y a que lleguen los mensajes pendientes
  powerMonitor.on('unlock-screen', () => { reacomodar('desbloqueo'); recuperarVentana('desbloqueo'); setTimeout(resumenAlVolver, 3000); });
  // también cuando vuelves de un rato lejos (sin suspender ni bloquear): llevabas 5 minutos o más sin tocar nada y ya volviste
  let estabaLejos = false;
  setInterval(() => { const s = powerMonitor.getSystemIdleTime(); if (s >= 300) estabaLejos = true; else if (estabaLejos && s < 20) { estabaLejos = false; resumenAlVolver(); } }, 15000);
  setInterval(vigilarRaton, 1000);
  // cada 33 ms mientras el cursor se mueve; quieto más de 2 s (o en modo tostadora) cada ~100 ms (ajuste sistema.ahorroTimers)
  const turnoSondeo = () => {
    try { sondearRaton(); } catch (e) { log('sondeo', e.message); }
    const calma = A().sistema?.tostadora || (A().sistema?.ahorroTimers !== false && Date.now() - movioRaton > 2000);
    setTimeout(turnoSondeo, calma ? 100 : 33);
  };
  turnoSondeo();
  // si el dibujo se queda pegado, lo avisamos y, si no vuelve, se recarga la ventana
  let pegadaDesde = 0;
  win.webContents.on('unresponsive', () => { pegadaDesde = Date.now(); log('ventana: dejó de responder'); setTimeout(() => { if (pegadaDesde && win && !win.isDestroyed()) { log('ventana: sigue sin responder, la recargo'); pegadaDesde = 0; win.reload(); } }, 15000); });
  win.webContents.on('responsive', () => { if (pegadaDesde) log('ventana: volvió a responder'); pegadaDesde = 0; });
  setInterval(() => acomodarVentana('revisión'), 30000);   // por si Windows movió la ventana sin avisar
});

// abrir la app otra vez (acceso directo) solo muestra el panel
app.on('second-instance', () => { if (escondidos) esconder(false); abrirPanel(); });
app.on('window-all-closed', () => {});   // la app sigue viva en la bandeja
let saliendoGaming = false;
app.on('before-quit', (e) => {
  cerrandoApp = true;
  ajustes.guardar(true); vida.guardar(true); anual.guardar();
  // si estaba a media partida, primero regresamos todo como estaba
  if (gaming?.estado && !saliendoGaming) {
    e.preventDefault(); saliendoGaming = true;
    Promise.race([gaming.salir('se cerró la app'), new Promise((r) => setTimeout(r, 8000))]).finally(() => app.quit());
  }
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); paradas.forEach((p) => { try { p(); } catch {} }); red?.parar(); });

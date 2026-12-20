// Puente entre la ventana de las mascotas y el proceso principal.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desk', {
  anotar: (txt) => ipcRenderer.send('raton-nota', String(txt).slice(0, 200)),
  pulsoRaton: () => ipcRenderer.send('raton-pulso'),
  zonasRaton: (z) => ipcRenderer.send('zonas-raton', z),
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', ignore),
  loadModel: (cual) => ipcRenderer.invoke('load-model', cual),
  onCommand: (cb) => ipcRenderer.on('command', (_e, cmd, arg) => cb(cmd, arg)),
  inicio: () => ipcRenderer.invoke('inicio'),
  escondites: () => ipcRenderer.invoke('juego:escondites'),
  fechaHoy: () => ipcRenderer.invoke('fechas:hoy'),   // S11: qué fecha especial toca hoy (src/fechas.js)
  eco: (tipo, dato) => ipcRenderer.invoke('eco:evento', tipo, dato),
  guardarVida: (v) => ipcRenderer.send('vida', v),
  migrar: (lista) => ipcRenderer.send('migrar', lista),
  poner: (ruta, valor) => ipcRenderer.invoke('ajustes:poner', ruta, valor),
  accion: (tipo, valor) => ipcRenderer.send('accion', { tipo, valor }),
  ropaActual: (r) => ipcRenderer.send('ropa:actual', r),
  guardarFoto: (dataURL) => ipcRenderer.invoke('album:guardar', dataURL),
  red: {
    aceptar: (fid) => ipcRenderer.send('red:aceptar', fid),
    rechazar: (fid) => ipcRenderer.send('red:rechazar', fid),
    abrirArchivo: (ruta) => ipcRenderer.send('red:abrir-archivo', ruta),
    regreso: (para, vid, regalo) => ipcRenderer.send('red:regreso', { para, vid, regalo }),
  },
});

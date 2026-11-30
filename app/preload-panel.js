// Puente entre la ventana "Mis compañeros" y el proceso principal.
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const escuchar = (canal) => (cb) => ipcRenderer.on(canal, (_e, d) => cb(d));
contextBridge.exposeInMainWorld('app', {
  inicio: () => ipcRenderer.invoke('inicio'),
  estado: () => ipcRenderer.invoke('estado'),
  habitatEstado: () => ipcRenderer.invoke('habitat:estado'),
  poner: (ruta, valor) => ipcRenderer.invoke('ajustes:poner', ruta, valor),
  nuevaMascota: (kind, base) => ipcRenderer.invoke('ajustes:nueva-mascota', kind, base),
  accion: (tipo, valor) => ipcRenderer.send('accion', { tipo, valor }),
  vida: () => ipcRenderer.invoke('vida:obtener'),
  ponerVida: (ruta, valor) => ipcRenderer.invoke('vida:poner', ruta, valor),
  loadModel: (cual) => ipcRenderer.invoke('load-model', cual),
  album: { lista: () => ipcRenderer.invoke('album:lista'), borrar: (n) => ipcRenderer.invoke('album:borrar', n), abrir: () => ipcRenderer.send('album:abrir') },
  stickers: (lista) => ipcRenderer.invoke('stickers:guardar', lista),
  clima: { buscar: (n) => ipcRenderer.invoke('clima:buscar', n), ahora: () => ipcRenderer.send('clima:ahora') },
  red: {
    lista: () => ipcRenderer.invoke('red:lista'),
    yo: () => ipcRenderer.invoke('red:yo'),
    emparejar: (destino) => ipcRenderer.send('red:emparejar', destino),
    confirmar: (ok) => ipcRenderer.send('red:confirmar', ok),
    olvidar: (id) => ipcRenderer.send('red:olvidar', id),
    mensaje: (d) => ipcRenderer.invoke('red:mensaje', d),
    visita: (d) => ipcRenderer.invoke('red:visita', d),
    archivo: (d) => ipcRenderer.invoke('red:archivo', d),
  },
  gaming: { info: () => ipcRenderer.invoke('gaming:info'), quitar: () => ipcRenderer.invoke('gaming:quitar'), elegirJuego: () => ipcRenderer.invoke('gaming:elegir-juego'), semana: () => ipcRenderer.invoke('gaming:semana') },
  diario: { lista: () => ipcRenderer.invoke('diario:lista'), agregar: (d) => ipcRenderer.invoke('diario:agregar', d), borrar: (id) => ipcRenderer.invoke('diario:borrar', id) },
  calendario: { estado: () => ipcRenderer.invoke('calendario:estado'), probar: () => ipcRenderer.invoke('calendario:probar') },
  descargas: { plan: () => ipcRenderer.invoke('descargas:plan'), ordenar: (n) => ipcRenderer.invoke('descargas:ordenar', n), deshacer: () => ipcRenderer.invoke('descargas:deshacer'), abrir: () => ipcRenderer.invoke('descargas:abrir') },
  compu: { estado: (completo) => ipcRenderer.invoke('compu:estado', completo), accion: (tipo) => ipcRenderer.invoke('compu:accion', tipo) },
  rutaDe: (file) => webUtils.getPathForFile(file),
  abrirDescargas: () => ipcRenderer.send('abrir-descargas'),
  actualizar: () => ipcRenderer.send('app:actualizar'),
  bitacora: () => ipcRenderer.send('app:bitacora'),
  salir: () => ipcRenderer.send('app:salir'),
  on: {
    ajustes: escuchar('ajustes'), estado: escuchar('estado'), aviso: escuchar('aviso'), irA: escuchar('ir-a'),
    equipos: escuchar('red:equipos'), emparejar: escuchar('red:emparejar'), emparejado: escuchar('red:emparejado'),
    progreso: escuchar('red:progreso'), album: escuchar('album'), clima: escuchar('clima'), calendario: escuchar('calendario'), diario: escuchar('diario'), gaming: escuchar('gaming'), estadisticas: escuchar('estadisticas'),
  },
});

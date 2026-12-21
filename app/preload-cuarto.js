// Puente entre la ventana del cuartito y el proceso principal.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app', {
  cuarto: {
    inicio: () => ipcRenderer.invoke('cuarto:inicio'),
    comprar: (tipo, cuarto) => ipcRenderer.invoke('cuarto:comprar', tipo, cuarto),
    mover: (id, cambios) => ipcRenderer.invoke('cuarto:mover', id, cambios),
    puerta: (cuarto, cambios) => ipcRenderer.invoke('cuarto:puerta', cuarto, cambios),
    ventana: (cuarto, cambios) => ipcRenderer.invoke('cuarto:ventana', cuarto, cambios),
    luz: (modo) => ipcRenderer.invoke('cuarto:luz', modo),
    guardar: (id, guardado) => ipcRenderer.invoke('cuarto:guardar', id, guardado),
    poner: (id, cuarto) => ipcRenderer.invoke('cuarto:poner', id, cuarto),
    vender: (id) => ipcRenderer.invoke('cuarto:vender', id),
    desbloquear: (cuarto) => ipcRenderer.invoke('cuarto:desbloquear', cuarto),
    estilo: (cuarto, tipo, clave) => ipcRenderer.invoke('cuarto:estilo', cuarto, tipo, clave),
    chamba: (pet, minutos) => ipcRenderer.invoke('cuarto:chamba', pet, minutos),
    hornear: (receta) => ipcRenderer.invoke('cuarto:hornear', receta),
    cocinar: (receta) => ipcRenderer.invoke('cuarto:cocinar', receta),
    cobrarHorno: () => ipcRenderer.invoke('cuarto:cobrar-horno'),
    sembrar: (id, cultivo) => ipcRenderer.invoke('cuarto:sembrar', id, cultivo),
    regar: (id) => ipcRenderer.invoke('cuarto:regar', id),
    cosechar: (id) => ipcRenderer.invoke('cuarto:cosechar', id),
    banar: () => ipcRenderer.invoke('cuarto:banar'),
    compa: (id, cambios) => ipcRenderer.invoke('cuarto:compa', id, cambios),
    galleta: (id) => ipcRenderer.invoke('cuarto:galleta', id),
    mimar: (id) => ipcRenderer.invoke('cuarto:mimar', id),
    alCambiar: (cb) => ipcRenderer.on('cuarto', (_e, d) => cb(d)),
  },
  visitas: {
    lista: () => ipcRenderer.invoke('visita:lista'),
    pedir: (id) => ipcRenderer.invoke('visita:pedir', id),
  },
  loadModel: (cual) => ipcRenderer.invoke('load-model', cual),
  objetos: (accion, args) => ipcRenderer.invoke('objetos:accion', accion, args),   // 4.30: adoptar, notas y juguetes de la sala (main: objetos:accion)
  accion: (tipo, valor) => ipcRenderer.send('accion', { tipo, valor }),
  mensajero: { pide: () => ipcRenderer.invoke('mensajero:pide'), entregadas: (ids) => ipcRenderer.invoke('mensajero:entregadas', ids) },   // S11: compa mensajero (src/mensajero.js)
  zona: (zona, accion, ...args) => ipcRenderer.invoke('zona:accion', zona, accion, ...args),   // 4.18: acciones de cada zona (main: ACCIONES_ZONA)
});

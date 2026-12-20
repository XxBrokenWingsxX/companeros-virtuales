// Archivos de guardado en %APPDATA%/companeros-virtuales:
//   ajustes.json  qué mascotas hay, cómo son y todas las opciones
//   vida.json     hambre, sueño, amistades y galletas
// Se escriben de forma segura (archivo temporal + renombrar) y con copia .bak,
// así un apagón a medio guardar no borra nada.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { log } = require('./registro');

const ACCESORIOS = ['ninguno', 'moño', 'gorrito', 'lentes', 'bufanda', 'orejitasGato', 'sombreroJardinero', 'floresPelo', 'pomPom'];   // cabeza, cara o cuello (mascota.accesorio)
// 4.6: se combinan con lo de arriba (mascota.cuerpo y mascota.pies)
const CUERPO = ['ninguno', 'bata'], PIES = ['ninguno', 'pantuflas'];
const NOMBRES = { capi: 'Capi', tibu: 'Tibu', zana: 'Salchicha', cala: 'Calabaza', flan: 'El Pomposo', yemita: 'Guevito', bolita: 'Balli', serpi: 'Serpi', murloc: 'Murlocito', capiScan: 'Capi original', capiScan2: 'Capi nuevo', mailo: 'Mailo' };
// compas que una versión anterior no sabe dibujar (campo = desde cuál se conocen, como "nueva" del catálogo)
const KINDS_NUEVOS = { mailo: 480 };
// se guardan aparte (compasNuevos): si alguien regresa a una versión anterior, ni los ve ni los pierde
const separar = (d) => (Array.isArray(d.mascotas) ? { ...d, mascotas: d.mascotas.filter((m) => !KINDS_NUEVOS[m.kind]), compasNuevos: d.mascotas.filter((m) => KINDS_NUEVOS[m.kind]) } : d);
function unir(d) { if (Array.isArray(d.compasNuevos)) { d.mascotas.push(...d.compasNuevos); delete d.compasNuevos; } return d; }

let siguiente = Date.now() % 100000;
const nuevoId = () => 'm' + (siguiente++).toString(36);

function nuevaMascota(kind, extra = {}) {
  return { id: nuevoId(), kind, nombre: NOMBRES[kind] || kind, activo: true, tam: 'mediano', accesorio: 'ninguno', premio: 'ninguno', zona: 'todo', personalidad: 'normal', volumen: 70, ...extra };
}

function ajustesIniciales() {
  return {
    version: 1,
    primeraVez: true,
    mascotas: ['capi', 'tibu', 'zana', 'cala', 'flan', 'yemita', 'bolita', 'serpi', 'murloc', 'mailo']
      .map((k) => nuevaMascota(k, { activo: ['capi', 'tibu', 'flan'].includes(k) })),
    general: { iniciarConWindows: true, reaccionarMedios: true, ritmoReal: true, volumen: 60, sonidos: true, tamGeneral: 1, saludos: true, necesidades: true, convivencia: true, dejanPasar: true, modelosExternos: true, balbuceo: true, balbuceoVol: 60, sonidosTiernos: true, novedades: true, amistades: true },
    noMolestar: { manual: false, pantallaCompleta: true, horario: { activo: false, desde: '22:00', hasta: '07:00' } },
    recordatorios: { agua: { activo: true, cada: 60 }, estirar: { activo: true, cada: 90 }, citas: [] },
    fechas: { disfraces: true, cumple: { dia: 0, mes: 0, nombre: '' }, especiales: [], cumpleCompas: true, albumAnual: true },
    pomodoro: { trabajo: 25, descanso: 5 },
    // 3.4.0: los compas viven en la PC (cada cosa se puede apagar; 'charla' = poca | normal | mucha)
    habitat: { migrado: false, activo: true, charla: 'normal', cuerpo: true, bateriaRed: true, hora: true, descansos: true, descansoCada: 60, ventanas: true, apps: true, callarReuniones: true, ventanasSentarse: true, ventanasAsomarse: true, ventanasEsconderse: true },
    sistema: { bateria: true, cpu: true, descargas: true, avisosCompu: true, fluida: false, tostadora: false, ofrecerOrdenar: true, ultimaOferta: 0, ultimaOfertaGuardian: 0, ahorroVigilante: true, saltarCuadros: true, ahorroCanvas: true, ahorroTimers: true },
    avisos: { mensajes: true, calendario: { activo: false, url: '' }, cartitas: true, buzon: true },
    gaming: { activo: true, energia: true, prioridad: true, onedrive: true, sincronizadores: true, saludo: true, lol: true, juegos: [] },
    clima: { activo: false, atuendos: true, ciudad: '', lat: null, lon: null, nombreLugar: '', sinLentes: true },
    red: { activo: true, nombreEquipo: os.hostname(), portapapeles: false, sincronizarProgreso: false, emparejados: [] },
    protector: { activo: true, minutos: 10 },
    diario: { firma: '' },
    rutinas: { activo: true, desayuno: '08:00', siesta: '15:00', piyama: '22:00', porHora: true },
    juguetes: { pelota: true, camita: true, comedero: true, pos: {} },
<<<<<<< HEAD
    casa: { apilarLibre: true, ventanasNuevas: true, lamparasSoloNoche: true, arbustosFijos: true, busquedaTienda: true, ranaViva: true, ventanasEditables: true, objetosSpa: true, camaraLibre: true, lucesManuales: true, fondosVentana: true, usanMuebles: true, closet: true, menuCompa: true, ropaEnCasa: true, coloresCama: true, climatizacion: true, jueguitos: true, galletasAuto: true, herramientas: true, estaciones: true, recetas: true, logros: true, sinEncimar: true, camaraDeslizante: true, salidaPorPuerta: true, tiendaAtendida: true, comprarHablando: true, vecinosVivos: true, casaCompleta: false },
=======
    casa: { apilarLibre: true, ventanasNuevas: true, lamparasSoloNoche: true, arbustosFijos: true, busquedaTienda: true, ranaViva: true, ventanasEditables: true, objetosSpa: true, camaraLibre: true, lucesManuales: true, fondosVentana: true, usanMuebles: true, closet: true, menuCompa: true, ropaEnCasa: true, coloresCama: true, climatizacion: true, jueguitos: true, galletasAuto: true, herramientas: true, estaciones: true, recetas: true, logros: true, sinEncimar: true, camaraDeslizante: true, salidaPorPuerta: true, tiendaAtendida: true, cuartoCompu: true },
>>>>>>> 25e13a6 (S9: cuarto de la compu en la casita (zona cuartocompu, monitos que arreglan, aviso, ajuste casa.cuartoCompu))
    escritorio: { guardian: true, iconos: true, posar: true, posarTecla: true },
    sprites: { parpadeo: true, brazos: true },
    interfaz: { tema: 'auto', mundo: 'clasico' },   // mundo (4.18): unico | clasico (src/zonas.js); clásico hasta que se elija
    notas: [],
  };
}

function vidaInicial() {
  return { galletas: 12, pets: {}, amistad: {}, juegos: { carrerasGanadas: 0, escondidas: 0 } };
}

// mezcla lo guardado con los valores por defecto (por si una versión nueva trae opciones nuevas)
function mezclar(base, guardado) {
  if (Array.isArray(base)) return Array.isArray(guardado) ? guardado : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (guardado && typeof guardado === 'object') for (const k of Object.keys(guardado)) out[k] = k in base ? mezclar(base[k], guardado[k]) : guardado[k];
    return out;
  }
  return guardado === undefined ? base : guardado;
}

class Almacen {
  constructor(archivo, inicial) {
    this.archivo = archivo;
    this.inicial = inicial;
    this.nuevo = false;
    this.datos = this.leer();
    this.timer = null;
  }

  leer() {
    for (const f of [this.archivo, this.archivo + '.bak']) {
      try { return unir(mezclar(this.inicial(), JSON.parse(fs.readFileSync(f, 'utf8')))); }
      catch (e) { if (e.code !== 'ENOENT') log('No pude leer', f, e.message); }
    }
    this.nuevo = true;
    return this.inicial();
  }

  // guarda un ratito después (agrupa muchos cambios seguidos en una sola escritura)
  guardar(ya = false) {
    clearTimeout(this.timer);
    const escribir = () => {
      try {
        fs.mkdirSync(path.dirname(this.archivo), { recursive: true });
        const tmp = this.archivo + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(separar(this.datos), null, 2));
        try { fs.copyFileSync(this.archivo, this.archivo + '.bak'); } catch {}
        fs.renameSync(tmp, this.archivo);
      } catch (e) { log('No pude guardar', this.archivo, e); }
    };
    if (ya) escribir(); else this.timer = setTimeout(escribir, 400);
  }
}

module.exports = { Almacen, ajustesIniciales, vidaInicial, nuevaMascota, ACCESORIOS, CUERPO, PIES, NOMBRES, KINDS_NUEVOS };

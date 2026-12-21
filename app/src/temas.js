// Temas de color por temporada (puro: sin Electron ni pantalla; los datos viven en app/temas.json).
// Ajuste interfaz.tema: 'auto' (según la fecha) | 'otono' | 'invierno' | 'ahora' (los colores de siempre).
const ID_VALIDOS = ['auto', 'ahora', 'otono', 'invierno'];
const mmdd = (f) => String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0');

// estaciones = catalogo.json → estaciones ({ otono: { desde: '09-23', hasta: '12-20' }, … })
function estacionDe(fecha, estaciones) {
  const h = mmdd(fecha);
  return Object.keys(estaciones || {}).find((id) => { const e = estaciones[id]; return e.desde <= e.hasta ? h >= e.desde && h <= e.hasta : h >= e.desde || h <= e.hasta; });
}

// qué tema toca: lo que eligió, o por la fecha (otoño e invierno tienen tema; primavera y verano usan "ahora")
function resolver(ajuste, fecha, estaciones, datos) {
  const pedido = ID_VALIDOS.includes(ajuste) ? ajuste : 'auto';
  const id = pedido !== 'auto' ? pedido : (['otono', 'invierno'].includes(estacionDe(fecha, estaciones)) ? estacionDe(fecha, estaciones) : 'ahora');
  return datos.temas[id] ? id : 'ahora';
}

const variables = (datos, id, ventana) => ({ ...(datos.temas[id]?.[ventana] || {}) });
const vista = (datos, id) => ({ id, nombre: datos.temas[id]?.nombre || id, panel: variables(datos, id, 'panel'), cuarto: variables(datos, id, 'cuarto'), panelOscuro: variables(datos, id, 'panelOscuro'), cuartoOscuro: variables(datos, id, 'cuartoOscuro') });

// contraste WCAG entre dos colores #rrggbb
function luz(hex) { const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function contraste(a, b) { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }

module.exports = { ID_VALIDOS, estacionDe, resolver, variables, vista, contraste };

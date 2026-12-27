// Puente Legacy → casita (puro: sin Electron ni pantalla). Datos: app/legacy.json.
// destino(datos, pestana, unico) dice dónde abre una pestaña de panel.html:
//   { pantalla: 'buzon' } dentro de la casita · { cuarto: 'salaCompas' } ir a ese cuarto · null = solo existe en panel.html (respaldo).
function destino(datos, pestana, unico) {
  if (!unico || !pestana) return null;
  const p = datos?.pantallaDePestana?.[pestana], c = datos?.cuartoDePestana?.[pestana];
  return p ? { pantalla: p } : c ? { cuarto: c } : null;
}
module.exports = { destino };

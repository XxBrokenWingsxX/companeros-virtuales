// Puente Legacy → casita (puro: sin Electron ni pantalla). Datos: app/legacy.json.
// destino(datos, pestana, unico) dice dónde abre una pestaña de panel.html:
//   { pantalla: 'buzon' } dentro de la casita · { cuarto: 'salaCompas' } ir a ese cuarto · null = solo existe en panel.html (respaldo).
function destino(datos, pestana, unico) {
  if (!unico || !pestana) return null;
  const p = datos?.pantallaDePestana?.[pestana], c = datos?.cuartoDePestana?.[pestana];
  return p ? { pantalla: p } : c ? { cuarto: c } : null;
}
// 5.0.0: el modo clásico (Legacy) queda OCULTO: ni atajos "lista clásica", ni botón en Ajustes, ni selector de «Cómo se ve la app».
// Respaldo escondido: interfaz.clasicoVisible = true en ajustes.json los devuelve (se quita en 5.1.0). Quien ya vive en clásico lo sigue viendo.
const clasicoVisible = (interfaz) => !!interfaz && (interfaz.clasicoVisible === true || interfaz.mundo === 'clasico');
module.exports = { destino, clasicoVisible };

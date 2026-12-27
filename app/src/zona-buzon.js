// Zonas «buzon», «diario» y «novedades» de la Sala de recuerdos (4.38: sacadas de main.js, sin Electron).
// buzon dep: { buzon, avisarBuzon }   diario dep: { A, diarioLista, diarioAgregar, diarioBorrar }   novedades dep: { novedades, datos, version }
const buzon = (d) => ({
  lista: () => ({ cartas: d.buzon.lista().slice(0, 80) }),
  leer(ids) { d.buzon.marcarLeidos(Array.isArray(ids) ? ids.map(String) : undefined); d.avisarBuzon(); return { cartas: d.buzon.lista().slice(0, 80) }; },
});
const diario = (d) => ({ lista: () => ({ entradas: d.diarioLista(), compartido: (d.A().red.emparejados || []).map((e) => e.nombre), firma: d.A().diario?.firma || '' }), agregar: d.diarioAgregar, borrar: d.diarioBorrar });
const novedades = (d) => ({ lista: () => d.novedades.entradas(d.datos(), d.version()) });
module.exports = { buzon, diario, novedades };

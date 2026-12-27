// Acciones de las zonas «descargas» y «gaming» del cuarto de la compu (4.38: sacado de main.js, sin Electron).
// descargas dep: { ordenar, guardian, carpeta: () => ruta, deshacerOrden, shell, avisar }
function descargas(d) {
  const plan = () => { const p = d.ordenar.planear(d.carpeta()); return { plan: p.slice(0, 400), total: p.length, resumen: d.ordenar.resumen(p), deshacer: d.ordenar.hayDeshacer(d.deshacerOrden()) }; };
  return {
    plan,
    ordenar(nombres) { if (!Array.isArray(nombres)) return { movidos: 0, fallos: [] }; const r = d.ordenar.aplicar(d.carpeta(), nombres.map(String), d.deshacerOrden()); if (r.movidos) d.avisar('ordenado', r.resumen); return r; },
    deshacer() { return d.ordenar.deshacer(d.carpeta(), d.deshacerOrden()); },
    abrir() { d.shell.openPath(d.carpeta()); return { ok: true }; },
    guardianPlan() { const p = d.guardian.analizar(d.carpeta()); return { plan: p.slice(0, 200), total: p.length, bytes: p.reduce((t, x) => t + x.tam, 0) }; },
    async guardianLimpiar(nombres) { if (!Array.isArray(nombres)) return { enviados: 0, fallos: [], bytes: 0 }; return d.guardian.limpiar(d.carpeta(), nombres.map(String), (ruta) => d.shell.trashItem(ruta)); },
  };
}
// gaming dep: { A, gaming: () => modo gaming|null, estadisticas, elegirExe: async () => ruta|null, path, guardar, avisarAjustes, ponerAjuste }
function gaming(d) {
  const datos = () => ({ info: d.gaming()?.info() || { activo: false }, juegos: d.A().gaming.juegos || [], encendido: d.A().gaming.activo !== false, semana: d.estadisticas.semana() });
  return {
    lista: datos,
    async quitar() { await d.gaming()?.salir('manual'); return datos(); },
    async elegir() {
      const ruta = await d.elegirExe(); if (!ruta) return datos();
      const nombre = d.path.basename(ruta).replace(/\.exe$/i, ''), g = d.A().gaming;
      if (!g.juegos.some((j) => j.toLowerCase() === nombre.toLowerCase())) g.juegos.push(nombre);
      d.guardar(); d.avisarAjustes(); return { ...datos(), aviso: `🎮 ${nombre} marcado como juego` };
    },
    quitarJuego(nombre) { d.ponerAjuste('gaming.juegos', (d.A().gaming.juegos || []).filter((j) => j !== String(nombre))); return datos(); },
  };
}
module.exports = { descargas, gaming };

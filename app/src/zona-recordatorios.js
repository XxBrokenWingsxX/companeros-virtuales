// Zona «recordatorios» del corcho de la Sala de recuerdos (4.38: sacada de main.js, sin Electron).
// dep: { A, pantallaCompu, ponerAjuste, pomodoro: () => estado|null, empezarPomodoro, pararPomodoro, catalogo, calendario }
const crear = (d) => {
  const datos = () => ({ recordatorios: d.A().recordatorios, pomodoro: d.A().pomodoro, pomodoroAhora: d.pomodoro() && { fase: d.pomodoro().fase, fin: d.pomodoro().fin }, fechas: d.A().fechas, catalogo: d.catalogo });
  const cal = () => { const c = d.A().avisos.calendario || {}; return { activo: !!c.activo, url: c.url || '', estado: d.calendario.estado() }; };
  const poner = d.ponerAjuste;
  return {
    abrir: datos,
    poner(ruta, valor) { const v = d.pantallaCompu.validar(ruta, valor); if (!v.ok) return { error: v.error }; poner(String(ruta), v.valor); return datos(); },
    pomodoro(empezar) { if (empezar) d.empezarPomodoro(); else d.pararPomodoro(); return datos(); },
    agregarCita(x) { const c = d.pantallaCompu.cita(x); if (c.error) return { error: c.error }; poner('recordatorios.citas', [...d.A().recordatorios.citas, c.cita]); return datos(); },
    quitarCita(id) { poner('recordatorios.citas', d.A().recordatorios.citas.filter((x) => x.id !== String(id))); return datos(); },
    guardarCumple(x) { const c = d.pantallaCompu.cumple(x); if (c.error) return { error: c.error }; poner('fechas.cumple', c.cumple); return datos(); },
    agregarFecha(x) { const f = d.pantallaCompu.fechaEspecial(x); if (f.error) return { error: f.error }; poner('fechas.especiales', [...d.A().fechas.especiales, f.fecha]); return datos(); },
    quitarFecha(i) { poner('fechas.especiales', d.A().fechas.especiales.filter((_, j) => j !== Number(i))); return datos(); },
    // calendario de Google dentro del corcho (mismas funciones que la lista clásica)
    calendario: cal,
    async calendarioProbar(url) {
      const u = String(url || '').trim();
      if (u && !/^(https?|webcal):\/\/\S{6,1000}$/i.test(u)) return { error: 'Esa dirección no parece de un calendario (debe empezar con https://).' };
      if (u !== (d.A().avisos.calendario.url || '')) poner('avisos.calendario.url', u);
      if (u && !d.A().avisos.calendario.activo) poner('avisos.calendario.activo', true);
      if (!u) poner('avisos.calendario.activo', false);
      await d.calendario.refrescar(true); return cal();
    },
  };
};
module.exports = { crear };

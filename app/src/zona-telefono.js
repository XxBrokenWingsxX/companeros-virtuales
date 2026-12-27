// Zona «telefono» de la Sala de recuerdos: otras compus (4.38: sacada de main.js, sin Electron; red y diálogos llegan por dep).
// dep: { A, red: () => Red|null, ipsLocales, cartasPropias, enviar(canal, datos), nombreDe, elegirArchivos: async () => [rutas], ponerAjuste, OPCIONES_RED }
const crear = (d) => {
  const mascotaRed = (id) => { const m = d.A().mascotas.find((x) => x.id === String(id)); return m && { id: m.id, kind: m.kind, nombre: m.nombre, accesorio: m.accesorio, cuerpo: m.cuerpo, pies: m.pies, tam: m.tam }; };
  const destino = (para, id) => { const m = mascotaRed(id); if (!para || !d.red()) return { error: 'Primero conecta otra compu 🏡' }; if (!m) return { error: 'Activa un compa para que lo lleve 🐾' }; return { m, para: String(para) }; };
  const datos = () => ({
    equipos: d.red()?.lista() || [], yo: { nombre: d.A().red.nombreEquipo || '', ips: d.ipsLocales() },
    compas: d.A().mascotas.filter((m) => m.activo).map(({ id, nombre }) => ({ id, nombre })), cartitas: d.cartasPropias().length,
    opciones: { portapapeles: !!d.A().red.portapapeles, sincronizarProgreso: !!d.A().red.sincronizarProgreso, activo: d.A().red.activo !== false, nombreEquipo: d.A().red.nombreEquipo || '' },
  });
  return {
    lista: datos,
    emparejar(dest) { const red = d.red(); if (!red || !String(dest || '').trim()) return { error: 'No encontré esa compu.' }; red.emparejar(String(dest).trim()); return { ok: true, aviso: 'Conectando… 📞' }; },
    olvidar(id) { d.red()?.olvidar(String(id)); return datos(); },
    confirmar(ok) { d.red()?.confirmarEmparejar(!!ok); return { ok: true }; },   // el «sí, coinciden» del código
    mensaje(para, id, texto) {
      const x = destino(para, id), t = String(texto || '').trim().slice(0, 500); if (x.error) return x; if (!t) return { error: 'Escribe algo en la carta ✉️' };
      if (!d.red().mensaje(x.para, x.m, t)) return { error: 'No pude mandarla ahorita.' };
      d.enviar('red:sale', { mascotaId: x.m.id, que: 'mensaje', para: d.nombreDe(x.para) }); return { ok: true, aviso: `✉️ ${x.m.nombre} va en camino` };
    },
    cartitas(para) { const c = d.cartasPropias(); if (!para || !c.length || !d.red()?.cartitas(String(para), c)) return { error: 'Primero conecta otra compu 🏡' }; return { ok: true, aviso: `💌 Mandando ${c.length} cartitas… te aviso cuando lleguen` }; },
    visita(para, id, minutos) {
      const x = destino(para, id); if (x.error) return x;
      const min = Math.min(240, Math.max(1, Number(minutos) || 15)), vid = Math.random().toString(36).slice(2);
      if (!d.red().visita(x.para, x.m, min, vid)) return { error: 'No pude mandarlo de visita ahorita.' };
      d.enviar('red:sale', { mascotaId: x.m.id, que: 'visita', para: d.nombreDe(x.para), vid, minutos: min }); return { ok: true, aviso: `🧳 ${x.m.nombre} se fue de visita` };
    },
    async archivo(para, id) {
      const x = destino(para, id); if (x.error) return x;
      const rutas = await d.elegirArchivos(); if (!rutas || !rutas.length) return { ok: false };
      const hechos = rutas.map((ruta) => d.red().enviarArchivo(x.para, ruta, x.m)).filter(Boolean);
      if (!hechos.length) return { error: 'No pude mandar ese archivo.' };
      d.enviar('red:sale', { mascotaId: x.m.id, que: 'archivo', para: d.nombreDe(x.para), nombre: hechos.map((h) => h.nombre).join(', ') });
      return { ok: true, aviso: `📦 ${x.m.nombre} lleva ${hechos.length === 1 ? hechos[0].nombre : hechos.length + ' archivos'}` };
    },
    opcion(ruta, valor) { if (!d.OPCIONES_RED.includes(String(ruta))) return { error: 'Esa opción no está en el teléfono.' }; d.ponerAjuste(String(ruta), ruta === 'red.nombreEquipo' ? String(valor || '').slice(0, 30) : !!valor); return datos(); },
  };
};
module.exports = { crear };

// 4.10: cumpleaños de los compas y álbum del año. Todo vive en anual.json (solo en esta compu, no se sincroniza).
//  - cumples: la fecha en que cada compa llegó (se anota la primera vez que lo vemos); su cumpleaños es ese día y mes.
//  - dias: por día, galletas ganadas (y de dónde), si la compu estuvo encendida y minutos jugados. Se guardan ~14 meses.
const fs = require('fs');

const clave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function crearAnual(archivo, ahora = () => new Date()) {
  let d = { cumples: {}, dias: {}, cumpleHecho: '', albumAvisado: 0, racha: 0, minijuegos: {} };
  try { const j = JSON.parse(fs.readFileSync(archivo, 'utf8')); if (j && typeof j === 'object') d = { ...d, ...j }; } catch {}
  let sucio = false, t = null;
  const guardar = () => { sucio = false; try { fs.writeFileSync(archivo + '.tmp', JSON.stringify(d)); fs.renameSync(archivo + '.tmp', archivo); } catch {} };
  const marcar = () => { sucio = true; clearTimeout(t); t = setTimeout(() => sucio && guardar(), 5000); t.unref?.(); };
  const hoy = () => (d.dias[clave(ahora())] ||= { g: 0, f: {}, e: 0, j: 0, m: 0 });

  return {
    datos: () => d,
    // anota la llegada de los compas que todavía no tienen fecha (hoy)
    registrar(compas) {
      let nuevo = false;
      for (const c of compas || []) if (c?.id && !d.cumples[c.id]) { d.cumples[c.id] = clave(ahora()); nuevo = true; }
      if (nuevo) marcar();
    },
    // el día de llegada se puede cambiar a mano ('2025-03-14')
    ponerFecha(id, fecha) { if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !d.cumples[id]) return false; d.cumples[id] = fecha; marcar(); return true; },
    // los compas que cumplen años hoy (no el mismo día que llegaron) y cuántos
    cumpleaneros(compas) {
      const f = ahora(), y = f.getFullYear(), md = clave(f).slice(5);
      return (compas || []).filter((c) => { const l = d.cumples[c.id]; return l && l.slice(5) === md && +l.slice(0, 4) < y; })
        .map((c) => ({ id: c.id, nombre: c.nombre, anios: y - +d.cumples[c.id].slice(0, 4) }));
    },
    yaFelicitado: () => d.cumpleHecho === clave(ahora()),
    felicitado() { d.cumpleHecho = clave(ahora()); marcar(); },
    // anotadores (baratos: solo suman en memoria y guardan con calma)
    galletas(motivo, n) { if (!(n > 0)) return; const h = hoy(); h.g += n; h.f[motivo] = (h.f[motivo] || 0) + n; marcar(); },
    encendida() { const h = hoy(); if (!h.e) { h.e = 1; marcar(); } },
    jugado(min) { if (min >= 1) { hoy().j += Math.round(min); marcar(); } },
    minijuego() { hoy().m += 1; marcar(); },
    racha(n) { if (n > (d.racha || 0)) { d.racha = n; marcar(); } },
    poda() {
      const corte = new Date(ahora()); corte.setDate(corte.getDate() - 430);
      for (const k of Object.keys(d.dias)) if (k < clave(corte)) delete d.dias[k];
      marcar();
    },
    // resumen del año (por defecto, el actual)
    album(anio = ahora().getFullYear(), compas = []) {
      const pre = String(anio) + '-', r = { anio, galletas: 0, diasEncendida: 0, minutosJugados: 0, minijuegos: 0, fuentes: {}, mejorMes: null, racha: d.racha || 0 };
      const mes = Array(12).fill(0);
      for (const [k, v] of Object.entries(d.dias)) {
        if (!k.startsWith(pre)) continue;
        r.galletas += v.g || 0; r.diasEncendida += v.e ? 1 : 0; r.minutosJugados += v.j || 0; r.minijuegos += v.m || 0; mes[+k.slice(5, 7) - 1] += v.g || 0;
        for (const [f, n] of Object.entries(v.f || {})) r.fuentes[f] = (r.fuentes[f] || 0) + n;
      }
      const top = Object.entries(r.fuentes).sort((a, b) => b[1] - a[1]).slice(0, 3);
      r.top = top.map(([nombre, n]) => ({ nombre, n }));
      const mx = Math.max(...mes); if (mx > 0) r.mejorMes = { mes: MESES[mes.indexOf(mx)], galletas: mx };
      r.compas = compas.map((c) => ({ id: c.id, nombre: c.nombre, desde: d.cumples[c.id] || null }));
      r.hayDatos = r.diasEncendida > 0 || r.galletas > 0;
      return r;
    },
    guardar,
  };
}

module.exports = { crearAnual, clave };

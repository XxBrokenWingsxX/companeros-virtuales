// 4.23 Sala de recuerdos: "un día como hoy". Junta lo que pasó en esta fecha hace una semana, un mes o años
// (fotos del álbum, diario, buzón y el día del álbum anual) y lo ordena de lo más viejo a lo más nuevo.
// Puro: recibe listas ya leídas y una fecha; no toca archivos, Electron ni pantalla. Apagable: recuerdos.delDia
const MAX = 6;
const clave = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// foto-2026-12-20T13-41-02-123Z.png -> Date (el nombre es la hora UTC con ':' y '.' cambiados por '-')
function fechaDeFoto(nombre) {
  const m = /^foto-(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/.exec(nombre || '');
  if (!m) return null;
  const d = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}.${m[5]}Z`);
  return isNaN(d) ? null : d;
}

// qué tan lejos está `d` de `hoy` si cae en una fecha "redonda": { orden, texto } o null
function hace(d, hoy) {
  if (clave(d) >= clave(hoy)) return null;
  const anios = hoy.getFullYear() - d.getFullYear();
  if (d.getMonth() === hoy.getMonth() && d.getDate() === hoy.getDate()) return { orden: anios * 12, texto: anios === 1 ? 'hace un año' : `hace ${anios} años` };
  if (d.getDate() === hoy.getDate()) {
    const meses = anios * 12 + hoy.getMonth() - d.getMonth();
    if (meses >= 1 && meses < 12) return { orden: meses, texto: meses === 1 ? 'hace un mes' : `hace ${meses} meses` };
  }
  const semana = new Date(hoy); semana.setDate(semana.getDate() - 7);
  if (clave(d) === clave(semana)) return { orden: 0.25, texto: 'hace una semana' };
  return null;
}

// fuentes: { fotos:[{nombre,url}], diario:[{id,cuando,texto,autorNombre,foto}], buzon:[{id,t,de,texto,tipo}], dias:{'AAAA-MM-DD':{g,j,m}} }
function recuerdosDelDia({ fotos = [], diario = [], buzon = [], dias = {} } = {}, hoy = new Date(), max = MAX) {
  const r = [];
  const meter = (fecha, base) => { const h = fecha && hace(fecha, hoy); if (h) r.push({ ...base, cuando: +fecha, hace: h.texto, orden: h.orden }); };
  for (const f of fotos) meter(fechaDeFoto(f.nombre), { tipo: 'foto', abre: 'album', titulo: 'Una foto', url: f.url, ref: f.nombre });
  for (const e of diario) meter(new Date(e.cuando), { tipo: 'diario', abre: 'diario', titulo: `${e.autorNombre || 'Alguien'} escribió`, texto: String(e.texto || '').slice(0, 140), url: e.foto || null, ref: e.id });
  for (const e of buzon) if (e.tipo === 'mensaje' || e.tipo === 'cartita') meter(new Date(e.t), { tipo: 'carta', abre: 'buzon', titulo: `Carta de ${e.de || 'alguien'}`, texto: String(e.texto || '').slice(0, 140), ref: e.id });
  for (const [k, v] of Object.entries(dias)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !(v && (v.g > 0 || v.m > 0 || v.j > 0))) continue;
    const [a, m, d] = k.split('-').map(Number);
    const partes = [v.g > 0 && `${v.g} galletas`, v.m > 0 && `${v.m} minijuegos`, v.j > 0 && `${v.j} min jugando`].filter(Boolean);
    meter(new Date(a, m - 1, d, 12), { tipo: 'dia', abre: 'album', titulo: 'Ese día', texto: partes.join(', '), ref: k });
  }
  // lo más viejo primero; dentro del mismo día, fotos y cartas antes que números; uno por tipo y fecha si sobran
  const peso = { foto: 0, carta: 1, diario: 2, dia: 3 };
  r.sort((a, b) => b.orden - a.orden || peso[a.tipo] - peso[b.tipo] || a.cuando - b.cuando);
  const vistos = new Set(), salida = [];
  for (const x of r) { const k = x.hace + x.tipo; if (vistos.has(k) && r.length > max) continue; vistos.add(k); salida.push(x); if (salida.length >= max) break; }
  return salida.map(({ orden, ...x }) => x);
}

module.exports = { recuerdosDelDia, fechaDeFoto, hace, MAX };

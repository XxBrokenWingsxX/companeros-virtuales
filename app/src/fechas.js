// Fechas especiales (S11, 4.24). Lógica PURA: sin Electron ni pantalla (Norma 3). Datos públicos: app/fechas-especiales.json.
// Las fechas PRIVADAS (cumpleaños, aniversario…) vienen de los ajustes de esta compu (fechas.cumple / fechas.especiales),
// nunca del repo. Devuelve qué toca hoy: disfraz, texto, si hay fiesta y si un compa trae tarjetita al buzón.
// Una fecha propia puede traer `anio` (año del aniversario) → "¡N años!".
const dentro = (f, d, m) => f.mes === m && (f.dia ? f.dia === d : (f.desde ? d >= f.desde : true) && (f.hasta ? d <= f.hasta : true));

function propias(cfg, d, m, y) {
  const r = [];
  const c = cfg?.cumple;
  if (c && c.dia === d && c.mes === m) r.push({ tipo: 'cumple', disfraz: 'fiesta', fiesta: true, tarjeta: true, texto: `¡Feliz cumpleaños${c.nombre ? ', ' + c.nombre : ''}! 🎂🎉` });
  for (const e of cfg?.especiales || []) {
    if (Number(e.dia) !== d || Number(e.mes) !== m) continue;
    const n = e.anio ? y - Number(e.anio) : 0;
    const texto = n > 0 ? `¡Hoy es ${e.texto}! ${n === 1 ? 'Un año' : n + ' años'} 🎉` : `¡Hoy es ${e.texto}! 🎉`;
    r.push({ tipo: 'especial', disfraz: 'fiesta', fiesta: true, tarjeta: true, texto, clave: `${e.mes}-${e.dia}-${e.texto}` });
  }
  return r;
}

// la fecha de hoy: { tipo, disfraz, texto, fiesta, tarjeta, clave } o null. Lo propio gana a lo público.
function deHoy(publicas, cfg, hoy = new Date()) {
  const d = hoy.getDate(), m = hoy.getMonth() + 1, y = hoy.getFullYear();
  const mia = propias(cfg, d, m, y)[0];
  if (mia) return { clave: `${y}-${m}-${d}-${mia.tipo}`, ...mia };
  const p = (publicas?.publicas || []).find((f) => dentro(f, d, m));
  return p ? { tipo: 'publica', disfraz: p.disfraz, texto: p.texto, fiesta: !!p.fiesta, tarjeta: false, clave: `${y}-${m}-${d}-publica` } : null;
}

// ajustes.fechas.fiestas apagado: se ve el disfraz y el saludo de siempre, sin serpentinas ni tarjetita
const conAjustes = (f, fiestas) => (f && fiestas === false ? { ...f, fiesta: false, tarjeta: false } : f);

// tarjetita que un compa lleva al buzón ese día (una sola vez por clave; main la guarda con `clave` para no repetir)
const tarjeta = (f) => (f?.tarjeta ? { clave: 'fecha-' + f.clave, texto: f.texto } : null);

module.exports = { deHoy, conAjustes, tarjeta, dentro };

// Calendario de Google (o cualquiera) por su "dirección secreta en formato iCal".
// La dirección se guarda solo en esta compu y nunca viaja a las otras compus de la casa.
// Entiende eventos normales, de todo el día, con zona horaria y los que se repiten (RRULE básica).

// ---------- leer el .ics ----------
function lineas(texto) {
  // una línea que empieza con espacio o tab es continuación de la anterior
  return String(texto).replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
}
const desescapar = (s) => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

function propiedad(linea) {
  const i = linea.indexOf(':');
  if (i < 0) return null;
  const [nombre, ...params] = linea.slice(0, i).split(';');
  const p = {};
  for (const x of params) { const [k, v] = x.split('='); p[k.toUpperCase()] = (v || '').replace(/^"|"$/g, ''); }
  return { nombre: nombre.toUpperCase(), params: p, valor: linea.slice(i + 1) };
}

// "20261126T153000Z" / "20261126T153000" (+TZID) / "20261126" (todo el día) → partes de reloj
function fechaICS(valor, params = {}) {
  const m = String(valor).trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  return { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0), todoElDia: !m[4] || params.VALUE === 'DATE', utc: !!m[7], tz: params.TZID || null };
}

// cuánto está adelantada la zona tz respecto a UTC en ese momento (ms)
function desfase(ms, tz) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
// partes de reloj → milisegundos de verdad
function aMs(f) {
  if (f.utc) return Date.UTC(f.y, f.mo - 1, f.d, f.h, f.mi, f.s);
  if (f.tz) {
    try {
      const guess = Date.UTC(f.y, f.mo - 1, f.d, f.h, f.mi, f.s);
      let ms = guess - desfase(guess, f.tz);
      ms = guess - desfase(ms, f.tz);   // segunda vuelta por si cae justo en cambio de horario
      return ms;
    } catch { /* zona desconocida: hora local */ }
  }
  return new Date(f.y, f.mo - 1, f.d, f.h, f.mi, f.s).getTime();
}

function leerICS(texto) {
  const eventos = [];
  let ev = null;
  for (const l of lineas(texto)) {
    if (l === 'BEGIN:VEVENT') { ev = { exdate: [] }; continue; }
    if (l === 'END:VEVENT') { if (ev?.inicio) eventos.push(ev); ev = null; continue; }
    if (!ev) continue;
    const p = propiedad(l); if (!p) continue;
    if (p.nombre === 'DTSTART') ev.inicio = fechaICS(p.valor, p.params);
    else if (p.nombre === 'DTEND') ev.fin = fechaICS(p.valor, p.params);
    else if (p.nombre === 'SUMMARY') ev.titulo = desescapar(p.valor).slice(0, 80);
    else if (p.nombre === 'UID') ev.uid = p.valor.trim();
    else if (p.nombre === 'RRULE') ev.rrule = Object.fromEntries(p.valor.split(';').map((x) => x.split('=')).map(([k, v]) => [k.toUpperCase(), v]));
    else if (p.nombre === 'EXDATE') for (const v of p.valor.split(',')) { const f = fechaICS(v, p.params); if (f) ev.exdate.push(aMs(f)); }
    else if (p.nombre === 'RECURRENCE-ID') { const f = fechaICS(p.valor, p.params); if (f) ev.recurrenceId = aMs(f); }
    else if (p.nombre === 'STATUS') ev.cancelado = /CANCELLED/i.test(p.valor);
  }
  return eventos.filter((e) => e.inicio).map((e) => ({ ...e, titulo: e.titulo || 'Evento' }));
}

// ---------- repeticiones ----------
const DIAS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const diasDelMes = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();
const diaSemana = (y, mo, d) => new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
function sumarDias(f, n) { const t = new Date(Date.UTC(f.y, f.mo - 1, f.d + n)); return { ...f, y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() }; }

// "2TU" en noviembre 2026 → día del mes (o null)
function diaOrdinal(y, mo, codigo) {
  const m = codigo.match(/^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/); if (!m) return [];
  const wd = DIAS.indexOf(m[2]), n = m[1] ? +m[1] : 0, total = diasDelMes(y, mo);
  const todos = []; for (let d = 1; d <= total; d++) if (diaSemana(y, mo, d) === wd) todos.push(d);
  if (!n) return todos;
  const d = n > 0 ? todos[n - 1] : todos[todos.length + n];
  return d ? [d] : [];
}

// todas las veces que pasa un evento (en partes de reloj), en orden, hasta "hasta"
function* repeticiones(ev, hasta) {
  const r = ev.rrule, f0 = ev.inicio;
  if (!r) { yield f0; return; }
  const freq = r.FREQ, intervalo = Math.max(1, +r.INTERVAL || 1), cuenta = r.COUNT ? +r.COUNT : Infinity;
  const tope = r.UNTIL ? aMs({ ...fechaICS(r.UNTIL), ...(r.UNTIL.length === 8 ? { h: 23, mi: 59, s: 59 } : {}) }) : Infinity;
  const ms0 = aMs(f0);
  let n = 0, vueltas = 0;
  const emitir = function* (f) {
    const ms = aMs(f);
    if (ms < ms0) return false;
    if (ms > tope || ms > hasta || n >= cuenta) return true;
    n++; yield f; return false;
  };
  const byday = r.BYDAY ? r.BYDAY.split(',') : null, bymonthday = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null;
  while (vueltas++ < 20000) {
    let candidatos = [];
    if (freq === 'DAILY') candidatos = [sumarDias(f0, (vueltas - 1) * intervalo)];
    else if (freq === 'WEEKLY') {
      const lunes = sumarDias(f0, -((diaSemana(f0.y, f0.mo, f0.d) + 6) % 7) + (vueltas - 1) * 7 * intervalo);
      const dias = byday ? byday.map((x) => DIAS.indexOf(x.slice(-2))).filter((x) => x >= 0) : [diaSemana(f0.y, f0.mo, f0.d)];
      candidatos = dias.map((wd) => sumarDias(lunes, (wd + 6) % 7)).sort((a, b) => aMs(a) - aMs(b));
    } else if (freq === 'MONTHLY' || freq === 'YEARLY') {
      const k = (vueltas - 1) * intervalo * (freq === 'YEARLY' ? 12 : 1);
      const t = new Date(Date.UTC(f0.y, f0.mo - 1 + k, 1));
      const y = t.getUTCFullYear(), mo = t.getUTCMonth() + 1;
      let dias = bymonthday ? bymonthday.map((d) => (d < 0 ? diasDelMes(y, mo) + d + 1 : d)) : byday ? byday.flatMap((c) => diaOrdinal(y, mo, c)) : [f0.d];
      dias = dias.filter((d) => d >= 1 && d <= diasDelMes(y, mo)).sort((a, b) => a - b);
      candidatos = dias.map((d) => ({ ...f0, y, mo, d }));
    } else { yield f0; return; }
    for (const c of candidatos) { const fin = yield* emitir(c); if (fin) return; }
    if (candidatos.length && aMs(candidatos[0]) > hasta) return;
  }
}

// los eventos que empiezan entre "desde" y "hasta" (ms), ya con hora de verdad
function proximos(eventos, desde, hasta) {
  const cambiados = new Set(eventos.filter((e) => e.recurrenceId).map((e) => e.uid + '|' + e.recurrenceId));
  const out = [];
  for (const e of eventos) {
    if (e.cancelado) continue;
    for (const f of repeticiones(e, hasta)) {
      const ms = aMs(f);
      if (ms < desde) continue;
      if (ms > hasta) break;
      if (e.exdate.includes(ms) || (!e.recurrenceId && cambiados.has(e.uid + '|' + ms))) continue;
      out.push({ titulo: e.titulo, cuando: ms, todoElDia: f.todoElDia, id: (e.uid || e.titulo) + '|' + ms });
    }
  }
  return out.sort((a, b) => a.cuando - b.cuando);
}

// ---------- bajar el calendario ----------
function urlValida(u) {
  u = String(u || '').trim().replace(/^webcal:\/\//i, 'https://');
  try { const x = new URL(u); return x.protocol === 'https:' && !x.username && !x.password ? x.toString() : null; } catch { return null; }
}

async function bajar(url, fetcher) {
  const u = urlValida(url);
  if (!u) throw new Error('La dirección debe empezar con https://');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetcher(u, { signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`El calendario respondió ${r.status}`);
    const texto = await r.text();
    if (texto.length > 8e6) throw new Error('El calendario es demasiado grande');
    if (!/BEGIN:VCALENDAR/.test(texto)) throw new Error('Esa dirección no es un calendario iCal');
    return leerICS(texto);
  } finally { clearTimeout(t); }
}

// Vigila el calendario: lo baja cada 15 min y avisa 15 min antes de cada evento (una sola vez).
function crearCalendario({ ajustes, avisar, fetcher, log = () => {}, ahora = Date.now }) {
  let eventos = [], ultimaBajada = 0, ultimaUrl = '', error = null;
  const avisados = new Set();
  async function refrescar(forzar = false) {
    const c = ajustes();
    if (!c?.activo || !c.url) { eventos = []; error = null; return; }
    if (!forzar && c.url === ultimaUrl && ahora() - ultimaBajada < 15 * 60000) return;
    ultimaBajada = ahora(); ultimaUrl = c.url;
    try { eventos = await bajar(c.url, fetcher); error = null; log('calendario:', eventos.length, 'eventos'); }
    catch (e) { error = e.name === 'AbortError' ? 'No contestó a tiempo' : e.message; log('calendario:', error); }
  }
  function revisar() {
    const c = ajustes(); if (!c?.activo) return;
    const t = ahora();
    for (const e of proximos(eventos, t, t + 15 * 60000 + 30000)) {
      if (e.todoElDia || avisados.has(e.id)) continue;
      avisados.add(e.id);
      const min = Math.max(1, Math.round((e.cuando - t) / 60000));
      avisar({ tipo: 'cita', texto: `En ${min} minutos: ${e.titulo} 📅`, importante: true });
    }
    if (avisados.size > 500) avisados.clear();
  }
  function estado() {
    const t = ahora();
    return { error, ultimaBajada, cuantos: eventos.length, siguientes: proximos(eventos, t, t + 14 * 86400000).slice(0, 5).map(({ titulo, cuando, todoElDia }) => ({ titulo, cuando, todoElDia })) };
  }
  return { refrescar, revisar, estado };
}

module.exports = { leerICS, fechaICS, aMs, proximos, urlValida, bajar, crearCalendario };

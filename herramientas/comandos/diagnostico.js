// cv diagnostico <app.log> [app.old.log …] [--ultimas 24]   (o "-" para leer de la entrada estándar)
// Resume el app.log de una PC (la de David o la de su esposa): arranques y cuánto duró cada uno, errores agrupados,
// categorías ("ratón", "ventana", "pantalla"…), huecos largos y arranques en bucle. Formato: [ISO] mensaje.
const L = require('../lib');
const { fs, path } = L;
module.exports = async (o) => {
  const archivos = o._.length ? o._ : L.falla('Uso: cv diagnostico <app.log> [app.old.log]   (o - para stdin)');
  let texto = '';
  for (const a of archivos.slice().sort()) texto += (a === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(a, 'utf8')) + '\n';
  const lineas = texto.split(/\r?\n/);
  const ev = []; let ult = null;
  for (const l of lineas) {
    const m = /^\[(\d{4}-\d\d-\d\dT[\d:.]+Z)\]\s?(.*)$/.exec(l);
    if (m) { ult = { t: Date.parse(m[1]), msg: m[2], extra: [] }; ev.push(ult); } else if (ult && l.trim()) ult.extra.push(l.trim());
  }
  if (!ev.length) L.falla('No encontré líneas con el formato [fecha ISO] mensaje');
  ev.sort((a, b) => a.t - b.t);
  const f = (t) => new Date(t).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'medium' });
  const dur = (ms) => ms < 90e3 ? Math.round(ms / 1e3) + ' s' : ms < 90 * 60e3 ? Math.round(ms / 60e3) + ' min' : (ms / 3600e3).toFixed(1) + ' h';
  const norm = (s) => s.replace(/\d+(\.\d+)?/g, 'N').replace(/\s+/g, ' ').slice(0, 140);
  L.log(`Bitácora: ${ev.length} líneas, del ${f(ev[0].t)} al ${f(ev[ev.length - 1].t)} (${dur(ev[ev.length - 1].t - ev[0].t)})`);

  // arranques
  const ini = ev.filter((e) => /^---- inicio/.test(e.msg));
  const sesiones = ini.map((e, i) => ({ t: e.t, fin: (ini[i + 1] ? ini[i + 1].t : ev[ev.length - 1].t) }));
  L.paso(`Arranques: ${ini.length}`);
  for (const s of sesiones.slice(-Number(o.ultimas || 24))) L.log(`  ${f(s.t)}  duró ${dur(s.fin - s.t)}`);
  const cortos = sesiones.slice(0, -1).filter((s) => s.fin - s.t < 120e3);
  if (cortos.length >= 3) L.mal(`${cortos.length} arranques seguidos duraron menos de 2 min → posible bucle de cierre/arranque (¿actualizaciones o falla al abrir?)`);

  // errores
  const errs = ev.filter((e) => /error|excepci|uncaught|fall[óo]|no se pudo|fatal|crash/i.test(e.msg));
  const grupos = new Map();
  for (const e of errs) { const k = norm(e.msg); const g = grupos.get(k) || { n: 0, primero: e.t, ultimo: e.t, ejemplo: e }; g.n++; g.ultimo = e.t; grupos.set(k, g); }
  L.paso(`Errores: ${errs.length} líneas, ${grupos.size} tipos`);
  for (const [k, g] of [...grupos].sort((a, b) => b[1].n - a[1].n).slice(0, 12)) {
    L.log(`  ×${String(g.n).padEnd(4)} ${k}\n         primero ${f(g.primero)} · último ${f(g.ultimo)}`);
    if (g.ejemplo.extra.length) L.log('         ' + g.ejemplo.extra.slice(0, 2).join('\n         '));
  }
  if (!errs.length) L.bien('sin errores');

  // categorías ("ratón:", "ventana:" …)
  const cat = new Map();
  for (const e of ev) { const m = /^([\p{L}][\p{L}\p{N} ]{1,22}?)(?: \([^)]*\))?:/u.exec(e.msg); if (m) cat.set(m[1], (cat.get(m[1]) || 0) + 1); }
  L.paso('Por categoría');
  for (const [c, n] of [...cat].sort((a, b) => b[1] - a[1]).slice(0, 12)) L.log(`  ${String(n).padStart(5)}  ${c}`);

  // señales conocidas
  L.paso('Señales conocidas');
  const cuenta = (re) => ev.filter((e) => re.test(e.msg)).length;
  const senal = [[/ratón: .*(dejó de recibir|no avisaba)/, 'el gancho del ratón se perdió y se reinstaló (clics trabados)'], [/ventana: recupero/, 'la ventana de los compas tuvo que recuperarse (suspensión/bloqueo)'], [/modo tostadora: encendido/, 'modo tostadora encendido'], [/unresponsive|no responde/i, 'ventana sin responder']];
  let alguna = false; for (const [re, txt] of senal) { const n = cuenta(re); if (n) { alguna = true; L.log(`  ${n}× ${txt}`); } }
  if (!alguna) L.log('  ninguna');

  // huecos
  const huecos = []; for (let i = 1; i < ev.length; i++) if (ev[i].t - ev[i - 1].t > 6 * 3600e3) huecos.push([ev[i - 1].t, ev[i].t]);
  if (huecos.length) { L.paso('Huecos de más de 6 h sin líneas (apagada o dormida)'); huecos.slice(-6).forEach(([a, b]) => L.log(`  ${f(a)} → ${f(b)} (${dur(b - a)})`)); }
};

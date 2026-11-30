// Convierte la salida larga de un comando en un resumen corto: éxito/fallo, qué falló y las líneas clave.
// Si la salida ya es corta devuelve null (se deja pasar tal cual).
const ANSI = /\x1b\[[0-9;?]*[ -\/]*[@-~]/g;
const CLAVE = /(\berror\b|\bfail(ed|ure)?\b|✘|FALLA|\bERR!|Traceback|Exception|ENOENT|EACCES|EADDRINUSE|\bfatal\b|cannot find|no such file|\bpanic\b|TypeError|ReferenceError|SyntaxError|salió con|timed out)/i;
const MAX_LINEAS = 40, MAX_CHARS = 4000, TOPE = 3000;

const limpiar = (t) => String(t || '').replace(ANSI, '').replace(/\r\n?/g, '\n').replace(/[^\n]*\r(?!\n)/g, '').replace(/\n+$/, '');

function tipoDe(cmd) {
  const c = cmd || '';
  if (/cv(\.js)?\s+pruebas\b|\bnpm\s+(run\s+)?test\b|\bnode\s+\S*-test\.js\b/.test(c)) return 'pruebas';
  if (/electron-builder/.test(c)) return 'builder';
  if (/cv(\.js)?\s+(armar|verificar-paquete|preparar|publicar|capturas|pr|merge|verificar-release|chequeo|lab)\b/.test(c)) return 'flujo';
  if (/\bnpm\s+(ci|install|i|run|audit)\b/.test(c)) return 'npm';
  if (/\.log\b|\bjournalctl\b|\bdocker\s+logs\b/.test(c)) return 'log';
  return 'generico';
}

const unicas = (ls) => { const v = new Set(), o = []; for (const l of ls) if (!v.has(l)) { v.add(l); o.push(l); } return o; };
const recorta = (l) => (l.length > 220 ? l.slice(0, 217) + '…' : l);
const normaliza = (l) => l.replace(/\d{4}-\d\d-\d\d[T ][\d:.,]+Z?/g, '<hora>').replace(/\b0x[0-9a-f]+\b|\b[0-9a-f]{8,}\b/gi, '<id>').replace(/\d+/g, '#').trim();

function clavesGenerico(ls) {
  const malas = [];
  ls.forEach((l, i) => { if (CLAVE.test(l)) { if (i > 0 && !CLAVE.test(ls[i - 1]) && ls[i - 1].trim()) malas.push(ls[i - 1]); malas.push(l); } });
  return unicas(malas).slice(0, 18);
}

function resumirLog(ls) {
  const g = new Map();
  for (const l of ls) { if (!l.trim()) continue; const k = normaliza(l); const x = g.get(k) || { n: 0, ej: l, malo: CLAVE.test(l) }; x.n++; g.set(k, x); }
  const orden = [...g.values()].sort((a, b) => (b.malo - a.malo) || (b.n - a.n)).slice(0, 10);
  return ['Mensajes agrupados (veces × ejemplo):', ...orden.map((x) => `  ${x.n}× ${recorta(x.ej)}`)];
}

function seleccion(tipo, ls) {
  if (tipo === 'pruebas') {
    const i = ls.findIndex((l) => /^▶ Resumen/.test(l));
    const malas = ls.slice(0, i < 0 ? ls.length : i).filter((l) => /^\s*✘/.test(l)).slice(0, 10);
    return i >= 0 ? [...malas, ...ls.slice(i, i + 30)] : [...malas, ...ls.slice(-15)];
  }
  if (tipo === 'flujo') return [...ls.filter((l) => /^▶|✘|^\s*!/.test(l)), '…', ...ls.slice(-8)];
  if (tipo === 'builder') {
    const ok = ls.filter((l) => /•\s+(electron-builder|building|packaging|signing|file=|updating|writing)/i.test(l));
    return [...ok.slice(0, 10), ...clavesGenerico(ls), '…', ...ls.slice(-5)];
  }
  if (tipo === 'npm') return [...ls.filter((l) => /^(added|up to date|changed|removed|audited|found|\d+ vulnerabilit)/i.test(l)), ...clavesGenerico(ls), '…', ...ls.slice(-4)];
  if (tipo === 'log') return [ls.length + ' líneas.', ...resumirLog(ls), ...clavesGenerico(ls).slice(0, 6)];
  return [...ls.slice(0, 3), '…', ...clavesGenerico(ls), '…', ...ls.slice(-10)];
}

function resumir(comando, salida, { codigo = null, log = '' } = {}) {
  const texto = limpiar(salida), ls = texto.split('\n');
  if (ls.length <= MAX_LINEAS && texto.length <= MAX_CHARS) return null;
  const tipo = tipoDe(comando);
  const hayErr = ls.some((l) => CLAVE.test(l));
  const estado = codigo === 0 ? '✔ terminó bien' : codigo > 0 ? `✘ falló (código ${codigo})` : hayErr ? '? sin código de salida, pero hay líneas de error' : '? sin código de salida';
  let cuerpo = unicas(seleccion(tipo, ls)).map(recorta);
  let out = cuerpo.join('\n');
  if (out.length > TOPE) { while (cuerpo.length > 6 && cuerpo.join('\n').length > TOPE) cuerpo.splice(Math.floor(cuerpo.length / 2), 1); out = cuerpo.join('\n'); }
  const cab = `[resumen cv] ${estado} · ${ls.length} líneas · tipo: ${tipo}`;
  const pie = log ? `\n[salida completa: ${log}]` : '';
  return { texto: `${cab}\n${out}${pie}`, tipo, lineas: ls.length };
}

module.exports = { resumir, tipoDe, limpiar, MAX_LINEAS };

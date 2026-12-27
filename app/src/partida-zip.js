// .zip de la partida (5.0 S6b). Lógica pura (solo fs): escribe y lee .zip SIN comprimir (fotos y .glb ya vienen comprimidos),
// por pedazos de 1 MB, así una partida de varios GB no llena la memoria. Sin zip64: tope de 4 GB por archivo y en total.
//   escribirZip(destino, [{ nombre, ruta } | { nombre, datos: Buffer }])   → { ok, bytes, entradas }
//   esZip(ruta) · leerEntradas(ruta) → [{ nombre, tam, crc, pos }] · leerEntrada(ruta, e) → Buffer (chica) · extraerEntrada(ruta, e, destino)
// Los nombres se validan: nada de rutas ni de archivos que no sean .json / .png / .glb.
const fs = require('fs');
const path = require('path');

const TROZO = 1024 * 1024, TOPE = 0xFFFFFFFF - 1024 * 1024, MAX_ENTRADAS = 20000, MAX_CHICA = 40 * 1024 * 1024;
const NOMBRE_OK = /^[^\\/:*?"<>|\x00-\x1f]{1,120}\.(png|glb|json)$/i;
const CARPETAS = ['fotos', 'modelos', 'diario-fotos'];

const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (buf, previo = 0) => { let c = ~previo >>> 0; for (let i = 0; i < buf.length; i++) c = TABLA[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return ~c >>> 0; };

// nombre válido dentro del zip: `partida.json` o `<carpeta>/<archivo>`
function nombreValido(n) {
  if (n === 'partida.json') return true;
  const p = String(n).split('/');
  return p.length === 2 && CARPETAS.includes(p[0]) && NOMBRE_OK.test(p[1]) && !p[1].startsWith('.') && p[1] !== '..';
}

function escribirZip(destino, entradas) {
  if (entradas.length > MAX_ENTRADAS) return { ok: false, error: 'Hay demasiados archivos.' };
  const tmp = destino + '.tmp'; fs.mkdirSync(path.dirname(destino), { recursive: true });
  const fd = fs.openSync(tmp, 'w'); let pos = 0; const central = [];
  const escribir = (b) => { fs.writeSync(fd, b); pos += b.length; };
  try {
    for (const e of entradas) {
      if (!nombreValido(e.nombre)) continue;
      const nombre = Buffer.from(e.nombre, 'utf8'), inicio = pos;
      const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0808, 6);   // bit 3 (tamaño después) + bit 11 (utf-8)
      lh.writeUInt16LE(0, 8); lh.writeUInt32LE(0x21, 12); lh.writeUInt16LE(nombre.length, 26);
      escribir(Buffer.concat([lh, nombre]));
      let c = 0, tam = 0;
      if (e.datos) { c = crc(e.datos); tam = e.datos.length; escribir(e.datos); }
      else {
        const f = fs.openSync(e.ruta, 'r'), b = Buffer.alloc(TROZO);
        try { for (let n; (n = fs.readSync(f, b, 0, TROZO, null)) > 0;) { c = crc(b.subarray(0, n), c); tam += n; if (tam > TOPE || pos > TOPE) throw new Error('La partida pesa demasiado (más de 4 GB).'); escribir(b.subarray(0, n)); } } finally { fs.closeSync(f); }
      }
      if (tam > TOPE || pos > TOPE) throw new Error('La partida pesa demasiado (más de 4 GB).');
      const dd = Buffer.alloc(16); dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(c, 4); dd.writeUInt32LE(tam, 8); dd.writeUInt32LE(tam, 12); escribir(dd);
      central.push({ nombre, c, tam, inicio });
    }
    const cd = pos;
    for (const e of central) {
      const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(0x0808, 8); h.writeUInt32LE(0x21, 14);
      h.writeUInt32LE(e.c, 16); h.writeUInt32LE(e.tam, 20); h.writeUInt32LE(e.tam, 24); h.writeUInt16LE(e.nombre.length, 28); h.writeUInt32LE(e.inicio, 42);
      escribir(Buffer.concat([h, e.nombre]));
    }
    const fin = Buffer.alloc(22); fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(central.length, 8); fin.writeUInt16LE(central.length, 10); fin.writeUInt32LE(pos - cd, 12); fin.writeUInt32LE(cd, 16);
    escribir(fin); if (pos > TOPE) throw new Error('La partida pesa demasiado (más de 4 GB).');
    fs.closeSync(fd); fs.renameSync(tmp, destino);
    return { ok: true, bytes: pos, entradas: central.length };
  } catch (e) { try { fs.closeSync(fd); } catch {} fs.rmSync(tmp, { force: true }); return { ok: false, error: e.message }; }
}

function esZip(ruta) { try { const fd = fs.openSync(ruta, 'r'), b = Buffer.alloc(4); fs.readSync(fd, b, 0, 4, 0); fs.closeSync(fd); return b.readUInt32LE(0) === 0x04034b50; } catch { return false; } }

function leerEntradas(ruta) {
  const fd = fs.openSync(ruta, 'r');
  try {
    const total = fs.fstatSync(fd).size; if (total < 22) throw new Error('.zip dañado');
    const cola = Buffer.alloc(Math.min(total, 22 + 65535)); fs.readSync(fd, cola, 0, cola.length, total - cola.length);
    let fin = -1; for (let i = cola.length - 22; i >= 0; i--) if (cola.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
    if (fin < 0) throw new Error('no parece una partida .zip');
    const n = cola.readUInt16LE(fin + 10), tamCD = cola.readUInt32LE(fin + 12), offCD = cola.readUInt32LE(fin + 16);
    if (n > MAX_ENTRADAS || offCD + tamCD > total) throw new Error('.zip dañado');
    const cd = Buffer.alloc(tamCD); fs.readSync(fd, cd, 0, tamCD, offCD);
    const lista = []; let p = 0;
    for (let i = 0; i < n; i++) {
      if (p + 46 > cd.length || cd.readUInt32LE(p) !== 0x02014b50) throw new Error('.zip dañado');
      const flags = cd.readUInt16LE(p + 8), metodo = cd.readUInt16LE(p + 10), crcE = cd.readUInt32LE(p + 16), tam = cd.readUInt32LE(p + 24), ln = cd.readUInt16LE(p + 28), le = cd.readUInt16LE(p + 30), lc = cd.readUInt16LE(p + 32), off = cd.readUInt32LE(p + 42);
      const nombre = cd.toString((flags & 0x800) ? 'utf8' : 'latin1', p + 46, p + 46 + ln); p += 46 + ln + le + lc;
      if (!nombreValido(nombre) || metodo !== 0 || (flags & 1) || cd.readUInt32LE(p - ln - le - lc - 46 + 20) !== tam) continue;   // lo raro se ignora (sin comprimir, sin clave)
      lista.push({ nombre, tam, crc: crcE, pos: off });
    }
    return lista;
  } finally { fs.closeSync(fd); }
}

// dónde empiezan los datos de una entrada (después del encabezado local)
function inicioDatos(fd, e) { const h = Buffer.alloc(30); fs.readSync(fd, h, 0, 30, e.pos); if (h.readUInt32LE(0) !== 0x04034b50) throw new Error('.zip dañado'); return e.pos + 30 + h.readUInt16LE(26) + h.readUInt16LE(28); }

function leerEntrada(ruta, e) {
  if (e.tam > MAX_CHICA) throw new Error('Ese archivo es demasiado grande.');
  const fd = fs.openSync(ruta, 'r');
  try { const b = Buffer.alloc(e.tam); fs.readSync(fd, b, 0, e.tam, inicioDatos(fd, e)); if (crc(b) !== e.crc) throw new Error('La partida está dañada.'); return b; } finally { fs.closeSync(fd); }
}

// copia una entrada a `destino` por pedazos y comprueba su huella; si no cuadra, borra lo escrito
function extraerEntrada(ruta, e, destino) {
  const fd = fs.openSync(ruta, 'r'); fs.mkdirSync(path.dirname(destino), { recursive: true }); const out = fs.openSync(destino + '.tmp', 'w');
  try {
    let desde = inicioDatos(fd, e), falta = e.tam, c = 0; const b = Buffer.alloc(TROZO);
    while (falta > 0) { const n = fs.readSync(fd, b, 0, Math.min(TROZO, falta), desde); if (n <= 0) throw new Error('.zip dañado'); c = crc(b.subarray(0, n), c); fs.writeSync(out, b, 0, n); desde += n; falta -= n; }
    if (c !== e.crc) throw new Error('La partida está dañada.');
    fs.closeSync(out); fs.renameSync(destino + '.tmp', destino);
  } catch (x) { try { fs.closeSync(out); } catch {} fs.rmSync(destino + '.tmp', { force: true }); throw x; } finally { fs.closeSync(fd); }
}

module.exports = { CARPETAS, nombreValido, escribirZip, esZip, leerEntradas, leerEntrada, extraerEntrada };

// Lector mínimo de .zip para "Compas con modelo propio": solo saca .png/.glb/.json, sin rutas (todo queda plano en destino),
// con límites de cantidad y tamaño (contra zips bomba) y sin dependencias nuevas.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const MAX_ENTRADAS = 200, MAX_ARCHIVO = 80 * 1024 * 1024, MAX_TOTAL = 250 * 1024 * 1024, MAX_ZIP = 300 * 1024 * 1024;
const OK = /\.(png|glb|json)$/i;

// devuelve { archivos: [rutas extraídas], ignorados: n }
function descomprimir(zipPath, destino) {
  const st = fs.statSync(zipPath);
  if (!st.isFile() || st.size > MAX_ZIP) throw new Error('el .zip es muy pesado');
  const buf = fs.readFileSync(zipPath);
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('no parece un .zip válido');
  const n = buf.readUInt16LE(fin + 10); let p = buf.readUInt32LE(fin + 16);
  if (n > 5000) throw new Error('el .zip trae demasiados archivos');
  fs.mkdirSync(destino, { recursive: true });
  const archivos = [], usados = new Set(); let ignorados = 0, total = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('.zip dañado');
    const flags = buf.readUInt16LE(p + 8), metodo = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), usz = buf.readUInt32LE(p + 24);
    const ln = buf.readUInt16LE(p + 28), le = buf.readUInt16LE(p + 30), lc = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nombre = buf.toString((flags & 0x800) ? 'utf8' : 'latin1', p + 46, p + 46 + ln);
    p += 46 + ln + le + lc;
    if (nombre.endsWith('/')) continue;
    const base = path.basename(nombre.replace(/\\/g, '/'));
    if (!OK.test(base) || base.startsWith('.') || base.startsWith('__MACOSX') || nombre.includes('__MACOSX/') || (flags & 1)) { ignorados++; continue; }
    if (archivos.length >= MAX_ENTRADAS) throw new Error('el .zip trae demasiados modelos');
    if (usz > MAX_ARCHIVO || (total += usz) > MAX_TOTAL) throw new Error('el .zip pesa demasiado al abrirse');
    if (off + 30 > buf.length || buf.readUInt32LE(off) !== 0x04034b50) throw new Error('.zip dañado');
    const ini = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const datos = buf.subarray(ini, ini + csz);
    const crudo = metodo === 0 ? datos : metodo === 8 ? zlib.inflateRawSync(datos, { maxOutputLength: MAX_ARCHIVO }) : null;
    if (!crudo) throw new Error('el .zip usa una compresión que no conozco');
    if (crudo.length > MAX_ARCHIVO) throw new Error('un archivo del .zip pesa demasiado');
    let nom = base.replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑ]/g, '_'); if (usados.has(nom.toLowerCase())) nom = i + '_' + nom; usados.add(nom.toLowerCase());
    const ruta = path.join(destino, nom); fs.writeFileSync(ruta, crudo); archivos.push(ruta);
  }
  return { archivos, ignorados };
}

module.exports = { descomprimir };

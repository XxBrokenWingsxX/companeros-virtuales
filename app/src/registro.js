// Bitácora en %APPDATA%/companeros-virtuales/logs/app.log para diagnosticar sin DevTools.
// Si pasa de 1 MB se renombra a app.old.log y empieza de nuevo (al iniciar y cada tanto, porque la app
// puede quedarse prendida semanas).
const fs = require('fs');
const path = require('path');

let archivo = null, escritas = 0;
const debug = process.argv.includes('--debug');

function iniciarRegistro(carpeta) {
  const dir = path.join(carpeta, 'logs');
  try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  archivo = path.join(dir, 'app.log');
  rotar();
  log('---- inicio ' + new Date().toLocaleString('es-MX') + ' ----');
}

function rotar() {
  try { if (fs.statSync(archivo).size > 1024 * 1024) fs.renameSync(archivo, archivo.replace(/app\.log$/, 'app.old.log')); } catch {}
}

function log(...partes) {
  const linea = `[${new Date().toISOString()}] ${partes.map((p) => (p instanceof Error ? p.stack : typeof p === 'string' ? p : JSON.stringify(p))).join(' ')}`;
  if (debug) console.log(linea);
  if (!archivo) return;
  if (++escritas % 200 === 0) rotar();
  try { fs.appendFileSync(archivo, linea + '\n'); } catch {}
}

module.exports = { iniciarRegistro, log };

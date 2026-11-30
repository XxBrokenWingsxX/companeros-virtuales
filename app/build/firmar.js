// Firma casera de los .exe con osslsigncode (sin sello de tiempo: no hace falta para nuestra
// revisión, que compara la huella del certificado). electron-builder llama esto por cada archivo.
// Necesita FIRMA_PFX (ruta del .pfx) y FIRMA_CLAVE (contraseña). Sin ellas no firma, salvo que
// FIRMA_EXIGIR=1, en cuyo caso falla (así nunca se publica algo sin firma por accidente).
const { execFileSync } = require('child_process');
const fs = require('fs');
exports.default = async function firmar(conf) {
  const archivo = conf.path, pfx = process.env.FIRMA_PFX, clave = process.env.FIRMA_CLAVE;
  if (!pfx || !clave) {
    if (process.env.FIRMA_EXIGIR === '1') throw new Error('Falta FIRMA_PFX / FIRMA_CLAVE para firmar ' + archivo);
    console.log('  • sin firma casera (no hay FIRMA_PFX):', archivo);
    return;
  }
  if (conf.hash && conf.hash !== 'sha256') return;   // solo sha256
  const salida = archivo + '.firmado';
  execFileSync(process.env.OSSLSIGNCODE || 'osslsigncode', ['sign', '-pkcs12', pfx, '-pass', clave, '-h', 'sha256', '-n', 'Compañeros virtuales', '-in', archivo, '-out', salida], { stdio: ['ignore', 'ignore', 'inherit'] });
  fs.renameSync(salida, archivo);
  console.log('  • firmado con la firma casera:', archivo);
};

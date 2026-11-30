// Revisión de la firma de las actualizaciones con nuestro certificado casero.
// En vez de pedirle a Windows que "confíe" en el certificado (eso saca un aviso que la dueña
// tendría que aceptar), comparamos la huella del certificado que firmó el instalador con la
// nuestra. Así, aunque alguien entre a la cuenta de GitHub, no puede colar un instalador:
// no tiene la llave para firmarlo.
//
// Modos (ajustes.json → sistema.firma):
//   'avisar'  revisa y anota en la bitácora, pero deja pasar (para estrenar la firma sin riesgo)
//   'exigir'  solo instala lo que trae nuestra firma
const { execFile } = require('child_process');
const { log } = require('./registro');
const { pedirNativo } = require('./powershell');

// huella SHA-1 del certificado "Companeros virtuales (David)" (vence en 2036)
const HUELLA = 'F69803A18B51CDE9F35F09F90217FCBED6A15D71';

// Lee la firma del archivo: primero con el servicio nativo (WinVerifyTrust, sin abrir PowerShell) y, si no
// está o falla, con PowerShell como siempre. Los dos contestan lo mismo: { estado, huella }.
async function leerFirma(archivo, correr = execFile, pedir = pedirNativo) {
  try {
    const r = await pedir('firma.leer', { archivo }, 30000);
    if (r && typeof r.estado === 'string' && typeof r.huella === 'string') return { estado: r.estado, huella: r.huella };
    log('firma: el servicio nativo contestó algo raro, uso PowerShell');
  } catch (e) { log('firma: sin servicio nativo (' + e.message + '), uso PowerShell'); }
  return leerFirmaConPowerShell(archivo, correr);
}

// La ruta va por variable de entorno: nada se arma con texto.
function leerFirmaConPowerShell(archivo, correr = execFile) {
  const script = "$s = Get-AuthenticodeSignature -LiteralPath $env:CV_ARCHIVO; [pscustomobject]@{ estado = [string]$s.Status; huella = [string]$s.SignerCertificate.Thumbprint } | ConvertTo-Json -Compress";
  return new Promise((ok) => {
    correr('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { windowsHide: true, timeout: 30000, env: { ...process.env, CV_ARCHIVO: archivo } },
      (err, out) => {
        if (err) return ok({ error: err.message });
        try { ok(JSON.parse(String(out).trim())); } catch { ok({ error: 'respuesta rara: ' + String(out).slice(0, 200) }); }
      });
  });
}

// ¿la firma es nuestra? "UnknownError" es lo que dice Windows cuando la firma está bien
// pero el certificado no está en su lista de confianza (es casero): eso basta, porque la huella coincide.
// "HashMismatch" (el archivo se cambió después de firmarlo) o "NotSigned" nunca pasan.
function esNuestra(f) {
  return !!f && !f.error && String(f.huella || '').toUpperCase() === HUELLA && ['Valid', 'UnknownError', 'NotTrusted'].includes(f.estado);
}

// función para electron-updater: devuelve null si se puede instalar, o el motivo si no
function crearVerificador({ modo = () => 'avisar', alRevisar = () => {}, correr, pedir } = {}) {
  return async (_nombres, archivo) => {
    const f = await leerFirma(archivo, correr, pedir);
    const bien = esNuestra(f);
    const m = modo();
    alRevisar({ bien, modo: m, ...f, cuando: Date.now() });
    log('firma:', bien ? 'es nuestra ✔' : 'NO es nuestra', JSON.stringify(f), 'modo', m);
    if (bien || m !== 'exigir') return null;
    return `La actualización no trae nuestra firma (${f.error || f.estado + ' ' + (f.huella || 'sin certificado')})`;
  };
}

module.exports = { HUELLA, leerFirma, leerFirmaConPowerShell, esNuestra, crearVerificador };

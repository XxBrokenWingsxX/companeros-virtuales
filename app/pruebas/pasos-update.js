// Prueba de punta a punta del actualizador con el main.js EMPAQUETADO, contra el repo real de GitHub.
// Se hace pasar por una app instalada en Windows con versión vieja (VIEJA, por defecto 1.0.6).
const path = require('path');
const { app } = require('electron');
Object.defineProperty(app, 'isPackaged', { get: () => true });
app.getVersion = () => process.env.VIEJA || '1.0.6';
Object.defineProperty(process, 'resourcesPath', { value: path.dirname(path.dirname(process.env.MAIN)) });
Object.defineProperty(process, 'platform', { value: 'win32' });
module.exports = async ({ espera }) => {
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  ok('el actualizador arrancó en la app instalada', !!global.__actualizador);
  if (global.__actualizador) {
    const u = global.__autoUpdater; let vista = null;
    u.autoDownload = false;   // solo checamos que la vea; no bajamos los 118 MB
    u.on('update-available', (i) => { vista = i.version; });
    await global.__actualizador.buscar();
    for (let i = 0; i < 40 && !vista; i++) await espera(250);
    ok('encuentra la versión nueva en GitHub', !!vista, vista);
  }
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

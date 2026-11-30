// Prueba en el contenedor: arranca la app, corre pasos y saca capturas.
const { app, BrowserWindow, webContents } = require('electron');
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/tmp';
const pasos = require(process.env.PASOS || './pasos-basico.js');
app.on('web-contents-created', (_e, wc) => {
  wc.on('console-message', (e) => { const m = e.message || ''; if (!/Electron Security Warning|DevTools/.test(m)) console.log('[' + (wc.getURL().split('/').slice(-2).join('/')) + ']', m); });
  wc.on('preload-error', (_e, p, err) => console.log('PRELOAD ERROR', p, err));
});
app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
require(process.env.MAIN || '../main.js');
const ventanas = () => {
  const ws = BrowserWindow.getAllWindows();
  return { overlay: ws.find((w) => w.webContents.getURL().includes('renderer/index.html')), panel: ws.find((w) => w.webContents.getURL().includes('panel.html')) };
};
const foto = async (w, nombre) => { if (!w) return console.log('no hay ventana para', nombre); const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(OUT, nombre + '.png'), img.toPNG()); console.log('FOTO', nombre); };
const js = (w, code) => w.webContents.executeJavaScript(code);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  await espera(Number(process.env.INICIO || 6000));
  try { await pasos({ ventanas, foto, js, espera }); } catch (e) { console.log('ERROR EN PASOS', e); }
  app.exit(0);
});

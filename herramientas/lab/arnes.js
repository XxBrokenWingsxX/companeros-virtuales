// Arnés del laboratorio (corre DENTRO de Electron): arranca la app, siembra el perfil y atiende órdenes por TCP local.
// Lo lanza "cv lab iniciar"; no se usa a mano.  Variables: APP (carpeta del código), PERFIL (ruta .json), PUERTO_ARCHIVO, OUT.
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path'), net = require('net');
const APP = process.env.APP, OUT = process.env.OUT || '/tmp';
app.commandLine.appendSwitch('use-angle', 'swiftshader'); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.on('web-contents-created', (_e, wc) => wc.on('console-message', (e) => { const m = e.message || ''; if (!/Electron Security Warning|DevTools/.test(m)) console.log('[' + wc.getURL().split('/').slice(-2).join('/') + ']', m); }));
require(process.env.MAIN || path.join(APP, 'main.js'));
const ventanas = () => { const ws = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()); return { overlay: ws.find((w) => w.webContents.getURL().includes('renderer/index.html')), panel: ws.find((w) => w.webContents.getURL().includes('panel.html')), cuarto: ws.find((w) => w.webContents.getURL().includes('cuarto.html')) }; };
const foto = async (w, nombre) => { const img = await w.webContents.capturePage(); const f = path.join(OUT, nombre + '.png'); fs.writeFileSync(f, img.toPNG()); return f; };
const js = (w, code) => w.webContents.executeJavaScript(code);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function aplicarPerfil(t, p) {
  if (p.mascotas) await t.mascotas(p.mascotas, p.extra || {});
  for (const [ruta, valor] of Object.entries(p.ajustes || {})) await t.ajuste(ruta, valor);
  if (p.hora !== undefined) await t.reloj(p.hora);
  if (p.clima) await t.clima(p.clima);
  if (p.quietos) await t.enFila(p.ropa || null);
}

app.whenReady().then(async () => {
  await espera(Number(process.env.INICIO || 6000));
  const t = require(path.join(APP, 'pruebas/lib.js'))({ ventanas, foto, js, espera });
  await t.bienvenida();
  let perfil = {};
  if (process.env.PERFIL) { perfil = JSON.parse(fs.readFileSync(process.env.PERFIL, 'utf8')); await aplicarPerfil(t, perfil); }
  const orden = async (m) => {
    const v = ventanas(), ventana = v[m.ventana || 'overlay'];
    switch (m.tipo) {
      case 'js': if (!ventana) throw new Error('no hay ventana ' + (m.ventana || 'overlay')); return await js(ventana, m.codigo);
      case 'foto': if (!ventana) throw new Error('no hay ventana ' + (m.ventana || 'overlay')); return await foto(ventana, m.nombre || 'lab');
      case 'compas': return await t.estadoMascotas();
      case 'perfil': await aplicarPerfil(t, m.perfil); return 'ok';
      case 'ventanas': return Object.fromEntries(Object.entries(v).map(([k, w]) => [k, !!w]));
      case 'salir': setTimeout(() => app.exit(0), 100); return 'adiós';
      default: throw new Error('orden rara: ' + m.tipo);
    }
  };
  const srv = net.createServer((s) => {
    let buf = '';
    s.on('data', async (d) => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const linea = buf.slice(0, i); buf = buf.slice(i + 1);
        let r; try { r = { ok: true, valor: await orden(JSON.parse(linea)) }; } catch (e) { r = { ok: false, error: String(e && e.message || e) }; }
        s.write(JSON.stringify(r) + '\n');
      }
    });
  });
  srv.listen(0, '127.0.0.1', () => { fs.writeFileSync(process.env.PUERTO_ARCHIVO, String(srv.address().port)); console.log('LAB LISTO', srv.address().port); });
});

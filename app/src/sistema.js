// Lo que pasa en la compu y que las mascotas notan: CPU muy ocupada, descargas que terminan
// y pantalla completa (para esconderse solas mientras juegas o ves una película).
// La batería se lee en la ventana de las mascotas con navigator.getBattery().
const os = require('os');
const fs = require('fs');
const path = require('path');
const { vigia } = require('./powershell');
const { log } = require('./registro');

function vigilarCPU(cb) {
  const medir = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y, 0); return { total: a.total + t, ocio: a.ocio + c.times.idle }; }, { total: 0, ocio: 0 });
  let antes = medir();
  const id = setInterval(() => {
    const ahora = medir();
    const total = ahora.total - antes.total, ocio = ahora.ocio - antes.ocio;
    antes = ahora;
    if (total > 0) cb(Math.round((1 - ocio / total) * 100));
  }, 5000);
  return () => clearInterval(id);
}

const TEMPORALES = /\.(crdownload|part|partial|tmp|download|opdownload)$|^~\$|^\./i;

function vigilarDescargas(carpeta, cb) {
  const vistos = new Set(), revisando = new Set();
  try { for (const f of fs.readdirSync(carpeta)) vistos.add(f); } catch { log('descargas: no encuentro la carpeta', carpeta); return () => {}; }
  let w = null;
  try {
    w = fs.watch(carpeta, (_ev, nombre) => {
      if (!nombre || vistos.has(nombre) || revisando.has(nombre) || TEMPORALES.test(nombre)) return;
      revisando.add(nombre);   // Windows avisa varias veces por archivo: revisamos una sola vez
      const ruta = path.join(carpeta, nombre);
      // esperamos a que el tamaño deje de cambiar: así sabemos que terminó
      let tam = -1, intentos = 0;
      const revisar = () => {
        fs.stat(ruta, (err, st) => {
          if (err || !st.isFile()) { revisando.delete(nombre); return; }
          if (st.size === tam && st.size > 0) { vistos.add(nombre); revisando.delete(nombre); cb({ nombre, tam: st.size }); return; }
          tam = st.size;
          if (++intentos < 60) setTimeout(revisar, 2000); else revisando.delete(nombre);
        });
      };
      setTimeout(revisar, 1500);
    });
  } catch (e) { log('descargas: no puedo vigilar', e.message); }
  return () => w?.close();
}

function vigilarPantallaCompleta(cb) {
  return vigia('sistema', (d) => cb(!!d.pantallaCompleta, d));
}

module.exports = { vigilarCPU, vigilarDescargas, vigilarPantallaCompleta };

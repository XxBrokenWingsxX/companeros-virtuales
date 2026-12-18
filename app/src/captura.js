// Detecta que la persona sacó una captura de pantalla (3.20.0), sin leer la imagen:
//   - el portapapeles pasó de "sin imagen" a "con imagen" (PrintScreen, Win+Shift+S, Recortes), o
//   - apareció un archivo nuevo en Imágenes\Capturas de pantalla (Win+PrintScreen).
// Solo mira si HAY una imagen (nunca su contenido). Con enfriamiento para no avisar dos veces por la misma captura.
const fs = require('fs');
const path = require('path');

const ENFRIAR = 8000;
const hayImagen = (formatos) => (formatos || []).some((f) => /^image\//i.test(f));

function crearDetector(alCapturar, { ahora = Date.now, enfriar = ENFRIAR } = {}) {
  let habia = null, ultima = 0, teclaAntes = false;
  const disparar = (origen) => { const t = ahora(); if (t - ultima < enfriar) return false; ultima = t; alCapturar(origen); return true; };
  return {
    // llamar cada ~1.5 s con clipboard.availableFormats()
    portapapeles(formatos) {
      const hay = hayImagen(formatos), antes = habia; habia = hay;
      if (antes === null) return false;   // la primera lectura solo fija el punto de partida (no era una captura nueva)
      return hay && !antes ? disparar('portapapeles') : false;
    },
    // llamar cada ~250 ms con "¿están apretadas las teclas de captura?" (vigilante nativo); posa en el instante de apretarlas
    tecla(apretada) { const antes = teclaAntes; teclaAntes = !!apretada; return apretada && !antes ? disparar('tecla') : false; },
    archivo() { return disparar('archivo'); },
  };
}

// vigila la carpeta de capturas de Windows; devuelve cómo dejar de vigilar
function vigilarCarpeta(carpeta, alNuevo) {
  const vistos = new Set();
  try { for (const f of fs.readdirSync(carpeta)) vistos.add(f); } catch { return () => {}; }
  let w = null;
  try {
    w = fs.watch(carpeta, (_ev, nombre) => {
      if (!nombre || vistos.has(nombre) || !/\.(png|jpe?g)$/i.test(nombre)) return;
      vistos.add(nombre); alNuevo(path.join(carpeta, nombre));
    });
  } catch { /* sin carpeta: queda el portapapeles */ }
  return () => w?.close();
}

module.exports = { crearDetector, vigilarCarpeta, hayImagen };

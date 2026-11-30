// cv medir-windows
// No toca la PC de David: imprime cómo medir RAM/GPU/VRAM en Windows con windows/medir.ps1.
// ANTES hay que pedirle permiso a David (a veces juega LoL; el script solo lee, pero igual).
const L = require('../lib');
module.exports = async () => {
  const ps = L.path.join(__dirname, '..', 'windows', 'medir.ps1');
  L.log(`Medir la app en la PC de David (solo lectura):

  1. Pídele permiso a David por el hilo ("¿puedo medir RAM/GPU en tu PC? tarda ~1 min"). Si está jugando, espera.
  2. Por Remote Control en su PC (carpeta C:\\Users\\david\\Projects), corre:
       powershell -ExecutionPolicy Bypass -File <ruta a herramientas\\windows\\medir.ps1> -Segundos 60 -Etiqueta "<versión y modo>" -Salida medicion.json
     (el script está en ${ps})
  3. Para comparar versiones/modos mide las dos veces en las MISMAS condiciones: mascotas quietas, panel cerrado.
  4. La app se cierra y reabre sola al actualizar: si dice cerro_sola_durante_medicion=true, repite.
  Referencia 3.9.0 (RTX 3050, 1080p/75 Hz, quietas, panel cerrado): normal GPU 3D 6.2 %, VRAM 220 MB, RAM privada 581 MB, CPU 1.75 %.
  Tostadora: GPU 3D 2.7 %, VRAM 142 MB, RAM privada 411 MB, CPU 1.4 %.`);
};

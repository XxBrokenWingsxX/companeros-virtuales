// cv probar-pr <N>
// No toca la PC de David: dice la rama del PR e imprime el comando de windows/probar-pr.ps1, que corre esa rama en Windows
// con una carpeta de datos TEMPORAL (COMPANEROS_DATOS), sin teclas (nada de ImprPant), la mide y lo borra todo.
// ANTES hay que pedirle permiso a David (a veces juega LoL).
const L = require('../lib');
const { execFileSync } = require('child_process');
module.exports = async (o) => {
  const n = Number(o._?.[0]);
  if (!Number.isInteger(n) || n < 1) throw new Error('Uso: cv probar-pr <número de PR> [--segundos 60]');
  const rama = execFileSync('gh', ['api', `repos/XxBrokenWingsxX/companeros-virtuales/pulls/${n}`, '--jq', '.head.ref'], { encoding: 'utf8' }).trim();
  if (!rama) throw new Error('No encontré la rama del PR #' + n);
  const seg = Number(o.segundos) || 60;
  L.log(`Probar el PR #${n} (rama ${rama}) en la PC de David:

  1. Pídele permiso a David por el hilo. Si está jugando, espera. Una sola sesión a la vez en su PC.
  2. Por Remote Control (carpeta C:\\Users\\david\\Projects), con el repo bajado en esa carpeta:
       powershell -ExecutionPolicy Bypass -File herramientas\\windows\\probar-pr.ps1 -Rama ${rama} -Segundos ${seg} -Salida pr${n}.json
  Usa una copia del .exe en %TEMP% y datos temporales (no toca %APPDATA% ni el portapapeles); lo borra al terminar.
  Windows puede preguntar por el Firewall de esa copia: dar Cancelar.
  3. Compara contra la instalada con medir.ps1 en las mismas condiciones (compas quietos, panel cerrado). Los PRs apilados llevan lo del PR de abajo.`);
};

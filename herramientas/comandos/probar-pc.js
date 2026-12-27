// cv probar-pc [guia | paquete [--salida carpeta] | informe <reporte-pc.json> [--antes otro.json]]
// Kit de pruebas en PC real (plan 5.0.0, S2). NO toca ninguna PC: prepara y lee.
//   guia     (por defecto) imprime los pasos: permiso, cómo correrlo y qué mide.
//   paquete  arma una carpeta + .zip con probar-pc.ps1, medir.ps1, lista.json y Probar.bat (doble clic) para pasarlo a la PC de la esposa.
//   informe  convierte el reporte-pc.json que deja el kit en un reporte Markdown listo para pegar (--antes compara RAM con otra medición).
// Datos en app/pruebas/kit-pc/lista.json (pruebas y umbrales); lógica pura en app/pruebas/kit-pc/informe.js.
const L = require('../lib');
const { informe } = require('../../app/pruebas/kit-pc/informe');
const lista = require('../../app/pruebas/kit-pc/lista.json');
const ps = (f) => L.path.join(__dirname, '..', 'windows', f);

function guia() {
  const q = lista.fases.quieto.segundos, a = lista.fases.activo.segundos;
  L.log(`Kit de pruebas en PC real (${lista.pruebas.length} pruebas guiadas + mediciones). Dura ~10 min.

  1. PERMISO: pídeselo a David por el hilo ("¿puedo probar en tu PC? ~10 min, abre una copia de la app"). Si juega LoL, esperar:
     el kit también se niega a correr si ve un juego abierto. En la PC de su esposa, que lo corra ella o David delante de ella.
  2. Opción A, Remote Control en la PC de David (carpeta C:\\Users\\david\\Projects, repo bajado):
       powershell -ExecutionPolicy Bypass -File herramientas\\windows\\probar-pc.ps1 -OkDe "David" -Salida reporte-pc.json
     (sin -SinPreguntas hace preguntas en la consola: para RC mejor "-SinPreguntas" y la lista a mano con David).
     Opción B, otra PC: "node herramientas/cv.js probar-pc paquete" deja un .zip; se descomprime y se hace doble clic en Probar.bat.
  3. Qué hace: abre una COPIA del .exe instalado en %TEMP% con datos vacíos (no toca %APPDATA% ni la app real; se borra al terminar),
     mide ${q} s con compas quietos y ${a} s arrastrando un compa (RAM, CPU, GPU 3D, VRAM y cuadros dibujados/saltados por segundo)
     y luego pregunta ${lista.pruebas.length} cosas ("¿salió bien?"). Modo "-Modo instalada" mide la app ya abierta (sin cuadros).
  4. Reporte: pega el contenido de reporte-pc.json en el hilo (o guárdalo) y corre
       node herramientas/cv.js probar-pc informe reporte-pc.json [--antes anterior.json]
     Deja reporte-pc.md listo para pegar, con ✅/⚠️/❌ contra los umbrales de lista.json.
  Referencias: RAM 4.14.0 en la PC de David ~750 MB; 3.9.0 normal GPU 3D 6.2 %, VRAM 220 MB. PC de la esposa: i5-11400F, 16 GB, GTX 1050 Ti, Win 11.`);
}

function paquete(o) {
  const dir = L.path.resolve(o.salida || L.path.join(L.cfg.trabajo, 'probar-pc', 'kit'));
  L.fs.rmSync(dir, { recursive: true, force: true }); L.fs.mkdirSync(dir, { recursive: true });
  for (const f of ['probar-pc.ps1', 'medir.ps1']) L.fs.copyFileSync(ps(f), L.path.join(dir, f));
  L.fs.copyFileSync(L.path.join(__dirname, '..', '..', 'app', 'pruebas', 'kit-pc', 'lista.json'), L.path.join(dir, 'lista.json'));
  L.fs.writeFileSync(L.path.join(dir, 'Probar.bat'), '@echo off\r\nchcp 65001 >nul\r\npowershell -ExecutionPolicy Bypass -File "%~dp0probar-pc.ps1" -Salida "%~dp0reporte-pc.json"\r\npause\r\n');
  L.fs.writeFileSync(L.path.join(dir, 'LEEME.txt'), 'Prueba de Compañeros virtuales\r\n1. Cierra la app (clic derecho en el ícono de la bandeja > salir) y no juegues nada.\r\n2. Doble clic en Probar.bat y contesta lo que pregunte (s = sí, n = no, o = omitir).\r\n3. Al terminar, manda el archivo reporte-pc.json a David.\r\nNo cambia nada de la app instalada ni de sus datos.\r\n');
  const zip = dir + '.zip'; L.fs.rmSync(zip, { force: true });
  if (L.tiene('zip')) L.correr('zip', ['-qr', zip, '.'], { cwd: dir });
  L.log(`Kit listo en ${dir}` + (L.fs.existsSync(zip) ? `\n  y ${zip}` : '\n  (no hay "zip": comprime la carpeta a mano)'));
}

function informeCmd(o) {
  const f = o._?.[1];
  if (!f) throw new Error('Uso: cv probar-pc informe <reporte-pc.json> [--antes otro.json]');
  const leer = (x) => JSON.parse(L.fs.readFileSync(L.path.resolve(x), 'utf8').replace(/^\uFEFF/, '')); // PowerShell 5.1 guarda con BOM
  const rep = leer(f), antes = o.antes ? leer(o.antes) : null;
  const md = informe(rep, lista, antes);
  const sal = L.path.resolve(f).replace(/\.json$/i, '') + '.md';
  L.fs.writeFileSync(sal, md); L.log(md + `\n(guardado en ${sal})`);
}

module.exports = async (o) => {
  const sub = o._?.[0] || 'guia';
  if (sub === 'guia') return guia();
  if (sub === 'paquete') return paquete(o);
  if (sub === 'informe') return informeCmd(o);
  throw new Error('Subcomando desconocido: ' + sub + ' (guia | paquete | informe)');
};

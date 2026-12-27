#!/usr/bin/env node
// Compañeros virtuales — herramientas del proyecto. Un comando por tarea repetitiva:
//   node herramientas/cv.js <comando> [opciones]      (node herramientas/cv.js ayuda)
const L = require('./lib');
const comandos = {
  'importar-fuente': 'Copia el código de /mnt/project-files al repo (app/) mientras otros hilos aún escriban allá',
  mapa: 'Mapa de arquitectura generado: carpetas, dependencias, ciclos, IPC, quién lee cada ajuste',
  diagnostico: 'Resume un app.log (arranques, errores agrupados, señales conocidas)',
  nuevo: 'Genera y registra: accesorio | ajuste | mueble | juego (con prueba y chequeo)',
  chequeo: 'Revisión rápida (~10 s) de olvidos de registro: sintaxis, CSP, ajustes, IPC, accesorios',
  lab: 'Levanta la app en modo prueba con perfil sembrado; foto / js / compas',
  estado: 'Resumen al empezar un hilo: versión, Release, PR abiertos, última suite',
  subir: 'Sube la versión en package.json (+lock) y deja el borrador de notas',
  novedades: 'Mete las viñetas de las notas en app/novedades.json (ventanita "¿Qué hay de nuevo?")',
  pruebas: 'Corre las pruebas (solo repite las que fallaron; marca las intermitentes conocidas)',
  armar: 'Arma el instalador firmado en carpeta limpia y verifica el paquete final',
  'verificar-paquete': 'Revisa app.asar, firma, latest.yml y que la app abra desde el paquete',
  huecos: 'Busca huecos/zonas transparentes en los 9 compas (dibuja caras ocultas y compara); --fotos guarda hojas',
  sonidos: 'Muestras WAV de los soniditos de cada compa (tiernos y de siempre), con el mismo código de la app',
  capturas: 'Capturas de accesorios en los 9 compas (y otras pruebas con foto)',
  preparar: 'Deja publicar/X.Y.Z/ listo (pedazos, sha256, blockmap, latest.yml, notas)',
  pr: 'Crea la rama, el PR con atribución, asigna a David y pide su review',
  merge: 'Hace el merge (SOLO con el ok de David) y verifica el Release',
  'verificar-release': 'Compara el Release publicado con publicar/X.Y.Z/ (huella, archivos, latest.yml)',
  'mensaje-esposa': 'Escribe el mensaje con los pasos para instalar a mano en la PC de su esposa',
  'medir-windows': 'Imprime el comando de PowerShell para medir RAM/GPU/VRAM en Windows',
  'probar-pr': 'Imprime cómo correr y medir la rama de un PR en Windows con datos temporales (sin instalador, sin ImprPant)',
  'liberar-pr': 'En la rama de un PR de versión: notas desde novedades.json → armar → preparar → commit y push (no mergea)',
  'ajustes-mundo': 'Genera app/ajustes-mundo.json (ajustes dentro de la casita) desde panel.html; --revisar solo comprueba',
  tema: 'Revisa los temas de color por temporada (contraste de cada par; --sueltos cuenta colores fuera de las variables)',
  rendimiento: 'Mide la casita por cuarto con muchos muebles (dibujados, triángulos, luces, ms) y compara con --etiqueta antes',
  grafo: 'Grafo de código (graphify, local, sin LLM): def/callers/callees/importers/outline/cycles; se actualiza solo',
  repomix: 'Empaqueta el repo en 1 archivo comprimido para una IA (repomix fijo vía npx); --tokens = árbol de tokens',
  'auditoria-legacy': 'Audita todo lo que aún abre panel.html (Legacy) y qué pantalla de la casita lo reemplaza; --revisar falla con fugas nuevas',
  hooks: 'Prueba los hooks de Claude Code (.claude/hooks): guardia, resumen de salida, chequeo al editar, inicio',
  publicar: 'Todo seguido hasta antes del merge: pruebas → armar → preparar → pr',
};
(async () => {
  const [cmd, ...resto] = process.argv.slice(2), o = L.opciones(resto);
  if (!cmd || cmd === 'ayuda' || cmd === '--help' || !comandos[cmd]) {
    console.log('Uso: node herramientas/cv.js <comando> [opciones]\n');
    for (const [k, v] of Object.entries(comandos)) console.log('  ' + k.padEnd(18) + v);
    console.log('\nVariables: CV_FUENTE (código), CV_FIRMA (llave), CV_TRABAJO (armados y logs)');
    process.exit(cmd && cmd !== 'ayuda' && cmd !== '--help' ? 1 : 0);
  }
  // `cv <comando> --ayuda` muestra la ayuda del comando (su cabecera de comentarios) y NO lo ejecuta
  if (o.ayuda || o.help || resto.includes('-h')) {
    const cab = []; for (const l of require('fs').readFileSync(require('path').join(__dirname, 'comandos', cmd + '.js'), 'utf8').split('\n')) { if (!l.startsWith('//')) break; cab.push(l.replace(/^\/\/ ?/, '')); }
    console.log(comandos[cmd] + '\n\n' + (cab.join('\n') || '(sin más detalle)'));
    return;
  }
  await require('./comandos/' + cmd)(o);
})().catch((e) => { console.error('\n✘ ' + (e && e.message || e)); process.exit(1); });

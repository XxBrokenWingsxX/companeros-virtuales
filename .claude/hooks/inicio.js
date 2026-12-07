#!/usr/bin/env node
// SessionStart: corre `cv estado` y se lo entrega a Claude como contexto de arranque.
const C = require('./comun'), cp = require('child_process');
const input = C.leerEntrada();
if (C.apagado('inicio') || input.source === 'compact') C.responder();
const r = cp.spawnSync(process.execPath, [C.path.join(C.RAIZ, 'herramientas', 'cv.js'), 'estado'], { cwd: C.RAIZ, encoding: 'utf8', timeout: 25000 });
const txt = ((r.stdout || '') + (r.stderr || '')).trim();
// Grafo de código (graphify) al día en segundo plano, sin frenar el arranque; CV_GRAFO_AUTO=0 lo apaga.
let grafo = '';
if (process.env.CV_GRAFO_AUTO !== '0') {
  try { cp.spawn(process.execPath, [C.path.join(C.RAIZ, 'herramientas', 'cv.js'), 'grafo', 'actualizar'], { cwd: C.RAIZ, detached: true, stdio: 'ignore' }).unref();
    grafo = '\nPara ubicar código usa `node herramientas/cv.js grafo def|callers|callees|importers|outline X` (1-5 líneas) antes de leer archivos enteros; para ver el repo completo comprimido: `cv repomix` (o `cv repomix --tokens` para el árbol de tokens).'; } catch (_) {}
}
if (!txt) C.responder();
C.responder({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'Estado al iniciar (cv estado, corrido por un hook):\n' + txt + grafo } });

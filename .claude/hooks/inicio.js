#!/usr/bin/env node
// SessionStart: corre `cv estado` y se lo entrega a Claude como contexto de arranque.
const C = require('./comun'), cp = require('child_process');
const input = C.leerEntrada();
if (C.apagado('inicio') || input.source === 'compact') C.responder();
const r = cp.spawnSync(process.execPath, [C.path.join(C.RAIZ, 'herramientas', 'cv.js'), 'estado'], { cwd: C.RAIZ, encoding: 'utf8', timeout: 25000 });
const txt = ((r.stdout || '') + (r.stderr || '')).trim();
if (!txt) C.responder();
C.responder({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'Estado al iniciar (cv estado, corrido por un hook):\n' + txt } });

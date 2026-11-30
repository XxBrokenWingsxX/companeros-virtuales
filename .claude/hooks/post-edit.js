#!/usr/bin/env node
// PostToolUse (Edit|Write|MultiEdit): si el archivo es de app/, corre `cv chequeo`. Callado si todo está bien.
const C = require('./comun'), cp = require('child_process'), { resumir } = require('./resumen');
const input = C.leerEntrada();
if (!/^(Edit|Write|MultiEdit)$/.test(input.tool_name || '') || C.apagado('chequeo')) C.responder();
const f = C.path.resolve(input.cwd || C.RAIZ, (input.tool_input || {}).file_path || '');
const app = C.path.join(C.RAIZ, 'app') + C.path.sep;
if (!f.startsWith(app) || !/\.(m?js|html|css|json)$/.test(f) || /\/(node_modules|dist|instalador)\//.test(f)) C.responder();

C.fs.mkdirSync(C.TMP, { recursive: true });
const lock = C.path.join(C.TMP, 'chequeo.lock');
try { if (Date.now() - C.fs.statSync(lock).mtimeMs < 60000) C.responder(); } catch { /* sin candado */ }
C.fs.writeFileSync(lock, String(process.pid));
const r = cp.spawnSync(process.execPath, [C.path.join(C.RAIZ, 'herramientas', 'cv.js'), 'chequeo'], { cwd: C.RAIZ, encoding: 'utf8', timeout: 80000, maxBuffer: 1 << 24 });
try { C.fs.unlinkSync(lock); } catch { /* ya */ }
if (r.status === 0) C.responder();
const salida = (r.stdout || '') + (r.stderr || ''), res = resumir('cv chequeo', salida, { codigo: r.status });
const rel = C.path.relative(C.RAIZ, f);
const texto = res ? res.texto : salida.trim().split('\n').filter((l) => /✘|error|✖/i.test(l) || l.trim()).slice(-25).join('\n');
C.responder({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `cv chequeo falló después de editar ${rel}:\n${texto}` } });

#!/usr/bin/env node
// PostToolUse / PostToolUseFailure (Bash): lo que no envolvió pre-bash. En éxito reemplaza la salida larga por el resumen
// (updatedToolOutput); en fallo la doc no deja reemplazar, así que solo agrega el resumen como contexto.
const C = require('./comun'), { resumir } = require('./resumen');
const input = C.leerEntrada();
if (input.tool_name !== 'Bash' || C.apagado('resumen')) C.responder();
const cmd = (input.tool_input || {}).command || '';
if (C.sinRaw(cmd) || /envolver\.js/.test(cmd) || (input.tool_input || {}).run_in_background) C.responder();

if (input.hook_event_name === 'PostToolUseFailure') {
  if (input.is_interrupt) C.responder();
  const err = String(input.error || ''), m = /^Exit code (\d+)/.exec(err);
  const r = resumir(cmd, err.replace(/^Exit code \d+\n?/, ''), { codigo: m ? +m[1] : null });
  if (!r) C.responder();
  const log = C.guardarLog(err, cmd);
  C.responder({ hookSpecificOutput: { hookEventName: 'PostToolUseFailure', additionalContext: r.texto + `\n[salida completa: ${log}] (arriba va el texto original; léelo solo si el resumen no alcanza)` } });
}

const tr = input.tool_response;
const obj = tr && typeof tr === 'object' ? tr : { stdout: String(tr || ''), stderr: '', interrupted: false, isImage: false };
if (obj.isImage || obj.interrupted) C.responder();
const todo = [obj.stdout, obj.stderr].filter(Boolean).join('\n');
const log = C.guardarLog(todo, cmd), r = resumir(cmd, todo, { codigo: 0, log });
if (!r) { try { C.fs.unlinkSync(log); } catch { /* ya */ } C.responder(); }
C.responder({ hookSpecificOutput: { hookEventName: 'PostToolUse', updatedToolOutput: { ...obj, stdout: r.texto, stderr: '' } } });

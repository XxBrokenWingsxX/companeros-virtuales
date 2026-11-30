#!/usr/bin/env node
// PreToolUse (Bash): 1) guardia: bloquea lo que David no quiere que pase solo; 2) envoltorio: las órdenes largas conocidas
// se ejecutan con envolver.js, que solo devuelve el resumen (también cuando fallan; PostToolUse no puede acortar un fallo).
const C = require('./comun'), { evaluar, cwdEfectivo } = require('./reglas');

const LARGAS = /(^|[\s/])cv(\.js)?\s+(pruebas|armar|verificar-paquete|preparar|publicar|capturas|verificar-release|merge|nuevo)\b|\belectron-builder\b|\bnpm\s+(ci|install|test)\b|\bxvfb-run\b/;

function envolver(cmd, input) {
  if (C.apagado('envolver') || C.sinRaw(cmd) || input.run_in_background || /envolver\.js/.test(cmd)) return null;
  // Solo un "cd X &&" al comienzo: el cd se queda en la shell real y lo demás va envuelto.
  const m = /^(\s*cd\s+(?:"[^"]+"|'[^']+'|\S+)\s*&&\s*)([\s\S]+)$/.exec(cmd);
  const pre = m ? m[1] : '', cuerpo = m ? m[2] : cmd;
  if (/(^|\s)cd\s|&\s*$|<<|\bexec\b|\bsource\b|\bexport\b/.test(cuerpo)) return null; // cambiarían el estado de la shell o es de fondo
  if (!LARGAS.test(cuerpo)) return null;
  const b64 = Buffer.from(cuerpo, 'utf8').toString('base64');
  return `${pre}CV_ORIG_B64=${b64} node "${C.path.join(C.RAIZ, '.claude', 'hooks', 'envolver.js')}"`;
}

const input = C.leerEntrada();
if (input.tool_name !== 'Bash' || C.apagado('guardia') && C.apagado('envolver')) C.responder();
const ti = input.tool_input || {}, cmd = ti.command || '';

if (!C.apagado('guardia')) {
  const r = evaluar(cmd, input.cwd);
  if (!r.ok) C.responder({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: r.motivo } });
}
const nuevo = envolver(cmd, ti);
if (nuevo) C.responder({ hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: { ...ti, command: nuevo } } });
C.responder();

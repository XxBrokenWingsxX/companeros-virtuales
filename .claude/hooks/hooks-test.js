#!/usr/bin/env node
// Pruebas de los hooks: se les da una entrada de ejemplo (como la manda Claude Code) y se mira qué responden.
// node .claude/hooks/hooks-test.js     (o: node herramientas/cv.js hooks)
const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const RAIZ = path.resolve(__dirname, '..', '..'), H = (n) => path.join(__dirname, n);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-hooks-test-'));
let ok = 0, mal = 0;
const t = (nombre, cond, extra) => { if (cond) ok++; else { mal++; console.log('  ✘ ' + nombre + (extra ? '\n      ' + String(extra).slice(0, 400) : '')); } };
const correr = (script, entrada, env = {}) => {
  const r = cp.spawnSync(process.execPath, [H(script)], { input: JSON.stringify(entrada), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: RAIZ, CV_HOOKS_TMP: TMP, ...env }, timeout: 120000 });
  let json = null; try { json = r.stdout ? JSON.parse(r.stdout) : null; } catch { /* no es JSON */ }
  return { ...r, json, h: json && json.hookSpecificOutput };
};
const bash = (command, extra = {}) => ({ tool_name: 'Bash', cwd: RAIZ, tool_input: { command, ...extra.ti }, ...extra.top });
const veredicto = (command, cwd) => { const r = correr('pre-bash.js', { ...bash(command), cwd: cwd || RAIZ }, { CV_HOOKS_APAGAR: 'envolver' }); return r.h && r.h.permissionDecision === 'deny' ? 'deny' : 'ok'; };

// ── Guardia ──────────────────────────────────────────────────────────────
t('merge sin --ok-de-david se bloquea', veredicto('node herramientas/cv.js merge 26') === 'deny');
t('merge con --ok-de-david pasa', veredicto('node herramientas/cv.js merge 26 --ok-de-david --version 3.11.0') === 'ok');
t('merge dentro de cd && se bloquea', veredicto('cd /home/user/repo && node herramientas/cv.js merge 26') === 'deny');
t('gh api …/merge se bloquea', veredicto('gh api -X PUT repos/o/r/pulls/26/merge -f merge_method=squash') === 'deny');
t('gh api auto_merge se bloquea', veredicto('gh api -X PUT repos/o/r/pulls/26/ccr/auto_merge -f merge_method=squash') === 'deny');
t('gh release create se bloquea', veredicto('gh release create v1 foo.exe') === 'deny');
t('texto "cv merge" dentro de un mensaje de commit no estorba', veredicto('git commit -m "docs: cv merge 26 solo con --ok-de-david"') === 'ok');
t('texto "cv merge" dentro de un heredoc no estorba', veredicto('git commit -F - <<EOF\ncv merge 26\nEOF') === 'ok');
t('git push a main se bloquea', veredicto('git push origin main') === 'deny');
t('git push HEAD:main se bloquea', veredicto('git push origin HEAD:main') === 'deny');
t('git push de rama normal pasa', veredicto('git push -u origin claude/project-thread-eqgkfj') === 'ok');
t('electron-builder en el repo se bloquea', veredicto('npx electron-builder --win nsis') === 'deny');
t('npm run instalador en el repo se bloquea', veredicto('cd app && npm run instalador') === 'deny');
t('electron-builder en carpeta limpia pasa', veredicto('npx electron-builder --win nsis --publish never', '/tmp/cv-trabajo/armado-3.11.0') === 'ok');
t('electron-builder --publish always siempre se bloquea', veredicto('npx electron-builder --publish always', '/tmp/cv-trabajo/armado-3.11.0') === 'deny');
t('cv armar pasa', veredicto('node herramientas/cv.js armar') === 'ok');
t('cp manual a publicar/X.Y.Z se bloquea', veredicto('cp setup.exe publicar/3.11.0/') === 'deny');
t('split manual hacia publicar/X.Y.Z se bloquea', veredicto('split -b 20M -d setup.exe publicar/3.11.0/setup.part') === 'deny');
t('ls publicar/ pasa', veredicto('ls publicar/3.10.3') === 'ok');
t('CV_HOOKS=off apaga la guardia', correr('pre-bash.js', bash('node herramientas/cv.js merge 26'), { CV_HOOKS: 'off' }).stdout === '');

// ── Envoltorio (PreToolUse) ──────────────────────────────────────────────
const w = (c, ex) => correr('pre-bash.js', bash(c, ex));
const nuevo = (r) => r.h && r.h.updatedInput && r.h.updatedInput.command;
t('cv pruebas se envuelve', /envolver\.js/.test(nuevo(w('node herramientas/cv.js pruebas')) || ''));
t('el cd inicial se conserva fuera del envoltorio', /^cd \/tmp && CV_ORIG_B64=/.test(nuevo(w('cd /tmp && node herramientas/cv.js pruebas')) || ''));
t('el envoltorio conserva description y timeout', (() => { const r = w('node herramientas/cv.js pruebas', { ti: { description: 'x', timeout: 5000 } }); return r.h.updatedInput.description === 'x' && r.h.updatedInput.timeout === 5000; })());
t('comando corto (ls) no se envuelve', !nuevo(w('ls -la')));
t('en segundo plano no se envuelve', !nuevo(w('node herramientas/cv.js pruebas', { ti: { run_in_background: true } })));
t('CV_RAW=1 no se envuelve', !nuevo(w('CV_RAW=1 node herramientas/cv.js pruebas')));
t('con cd en medio no se envuelve', !nuevo(w('node herramientas/cv.js pruebas && cd x && ls')));

// ── Envolver de verdad ───────────────────────────────────────────────────
const envuelto = (cmd) => cp.spawnSync(process.execPath, [H('envolver.js')], { encoding: 'utf8', env: { ...process.env, CV_HOOKS_TMP: TMP, CV_ORIG_B64: Buffer.from(cmd).toString('base64') } });
let e = envuelto('for i in $(seq 1 600); do echo "línea $i"; done; echo "Error: ENOENT boom" >&2; exit 3');
t('envolver: conserva el código de salida', e.status === 3, e.status);
t('envolver: resume y dice que falló con código', /✘ falló \(código 3\)/.test(e.stdout), e.stdout);
t('envolver: la salida corta es mucho menor', e.stdout.split('\n').length < 40, e.stdout.split('\n').length);
t('envolver: guarda la salida completa y lo dice', (() => { const m = /salida completa: (\S+)\]/.exec(e.stdout); return m && fs.readFileSync(m[1], 'utf8').split('\n').length > 600; })());
t('envolver: muestra la línea del error', /ENOENT boom/.test(e.stdout), e.stdout);
e = envuelto('echo hola; echo adios >&2');
t('envolver: salida corta pasa tal cual', /hola/.test(e.stdout) && /adios/.test(e.stdout) && !/resumen cv/.test(e.stdout) && e.status === 0);
e = envuelto('seq 1 500');
t('envolver: éxito largo dice terminó bien', /✔ terminó bien/.test(e.stdout) && e.status === 0, e.stdout);

// ── Resumen de pruebas (formato de cv pruebas) ───────────────────────────
const { resumir } = require('./resumen');
const sal = ['▶ Corriendo 31 pruebas', ...Array.from({ length: 31 }, (_, i) => `  ${i === 7 ? '✘' : '✔'} pasos-x${i}.js   12 s  ok`), ...Array.from({ length: 30 }, (_, i) => 'ruido ' + i), '▶ Resumen', '  30 bien · 0 pasaron al repetir · 0 fallas de intermitentes conocidas · 1 fallas NUEVAS', '  ✘ pasos-gaming2.js', '      horas por juego con nombre bonito', '  Logs: /tmp/x'].join('\n');
const rp = resumir('node herramientas/cv.js pruebas', sal, { codigo: 1 });
t('resumen de pruebas: marca fallo y nombra la que falló', rp && /✘ falló/.test(rp.texto) && /pasos-gaming2\.js/.test(rp.texto) && /horas por juego/.test(rp.texto), rp && rp.texto);
t('resumen de pruebas: no arrastra el ruido', rp && !/ruido 5/.test(rp.texto));
const rl = resumir('cat app.log', Array.from({ length: 300 }, (_, i) => `2026-11-30T10:00:${i % 60}Z [warn] ratón colgado ${i}`).join('\n') + '\nTypeError: x is undefined', {});
t('resumen de log: agrupa repetidos', rl && /300×/.test(rl.texto) && /TypeError/.test(rl.texto), rl && rl.texto);
t('resumen: respeta el tope de tamaño', rl && rl.texto.length < 3600);

// ── PostToolUse / Failure (Bash) ─────────────────────────────────────────
const largo = Array.from({ length: 400 }, (_, i) => 'salida ' + i).join('\n');
let p = correr('post-bash.js', { ...bash('make todo'), hook_event_name: 'PostToolUse', tool_response: { stdout: largo, stderr: '', interrupted: false, isImage: false } });
t('post-bash: reemplaza salida larga con updatedToolOutput', p.h && p.h.updatedToolOutput && p.h.updatedToolOutput.stdout.split('\n').length < 30 && p.h.updatedToolOutput.interrupted === false, p.stdout.slice(0, 300));
p = correr('post-bash.js', { ...bash('ls'), hook_event_name: 'PostToolUse', tool_response: { stdout: 'a\nb', stderr: '', interrupted: false, isImage: false } });
t('post-bash: salida corta no se toca', p.stdout === '');
p = correr('post-bash.js', { ...bash('make todo'), hook_event_name: 'PostToolUseFailure', error: 'Exit code 2\n' + largo + '\nError: algo se rompió' });
t('post-bash: en fallo agrega resumen como contexto', p.h && p.h.hookEventName === 'PostToolUseFailure' && /falló \(código 2\)/.test(p.h.additionalContext) && /algo se rompió/.test(p.h.additionalContext), p.stdout.slice(0, 300));
p = correr('post-bash.js', { ...bash('make todo'), hook_event_name: 'PostToolUse', tool_response: { stdout: largo, stderr: '' } }, { CV_HOOKS_APAGAR: 'resumen' });
t('post-bash: apagable', p.stdout === '');

// ── Chequeo tras editar ──────────────────────────────────────────────────
const ed = (f) => ({ tool_name: 'Edit', cwd: RAIZ, tool_input: { file_path: f } });
t('post-edit: archivo fuera de app/ se ignora', correr('post-edit.js', ed(path.join(RAIZ, 'README.md'))).stdout === '');
t('post-edit: .png de app/ se ignora', correr('post-edit.js', ed(path.join(RAIZ, 'app/icon.png'))).stdout === '');
const real = path.join(RAIZ, 'app', 'package.json');
if (fs.existsSync(real)) { const r = correr('post-edit.js', ed(real)); t('post-edit: archivo de app/ corre chequeo y, si todo está bien, calla', r.status === 0 && (r.stdout === '' || /cv chequeo falló/.test(r.stdout)), r.stderr); }

// ── Inicio ───────────────────────────────────────────────────────────────
t('inicio: apagado no dice nada', correr('inicio.js', { source: 'startup' }, { CV_HOOKS_APAGAR: 'inicio' }).stdout === '');
t('inicio: en compactación no repite', correr('inicio.js', { source: 'compact' }).stdout === '');
const ini = correr('inicio.js', { source: 'startup' });
t('inicio: responde JSON con contexto de SessionStart', ini.h && ini.h.hookEventName === 'SessionStart' && /Estado al iniciar/.test(ini.h.additionalContext), ini.stdout.slice(0, 200) + ini.stderr);

// ── settings.json ────────────────────────────────────────────────────────
const s = JSON.parse(fs.readFileSync(path.join(RAIZ, '.claude', 'settings.json'), 'utf8'));
const cmds = Object.values(s.hooks).flat().flatMap((g) => g.hooks.map((h) => h.command));
t('settings.json: todos los hooks apuntan a scripts que existen', cmds.every((c) => fs.existsSync(path.join(__dirname, /hooks\/(\S+\.js)/.exec(c)[1]))), cmds.join('\n'));

console.log(`\nHooks: ${ok} bien · ${mal} mal`);
fs.rmSync(TMP, { recursive: true, force: true });
process.exit(mal ? 1 : 0);

#!/usr/bin/env node
// Corre el comando original (CV_ORIG_B64), manda TODA su salida a un log y muestra solo el resumen.
// Conserva el código de salida. Si la salida es corta, la muestra tal cual.
const C = require('./comun'), { resumir } = require('./resumen'), cp = require('child_process');
const cmd = Buffer.from(process.env.CV_ORIG_B64 || '', 'base64').toString('utf8');
if (!cmd) { console.error('envolver.js: falta CV_ORIG_B64'); process.exit(2); }
delete process.env.CV_ORIG_B64;
const log = C.guardarLog('', cmd), fd = C.fs.openSync(log, 'a');
const hijo = cp.spawn('bash', ['-c', 'exec 2>&1\n' + cmd], { stdio: ['inherit', fd, fd], env: process.env });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => hijo.kill(s));
hijo.on('close', (codigo, senal) => {
  C.fs.closeSync(fd);
  const cod = codigo === null ? 128 + ({ SIGINT: 2, SIGTERM: 15, SIGKILL: 9 }[senal] || 1) : codigo;
  const txt = C.fs.readFileSync(log, 'utf8'), r = resumir(cmd, txt, { codigo: cod, log });
  if (r) process.stdout.write(r.texto + '\n'); else { process.stdout.write(txt); try { C.fs.unlinkSync(log); } catch { /* ya */ } }
  process.exit(cod);
});

// Medición de rendimiento y fugas: CPU, memoria, cuadros por segundo y recursos 3D.
// Corre con: T=600 ../correr.sh pasos-perf.js   (PERF_CICLOS cambia la duración de la prueba de fugas)
const { app } = require('electron');
module.exports = async ({ ventanas, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  const dbg = overlay.webContents.debugger; dbg.attach('1.3');
  const heap = async () => { await dbg.sendCommand('HeapProfiler.collectGarbage'); await espera(300); await dbg.sendCommand('HeapProfiler.collectGarbage'); return (await dbg.sendCommand('Runtime.getHeapUsage')).usedSize / 1048576; };
  const info3d = () => O(`(() => { const r = __mascotas.__escena?.renderer?.info; return r ? { geo: r.memory.geometries, tex: r.memory.textures, prog: r.programs?.length, calls: r.render.calls, tris: r.render.triangles } : null })()`);
  const nodos = async () => (await dbg.sendCommand('Memory.getDOMCounters')).jsEventListeners;
  const medir = async (nombre, ms) => {
    app.getAppMetrics();   // reinicia la cuenta de CPU
    const c0 = await O(`__mascotas.cuadros`); const t0 = Date.now();
    await espera(ms);
    const c1 = await O(`__mascotas.cuadros`); const seg = (Date.now() - t0) / 1000;
    const m = app.getAppMetrics();
    const por = {}; let cpu = 0, ram = 0;
    for (const x of m) { const k = x.type === 'Tab' ? 'ventana' : x.type; por[k] = por[k] || { cpu: 0, ram: 0 }; por[k].cpu += x.cpu.percentCPUUsage; por[k].ram += x.memory.workingSetSize / 1024; cpu += x.cpu.percentCPUUsage; ram += x.memory.workingSetSize / 1024; }
    const fps = (c1 - c0) / seg;
    console.log('MEDIDA', JSON.stringify({ nombre, fps: +fps.toFixed(1), cpuTotal: +cpu.toFixed(1), ramMB: Math.round(ram), heapMB: +(await heap()).toFixed(1), d3: await info3d(), por: Object.fromEntries(Object.entries(por).map(([k, v]) => [k, { cpu: +v.cpu.toFixed(1), ram: Math.round(v.ram) }])) }));
  };
  const todas = await P(`app.inicio().then(d => d.ajustes.mascotas.map(m => m.id))`);
  const activar = (ids) => P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map(m => ({ ...m, activo: ${JSON.stringify(ids)}.includes(m.id) }))); })()`);
  // el panel abierto también cuenta; lo cerramos para medir lo que gasta normalmente
  panel.hide(); await espera(3000);
  await medir('3 mascotas, quietas, panel cerrado', 15000);
  await activar(todas); await espera(4000);
  await medir(`${todas.length} mascotas, panel cerrado`, 15000);
  await O(`__mascotas.pets.forEach(p => p.state !== 'sleep' && p.sleep?.())`); await espera(1500);
  await medir('todas dormidas', 10000);
  await P(`app.accion('esconder', true)`); await espera(1500);
  await medir('escondidas (ventana oculta)', 10000);
  await P(`app.accion('esconder', false)`); await espera(1500);
  // fugas: prender y apagar mascotas, partículas, globos, ropa, abrir y cerrar el panel
  const ciclos = Number(process.env.PERF_CICLOS || 30);
  const h0 = await heap(), d0 = await info3d(), l0 = await nodos();
  console.log('FUGAS inicio', h0.toFixed(1), 'MB', JSON.stringify(d0), 'listeners', l0);
  const pocas = todas.slice(0, 3);
  for (let i = 0; i < ciclos; i++) {
    await activar(i % 2 ? todas : pocas); await espera(900);
    await O(`__mascotas.pets.forEach((p, k) => { p.say?.('hola ' + ${i}, 1, true); __mascotas.burst?.('heart', p.x, p.top, 6); if (k % 2) p.jump?.(700, true); })`);
    if (i % 5 === 0) { panel.show(); await espera(700); await P(`document.querySelector('#menu button[data-tab="compu"]')?.click()`); await espera(500); panel.hide(); }
    await espera(700);
    if (i === Math.floor(ciclos / 2)) console.log('FUGAS mitad', (await heap()).toFixed(1), 'MB', JSON.stringify(await info3d()), 'listeners', await nodos());
  }
  await activar(todas); await espera(3000);
  const h1 = await heap(), d1 = await info3d(), l1 = await nodos();
  console.log('FUGAS fin', h1.toFixed(1), 'MB', JSON.stringify(d1), 'listeners', l1);
  console.log('RESUMEN fugas heap', (h1 - h0).toFixed(1), 'MB; geometrías', d0 && d1 ? d1.geo - d0.geo : '?', '; texturas', d0 && d1 ? d1.tex - d0.tex : '?', '; listeners', l1 - l0);
  await medir(`${todas.length} mascotas tras la prueba`, 10000);
  dbg.detach();
};

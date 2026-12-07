// node pruebas/ritmo-test.js — detector de beat con señal sintética (bpm conocido, error <5 %). Sin Electron.
(async () => {
  const { crearDetector } = await import('../renderer/beat.js');
  let fallas = 0; const ok = (c, m, x = '') => { console.log(c ? 'OK  ' : 'FALLA', m, c ? '' : x); if (!c) fallas++; };
  // envolvente a 60 Hz: pulso de graves en cada beat que decae, más ruido bajito
  const corre = (bpm, seg = 20, ruido = 0.01, hz = 60) => {
    const d = crearDetector(); const per = 60000 / bpm; let ultimo = null, seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let t = 0; t < seg * 1000; t += 1000 / hz) {
      const fase = t % per, nivel = 0.05 + 0.35 * Math.exp(-fase / 60) + rnd() * ruido;
      ultimo = d.paso(nivel, t).bpm ?? ultimo;
    }
    return ultimo;
  };
  for (const b of [80, 100, 120, 128, 140, 160]) { const r = corre(b); ok(r && Math.abs(r - b) / b < 0.05, `${b} bpm → ${r}`); }
  ok(corre(120, 20, 0.03) && Math.abs(corre(120, 20, 0.03) - 120) < 6, 'con más ruido sigue cerca de 120');
  ok(corre(120, 20, 0.003) !== null && corre(60, 20) > 69, '60 bpm se dobla a rango 70–180: ' + corre(60, 20));
  const d = crearDetector(); let g = 0; for (let t = 0; t < 10000; t += 16) if (d.paso(0.001, t).golpe) g++;
  ok(g === 0, 'silencio → sin golpes');
  const d2 = crearDetector(); let b2 = null; for (let t = 0; t < 10000; t += 16) b2 = d2.paso(0.15, t).bpm ?? b2;
  ok(b2 === null, 'volumen constante → sin bpm (cae al estimado)');
  const t0 = Date.now(), d3 = crearDetector(); for (let i = 0; i < 200000; i++) d3.paso(Math.random() * .3, i * 16);
  ok(Date.now() - t0 < 500, 'rápido: 200k pasos en ' + (Date.now() - t0) + ' ms');
  console.log(fallas ? 'HAY FALLAS ' + fallas : 'TODO BIEN'); process.exit(fallas ? 1 : 0);
})();

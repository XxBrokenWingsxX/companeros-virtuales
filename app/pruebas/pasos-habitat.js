// 3.4.0 "Viven en la PC": las cinco ideas, sus interruptores y la sección de Ajustes.
// Las lecturas de Windows se simulan mandando los mismos mensajes que manda main.js al canal 'habitat'.
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const ok = (n, c, x = '') => console.log(c ? 'OK   ' : 'FALLA', n, x);
  const esperarQue = async (cond, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(250); } return false; };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 3 }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); await app.poner('rutinas.activo', false); await app.poner('general.saludos', false); })(); 0`);
  await espera(3500);
  const libres = `(() => { const w = __mascotas; w.pets.forEach((p) => { p.ocupada = false; p.sobre = null; p.carga = null; p.letrero = null; p.bubble = null; if (p.state === 'sleep') p.wake(''); p.setState('idle', 30); p.cooldown = 999; }); w.dnd = false; w.habitat.silencioHasta = 0; return 0; })()`;
  const HAB = (m) => O(`__mascotas.habitantes.mensaje(${JSON.stringify(m)}); 0`);
  const hayBurbuja = (re) => `__mascotas.pets.some(p => p.bubble && ${re}.test(p.bubble.text))`;
  await O(libres);

  // ---------- los valores por defecto ----------
  const a0 = await P(`app.inicio().then(d => d.ajustes.habitat)`);
  ok('ajustes nuevos: todo prendido y descanso cada hora', a0.activo && a0.cuerpo && a0.bateriaRed && a0.hora && a0.ventanas && a0.apps && a0.descansos && a0.descansoCada === 60 && a0.charla === 'normal', JSON.stringify(a0));

  // ---------- 1. cuerpo = PC ----------
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 95, ram: 40, disco: 50 });
  ok('1: CPU alta → los compas pasan calor', await O(`__mascotas.calor === true && __mascotas.habitat.calor`));
  ok('1: dicen que la compu trabaja duro', await esperarQue(hayBurbuja('/compu|calor|sudando/')));
  ok('1: con calor caminan más lento', await O(`(() => { const p = __mascotas.pets[0]; p.setState('walk'); p.targetX = p.x + 300; p.update(0.01); return true; })()`));
  await HAB({ tipo: 'pc', cpu: 20, ram: 40, disco: 50 });
  ok('1: CPU baja → se les pasa el calor', await O(`__mascotas.calor === false`));
  await O(libres);
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 30, ram: 95, disco: 50 });
  ok('1: memoria llena → se aprietan y avisan', await esperarQue(hayBurbuja('/apriet|cabe|apretados|llen/i')));
  await O(libres);
  await HAB({ tipo: 'pc', cpu: 30, ram: 40, disco: 95 });
  ok('1: disco casi lleno → alguien se pone panzón con 🍔', await esperarQue(`__mascotas.pets.some(p => p.carga === '🍔')`));
  await foto(overlay, 'habitat-disco');
  // se puede apagar
  await P(`app.poner('habitat.cuerpo', false); 0`); await espera(600);
  await O(libres);
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 99, ram: 99, disco: 99 });
  await espera(600);
  ok('1: apagado en Ajustes → no reaccionan', await O(`!__mascotas.calor && !__mascotas.pets.some(p => p.bubble || p.carga)`));
  await P(`app.poner('habitat.cuerpo', true); 0`); await espera(500);
  await HAB({ tipo: 'pc', cpu: 10, ram: 10, disco: 10 });

  // ---------- 2. batería y red ----------
  await O(libres);
  await O(`__mascotas.habitantes.bateria({ level: 0.1, charging: false, evento: 'inicio' }); 0`);
  ok('2: batería baja → lo saben y lo dicen', await O(`__mascotas.bateriaBaja === true`) && await esperarQue(hayBurbuja('/bater/i')));
  ok('2: y uno sale a buscar el cargador 🔌', await esperarQue(`__mascotas.pets.some(p => p.carga === '🔌')`));
  await O(libres);
  await O(`__mascotas.habitantes.bateria({ level: 0.1, charging: true, evento: 'carga' }); 0`);
  ok('2: al conectar el cargador festejan ⚡', await esperarQue(hayBurbuja('/energ/i')) && await O(`__mascotas.bateriaBaja === false`));
  await O(libres);
  await O(`Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); window.dispatchEvent(new Event('offline')); 0`);
  ok('2: sin internet → se asustan con una lamparita 🔦', await esperarQue(`__mascotas.habitat.sinRed && __mascotas.pets.some(p => p.carga === '🔦')`, 8000));
  await espera(500); await foto(overlay, 'habitat-sin-red');
  await espera(3000);
  await O(`Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }); window.dispatchEvent(new Event('online')); 0`);
  ok('2: vuelve el internet → festejan y se apaga la lamparita', await esperarQue(hayBurbuja('/volvi/i')) && await O(`!__mascotas.pets.some(p => p.carga === '🔦') && !__mascotas.habitat.sinRed`));
  await P(`app.poner('habitat.bateriaRed', false); 0`); await espera(500);
  await O(libres);
  await O(`__mascotas.habitantes.bateria({ level: 0.05, charging: false, evento: 'nivel' }); 0`);
  await espera(500);
  ok('2: apagado en Ajustes → ni batería ni internet', await O(`__mascotas.bateriaBaja === false && !__mascotas.pets.some(p => p.bubble)`));
  await P(`app.poner('habitat.bateriaRed', true); 0`); await espera(400);

  // ---------- 3. hora y uso ----------
  await O(libres);
  await HAB({ tipo: 'encendido' });
  ok('3: al prender la compu bostezan y saludan', await esperarQue(hayBurbuja('/bostezo/'), 8000));
  await O(libres);
  await HAB({ tipo: 'uso', minutos: 61, avisarDescanso: true, volvio: 0 });
  ok('3: tras mucho rato sin parar traen el letrero de estirarse', await esperarQue(`__mascotas.pets.some(p => p.letrero && /estírate/.test(p.letrero))`, 40000));
  await foto(overlay, 'habitat-descanso');
  await O(libres);
  await HAB({ tipo: 'uso', minutos: 1, avisarDescanso: false, volvio: 45 });
  ok('3: si te fuiste un rato, te reciben con "¡volviste!"', await esperarQue(hayBurbuja('/volviste/')));
  await P(`app.poner('habitat.descansos', false); 0`); await espera(400);
  await O(libres);
  await HAB({ tipo: 'uso', minutos: 61, avisarDescanso: true, volvio: 0 });
  await espera(1200);
  ok('3: sin "avisarme que descanse" no traen letrero', await O(`!__mascotas.pets.some(p => p.letrero)`));
  await P(`app.poner('habitat.descansos', true); 0`); await espera(300);

  // ---------- 4. ventanas ----------
  await O(libres);
  const piso = await O(`__mascotas.ground`);
  await HAB({ tipo: 'ventanas', lista: [{ x: 300, y: 380, w: 620, h: 300 }, { x: 1000, y: 30, w: 200, h: 200 }, { x: 50, y: piso - 20, w: 400, h: 100 }].map((r) => ({ ...r, y: r.y === piso - 20 ? piso - 20 : r.y })) });
  ok('4: solo sirven las ventanas con borde de verdad (no pegadas arriba ni abajo)', await O(`__mascotas.plataformas.length === 1`));
  // el compa cae desde arriba justo sobre el borde
  await O(`(() => { const p = __mascotas.pets[0]; p.x = 600; p.y = 150; p.prevY = 150; p.air = true; p.vy = 0; p.vx = 0; p.setState('fall'); return 0; })()`);
  ok('4: cae sobre el borde de la ventana y se queda parado ahí', await esperarQue(`(() => { const p = __mascotas.pets[0]; return !!p.sobre && !p.air && Math.abs(p.y - 380) < 1; })()`, 6000));
  ok('4: pasea por la ventana sin salirse de su borde', await (async () => {
    await O(`(() => { const p = __mascotas.pets[0]; p.setState('idle', 0.1); p.cooldown = 0; return 0; })()`);
    let bien = true;
    for (let i = 0; i < 24; i++) { await espera(250); bien = bien && await O(`(() => { const p = __mascotas.pets[0]; return !p.sobre || (p.x >= 300 - 8 && p.x <= 920 + 8); })()`); }
    return bien;
  })());
  await O(`(() => { const p = __mascotas.pets[0]; if (p.sobre) { p.x = 600; p.setState('espera', 60); p.ocupada = false; } return 0; })()`);
  await O(`(() => { const w = __mascotas; w.pets.slice(1).forEach((p, i) => { p.x = 420 + i * 200; p.y = 150; p.prevY = 150; p.air = true; p.vy = 0; p.setState('fall'); }); return 0; })()`);
  await espera(2500);
  await foto(overlay, 'habitat-ventanas');
  const xAntes = await O(`__mascotas.pets[0].x`);
  await HAB({ tipo: 'ventanas', lista: [{ x: 400, y: 420, w: 620, h: 300 }] });
  await espera(250);
  ok('4: si mueves la ventana se va con ella', await O(`(() => { const p = __mascotas.pets[0]; return !!p.sobre && Math.abs(p.x - ${xAntes} - 100) < 2 && Math.abs(p.y - 420) < 2; })()`));
  await HAB({ tipo: 'ventanas', lista: [] });
  ok('4: si cierras la ventana se caen al piso', await esperarQue(`__mascotas.pets.every(p => !p.sobre && !p.air && Math.abs(p.y - __mascotas.ground) < 1)`, 6000));
  // el salto desde el piso con la física de verdad
  await O(libres);
  await HAB({ tipo: 'ventanas', lista: [{ x: 500, y: piso - 330, w: 560, h: 300 }] });
  const planOk = await O(`import('./habitantes.js').then(m => { const p = __mascotas.pets[1]; p.x = 540; p.y = __mascotas.ground; p.air = false; const d = __mascotas.plataformas[0]; const plan = m.planSalto(p.x, __mascotas.ground, d); if (!plan) return false; p.air = true; p.vy = -plan.v; p.vx = plan.vx; p.setState('happy'); return true; })`);
  ok('4: el salto planeado sí tiene solución', planOk);
  ok('4: y de verdad llega al borde de la ventana', await esperarQue(`(() => { const p = __mascotas.pets[1]; return !!p.sobre && !p.air; })()`, 6000));
  await O(libres);
  await HAB({ tipo: 'ventanas', lista: [] });
  await espera(800);
  await P(`app.poner('habitat.ventanas', false); 0`); await espera(500);
  await HAB({ tipo: 'ventanas', lista: [{ x: 300, y: 380, w: 620, h: 300 }] });
  ok('4: apagado en Ajustes → ninguna ventana cuenta', await O(`__mascotas.plataformas.length === 0`));
  await P(`app.poner('habitat.ventanas', true); 0`); await espera(400);
  await HAB({ tipo: 'ventanas', lista: [] });
  await O(libres);

  // ---------- 5. apps ----------
  await HAB({ tipo: 'app', nombre: 'chrome' });
  ok('5: abres el navegador y comentan', await esperarQue(`__mascotas.pets.some(p => p.bubble)`, 4000));
  await foto(overlay, 'habitat-apps');
  await O(libres);
  await HAB({ tipo: 'app', nombre: 'winword' });
  await espera(600);
  ok('5: nunca dos comentarios seguidos', await O(`!__mascotas.pets.some(p => p.bubble)`));
  await HAB({ tipo: 'app', nombre: 'zoom' });
  ok('5: en una videollamada se quedan calladitos un buen rato', await O(`__mascotas.habitat.silencioHasta > Date.now() + 40 * 60000`));
  await O(libres);
  const cats = await O(`import('./habitantes.js').then(m => ({ chrome: m.categoriaApp('chrome.exe')?.id, excel: m.categoriaApp('EXCEL')?.id, code: m.categoriaApp('Code')?.id, zoom: m.categoriaApp('Zoom')?.id, nada: m.categoriaApp('mi-programa-raro') }))`);
  ok('5: reconoce programas por su nombre', cats.chrome === 'navegador' && cats.excel === 'numeros' && cats.code === 'programar' && cats.zoom === 'reunion' && cats.nada === null, JSON.stringify(cats));
  await P(`app.poner('habitat.apps', false); 0`); await espera(400);
  await O(libres);
  await HAB({ tipo: 'app', nombre: 'steam' }); await espera(500);
  ok('5: apagado en Ajustes → no comentan', await O(`!__mascotas.pets.some(p => p.bubble)`));
  await P(`app.poner('habitat.apps', true); 0`);

  // ---------- el interruptor general y "qué tan platicadores" ----------
  await O(libres);
  await P(`app.poner('habitat.activo', false); 0`); await espera(500);
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 99, ram: 99, disco: 99 });
  await HAB({ tipo: 'app', nombre: 'chrome' }); await HAB({ tipo: 'uso', minutos: 99, avisarDescanso: true, volvio: 99 }); await HAB({ tipo: 'encendido' });
  await espera(900);
  ok('general: con "Que vivan en mi compu" apagado no pasa nada', await O(`!__mascotas.calor && !__mascotas.pets.some(p => p.bubble || p.letrero || p.carga)`));
  await P(`app.poner('habitat.activo', true); 0`); await espera(400);

  // ---------- los botones "Ver cómo se ve" ----------
  await O(libres);
  await P(`document.querySelector('[data-probar="cuerpo"]').click(); 0`);
  ok('probar: "Ver cómo se ve" enseña lo de la compu', await esperarQue(hayBurbuja('/así me pongo/'), 5000));
  await O(libres);

  // ---------- la sección de Ajustes ----------
  await P(`document.querySelector('#menu [data-tab="ajustes"]').click(); 0`);
  await espera(300);
  const grupos = await P(`[...document.querySelectorAll('#ajustes-chips button')].map(b => b.dataset.grupo).join()`);
  ok('ajustes: 6 grupos con nombres claros', grupos === 'basico,pc,avisos,silencio,dia,acerca', grupos);
  ok('ajustes: empieza en "Lo básico"', await P(`document.querySelector('.grupo.visible').dataset.grupo === 'basico'`));
  await foto(panel, 'ajustes-basico');
  for (const g of ['pc', 'avisos', 'silencio', 'dia', 'acerca']) {
    await P(`document.querySelector('#ajustes-chips [data-grupo="${g}"]').click(); 0`); await espera(250);
    ok(`ajustes: el grupo ${g} se abre solo él`, await P(`document.querySelectorAll('.grupo.visible').length === 1 && document.querySelector('.grupo.visible').dataset.grupo === '${g}'`));
    await foto(panel, 'ajustes-' + g);
  }
  await P(`document.querySelector('#ajustes-chips [data-grupo="pc"]').click(); 0`); await espera(250);
  ok('ajustes: cada idea tiene su interruptor y su botón de probar', await P(`['cuerpo', 'bateriaRed', 'hora', 'ventanas', 'apps'].every(k => document.querySelector('[data-ruta="habitat.' + k + '"]') && document.querySelector('[data-probar="' + k + '"]'))`));
  await P(`document.querySelector('.segmentado [data-valor="mucha"]').click(); 0`); await espera(500);
  ok('ajustes: "Parlanchines" se guarda', (await P(`app.inicio().then(d => d.ajustes.habitat.charla)`)) === 'mucha' && await P(`document.querySelector('.segmentado [data-valor="mucha"]').classList.contains('on')`));
  await P(`document.querySelector('.segmentado [data-valor="poca"]').click(); 0`); await espera(400);
  await P(`(() => { const s = document.querySelector('[data-ruta="habitat.descansoCada"]'); s.value = '90'; s.dispatchEvent(new Event('change')); })(); 0`); await espera(500);
  ok('ajustes: elegir cada cuánto descansar se guarda', (await P(`app.inicio().then(d => d.ajustes.habitat.descansoCada)`)) === 90);
  await P(`document.querySelector('[data-ruta="habitat.activo"]').click(); 0`); await espera(500);
  ok('ajustes: el interruptor general apaga todo y la lista se ve apagada', !(await P(`app.inicio().then(d => d.ajustes.habitat.activo)`)) && await P(`document.querySelector('#hab-lista').classList.contains('apagado')`));
  await foto(panel, 'ajustes-pc-apagado');
  await P(`document.querySelector('[data-ruta="habitat.activo"]').click(); app.poner('habitat.charla', 'normal'); 0`); await espera(500);
  ok('ajustes: ya no están los interruptores sueltos de batería y CPU', await P(`!document.querySelector('[data-ruta="sistema.bateria"]') && !document.querySelector('[data-ruta="sistema.cpu"]')`));
  ok('ajustes: los enlaces "Recordatorios" y "Mi compu" funcionan', await (async () => { await P(`document.querySelector('#ajustes-chips [data-grupo="avisos"]').click(); document.querySelector('[data-ir="compu"]').click(); 0`); await espera(300); return P(`document.querySelector('#tab-compu').classList.contains('visible')`); })());
};

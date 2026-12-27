// Fase 1 (Vida): niveles y premios, rutinas en un día simulado, celos, abrazos y abrazo grupal.
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('fechas.disfraces', false).then(() => 0)`); await O(`(__mascotas.disfraz = null, 0)`);  // sin disfraz de temporada (en diciembre tapa premios/ropa)
  // 5 mascotas, sin juguetes que estorben
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 5 }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })(); 0`);
  await espera(4000);
  const reloj = (hhmm) => O(`(() => { const [h, m] = '${hhmm}'.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); __mascotas.relojExtra = d - Date.now(); return 0; })()`);
  const esperarQue = async (cond, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(400); } return false; };
  const esperarP = async (cond, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await P(cond)) return true; await espera(400); } return false; };
  // las rutinas del día tienen un volado por revisión (Math.random < 0.15): se fija a «siempre sale» para esperar condiciones y no suerte ni cuadros por segundo
  const volado = (si) => O(si ? `(() => { window.__rnd ||= Math.random; Math.random = () => 0.001; return 0; })()` : `(() => { if (window.__rnd) Math.random = window.__rnd; return 0; })()`);
  const libres = `__mascotas.pets.forEach(p => { p.ocupada = false; if (p.state === 'sleep') p.wake(); p.setState('idle', 1); p.cooldown = 999; })`;

  // ---------- rutinas en un día simulado ----------
  await O(`(() => { const w = __mascotas; w.dnd = false; w.protector = false; w.juego = null; return 0; })()`);   // que nada pare las rutinas
  await volado(true);
  // en CI lento el tiempo del mundo corre más despacio que el real y la tacita dura 4 s del mundo: un vigía en la página anota si alguna vez se vio la tacita
  await O(`(() => { window.__tacita = false; clearInterval(window.__vigiaTacita); window.__vigiaTacita = setInterval(() => { if (__mascotas.pets.some(p => p.carga === '☕' && p.state === 'comer')) window.__tacita = true; }, 50); return 0; })()`);
  await reloj('08:05'); await O(libres + '; 0');
  const tacita = await esperarQue(`window.__tacita === true`, 60000);
  ok('desayuno: alguna desayuna con tacita', tacita);
  if (!tacita) console.log('DIAG desayuno:', JSON.stringify(await O(`({ hora: __mascotas.ahora().toString(), listo: __mascotas.listo, dnd: __mascotas.dnd, protector: __mascotas.protector, juego: !!__mascotas.juego, pomodoro: __mascotas.pomodoro, rut: __mascotas.ajustes?.rutinas, rnd: Math.random() , pets: __mascotas.pets.map(p => [p.state, p.free(), p.oculto, p.ocupada, !!p.cfg.id, JSON.stringify(__mascotas.vida.pets[p.cfg.id]?.rutinas || null)]) })`)));
  ok('el desayuno se anota (una vez al día)', await esperarQue(`Object.values(__mascotas.vida.pets).some(v => v.rutinas?.desayuno === __mascotas.ahora().toDateString())`, 10000));
  await reloj('15:10'); await O(libres + '; 0');
  ok('siesta: alguna se duerme a su hora', await esperarQue(`__mascotas.pets.some(p => p.state === 'sleep' && p.siestaHasta > Date.now())`, 60000));
  await reloj('22:10'); await espera(1500);
  ok('piyama: de noche todas traen gorro de dormir', await O(`__mascotas.piyama && __mascotas.pets.every(p => p.ropa().includes('gorroDormir'))`));
  await O(libres + '; 0');
  ok('piyama: alguna avisa que ya se la puso', await esperarQue(`Object.values(__mascotas.vida.pets).some(v => v.rutinas?.piyama === __mascotas.ahora().toDateString())`, 60000));
  await volado(false);
  await reloj('11:00'); await espera(1500);
  ok('de día ya no hay piyama', await O(`!__mascotas.piyama && __mascotas.pets.filter(p => p.state !== 'sleep').every(p => !p.ropa().includes('gorroDormir'))`));
  await O(libres + '; 0');

  // ---------- niveles ----------
  const xp0 = await O(`__mascotas.nivel(__mascotas.pets[0]).xp`);
  await O(`__mascotas.pets[0].poke(); 0`); await espera(300);
  ok('un toque da puntos', await esperarQue(`__mascotas.nivel(__mascotas.pets[0]).xp === ${xp0 + 1}`, 5000));
  await O(`for (let i = 0; i < 40; i++) __mascotas.ganar(__mascotas.pets[1], 1, 'toque'); 0`);
  ok('los toques tienen tope por hora', (await O(`__mascotas.nivel(__mascotas.pets[1]).xp`)) <= 12 + 3 + 5);
  await O(`(() => { window.__nivel5 = false; clearInterval(window.__vigiaNivel); window.__vigiaNivel = setInterval(() => { if (/Nivel 5/.test(__mascotas.pets[0].bubble?.text || '')) window.__nivel5 = true; }, 50); return 0; })()`);   // la burbuja dura pocos segundos del mundo: un vigía la anota
  await O(`__mascotas.ganar(__mascotas.pets[0], 260, 'prueba'); 0`); await espera(1200);
  const n0 = await O(`__mascotas.nivel(__mascotas.pets[0])`);
  ok('sube de nivel', n0.nivel === 5, JSON.stringify(n0));
  ok('festeja y dice qué desbloqueó', await esperarQue(`window.__nivel5 === true`, 15000));
  ok('el nivel queda guardado', await O(`__mascotas.vida.pets[__mascotas.pets[0].cfg.id].nivel === 5`));
  ok('vida.json guarda los puntos', await esperarP(`app.vida().then(v => Object.values(v.pets).some(x => x.xp >= 260))`));   // el guardado espera 1.5 s: se espera a que ocurra, no un tiempo fijo

  // ---------- premios en todas las especies ----------
  const todas = await P(`app.inicio().then(d => d.ajustes.mascotas.map(m => m.id))`);
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map(m => ({ ...m, activo: true }))); })(); 0`);
  await espera(4000);
  await reloj('12:00');
  const fila = `(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.x = 110 + i * 190; p.y = w.ground; p.air = false; p.vx = 0; p.setState('espera', 999); p.ocupada = true; p.dir = 1; p.bubble = null; }); return 0; })()`;
  for (const premio of ['corona', 'capita', 'alitas', 'aureola']) {
    await O(`__mascotas.pets.forEach(p => { p.cfg.premio = '${premio}'; p.cfg.accesorio = '${premio === 'capita' ? 'bufanda' : 'ninguno'}'; }); 0`);
    await O(fila); await espera(900);
    ok(`premio ${premio} se pone en todas`, await O(`__mascotas.pets.every(p => p.ropa().includes('${premio}'))`));
    await foto(overlay, 'premio-' + premio);
  }
  await O(`__mascotas.pets.forEach(p => { p.cfg.premio = 'corona'; p.cfg.accesorio = 'gorrito'; }); 0`);
  ok('la corona no va encima del gorrito', await O(`__mascotas.pets.every(p => !p.ropa().includes('corona') && p.ropa().includes('gorrito'))`));
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 5, premio: 'ninguno', accesorio: 'ninguno' }))); })(); 0`);
  await espera(3500);
  await O(`__mascotas.pets.forEach(p => { p.ocupada = false; p.setState('idle', 1); p.cooldown = 999; }); 0`);

  // ---------- celos ----------
  await O(`(() => { const [a, b] = __mascotas.pets; a.x = 400; b.x = 1100; for (let i = 0; i < 7; i++) __mascotas.carino(a); __mascotas.pets.forEach(p => p.proximosCelos = 0); __mascotas.__vida.revisarCelos(); return 0; })()`);
  const celosa = await O(`__mascotas.pets.findIndex(p => p.celosa)`);
  ok('a la que no le haces caso se pone celosa', celosa > 0);
  ok('va hacia la consentida', await O(`__mascotas.pets[${celosa}].state === 'walk' && __mascotas.pets[${celosa}].targetX != null`));
  await O(`__mascotas.pets[${celosa}].poke(); 0`); await espera(400);
  ok('si le haces caso se le pasa', await O(`!__mascotas.pets[${celosa}].celosa && /celos|perdono|así sí/.test(__mascotas.pets[${celosa}].bubble?.text || '')`));

  // ---------- abrazo entre amigas ----------
  await O(libres + '; 0'); await espera(500);
  const xpA = await O(`__mascotas.nivel(__mascotas.pets[2]).xp`);
  // el abrazo necesita que las dos lleguen caminando; en una máquina lenta puede tardar o interrumpirse: se intenta hasta 3 veces, cada una con su espera por condición
  let abrazadas = false;
  for (let i = 0; i < 3 && !abrazadas; i++) {
    await O(libres + '; 0'); await esperarQue(`__mascotas.pets[2].free() && __mascotas.pets[3].free()`, 10000);
    await O(`(() => { const [, , a, b] = __mascotas.pets; a.x = 500; b.x = 800; a.cooldown = b.cooldown = 0; __mascotas.__vida.abrazar(a, b); return 0; })()`);
    abrazadas = await esperarQue(`/abrazo/.test(__mascotas.pets[2].bubble?.text || __mascotas.pets[3].bubble?.text || '')`, 15000);
  }
  ok('se abrazan (corazones y burbuja)', abrazadas);
  ok('el abrazo da puntos', await esperarQue(`__mascotas.nivel(__mascotas.pets[2]).xp >= ${xpA + 2}`, 15000));
  ok('después del abrazo quedan libres', await esperarQue(`!__mascotas.pets[2].ocupada && !__mascotas.pets[3].ocupada`, 8000));

  // ---------- abrazo grupal ----------
  await O(libres + '; 0');
  await O(`(() => { const ps = __mascotas.pets.slice(0, 3); ps.forEach((p, i) => { p.x = 600 + i * p.w * 0.5; p.y = __mascotas.ground; p.air = false; p.setState('idle', 5); }); __mascotas.ultimoArrastre = Date.now(); return 0; })()`);
  ok('abrazo grupal al juntar 3', await esperarQue(`__mascotas.pets.some(p => /abrazo grupal/.test(p.bubble?.text || ''))`, 5000));
  await foto(overlay, 'abrazo-grupal');
  ok('sin juntarlas a mano no hay abrazo grupal', await O(`__mascotas.ultimoArrastre === 0`));

  // ---------- panel ----------
  panel.show(); await espera(800);
  await P(`document.querySelector('#menu button[data-tab="mascotas"]').click(); 0`); await espera(5800);
  const txt = await P(`[...document.querySelectorAll('.tarjeta .nivel .num')].map(e => e.textContent).join(',')`);
  ok('tarjetas muestran el nivel', /Nivel 5/.test(txt), txt);
  await P(`document.querySelector('.tarjeta .acciones button').click(); 0`); await espera(1200);
  const modal = await P(`(() => { const bs = [...document.querySelectorAll('#modal-contenido .opciones')].at(-4)?.querySelectorAll('button') || []; return [...bs].map(b => (b.disabled ? 'X ' : '') + b.textContent); })()`);
  ok('premios desbloqueados se pueden elegir', modal.some((t) => /^👑 Corona/.test(t)) && modal.some((t) => /^🪽 Alitas/.test(t)), JSON.stringify(modal));
  ok('premios bloqueados se ven con candado', modal.some((t) => /^X 🔒 😇 Aureola \(nivel 7\)/.test(t)));
  await foto(panel, 'panel-premios');
  await P(`[...document.querySelectorAll('#modal-contenido .opciones button')].find(b => /Capita/.test(b.textContent)).click(); 0`); await espera(300);
  await P(`[...document.querySelectorAll('#modal-contenido .pie button')].at(-1).click(); 0`); await espera(1500);
  ok('se guarda el premio elegido', await P(`app.inicio().then(d => d.ajustes.mascotas[0].premio === 'capita')`));
  await P(`document.querySelector('#menu button[data-tab="ajustes"]').click(); 0`); await espera(600);
  ok('ajustes de rutinas visibles', await P(`!!document.querySelector('[data-ruta="rutinas.desayuno"]')?.value`));
  console.log('RESUMEN', res.filter(Boolean).length, '/', res.length);
};

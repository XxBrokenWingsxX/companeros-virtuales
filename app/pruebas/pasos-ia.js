// IA de convivencia (2.2): choques, saltos, cuidado con la caída y apartarse del cursor.
// Corre con:  PASOS=./pasos-ia.js node prueba.js  (dentro de electron, ver prueba.js). FOTOS=1 saca capturas.
module.exports = async ({ ventanas, foto, js, espera }) => {
  const LENTO = Number(process.env.CV_LENTO) || 2.5;   // los bucles esperan hasta LENTO veces más de lo normal (cortan al cumplirse): en máquinas lentas el juego avanza menos por segundo
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`app.poner('fechas.disfraces', false).then(() => 0)`); await O(`(__mascotas.disfraz = null, 0)`);  // sin disfraz de temporada (en diciembre tapa premios/ropa)
  panel?.hide(); await espera(500);
  const res = []; const ok = (n, c, x = '') => { res.push(!!c); console.log(c ? 'OK   ' : 'FALLA', n, x); };
  const FOTOS = !!process.env.FOTOS;

  await O(`(() => {
    const W = __mascotas, ia = W.ia;
    const K = (k) => W.pets.find((p) => p.kind === k);
    window.__t = {
      W, ia, K,
      colocar(p, x, estado = 'idle') {
        p.x = x; p.y = W.ground; p.air = false; p.vx = 0; p.vy = 0; p.dragged = false; p.ocupada = false; p.oculto = false;
        p.rumbo = null; p.cruzando = null; p.bubble = null; p.pendingSay = null; p.endMode(); p.expr = 'normal'; p.mimoAcum = 0;
        p.cdApartar = 0; p.cdCursor = 0; p.cdCuriosa = 0; p.cooldown = 999;   // sin charlas ni panzazos espontáneos
        p.energy = 0.9; p.hambre = 0.1; p.dir = 1;
        p.setState(estado, 999);
      },
      camina(p, x, hurry = 2) { p.setState('walk'); p.targetX = x; p.hurry = hurry; },
      mueve(x, y) { window.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, buttons: 0 })); },
      limpia() { W.iaForzar = null; W.general.convivencia = true; W.general.dejanPasar = true; ia.pares.clear(); },
      snap() { return W.pets.map((p) => ({ k: p.kind, x: Math.round(p.x), y: Math.round(p.y), air: p.air, st: p.state, say: p.bubble?.text || '' })); },
    };
    // los demás se estacionan lejos y quietos para no estorbar
    // bajo xvfb el puntero real de la máquina también manda mousemove: se ignoran, solo valen los de la prueba
    window.addEventListener('mousemove', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
    ia.sinCuriosidad = true;       // la curiosidad tiene su propia prueba (14)
    0; })()`);
  const S = () => O(`__t.snap()`);
  const de = (arr, k) => arr.find((p) => p.k === k);
  const ajusta = async (p, x, estado) => O(`__t.colocar(__t.K('${p}'), ${x}, '${estado || 'idle'}')`);
  // las demás se esconden para que no estorben (y no sirvan de trampolín)
  const parquea = () => O(`(() => { const t = __t; t.W.pets.forEach((p) => { p.oculto = !['capi','flan'].includes(p.kind); }); 0; })()`);
  const lejos = async () => { await O(`__t.mueve(5, 5)`); await espera(200); };

  await O(`(async () => { await desk.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); })()`);
  await espera(1500);
  await parquea();
  // ---------- 1) brincan por encima ----------
  const saltos1 = await O(`__t.ia.info.saltos`);
  await O(`__t.limpia(); __t.W.iaForzar = 'saltar'; 0`);
  await parquea(); await ajusta('capi', 300); await ajusta('flan', 640, 'trabajo');
  await O(`__t.camina(__t.K('capi'), 1000)`);
  let maxArriba = 0, cruzo = false, foto1 = false, flanQuieta = true;
  for (let i = 0; i < Math.round(120 * LENTO); i++) {
    await espera(120);
    const s = await S(), c = de(s, 'capi'), f = de(s, 'flan');
    maxArriba = Math.max(maxArriba, 0 + (await O(`__t.W.ground`)) - c.y);
    if (FOTOS && !foto1 && c.air && c.x > 560 && c.x < 700) { await foto(overlay, 'ia-salto'); foto1 = true; }
    if (Math.abs(f.x - 640) > 6) flanQuieta = false;
    if (c.x > f.x + 80) cruzo = true;
    if (cruzo && c.x > 960 && !c.air) break;
  }
  let s = await S(); let c = de(s, 'capi');
  ok('1. Capi brinca por encima de El Pomposo', cruzo && maxArriba > 150, 'altura=' + Math.round(maxArriba));
  ok('1. El Pomposo se queda en su lugar', flanQuieta);
  ok('1. después de caer sigue a donde iba (x≈1000)', c.x > 960, 'x=' + c.x);
  ok('1. quedó contado como salto', (await O(`__t.ia.info.saltos`)) === saltos1 + 1);

  // ---------- 2) chocan y se disculpan ----------
  await O(`__t.limpia(); __t.W.iaForzar = 'perdon'; 0`);
  await ajusta('capi', 300); await ajusta('flan', 640);
  await O(`__t.camina(__t.K('capi'), 1000)`);
  let dijo = '', maxX = 0, respondio = '', foto2 = false;
  for (let i = 0; i < Math.round(45 * LENTO); i++) {
    await espera(120);
    s = await S(); c = de(s, 'capi'); const f = de(s, 'flan');
    maxX = Math.max(maxX, c.x);
    if (/perd|siento|pena|vi!/i.test(c.say)) dijo = c.say;
    if (/pasa nada|descuida|ni lo sent|tranqui/i.test(f.say)) respondio = f.say;
    if (FOTOS && !foto2 && dijo) { await foto(overlay, 'ia-perdon'); foto2 = true; }
  }
  s = await S(); c = de(s, 'capi');
  ok('2. Capi pide perdón al chocar', !!dijo, dijo);
  ok('2. El Pomposo le contesta', !!respondio, respondio);
  ok('2. no lo atraviesa (se da la vuelta)', maxX < 640, 'maxX=' + maxX);

  // ---------- 3) "quítate": la otra cede brincando ----------
  await O(`__t.limpia(); __t.W.iaForzar = 'quitate'; 0`);
  await ajusta('capi', 300); await ajusta('flan', 640);
  await O(`__t.camina(__t.K('capi'), 1000)`);
  let dijoQ = false, flanSalto = false, foto3 = false;
  for (let i = 0; i < Math.round(140 * LENTO); i++) {
    await espera(120);
    s = await S(); c = de(s, 'capi'); const f = de(s, 'flan');
    if (/quítate|muévete|ábrete/i.test(c.say)) dijoQ = true;
    if (f.air) flanSalto = true;
    if (FOTOS && !foto3 && dijoQ) { await foto(overlay, 'ia-quitate'); foto3 = true; }
    if (c.x > 960 && !c.air) break;
  }
  s = await S(); c = de(s, 'capi');
  ok('3. Capi dice "¡quítate!"', dijoQ);
  ok('3. El Pomposo cede brincando por encima de ella', flanSalto);
  ok('3. Capi pasa y llega a donde iba', c.x > 960, 'x=' + c.x);

  // ---------- 4) "quítate" y se da la vuelta (hmpf) ----------
  await O(`__t.limpia(); __t.W.iaForzar = 'hmpf'; 0`);
  await ajusta('capi', 300); await ajusta('flan', 640);
  await O(`__t.camina(__t.K('capi'), 1000)`);
  let hmpf = false, minX = 9999; maxX = 0;
  for (let i = 0; i < 50; i++) { await espera(120); s = await S(); c = de(s, 'capi'); maxX = Math.max(maxX, c.x); if (/hmpf/i.test(c.say)) hmpf = true; if (hmpf) minX = Math.min(minX, c.x); }
  ok('4. se enoja ("¡hmpf!") y se da la vuelta', hmpf && maxX < 640 && minX < maxX - 60, 'maxX=' + maxX + ' minX=' + minX);

  // ---------- 5) una dormida no se despierta ----------
  await O(`__t.limpia(); __t.W.iaForzar = 'saltar'; 0`);
  await ajusta('capi', 300); await ajusta('flan', 640);
  await O(`__t.K('flan').sleep(''); __t.camina(__t.K('capi'), 1000)`);
  let sigueDormida = true, cruzo5 = false, shh = false;
  for (let i = 0; i < Math.round(80 * LENTO); i++) {
    await espera(120); s = await S(); c = de(s, 'capi'); const f = de(s, 'flan');
    if (f.st !== 'sleep') sigueDormida = false;
    if (/shh/.test(c.say)) shh = true;
    if (c.x > f.x + 80) cruzo5 = true;
    if (cruzo5 && c.x > 960 && !c.air) break;
  }
  ok('5. Capi brinca callada sobre El Pomposo dormido', cruzo5 && shh);
  ok('5. El Pomposo sigue dormido', sigueDormida);

  // ---------- 6) cuando no se puede brincar (muy pegados) igual hay respuesta ----------
  await O(`__t.limpia(); __t.W.iaForzar = null; 0`);
  await ajusta('capi', 560); await ajusta('flan', 640);     // ya pegadas: no hay espacio para el despegue
  await O(`__t.camina(__t.K('capi'), 1000)`);
  let reaccion = false;
  for (let i = 0; i < 25; i++) { await espera(120); s = await S(); c = de(s, 'capi'); if (c.x < 560 || c.air || /perd|quít|ups|uy|hmpf|vuelta/i.test(c.say)) reaccion = true; }
  ok('6. pegadas: reaccionan (no se atraviesan sin más)', reaccion);

  // ---------- 7) alguien cae encima ----------
  await O(`__t.limpia(); __t.W.iaForzar = 'x'; 0`);
  await ajusta('capi', 700); await ajusta('flan', 1400);
  await O(`(() => { const f = __t.K('flan'); f.x = 700; f.y = __t.W.ground - 520; f.air = true; f.vy = 0; f.vx = 0; f.setState('fall'); 0; })()`);
  let dijoC = false, seMovio = false;
  for (let i = 0; i < 20; i++) { await espera(100); s = await S(); c = de(s, 'capi'); if (/cuidado|aguas|abajo|se cae/i.test(c.say)) dijoC = true; if (Math.abs(c.x - 700) > 40) seMovio = true; }
  ok('7. la de abajo grita "¡cuidado!" y se quita', dijoC && seMovio);
  await O(`__t.limpia(); 0`);

  // ---------- 8) el cursor quieto encima de una mascota ----------
  const ground = await O(`__t.W.ground`);
  const cy = ground - 60;
  await parquea(); await ajusta('flan', 1000); await ajusta('capi', 300);
  const base = await O(`__t.ia.info.apartadas`);
  for (let i = 0; i < 12; i++) { await O(`__t.mueve(1000, ${cy})`); await espera(110); }
  await espera(300);
  s = await S(); let f = de(s, 'flan');
  const desp = await O(`__t.K('flan').contains(1000, ${cy})`);
  ok('8. con el cursor quieto encima, se hace a un lado', Math.abs(f.x - 1000) > 60 && !desp, 'x=' + f.x);
  ok('8. quedó contado', (await O(`__t.ia.info.apartadas`)) === base + 1);

  // ---------- 9) pasar rápido o acariciar NO los aparta ----------
  await O(`__t.limpia(); 0`); await ajusta('flan', 1000);
  const base9 = await O(`__t.ia.info.apartadas`);
  for (let i = 0; i < 40; i++) { await O(`__t.mueve(${1000 + (i % 2 ? 45 : -45)}, ${cy})`); await espera(30); }   // caricias rápidas
  await O(`(async () => { for (let x = 700; x < 1300; x += 30) { __t.mueve(x, ${cy}); await new Promise(r => setTimeout(r, 12)); } })()`);   // pasada veloz
  await espera(500);
  s = await S(); f = de(s, 'flan');
  ok('9. acariciar o pasar rápido no la aparta', Math.abs(f.x - 1000) < 8 && (await O(`__t.ia.info.apartadas`)) === base9, 'x=' + f.x);

  // ---------- 10) si el ajuste está apagado, no se quitan ----------
  await O(`__t.limpia(); __t.W.general.dejanPasar = false; 0`); await ajusta('flan', 1000);
  for (let i = 0; i < 14; i++) { await O(`__t.mueve(1000, ${cy})`); await espera(110); }
  s = await S(); f = de(s, 'flan');
  ok('10. con "dejanPasar" apagado se quedan quietas', Math.abs(f.x - 1000) < 8, 'x=' + f.x);
  await O(`__t.limpia(); 0`);

  // ---------- 10b) si le haces clic a una mascota, no se aparta de ti ----------
  await O(`__t.limpia(); 0`); await ajusta('flan', 1000);
  const base10 = await O(`__t.ia.info.apartadas`);
  await O(`__t.mueve(1000, ${cy}); window.dispatchEvent(new MouseEvent('mousedown', { clientX: 1000, clientY: ${cy}, button: 0 })); window.dispatchEvent(new MouseEvent('mouseup', { clientX: 1000, clientY: ${cy}, button: 0 })); 0`);
  for (let i = 0; i < 14; i++) { await O(`__t.mueve(1000, ${cy})`); await espera(110); }
  s = await S(); f = de(s, 'flan');
  ok('10b. después de un clic en ella, se queda para que la sigas tocando', (await O(`__t.ia.info.apartadas`)) === base10 && Math.abs(f.x - 1000) < 8, 'x=' + f.x);
  await O(`__t.limpia(); 0`); await lejos();

  // ---------- 11) no caminan encima del cursor quieto ----------
  await ajusta('flan', 1500); await ajusta('capi', 500);
  await O(`__t.camina(__t.K('capi'), 1100, 2.5)`);
  maxX = 0;
  for (let i = 0; i < 40; i++) { await O(`__t.mueve(800, ${cy})`); await espera(120); s = await S(); maxX = Math.max(maxX, de(s, 'capi').x); }
  ok('11. Capi no pasa por encima del cursor quieto', maxX < 800, 'maxX=' + maxX);

  // ---------- 12) con "convivencia" apagada no hay IA entre ellas ----------
  await lejos();
  await O(`__t.limpia(); __t.W.general.convivencia = false; __t.W.iaForzar = 'saltar'; 0`);
  await ajusta('capi', 300); await ajusta('flan', 640);
  const saltos0 = await O(`__t.ia.info.saltos`), choques0 = await O(`__t.ia.info.choques`);
  await O(`__t.camina(__t.K('capi'), 1000, 3)`);
  maxX = 0; const traza12 = [];
  for (let i = 0; i < 70; i++) { await espera(120); const sn = await S(); maxX = Math.max(maxX, de(sn, 'capi').x); if (i % 4 === 0) traza12.push(JSON.stringify(sn.filter((q) => ['capi', 'flan'].includes(q.k)))); }
  const bien12 = (await O(`__t.ia.info.saltos`)) === saltos0 && (await O(`__t.ia.info.choques`)) === choques0 && maxX > 560;   // (ella sola se detiene un rato por celos; no se mide la meta)
  ok('12. apagada, no brinca ni se disculpa (pasa de largo)', bien12, 'maxX=' + maxX);
  if (!bien12) console.log(traza12.join('\n') + '\n' + JSON.stringify(await O(`__t.ia.depurar()`)) + ' conv=' + (await O(`__t.W.general.convivencia`)) + ' forz=' + (await O(`__t.W.iaForzar`)));
  await O(`__t.limpia(); 0`);

  // ---------- 14) curiosidad: el cursor lleva rato quieto y una se asoma ----------
  await lejos();
  await O(`__t.limpia(); __t.W.iaForzar = 'x'; __t.ia.sinCuriosidad = false; 0`); await ajusta('capi', 200); await ajusta('flan', 1200);
  let curiosa = false, cercaOk = false;
  for (let i = 0; i < Math.round(70 * LENTO); i++) {
    await O(`__t.mueve(900, ${cy})`); await espera(300);
    s = await S(); c = de(s, 'flan');          // la más cercana al cursor (a 300 px) es El Pomposo
    if (/👀|qué haces|en qué andas|puedo ver/.test(c.say)) curiosa = true;
    if (Math.abs(c.x - 900) < 260 && Math.abs(c.x - 900) > 100) cercaOk = true;
    if (curiosa && cercaOk) break;
  }
  ok('14. con el cursor quieto un rato, una se asoma a ver (sin taparlo)', curiosa && cercaOk, 'x=' + c.x);
  await O(`__t.limpia(); __t.ia.sinCuriosidad = true; 0`);

  // ---------- 13) rato suelto con todas, a lo natural ----------
  await lejos();
  await O(`(async () => { const A = (await desk.inicio()).ajustes; await desk.poner('mascotas', A.mascotas.map((m) => ({ ...m, activo: true }))); })()`);
  await espera(3000);
  await O(`__t.W.pets.forEach((p) => { p.oculto = false; p.cooldown = 99; p.setState('idle', 0.2); }); 0`);
  const antes = await O(`JSON.stringify(__t.ia.info)`);
  await espera(25000);
  const despues = JSON.parse(await O(`JSON.stringify(__t.ia.info)`));
  const raros = await O(`__t.W.pets.filter((p) => !isFinite(p.x) || !isFinite(p.y) || p.x < -5 || p.x > __t.W.W + 5).length`);
  console.log('   natural 25 s:', antes, '→', JSON.stringify(despues));
  ok('13. con las 9 sueltas nadie se sale de la pantalla ni queda en NaN', raros === 0);
  if (FOTOS) await foto(overlay, 'ia-todas');

  console.log(res.every(Boolean) ? 'TODO BIEN' : 'HAY FALLAS', res.filter(Boolean).length + '/' + res.length);
};

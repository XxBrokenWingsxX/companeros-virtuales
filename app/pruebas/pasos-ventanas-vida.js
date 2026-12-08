// 3.17.0: sentarse, asomarse y esconderse detrás de una ventana (de mentiritas) con el 3D de verdad. Saca fotos y revisa el recorte.
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const ok = (n, c, x = '') => console.log((c ? 'OK   ' : 'FALLA ') + n + (c ? '' : ' ' + x));
  const esperarQue = async (cond, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(200); } return false; };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 2 }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); await app.poner('rutinas.activo', false); await app.poner('general.saludos', false); })(); 0`);
  await espera(3500);
  const libres = `(() => { const w = __mascotas; w.pets.forEach((p) => { p.ocupada = false; p.sobre = null; p.detras = null; p.vida = null; p.sentado = false; p.hundido = 0; p.recorte = null; p.carga = null; p.letrero = null; p.bubble = null; if (p.state === 'sleep') p.wake(''); p.setState('idle', 900); p.proximoVida = 0; p.cooldown = 999; }); w.dnd = false; w.habitat.silencioHasta = 0; return 0; })()`;
  const HAB = (m) => O(`__mascotas.habitantes.mensaje(${JSON.stringify(m)}); 0`);
  await O(`(() => {
    document.body.style.background = 'linear-gradient(160deg,#CFE8FF 0%,#FFE9F2 60%,#FFD9B8 100%)';
    const v = document.createElement('div'); v.id = 'ventana-falsa';
    v.style.cssText = 'position:fixed;z-index:2;border-radius:10px;background:#fff;box-shadow:0 10px 40px rgba(60,40,80,.25);border:1px solid #d8cfe0;overflow:hidden;display:none;font:14px Segoe UI,sans-serif;color:#3a2e39';
    v.innerHTML = '<div style="height:34px;background:#f1eaf6;border-bottom:1px solid #e3d9ea;padding:8px 12px;font-weight:600">Mi documento</div><div style="padding:22px;color:#8a7a8c">▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬<br>▬▬▬▬▬▬▬▬▬▬▬</div>';
    document.body.append(v);
    for (const id of ['sombras', 'capi', 'escena']) document.getElementById(id).style.zIndex = 1;   // los compas van "debajo" de la ventana falsa: lo que se ve es el recorte
    window.__ponerVentana = (r) => { v.style.display = r ? 'block' : 'none'; if (r) Object.assign(v.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
    return 0; })()`);
  // OJO: los compas se pintan SIEMPRE encima; la ventana falsa solo es el fondo de referencia. Se ve bien si el recorte funciona.
  await O(`for (const id of ['sombras', 'capi', 'escena']) document.getElementById(id).style.zIndex = 5; 0`);
  const piso = await O(`__mascotas.ground`);

  // 1. asomarse: encima de una ventana, hundido hasta la panza
  const rv = { x: 360, y: 260, w: 600, h: Math.round(piso - 260 + 40) };
  await O(libres); await O(`__ponerVentana(${JSON.stringify(rv)}); 0`); await HAB({ tipo: 'ventanas', lista: [rv] });
  await O(`(() => { const p = __mascotas.pets[0]; p.sobre = __mascotas.plataformas[0]; p.x = 600; p.y = p.sobre.y; p.air = false; p.vida = { tipo: 'asomo', hasta: Date.now() + 60000 }; return 0; })()`);
  ok('asomarse: se hunde y se recorta por arriba', await esperarQue(`(() => { const p = __mascotas.pets[0]; return p.recorte && p.recorte.lado === 'arriba' && p.hundido > p.h * 0.45; })()`, 6000));
  await espera(500); await foto(overlay, 'asomarse');
  const tap = await O(`(() => { const p = __mascotas.pets[0]; return [p.contains(p.x, p.y - 5), p.contains(p.x, p.y - p.h * 0.9)]; })()`);
  ok('asomarse: lo hundido no se puede tocar y lo de arriba sí', tap[0] === false && tap[1] === true, JSON.stringify(tap));
  // 2. sentarse
  await O(libres);
  await O(`(() => { const p = __mascotas.pets[0]; p.sobre = __mascotas.plataformas[0]; p.x = 600; p.y = p.sobre.y; p.air = false; p.vida = { tipo: 'sentado', hasta: Date.now() + 60000 }; p.sentado = true; p.setState('idle', 60); p.say('qué buen asiento 😌', 30, true); return 0; })()`);   // quieto: si no, a veces echa a caminar y se aleja de la ventana
  await espera(900); await foto(overlay, 'sentarse');
  ok('sentarse: sin recorte', await O(`!__mascotas.pets[0].recorte && __mascotas.pets[0].sentado`));
  // la ventana se mueve y se va con ella
  const rv2 = { ...rv, x: rv.x + 120 };
  const x0 = await O(`__mascotas.pets[0].x`);   // puede haberse corrido unos pixeles: se mide cuánto se movió con la ventana
  await O(`__ponerVentana(${JSON.stringify(rv2)}); 0`); await HAB({ tipo: 'ventanas', lista: [rv2] }); await espera(400);
  ok('sentarse: sigue a la ventana', await esperarQue(`Math.abs(__mascotas.pets[0].x - ${x0} - 120) < 20`, 15000), await O(`__mascotas.pets[0].x`));   // espera a que llegue (con la CPU cargada tarda más de 400 ms)
  await HAB({ tipo: 'ventanas', lista: [] }); await O(`__ponerVentana(null); 0`);
  await esperarQue(`!__mascotas.pets[0].sobre && !__mascotas.pets[0].air`, 6000);

  // 3. esconderse detrás
  await O(libres);
  const rb = { x: 700, y: 150, w: 700, h: Math.round(piso - 150 + 30) };
  await O(`__ponerVentana(${JSON.stringify(rb)}); __mascotas.pets[1].x = 1700; __mascotas.pets[1].setState('idle', 900); __mascotas.pets[0].x = 200; __mascotas.pets[0].dir = 1; 0`);
  await HAB({ tipo: 'ventanas', lista: [rb] });
  await O(`(() => { const p = __mascotas.pets[0]; for (let i = 0; i < 3000 && !p.detras; i++) { p.state = 'idle'; p.proximoVida = 0; __mascotas.habitantes.vidaVentanas.pensar(); } return 0; })()`);
  ok('esconderse: empieza (caminando hacia la ventana)', await O(`!!__mascotas.pets[0].detras`));
  ok('esconderse: queda a medio meter (recortado)', await esperarQue(`(() => { const p = __mascotas.pets[0]; return p.detras && p.x > ${rb.x} + 10 && p.x < ${rb.x} + p.w * 0.45; })()`, 25000));
  await foto(overlay, 'esconderse-a-medias');
  ok('esconderse: queda oculto detrás', await esperarQue(`__mascotas.pets[0].detras?.fase === 'oculto'`, 35000));
  await espera(400); await foto(overlay, 'esconderse-oculto');
  await O(`__mascotas.pets[0].detras.hasta = 0; 0`);
  ok('esconderse: sale otra vez por el mismo lado', await esperarQue(`!__mascotas.pets[0].detras && __mascotas.pets[0].x < ${rb.x}`, 15000));
  // 4. apagado: sin el ajuste no se esconde
  await P(`(async () => { await app.poner('habitat.ventanasEsconderse', false); })(); 0`); await espera(600);
  await O(libres); await O(`__mascotas.pets[0].x = 200; 0`);
  await O(`(() => { const p = __mascotas.pets[0]; for (let i = 0; i < 3000; i++) { p.state = 'idle'; p.proximoVida = 0; __mascotas.habitantes.vidaVentanas.pensar(); } return 0; })()`);
  ok('apagado: con el ajuste en no, no se esconde', await O(`!__mascotas.pets[0].detras`));
};

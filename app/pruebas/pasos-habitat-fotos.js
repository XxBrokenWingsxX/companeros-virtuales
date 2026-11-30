// Capturas de la 3.4.0 para revisar antes de publicar: una ventana de mentiritas detrás de los compas
// (la capa de los compas es transparente, así que se le pone fondo y una ventana dibujada solo para la foto).
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const esperarQue = async (cond, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(250); } return false; };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 4 && i !== 3 || m.kind === 'bolita' })));  await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); await app.poner('rutinas.activo', false); await app.poner('general.saludos', false); })(); 0`);
  await espera(3500);
  const libres = `(() => { const w = __mascotas; w.pets.forEach((p) => { p.ocupada = false; p.sobre = null; p.carga = null; p.letrero = null; p.bubble = null; if (p.state === 'sleep') p.wake(''); p.setState('espera', 600); p.cooldown = 999; }); w.dnd = false; w.habitat.silencioHasta = 0; return 0; })()`;
  const HAB = (m) => O(`__mascotas.habitantes.mensaje(${JSON.stringify(m)}); 0`);
  // fondo bonito y una "ventana" falsa que sigue a la plataforma
  await O(`(() => {
    document.body.style.background = 'linear-gradient(160deg,#CFE8FF 0%,#FFE9F2 60%,#FFD9B8 100%)';
    const v = document.createElement('div'); v.id = 'ventana-falsa';
    v.style.cssText = 'position:fixed;z-index:0;border-radius:10px;background:#fff;box-shadow:0 10px 40px rgba(60,40,80,.25);border:1px solid #d8cfe0;overflow:hidden;display:none;font:14px Segoe UI,sans-serif;color:#3a2e39';
    v.innerHTML = '<div style="height:34px;background:#f1eaf6;border-bottom:1px solid #e3d9ea;display:flex;align-items:center;padding:0 12px;gap:8px"><i style="width:11px;height:11px;border-radius:50%;background:#ff7b7b"></i><i style="width:11px;height:11px;border-radius:50%;background:#ffd45c"></i><i style="width:11px;height:11px;border-radius:50%;background:#6fdc9d"></i><span style="margin-left:10px;font-weight:600">Mi documento</span></div><div style="padding:22px;line-height:1.7;color:#8a7a8c">Querida compu:<br>hoy mis compañeros se subieron a mi ventana…<br><br>▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬<br>▬▬▬▬▬▬▬▬▬▬▬<br>▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬</div>';
    document.body.append(v);
    for (const id of ['sombras', 'capi', 'escena']) document.getElementById(id).style.zIndex = 1;
    window.__ponerVentana = (r) => { v.style.display = r ? 'block' : 'none'; if (r) Object.assign(v.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); };
    return 0; })()`);
  const rv = { x: 360, y: 330, w: 600, h: 360 };

  // 1. ventanas
  await O(libres);
  await O(`__ponerVentana(${JSON.stringify(rv)}); 0`);
  await HAB({ tipo: 'ventanas', lista: [rv] });
  await O(`(() => { const w = __mascotas; w.pets.forEach((p, i) => { p.x = 460 + i * 150; p.y = 160; p.prevY = 160; p.air = true; p.vy = 0; p.vx = 0; p.setState('fall'); }); return 0; })()`);
  await esperarQue(`__mascotas.pets.every(p => p.sobre && !p.air)`, 8000);
  await O(`__mascotas.pets.forEach((p, i) => { p.setState('espera', 600); p.dir = i % 2 ? -1 : 1; }); __mascotas.pets[0].say('¡qué vista! 🏔️', 30, true); __mascotas.pets[1].say('desde aquí se ve todo 👀', 30, true); 0`);
  await espera(900); await foto(overlay, 'ventanas');
  // 1b. se mueve la ventana y se van con ella
  const rv2 = { ...rv, x: rv.x + 160, y: rv.y + 60 };
  await O(`__ponerVentana(${JSON.stringify(rv2)}); 0`);
  await HAB({ tipo: 'ventanas', lista: [rv2] });
  await espera(900); await foto(overlay, 'ventanas-se-mueve');
  await HAB({ tipo: 'ventanas', lista: [] }); await O(`__ponerVentana(null); 0`);
  await esperarQue(`__mascotas.pets.every(p => !p.air)`, 6000);

  // 2. calor
  await O(libres);
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 96, ram: 50, disco: 40 });
  await esperarQue(`__mascotas.pets.some(p => p.bubble)`, 4000);
  await espera(1500); await foto(overlay, 'cuerpo-calor');
  await HAB({ tipo: 'pc', cpu: 10, ram: 40, disco: 40 });
  // 2b. memoria
  await O(libres);
  for (let i = 0; i < 3; i++) await HAB({ tipo: 'pc', cpu: 30, ram: 96, disco: 40 });
  await esperarQue(`__mascotas.pets.some(p => p.bubble)`, 4000); await espera(600); await foto(overlay, 'cuerpo-memoria');
  await HAB({ tipo: 'pc', cpu: 10, ram: 30, disco: 40 });

  // 3. sin internet y batería
  await O(libres);
  await O(`Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); window.dispatchEvent(new Event('offline')); 0`);
  await esperarQue(`__mascotas.habitat.sinRed && __mascotas.pets.some(p => p.carga === '🔦')`, 8000);
  await espera(1200); await foto(overlay, 'sin-internet');
  await O(`Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }); window.dispatchEvent(new Event('online')); 0`);
  await esperarQue(`__mascotas.pets.some(p => p.bubble && /volvi/.test(p.bubble.text))`, 4000); await espera(500); await foto(overlay, 'internet-volvio');
  await O(libres);
  await O(`__mascotas.habitantes.bateria({ level: 0.12, charging: false, evento: 'inicio' }); 0`);
  await esperarQue(`__mascotas.pets.some(p => p.carga === '🔌')`, 8000); await espera(2500); await foto(overlay, 'bateria-cargador');
  await O(`__mascotas.habitantes.bateria({ level: 0.9, charging: true, evento: 'carga' }); 0`);

  // 4. descanso y madrugada
  await O(libres);
  await HAB({ tipo: 'uso', minutos: 62, avisarDescanso: true, volvio: 0 });
  await esperarQue(`__mascotas.pets.some(p => p.letrero)`, 40000); await espera(800); await foto(overlay, 'descanso');
  await O(libres);
  await HAB({ tipo: 'encendido' });
  await esperarQue(`__mascotas.pets.some(p => p.bubble)`, 8000); await espera(500); await foto(overlay, 'al-prender');

  // 5. apps
  await O(libres);
  await HAB({ tipo: 'app', nombre: 'winword' });
  await esperarQue(`__mascotas.pets.some(p => p.bubble)`, 4000); await espera(400); await foto(overlay, 'apps-word');
  await O(libres);
  await O(`__mascotas.habitantes.mensaje({ tipo: 'app', nombre: 'zoom' }); 0`);
  await espera(500); await foto(overlay, 'apps-videollamada');

  // 6. ajustes
  await P(`document.querySelector('#menu [data-tab="ajustes"]').click(); document.querySelector('#ajustes-chips [data-grupo="pc"]').click(); 0`);
  await espera(500);
  await P(`document.querySelector('main').scrollTo?.(0, 0); window.scrollTo(0, 0); 0`);
  await foto(panel, 'ajustes-viven-en-tu-pc-1');
  await P(`document.querySelector('#hab-lista').scrollIntoView({ block: 'center' }); 0`); await espera(300);
  await foto(panel, 'ajustes-viven-en-tu-pc-2');
  await P(`document.querySelector('#hab-lista .hab:nth-child(5)').scrollIntoView({ block: 'end' }); 0`); await espera(300);
  await foto(panel, 'ajustes-viven-en-tu-pc-3');
  await P(`document.querySelector('#ajustes-chips [data-grupo="basico"]').click(); window.scrollTo(0, 0); 0`); await espera(300);
  await foto(panel, 'ajustes-basico');
};

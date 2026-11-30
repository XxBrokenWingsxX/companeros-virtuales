// 3.5.1: se nota que viven en la PC: ventana nueva despierta a alguien, presentación, cuadro "lo que ven ahorita".
module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(1500);
  const { overlay, panel } = ventanas(); const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const ok = (n, c, x = '') => console.log(c ? 'OK   ' : 'FALLA', n, x);
  const esperarQue = async (cond, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await O(cond)) return true; await espera(250); } return false; };
  for (let i = 0; i < 4; i++) { await P(`document.querySelector('.bienvenida .primario')?.click()`); await espera(150); }
  await P(`(async () => { const d = await app.inicio(); await app.poner('mascotas', d.ajustes.mascotas.map((m, i) => ({ ...m, activo: i < 3 }))); await app.poner('juguetes', { pelota: false, camita: false, comedero: false, pos: {} }); await app.poner('rutinas.activo', false); await app.poner('general.saludos', false); })(); 0`);
  await espera(3500);
  const HAB = (m) => O(`__mascotas.habitantes.mensaje(${JSON.stringify(m)}); 0`);
  await O(`(() => { const w = __mascotas; w.dnd = false; w.habitat.silencioHasta = 0; w.pets.forEach((p) => { p.ocupada = false; p.sobre = null; p.cooldown = 999; p.proximoSubir = Date.now() + 600000; }); return 0; })()`);

  // 1. todos dormidos + aparece una ventana → alguien se despierta y se sube
  await O(`__mascotas.pets.forEach((p) => { p.setState('idle', 1); p.sleep(''); }); 0`);
  await espera(800);
  ok('todos duermen', await O(`__mascotas.pets.every(p => p.state === 'sleep')`));
  await HAB({ tipo: 'ventanas', lista: [{ x: 360, y: 330, w: 600, h: 360 }] });
  ok('ventana nueva: alguien se despierta y se sube aunque estuviera dormido', await esperarQue(`__mascotas.pets.some(p => p.sobre)`, 12000));
  await espera(600); await foto(overlay, 'habitat2-ventana-nueva');
  await HAB({ tipo: 'ventanas', lista: [] });
  await esperarQue(`__mascotas.pets.every(p => !p.air)`, 6000);

  // 2. presentación
  await O(`__mascotas.pets.forEach((p) => { p.bubble = null; p.sobre = null; if (p.state === 'sleep') p.wake(''); p.setState('idle', 30); }); 0`);
  await HAB({ tipo: 'presentacion' });
  ok('presentación: dicen que ahora viven en la compu', await esperarQue(`__mascotas.pets.some(p => p.bubble && /vivimos/.test(p.bubble.text))`, 4000));
  await foto(overlay, 'habitat2-presentacion');

  // 3. cuadro "lo que ven ahorita"
  await P(`document.querySelector('#menu [data-tab="ajustes"]').click(); document.querySelector('#ajustes-chips [data-grupo="pc"]').click(); 0`);
  await espera(4500);
  const txt = await P(`document.querySelector('#hab-vivo-lista').innerText`);
  console.log(txt);
  ok('cuadro: muestra lecturas de la compu', /memoria/.test(txt) && /%/.test(txt), txt.slice(0, 80));
  ok('cuadro: explica que sin ventanas no maximizadas no hay dónde subirse', /Ninguna ventana|ventana/.test(txt));
  const e = await P(`app.habitatEstado()`);
  ok('estado: tiene forma esperada', e && 'ventanasUsables' in e && 'callados' in e, JSON.stringify(e));
  await foto(panel, 'habitat2-ajustes-vivo');
};

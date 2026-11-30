module.exports = async ({ ventanas, foto, js, espera }) => {
  await espera(2000);
  const { overlay, panel } = ventanas();
  const P = (c) => js(panel, c), O = (c) => js(overlay, c);
  const hasta = async (cond, max = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (await O(cond)) return true; await espera(300); } console.log('TIMEOUT', cond); return false; };
  const estado = async (t) => console.log(t, await O(`JSON.stringify(__mascotas.pets.map(p => p.nombre + ':' + p.state + (p.oculto?'(oculto)':'') + (p.carga||'') + (p.letrero?'[letrero]':'')))`));
  await P(`app.accion('bienvenida-lista')`);
  console.log('galletas', await O(`__mascotas.vida.galletas`));
  await P(`app.accion('escondidas')`);
  await hasta(`__mascotas.juego?.fase === 'buscando'`);
  await O(`(() => { const j = __mascotas.juego; const ev = (t, x, y) => window.dispatchEvent(new MouseEvent(t, {clientX: x, clientY: y, button: 0, bubbles: true})); const malo = (j.bueno + 1) % j.lugares.length; for (const i of [malo, j.bueno]) { const l = j.lugares[i]; ev('mousemove', l.x, __mascotas.ground - 30); ev('mousedown', l.x, __mascotas.ground - 30); ev('mouseup', l.x, __mascotas.ground - 30); } })()`);
  await espera(400); await foto(overlay, 'f2-encontrado');
  await hasta(`!__mascotas.juego`);
  console.log('galletas', await O(`__mascotas.vida.galletas`));
  await P(`app.accion('carreras')`);
  await hasta(`__mascotas.juego?.fase === 'apuesta'`);
  await O(`(() => { const p = __mascotas.juego.pets[0]; const ev = (t) => window.dispatchEvent(new MouseEvent(t, {clientX: p.x, clientY: p.y - p.h/2, button: 0})); ev('mousemove'); ev('mousedown'); ev('mouseup'); })()`);
  await espera(300); await foto(overlay, 'f3-apuesta');
  await hasta(`__mascotas.juego?.fase === 'corriendo'`); await espera(1500); await foto(overlay, 'f4-carrera');
  await hasta(`__mascotas.juego?.fase === 'fin'`); await foto(overlay, 'f4b-meta');
  await hasta(`!__mascotas.juego`);
  await estado('tras carrera');
  // DND
  await P(`app.poner('noMolestar.manual', true)`); await hasta(`__mascotas.pets.every(p => p.state === 'sleep')`, 40000);
  await foto(overlay, 'f5-dnd'); await estado('dnd');
  await P(`app.poner('noMolestar.manual', false)`); await espera(1500);
  // foto álbum
  await P(`app.accion('foto')`); await espera(3500);
  console.log('ALBUM', await P(`app.album.lista().then(l => l.length)`));
  // protector
  await P(`app.accion('protector')`); await espera(6000);
  await foto(overlay, 'f6-protector');
  await O(`window.dispatchEvent(new KeyboardEvent('keydown', {key: 'a'}))`); await espera(1500);
  await estado('tras protector');
};

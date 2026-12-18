// Mide la casita cuarto por cuarto con muchos muebles (la usa `cv rendimiento`; el sufijo -fotos la deja fuera de la suite).
// Los compas, las animaciones y los jueguitos se quedan quietos para que dos corridas den lo mismo.
const { BrowserWindow, nativeImage } = require('electron');
const fs = require('fs'), path = require('path');
const CUARTOS = {
  dormitorio: 'cama nido cajonera perchero lampara lampara farolito candelabro planta planta mesita taza buro espejo tapete cojin plantita cuadro reloj guirnalda',
  sala: 'sillon sillon tele mesacentro librero librero pecera lampara lampara planta planta planta jarron cuadro cuadro repisa tapete puf foquitos ventiladorTecho',
  cocina: 'refri estufa horno mesa silla silla silla silla alacena cocineta isla taburete taburete microondas cafetera frutero pastel taza garrafon planta',
  juegos: 'consola pantalla arcade puf puf escritorio silla-gamer neon neon poster poster poster control tele librero lampara foco cojin cojin tapete',
  jardin: 'flores flores flores flores flores flores flores flores arbusto arbusto arbusto arbusto arbusto arbusto arbol arbol banca columpio estanque casapajaros',
  spa: 'tina ducha sauna banquito velas velas velas orquidea orquidea toallero toallas piedras piedras bambu bambu bambu tapetito patito inodoro lavabo',
};
module.exports = async (ctx) => {
  const t = require('./lib')(ctx), { js, espera } = t;
  const OUT = process.env.OUT, antes = path.join(OUT, '..', 'antes');
  await t.listo();
  await t.ajuste('rutinas.activo', false); await t.ajuste('casa.jueguitos', false); await t.ajuste('casa.ranaViva', false);
  await t.P(`document.querySelector('#btn-cuarto').click(); 0`);
  let cw = null; for (let i = 0; i < 60 && !cw; i++) { await espera(250); cw = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('cuarto.html')); }
  const C = (c) => js(cw, c);
  await t.hasta(() => C(`!!window.__cuarto?.estado`).catch(() => false));
  await t.P(`app.ponerVida('galletas', 100000); 0`); await espera(800);
  for (const id of Object.keys(CUARTOS)) await C(`app.cuarto.desbloquear('${id}').then(() => 0)`);
  await C(`app.cuarto.luz('noche').then(() => 0)`);
  for (const [id, lista] of Object.entries(CUARTOS)) {
    const errores = await C(`(async () => { const mal = []; let i = 0; for (const tipo of '${lista}'.split(' ')) {
      const r = await app.cuarto.comprar(tipo, '${id}'); if (r.error) { mal.push(tipo + ': ' + r.error); continue; }
      const x = -3.8 + (i % 5) * 1.9, z = -2.4 + Math.floor(i / 5) * 1.5; i++;
      await app.cuarto.mover(r.nuevo, { x, z }); } return mal.join(' | '); })()`);
    if (errores) console.log('AVISO', id, errores);
  }
  const medidas = {};
  for (const id of Object.keys(CUARTOS)) {
    await C(`__cuarto.ir('${id}'); 0`); await espera(1500);
    const { foto, ...m } = await C(`(() => {
      const c = __cuarto, r = c.renderer, gl = r.getContext(), px = new Uint8Array(4);
      for (const o of c.mascotas.values()) o.g.visible = false;
      c.scene.traverse((o) => { if (o.isSprite) o.visible = false; });
      for (const g of c.muebles.values()) g.userData.animar?.(0, { ranaViva: false });
      r.info.autoReset = false; r.info.reset(); r.render(c.scene, c.camara);
      const llamadas = r.info.render.calls, triangulos = r.info.render.triangles; r.info.autoReset = true;
      const foto = r.domElement.toDataURL();
      const ms = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); r.render(c.scene, c.camara); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t0); }
      return { muebles: c.muebles.size, llamadas, triangulos, geometrias: r.info.memory.geometries, texturas: r.info.memory.textures, luces: c.lucesEncendidas, ms: +ms.sort((a, b) => a - b)[20].toFixed(1), heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576), foto };
    })()`);
    const img = nativeImage.createFromDataURL(foto);
    fs.writeFileSync(path.join(OUT, id + '.png'), img.toPNG());
    const previa = path.join(antes, id + '.png');
    if (OUT !== antes && fs.existsSync(previa)) {
      const a = nativeImage.createFromPath(previa).toBitmap(), b = img.toBitmap();
      let n = 0; for (let i = 0; i < b.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
      m.fotoDistinta = a.length === b.length ? +(n / (b.length / 4) * 100).toFixed(3) : 100;   // % de píxeles que cambiaron
    }
    medidas[id] = m;
    console.log('MEDIDA', id, JSON.stringify(m));
  }
  fs.writeFileSync(path.join(OUT, 'medidas.json'), JSON.stringify(medidas, null, 2));
};
